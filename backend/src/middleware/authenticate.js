const { verifySupabaseAccessToken } = require('../utils/supabase-token');
const { ApiError } = require('./error-handler');

async function authenticate(req, res, next) {
    const header = req.headers.authorization || '';
    const [scheme, token, extra] = header.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token || extra !== undefined) {
        return res.status(401).json({ error: 'unauthorized', detail: 'Missing bearer token.' });
    }
    try {
        const payload = await verifySupabaseAccessToken(token);
        req.user = { id: payload.sub, email: payload.email };
        req.accessToken = token;
    } catch (error) {
        if (error instanceof ApiError) return res.status(error.status).json({ error: error.code, detail: error.message });
        return res.status(401).json({ error: 'unauthorized', detail: 'Invalid or expired access token.' });
    }
    next();
}

module.exports = { authenticate };
