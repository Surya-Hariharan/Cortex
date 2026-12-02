/**
 * Cortex - Cloud Sync Engine
 *
 * Orchestrates push/pull of the local resource types that exist today
 * (notes, workspace_pages - see database.js) against backend's
 * zero-knowledge sync API. Everything here is additive and only runs when
 * cloud sync is enabled (isEnabled()); the local-first CRUD paths in
 * main.js behave identically whether or not this module ever runs, and
 * every entry point here degrades to a no-op rather than throwing when
 * disabled - see runSync().
 *
 * Content is encrypted client-side with the user's cloud content key
 * (contentKey.js) before it ever leaves the device; the server only ever
 * sees ciphertext. When two devices edit the same resource, the desktop
 * applies the cloud version and saves the pending local edit as a new item.
 */

// Tests replace methods on the cloud client while using real SQLite and encryption.
const database = require('../storage/database');
const contentKey = require('./contentKey');
const cloudClient = require('./cloudClient');
const cloudTokenStore = require('../storage/cloudTokenStore');
const cloudSession = require('./cloudSession');
const { isDeepStrictEqual } = require('node:util');

const PUSH_BATCH_SIZE = 200;

let _syncing = false;
let _lastResult = null;
let _lastResultRevision = null;

function isEnabled() {
    return cloudClient.isConfigured() && !!cloudTokenStore.getCloudSession() && contentKey.hasContentKey();
}

function getLastResult() {
    return _lastResultRevision === cloudTokenStore.getCloudSessionRevision() ? _lastResult : null;
}

function isSyncing() {
    return _syncing;
}

// Called once right after a successful cloud login/register - establishes
// this device's copy of the cloud content key so push/pull can run.
async function ensureDeviceEnrolled(device) {
    if (contentKey.hasContentKey()) return { enrolled: true, minted: false };

    if (device?.wrapped_user_key) {
        contentKey.adoptWrapped(device.wrapped_user_key);
        return { enrolled: true, minted: false };
    }

    // No wrapped copy exists for this device. Mint a fresh content key and
    // upload this device's wrapped copy - correct for the common case
    // (first device this account has ever enabled cloud sync on). If the
    // account already has a content key established on a *different*
    // device, that device would need to wrap a copy for this one; that
    // handshake isn't built in this pass (see module docblock) - this
    // device would need to be re-adopted once it is.
    const wrappedForSelf = contentKey.generateAndWrap();
    if (device?.id) {
        await cloudSession.withValidAccessToken((accessToken) => cloudClient.setDeviceKey(accessToken, device.id, wrappedForSelf)).catch(() => {
            // Best-effort: sync still works on this device even if the
            // upload fails now: retried by the caller next time isEnabled()
            // is re-checked, since the key is already persisted locally.
        });
    }
    return { enrolled: true, minted: true };
}

function resourceKey({ resourceType, resourceId }) {
    return `${resourceType}:${resourceId}`;
}

function reconcileRemote(db, blob, summary, fromPushConflict = false) {
    const { resourceType, resourceId, version, deleted } = blob;
    if (resourceType !== 'note' && resourceType !== 'page') return;
    if (!fromPushConflict && version <= db.getSyncVersion(resourceType, resourceId)) return;

    // Authenticate even deletions before changing local data or bookkeeping.
    const value = contentKey.decryptResource(blob);
    const conflict = db.transaction(() => {
        const pending = db.getPendingSyncChange(resourceType, resourceId);
        let resolution;
        if (pending?.deleted && !deleted) {
            resolution = { action: 'kept_cloud_edit', title: value.title };
        } else if (pending && !pending.deleted && (deleted || !isDeepStrictEqual(pending.value, value))) {
            const title = db.saveSyncConflictCopy(resourceType, pending.value);
            resolution = { action: 'saved_local_copy', title };
        }

        if (deleted) db.applyRemoteDelete(resourceType, resourceId);
        else if (resourceType === 'note') db.upsertNoteFromCloud({ ...value, syncId: resourceId });
        else db.upsertPageFromCloud({ ...value, id: resourceId });

        db.markTombstoneSynced(resourceType, resourceId);
        db.setSyncVersion(resourceType, resourceId, version);
        return resolution;
    });
    if (conflict) summary.conflictDetails.push({ resourceType, resourceId, version, ...conflict });
    if (conflict?.action === 'saved_local_copy') summary.needsPush = true;
}

