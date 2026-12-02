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
    const missing = await fetch(`${url}/api/v1/unknown`);
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).error, 'not_found');
});

test('readiness reports database outages while the API stays live', async (t) => {
    process.env.NODE_ENV = 'test';
    const { createApp } = require('../src/app');
    let reachable = false;
    const server = createApp(() => {}, async () => {
        if (!reachable) throw new Error('Do not expose connection errors');
        return true;
    }).listen(0, '127.0.0.1');
    t.after(() => new Promise((resolve) => server.close(resolve)));
    await once(server, 'listening');
    const url = `http://127.0.0.1:${server.address().port}`;
    const unavailable = await fetch(`${url}/ready`);
    assert.equal(unavailable.status, 503);
    assert.deepEqual(await unavailable.json(), { status: 'unavailable', database: 'unavailable' });
    assert.equal((await fetch(`${url}/health`)).status, 200);
    reachable = true;
    const ready = await fetch(`${url}/ready`);
    assert.equal(ready.status, 200);
    assert.deepEqual(await ready.json(), { status: 'ready', database: 'reachable' });
});

test('legacy signed access tokens require the project issuer and authenticated role', async () => {
    process.env.NODE_ENV = 'test';
    const jwt = require('jsonwebtoken');
    const config = require('../src/config');
    const { verifySupabaseAccessToken } = require('../src/utils/supabase-token');
    const claims = {
        iss: `${config.supabase.url.replace(/\/+$/, '')}/auth/v1`,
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

test('cloud sign-up can require email confirmation before a session exists', async (t) => {
    process.env.NODE_ENV = 'test';
    const supabase = require('../src/config/supabase');
    const { createApp } = require('../src/app');
    t.mock.method(supabase, 'supabaseAnon', () => ({ auth: {
        signUp: async () => ({ data: { user: { id: 'pending-user' }, session: null } }),
        signInWithPassword: async () => ({ error: { code: 'email_not_confirmed' } }),
    } }));
    const server = createApp().listen(0, '127.0.0.1');
    t.after(() => new Promise((resolve) => server.close(resolve)));
    await once(server, 'listening');
    const url = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
    const body = JSON.stringify({
        email: 'qa@example.test', password: 'test-password', full_name: 'QA Tester',
        device: { fingerprint: 'qa-device', name: 'Test machine' },
    });
    const post = (path) => fetch(url + path, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
    });
    const register = await post('/register');
    assert.equal(register.status, 202);
    assert.deepEqual(await register.json(), { verificationPending: true });
    const login = await post('/login');
    assert.equal(login.status, 403);
    assert.equal((await login.json()).error, 'email_not_confirmed');
});

test('cloud authentication outages do not look like invalid credentials or expired tokens', async (t) => {
    process.env.NODE_ENV = 'test';
    const supabase = require('../src/config/supabase');
    const authService = require('../src/services/auth.service');
    const failure = { error: { name: 'AuthRetryableFetchError', status: 0 } };
    t.mock.method(supabase, 'supabaseAnon', () => ({ auth: {
        signInWithPassword: async () => failure,
        refreshSession: async () => failure,
    } }));
    await assert.rejects(authService.login({ email: 'qa@example.test', password: 'sample' }), { status: 503 });
    await assert.rejects(authService.refresh({ refreshToken: 'sample' }), { status: 503 });
});
