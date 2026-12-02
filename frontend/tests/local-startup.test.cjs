const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { chunkText } = require('../src/main/services/storage/pdf-handler');
const keyStore = require('../src/main/services/storage/keyStore');
const { EmbeddingsEngine } = require('../src/main/services/ai/embeddings');

test('multi-chunk PDF text terminates and keeps its final characters', () => {
    const chunks = chunkText(`${'a'.repeat(512)}z`);
    assert.deepEqual(chunks.map(({ content, chunkIndex }) => [content.length, chunkIndex]), [[512, 0], [51, 1]]);
    assert.ok(chunks.at(-1).content.endsWith('z'));
    assert.throws(() => chunkText('example', 4, 4), RangeError);
});

test('a cold start creates a stable key and preserves an unreadable key', (t) => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'cortex-key-test-'));
    const filename = path.join(directory, 'cortex-device-key.json');
    t.after(() => {
        keyStore._reset();
        fs.unlinkSync(filename);
        fs.rmdirSync(directory);
    });

    keyStore.initKeyStore(directory);
    const original = keyStore.getMasterKey();
    keyStore.initKeyStore(directory);
    assert.deepEqual(keyStore.getMasterKey(), original);
    fs.writeFileSync(filename, 'corrupted-key-fixture');
    assert.throws(() => keyStore.initKeyStore(directory), /existing local encryption key/);
    assert.equal(fs.readFileSync(filename, 'utf8'), 'corrupted-key-fixture');
});

test('the desktop selects a fallback when model files are absent', async (t) => {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'cortex-model-test-'));
    t.after(() => fs.rmdirSync(directory));
    const engine = new EmbeddingsEngine(directory);
    await engine.initialize();
    assert.equal(engine.getPerfStats().provider, 'local-fallback');
    assert.equal((await engine.embed('study notes')).length, 384);
});
