const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');

const cloudClient = require('../src/main/services/cloud/cloudClient');
const cloudTokenStore = require('../src/main/services/storage/cloudTokenStore');
const contentKey = require('../src/main/services/cloud/contentKey');
const deviceKeys = require('../src/main/services/cloud/deviceKeys');
const keyStore = require('../src/main/services/storage/keyStore');
const database = require('../src/main/services/storage/database');
const syncEngine = require('../src/main/services/cloud/syncEngine');

function setup(t) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cortex-sync-'));
    const sqlite = database.initializeDatabase(':memory:');
    t.after(() => {
        sqlite.close();
        contentKey._reset();
        deviceKeys._reset();
        keyStore._reset();
        fs.rmSync(dir, { recursive: true, force: true });
    });
    keyStore._reset(randomBytes(32));
    deviceKeys.initDeviceKeys(dir);
    contentKey.initContentKey(dir);
    contentKey.generateAndWrap();
    cloudTokenStore.initCloudTokenStore(dir);
    cloudTokenStore.saveCloudSession({ accessToken: 'test', device: { id: 'test' } });
    t.mock.method(cloudClient, 'isConfigured', () => true);
    return database.getDatabase();
}

function serverBlob(resourceType, resourceId, version, value, deleted = false) {
    return { resourceType, resourceId, version, deleted, ...contentKey.encryptResource(value) };
}

function accept(blob) {
    return { ...blob, version: blob.baseVersion + 1 };
}

test('push conflicts preserve edits and sync a single copy of each divergent resource', async (t) => {
    const db = setup(t);
    db.createPage('page-id', 'Local page', 'local page content');
    const noteId = db.addNote('Local note', 'local note content', 'task', '2026-12-10');
    db.toggleNoteComplete(noteId);
    const syncId = db.ensureNoteSyncId(noteId);
    db.setSyncVersion('page', 'page-id', 1);
    db.setSyncVersion('note', syncId, 1);
    const page = serverBlob('page', 'page-id', 2, { title: 'Cloud page', content: 'cloud content', parentId: null });
    const note = serverBlob('note', syncId, 2, { deleted: true }, true);
    const receivedCopies = [];
    const push = t.mock.method(cloudClient, 'syncPush', async (_token, { blobs }) => {
        if (push.mock.callCount() === 0) {
            return { accepted: [], conflicts: [page, note].map((server) => ({ ...server, server })) };
        }
        receivedCopies.push(...blobs.map((blob) => ({ ...blob, value: contentKey.decryptResource(blob) })));
        return { accepted: blobs.map(accept), conflicts: [] };
    });
    t.mock.method(cloudClient, 'syncPull', async () => ({ blobs: [page, note], cursor: 'latest', hasMore: false }));

    const result = await syncEngine.runSync();
    assert.equal(result.ok, true, result.error);
    assert.equal(result.conflicts, 2);
    assert.equal(result.pushed, 2);
    assert.equal(db.getPage('page-id').content, 'cloud content');
    assert.equal(db.getNotes().length, 1);
    assert.deepEqual(db.getNotes().map(({ title, content, completed, dueDate }) => ({ title, content, completed, dueDate })), [
        { title: 'Local note (conflict copy)', content: 'local note content', completed: true, dueDate: '2026-12-10' },
    ]);
    assert.deepEqual(receivedCopies.map(({ baseVersion, value }) => [baseVersion, value.content]).sort(), [
        [0, 'local note content'], [0, 'local page content'],
    ]);
    assert.deepEqual(db.getPendingSyncResources(), []);
    assert.equal((await syncEngine.runSync()).conflicts, 0);
    assert.equal(db.getPages().length, 2);
});

test('a pull preserves an edit made after the push snapshot and resolves a competing deletion', async (t) => {
    const db = setup(t);
    db.createPage('edited', 'Page', 'sent');
    db.upsertPageFromCloud({ id: 'deleted', title: 'Page', content: 'old', parentId: null });
    db.setSyncVersion('page', 'deleted', 1);
    const incoming = [
        serverBlob('page', 'edited', 2, { title: 'Page', content: 'remote edit', parentId: null }),
        serverBlob('page', 'deleted', 2, { title: 'Page', content: 'edit before deletion', parentId: null }),
    ];
    const push = t.mock.method(cloudClient, 'syncPush', async (_token, { blobs }) => {
        if (push.mock.callCount() === 0) {
            db.updatePage('edited', 'Page', 'new local edit');
            db.deletePage('deleted');
        }
        return { accepted: blobs.map(accept), conflicts: [] };
    });
    t.mock.method(cloudClient, 'syncPull', async () => ({ blobs: incoming, cursor: 'latest', hasMore: false }));

    const result = await syncEngine.runSync();
    assert.equal(result.ok, true, result.error);
    assert.equal(result.conflicts, 2);
    assert.equal(db.getPage('edited').content, 'remote edit');
    assert.equal(db.getPage('deleted').content, 'edit before deletion');
    const copy = db.getPages().find(({ title }) => title.endsWith('(conflict copy)'));
    assert.equal(db.getPage(copy.id).content, 'new local edit');
    assert.deepEqual(db.getPendingSyncResources(), []);
});

