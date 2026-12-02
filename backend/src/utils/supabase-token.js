const jwt = require('jsonwebtoken');
const config = require('../config');
const supabase = require('../config/supabase');
const { ApiError } = require('../middleware/error-handler');

async function verifySupabaseAccessToken(token) {
    const issuer = config.supabase.url && `${config.supabase.url.replace(/\/+$/, '')}/auth/v1`;
    const decoded = jwt.decode(token, { complete: true });
    const payload = decoded?.payload;
    if (!issuer || !payload || payload.iss !== issuer || payload.role !== 'authenticated'
        || payload.aud !== 'authenticated' || typeof payload.sub !== 'string' || !payload.sub
        || !Number.isFinite(payload.exp) || payload.exp <= Date.now() / 1000) {
        throw new Error('Not a Supabase user access token');
    }

    if (decoded.header.alg === 'HS256' && config.supabase.jwtSecret) {
        return jwt.verify(token, config.supabase.jwtSecret, {
            algorithms: ['HS256'], audience: 'authenticated', issuer,
        });
    }

    const { data, error } = await supabase.supabaseAnon().auth.getUser(token);
    if (supabase.isSupabaseUnavailable(error)) throw new ApiError(503, 'auth_unavailable', 'Cloud authentication is unavailable.');
    if (error?.status === 429) throw new ApiError(429, 'rate_limited', 'Too many attempts. Try again later.');
    if (error || data?.user?.id !== payload.sub) throw new Error('Invalid Supabase session');
    return { sub: data.user.id, email: data.user.email };
}

module.exports = { verifySupabaseAccessToken };