async function pushChanges(db, summary, revision) {
    const changes = db.getPendingSyncResources();
    for (let offset = 0; offset < changes.length; offset += PUSH_BATCH_SIZE) {
        const sent = new Map();
        const blobs = [];
        for (const { resourceType, resourceId } of changes.slice(offset, offset + PUSH_BATCH_SIZE)) {
            const current = db.getPendingSyncChange(resourceType, resourceId);
            if (!current) continue;
            const { deleted, value } = current;
            const { ciphertext, nonce } = contentKey.encryptResource(deleted ? { deleted: true } : value);
            const baseVersion = db.getSyncVersion(resourceType, resourceId);
            const blob = { resourceType, resourceId, ciphertext, nonce, baseVersion, deleted };
            blobs.push(blob);
            sent.set(resourceKey(blob), current);
        }
        if (!blobs.length) continue;

        const result = await cloudSession.withValidAccessToken((accessToken, session) =>
            cloudClient.syncPush(accessToken, { deviceId: session.device?.id, blobs }), revision
        );

        db.transaction(() => {
            for (const accepted of result.accepted) {
                const { resourceType, resourceId, version } = accepted;
                const submitted = sent.get(resourceKey(accepted));
                db.setSyncVersion(resourceType, resourceId, version);
                // A page or note can change while its push is in flight.
                const pending = db.getPendingSyncChange(resourceType, resourceId);
                if (!pending || !isDeepStrictEqual(pending, submitted)) continue;
                if (!pending.deleted && resourceType === 'note') db.markNoteSynced(pending.localId);
                if (!pending.deleted && resourceType === 'page') db.markPageSynced(pending.localId);
                db.markTombstoneSynced(resourceType, resourceId);
            }
        });
        summary.pushed += result.accepted.length;

        for (const { resourceType, resourceId, server } of result.conflicts) {
            if (server) {
                reconcileRemote(db, server, summary, true);
            } else {
                // The server no longer has this ID. Retry the latest local change as a new record.
                db.setSyncVersion(resourceType, resourceId, 0);
                summary.needsPush = true;
            }
        }
    }
}

async function pullChanges(db, summary, revision) {
    let hasMore = true;

    while (hasMore) {
        const since = db.getSyncState('pull_cursor') || undefined;
        const result = await cloudSession.withValidAccessToken((accessToken, session) =>
            cloudClient.syncPull(accessToken, { since, limit: 500, deviceId: session.device?.id }), revision
        );
        for (const blob of result.blobs) reconcileRemote(db, blob, summary);
        if (result.cursor) db.setSyncState('pull_cursor', result.cursor);
        summary.pulled += result.blobs.length;
        if (result.hasMore && (!result.cursor || result.cursor === since)) {
            throw new Error('Cloud sync stopped because the server did not advance the pull cursor.');
        }
        hasMore = result.hasMore;
    }
}

// Entry point for both the manual "Sync now" action and the background
// interval in main.js. Safe to call whenever - no-ops with a `skipped`
// reason if cloud sync isn't enabled or a run is already in flight.
async function runSync({ trigger = 'manual' } = {}) {
    if (!isEnabled()) return { skipped: true, reason: 'not_enabled' };
    if (_syncing) return { skipped: true, reason: 'already_running' };

    const db = database.getDatabase();
    if (!db) return { skipped: true, reason: 'no_local_db' };

    _syncing = true;
    const revision = cloudTokenStore.getCloudSessionRevision();
    const summary = { pushed: 0, pulled: 0, conflictDetails: [], needsPush: false };
    let outcome;
    try {
        await pushChanges(db, summary, revision);
        await pullChanges(db, summary, revision);
        if (summary.needsPush) await pushChanges(db, summary, revision);
        outcome = { ok: true };
    } catch (err) {
        outcome = { ok: false, error: err.message };
    } finally {
        _syncing = false;
    }
    _lastResult = {
        ...outcome,
        trigger,
        at: new Date().toISOString(),
        pushed: summary.pushed,
        pulled: summary.pulled,
        conflicts: summary.conflictDetails.length,
        conflictDetails: summary.conflictDetails,
    };
    _lastResultRevision = revision;
    return _lastResult;
}

module.exports = { isEnabled, isSyncing, getLastResult, ensureDeviceEnrolled, runSync };