test('a newer local write survives its older acknowledgement and pull echo', async (t) => {
    const db = setup(t);
    db.createPage('page-id', 'Page', 'sent');
    let echoed;
    const push = t.mock.method(cloudClient, 'syncPush', async (_token, { blobs }) => {
        if (push.mock.callCount() === 0) db.updatePage('page-id', 'Page', 'updated while pushing');
        echoed = accept(blobs[0]);
        return { accepted: [echoed], conflicts: [] };
    });
    t.mock.method(cloudClient, 'syncPull', async () => ({ blobs: [echoed], cursor: 'latest', hasMore: false }));

    assert.equal((await syncEngine.runSync()).ok, true);
    assert.equal(db.getPendingSyncChange('page', 'page-id').value.content, 'updated while pushing');
    assert.equal((await syncEngine.runSync()).ok, true);
    assert.equal(echoed.baseVersion, 1);
    assert.equal(contentKey.decryptResource(echoed).content, 'updated while pushing');
    assert.deepEqual(db.getPendingSyncResources(), []);
});

test('identical edits converge without a copy and absent server rows are retried at version zero', async (t) => {
    const db = setup(t);
    db.createPage('matching', 'Page', 'same');
    db.createPage('missing', 'Page', 'local');
    db.setSyncVersion('page', 'missing', 4);
    const matching = serverBlob('page', 'matching', 1, { title: 'Page', content: 'same', parentId: null });
    const push = t.mock.method(cloudClient, 'syncPush', async (_token, { blobs }) => {
        if (push.mock.callCount() === 0) {
            return { accepted: [], conflicts: blobs.map((blob) => ({ ...blob, server: blob.resourceId === 'matching' ? matching : null })) };
        }
        assert.equal(blobs.length, 1);
        assert.equal(blobs[0].resourceId, 'missing');
        assert.equal(blobs[0].baseVersion, 0);
        return { accepted: blobs.map(accept), conflicts: [] };
    });
    t.mock.method(cloudClient, 'syncPull', async () => ({ blobs: [matching], cursor: 'latest', hasMore: false }));

    const result = await syncEngine.runSync();
    assert.equal(result.ok, true, result.error);
    assert.equal(result.conflicts, 0);
    assert.equal(db.getPages().length, 2);
    assert.deepEqual(db.getPendingSyncResources(), []);
});

test('a failed retry leaves the conflict copy queued and replay does not create another', async (t) => {
    const db = setup(t);
    db.createPage('page-id', 'Page', 'local');
    const server = serverBlob('page', 'page-id', 1, { title: 'Page', content: 'remote', parentId: null });
    const push = t.mock.method(cloudClient, 'syncPush', async (_token, { blobs }) => {
        if (push.mock.callCount() === 0) {
            return { accepted: [], conflicts: [{ resourceType: 'page', resourceId: 'page-id', server }] };
        }
        if (push.mock.callCount() === 1) throw new Error('Connection lost');
        return { accepted: blobs.map(accept), conflicts: [] };
    });
    t.mock.method(cloudClient, 'syncPull', async () => ({ blobs: [server], cursor: 'latest', hasMore: false }));

    const interrupted = await syncEngine.runSync();
    assert.equal(interrupted.ok, false);
    assert.equal(interrupted.conflicts, 1);
    const [pending] = db.getPendingSyncResources();
    assert.equal(db.getPage(pending.resourceId).content, 'local');
    assert.equal(db.getPage('page-id').content, 'remote');

    const retried = await syncEngine.runSync();
    assert.equal(retried.ok, true, retried.error);
    assert.equal(retried.pushed, 1);
    assert.equal(retried.conflicts, 0);
    assert.equal(db.getPages().length, 2);
    assert.deepEqual(db.getPendingSyncResources(), []);
});

test('an unreadable remote deletion leaves local data, version and pull cursor intact', async (t) => {
    const db = setup(t);
    db.upsertPageFromCloud({ id: 'page-id', title: 'Page', content: 'keep', parentId: null });
    db.setSyncVersion('page', 'page-id', 1);
    const deletion = serverBlob('page', 'page-id', 2, { deleted: true }, true);
    t.mock.method(cloudClient, 'syncPull', async () => ({
        blobs: [{ ...deletion, ciphertext: 'invalid' }], cursor: 'latest', hasMore: false,
    }));

    assert.equal((await syncEngine.runSync()).ok, false);
    assert.equal(db.getPage('page-id').content, 'keep');
    assert.equal(db.getSyncVersion('page', 'page-id'), 1);
    assert.equal(db.getSyncState('pull_cursor'), null);
});
