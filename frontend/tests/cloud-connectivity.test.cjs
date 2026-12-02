const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const cloudClient = require('../src/main/services/cloud/cloudClient');
const { withValidAccessToken } = require('../src/main/services/cloud/cloudSession');
const tokens = require('../src/main/services/storage/cloudTokenStore');
const keyStore = require('../src/main/services/storage/keyStore');

test('pausing background requests cancels an active readiness probe without a fallback request', async (t) => {
    const oldUrl = process.env.CORTEX_CLOUD_API_URL;
    let started;
    const waiting = new Promise(resolve => { started = resolve; });
    const paths = [];
    const server = createServer((req, _res) => { paths.push(req.url); started(); }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(async () => {
        if (oldUrl === undefined) delete process.env.CORTEX_CLOUD_API_URL;
        else process.env.CORTEX_CLOUD_API_URL = oldUrl;
        server.closeAllConnections();
        await new Promise(resolve => server.close(resolve));
    });
    process.env.CORTEX_CLOUD_API_URL = `http://127.0.0.1:${server.address().port}`;
    const controller = new AbortController();
    const pending = cloudClient.withRequestSignal(controller.signal, () => cloudClient.checkStatus());
    await waiting;
    controller.abort();
    assert.deepEqual(await pending, { state: 'paused' });
    assert.deepEqual(paths, ['/ready']);
});

test('cloud catalog requests forward the account token and match the catalog API routes', async (t) => {
    const previous = process.env.CORTEX_CLOUD_API_URL;
    const requests = [];
    const server = createServer(async (req, res) => {
        let body = '';
        for await (const data of req) body += data;
        requests.push({ method: req.method, path: req.url, token: req.headers.authorization, body: body && JSON.parse(body) });
        res.end('{}');
    }).listen(0, '127.0.0.1');
    t.after(async () => {
        if (previous === undefined) delete process.env.CORTEX_CLOUD_API_URL;
        else process.env.CORTEX_CLOUD_API_URL = previous;
        await new Promise(resolve => server.close(resolve));
    });
    await once(server, 'listening');
    process.env.CORTEX_CLOUD_API_URL = `http://127.0.0.1:${server.address().port}`;
    await cloudClient.listRagLibraries('fixture');
    await cloudClient.createRagLibrary('fixture', 'Engineering');
    await cloudClient.listRagStreams('fixture', 'library-id');
    await cloudClient.createRagStream('fixture', 'library-id', { name: 'Physics', slug: 'physics' });
    const root = '/api/v1/rag/libraries';
    assert.deepEqual(requests, [
        { method: 'GET', path: root, token: 'Bearer fixture', body: '' },
        { method: 'POST', path: root, token: 'Bearer fixture', body: { name: 'Engineering' } },
        { method: 'GET', path: `${root}/library-id/streams`, token: 'Bearer fixture', body: '' },
        { method: 'POST', path: `${root}/library-id/streams`, token: 'Bearer fixture', body: { name: 'Physics', slug: 'physics' } },
    ]);
});

test('desktop distinguishes a ready cloud API, a database outage and a missing readiness route', async (t) => {
    const savedUrl = process.env.CORTEX_CLOUD_API_URL;
    delete process.env.CORTEX_CLOUD_API_URL;
    assert.deepEqual(await cloudClient.checkStatus(), { state: 'local' });
    process.env.CORTEX_CLOUD_API_URL = 'http://example.invalid';
    assert.deepEqual(await cloudClient.checkStatus(), { state: 'invalid_config' });

    let readyStatus = 200;
    const server = createServer((req, res) => {
        let body = { status: 'ok' };
        if (req.url === '/ready') {
            res.statusCode = readyStatus;
            body = readyStatus === 200 ? { status: 'ready', database: 'reachable' } : { status: 'unavailable', database: 'unavailable' };
        }
        res.end(JSON.stringify(body));
    }).listen(0, '127.0.0.1');
    t.after(async () => {
        if (savedUrl === undefined) delete process.env.CORTEX_CLOUD_API_URL;
        else process.env.CORTEX_CLOUD_API_URL = savedUrl;
        await new Promise((resolve) => server.close(resolve));
    });
    await once(server, 'listening');
    process.env.CORTEX_CLOUD_API_URL = `http://127.0.0.1:${server.address().port}/`;
    assert.deepEqual(await cloudClient.checkStatus(), { state: 'ready' });
    readyStatus = 503;
    assert.deepEqual(await cloudClient.checkStatus(), { state: 'database_unavailable' });
    readyStatus = 404;
    assert.deepEqual(await cloudClient.checkStatus(), { state: 'database_unknown' });
});

test('cloud calls share one token refresh and a concurrent sign-out stays signed out', async (t) => {
    const folder = fs.mkdtempSync(path.join(tmpdir(), 'cortex-cloud-session-'));
    t.after(() => {
        tokens.clearCloudSession();
        keyStore._reset();
        fs.rmdirSync(folder);
    });
    tokens.initCloudTokenStore(folder);
    keyStore._reset(randomBytes(32));
    const old = { user: { id: 'account' }, accessToken: 'old', refreshToken: 'refresh' };
    tokens.saveCloudSession(old);
    let continueRefresh;
    const refreshStarted = new Promise((resolve) => {
        t.mock.method(cloudClient, 'refresh', () => new Promise((complete) => {
            continueRefresh = complete;
            resolve();
        }));
    });
    async function call(token) {
        if (token === 'old') throw Object.assign(new Error('Expired'), { status: 401 });
        return token;
    }
    const first = withValidAccessToken(call);
    const second = withValidAccessToken(call);
    await refreshStarted;
    continueRefresh({ accessToken: 'fresh', refreshToken: 'rotated' });
    assert.deepEqual(await Promise.all([first, second]), ['fresh', 'fresh']);
    assert.equal(cloudClient.refresh.mock.callCount(), 1);

    tokens.saveCloudSession(old);
    const stale = withValidAccessToken(call);
    await new Promise((resolve) => setImmediate(resolve));
    tokens.clearCloudSession();
    continueRefresh({ accessToken: 'obsolete' });
    await assert.rejects(stale, /sign in/i);
    assert.equal(tokens.getCloudSession(), null);
});

test('a successful cloud response is discarded after the local cloud session changes', async (t) => {
    const folder = fs.mkdtempSync(path.join(tmpdir(), 'cortex-cloud-response-'));
    tokens.initCloudTokenStore(folder);
    keyStore._reset(randomBytes(32));
    t.after(() => {
        tokens.clearCloudSession();
        keyStore._reset();
        fs.rmdirSync(folder);
    });
    tokens.saveCloudSession({ accessToken: 'account-one', refreshToken: 'old' });
    let finish;
    const request = withValidAccessToken(() => new Promise(resolve => { finish = resolve; }));
    tokens.saveCloudSession({ accessToken: 'account-two', refreshToken: 'new' });
    finish({ data: 'old account response' });
    await assert.rejects(request, { status: 401 });
    assert.equal(tokens.getCloudSession().accessToken, 'account-two');
});
