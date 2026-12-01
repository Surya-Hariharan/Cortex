const assert = require('node:assert/strict');
const { test } = require('node:test');

test('concurrent creation of a sync resource returns the existing row as a conflict', async () => {
    const poolPath = require.resolve('../src/db/pool');
    const repoPath = require.resolve('../src/repositories/sync.repository');
    const previousPool = require.cache[poolPath];
    const previousRepo = require.cache[repoPath];
    const winner = { server_version: 1 };
    let step = 0;
    const client = {
        async query(sql) {
            step++;
            if (step === 1) {
                assert.match(sql, /FOR UPDATE/);
                return { rows: [] };
            }
            if (step === 2) {
                assert.match(sql, /ON CONFLICT \(user_id, resource_type, resource_id\) DO NOTHING/);
                return { rows: [] };
            }
            assert.equal(step, 3);
            assert.match(sql, /SELECT \* FROM sync_blobs/);
            return { rows: [winner] };
        },
    };

    require.cache[poolPath] = { exports: { query: client.query, withTransaction: (work) => work(client) } };
    delete require.cache[repoPath];
    try {
        const { upsertBlob } = require(repoPath);
        const result = await upsertBlob({ userId: 'user', resourceType: 'page', resourceId: 'page', baseVersion: 0 });
        assert.deepEqual(result, { conflict: true, current: winner });
    } finally {
        if (previousPool) require.cache[poolPath] = previousPool;
        else delete require.cache[poolPath];
        if (previousRepo) require.cache[repoPath] = previousRepo;
        else delete require.cache[repoPath];
    }
});
