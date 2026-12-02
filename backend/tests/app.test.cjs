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
    const catalog = await fetch(`${url}/api/v1/rag/libraries`);
    assert.equal(catalog.status, 401);
});

test('legacy signed access tokens require the project issuer and authenticated role', async () => {
    process.env.NODE_ENV = 'test';
    const jwt = require('jsonwebtoken');
    const config = require('../src/config');
    const { verifySupabaseAccessToken } = require('../src/utils/supabaseToken');
    const claims = {
        iss: `${config.supabase.url}/auth/v1`,
        aud: 'authenticated',
        role: 'authenticated',
        sub: '1a6da7fd-7b27-44a0-9593-9da45379f96c',
    };
    const sign = (overrides, expiresIn = '1m') =>
        jwt.sign({ ...claims, ...overrides }, config.supabase.jwtSecret, { expiresIn });
    assert.equal((await verifySupabaseAccessToken(sign())).sub, claims.sub);
    await assert.rejects(verifySupabaseAccessToken(sign({ role: 'service_role' })));
    await assert.rejects(verifySupabaseAccessToken(sign({ iss: 'https://other.example/auth/v1' })));
    await assert.rejects(verifySupabaseAccessToken(sign({}, '-1m')));
});
