const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');

test('a cold backend responds to health and rejects an unauthenticated private request', async (t) => {
    process.env.NODE_ENV = 'test';
    const { createApp } = require('../src/app');
    const server = createApp().listen(0, '127.0.0.1');
    t.after(() => new Promise((resolve) => server.close(resolve)));
    await once(server, 'listening');
    const url = `http://127.0.0.1:${server.address().port}`;
    const health = await fetch(`${url}/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: 'ok', env: 'test' });
    const privateRoute = await fetch(`${url}/api/v1/users/me`);
    assert.equal(privateRoute.status, 401);
    assert.equal((await privateRoute.json()).error, 'unauthorized');
});
