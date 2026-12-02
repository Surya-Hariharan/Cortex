/**
 * Cortex - Cloud Session Helper
 *
 * Wraps a cloudClient call with the current cloud session's access token,
 * transparently refreshing once on a 401 (access tokens are short-lived -
 * Supabase defaults to ~1h - and both background sync ticks and idle user
 * actions can straddle an expiry). Shared by syncEngine.js and main.js's
 * cloud IPC handlers so token-refresh logic lives in exactly one place.
 */

const cloudClient = require('./cloudClient');
const { getCloudSession, saveCloudSession, clearCloudSession, getCloudSessionRevision } = require('../storage/cloudTokenStore');

let pendingRefresh;

function sameSession(left, right) {
    return Boolean(left && right && left.accessToken === right.accessToken && left.refreshToken === right.refreshToken);
}

function expiredSession() {
    return Object.assign(new Error('Sign in to your cloud account again.'), { status: 401 });
}

async function refreshSession(session, revision) {
    if (getCloudSessionRevision() !== revision) throw expiredSession();
    const current = getCloudSession();
    if (!sameSession(current, session)) {
        if (current?.user?.id && current.user.id === session.user?.id && current.device?.id === session.device?.id) return current;
        throw expiredSession();
    }
    if (pendingRefresh?.revision === revision && sameSession(pendingRefresh.session, session)) return pendingRefresh.promise;
    const promise = (async () => {
        let refreshed;
        try {
            refreshed = await cloudClient.refresh(session.refreshToken, session.device?.id);
        } catch (error) {
            if (error.status !== 401) throw error;
            if (getCloudSessionRevision() === revision && sameSession(getCloudSession(), session)) clearCloudSession();
            throw expiredSession();
        }
        if (getCloudSessionRevision() !== revision || !sameSession(getCloudSession(), session) || !refreshed.accessToken
            || (session.user?.id && refreshed.user?.id && session.user.id !== refreshed.user.id)) throw expiredSession();
        const next = {
            ...session,
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken ?? session.refreshToken,
            user: refreshed.user ?? session.user,
        };
        saveCloudSession(next, { rotation: true });
        return next;
    })();
    pendingRefresh = { session, revision, promise };
    try {
        return await promise;
    } finally {
        if (pendingRefresh?.promise === promise) pendingRefresh = undefined;
    }
}

async function withValidAccessToken(fn, revision = getCloudSessionRevision()) {
    if (getCloudSessionRevision() !== revision) throw expiredSession();
    const session = getCloudSession();
    if (!session) throw Object.assign(new Error('No cloud session.'), { notConfigured: true });
    let result;
    try {
        result = await fn(session.accessToken, session);
    } catch (err) {
        if (err.status !== 401) throw err;
        const next = await refreshSession(session, revision);
        if (getCloudSessionRevision() !== revision || !sameSession(getCloudSession(), next)) throw expiredSession();
        result = await fn(next.accessToken, next);
    }
    if (getCloudSessionRevision() !== revision) throw expiredSession();
    return result;
}

module.exports = { withValidAccessToken };
