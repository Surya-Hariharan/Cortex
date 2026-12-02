const { Router } = require('express');
const { createClient } = require('@supabase/supabase-js');
const { z } = require('zod');
const config = require('../config');
const { authenticate } = require('../middleware/authenticate');
const { ApiError } = require('../middleware/error-handler');
const { asyncHandler } = require('../utils/async-handler');

const name = z.string().trim().min(1).max(120);
const libraryInput = z.object({ name }).strict();
const streamInput = z.object({ name, slug: z.string().regex(/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/) }).strict();

function parse(schema, input) {
    const result = schema.safeParse(input);
    if (!result.success) throw new ApiError(400, 'invalid_input', 'Invalid library or stream input.');
    return result.data;
}

function callerClient(accessToken) {
    if (!config.supabase.url || !config.supabase.anonKey) {
        throw new ApiError(503, 'catalog_unavailable', 'The document catalog is unavailable.');
    }
    return createClient(config.supabase.url, config.supabase.anonKey, {
        accessToken: async () => accessToken,
    });
}

async function rpc(req, operation, values) {
    const { data, error } = await callerClient(req.accessToken).rpc(operation, values);
    if (!error) return data;
    if (error.code === '42501') throw new ApiError(403, 'forbidden', 'Library access is required.');
    if (error.code === '23505') throw new ApiError(409, 'conflict', 'That stream already exists.');
    throw new ApiError(503, 'catalog_unavailable', 'The document catalog is unavailable.');
}

const router = Router();
router.use(authenticate, (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});
router.get('/libraries', asyncHandler(async (req, res) => {
    res.json({ libraries: await rpc(req, 'rag_list_libraries') });
}));
router.post('/libraries', asyncHandler(async (req, res) => {
    const input = parse(libraryInput, req.body);
    res.status(201).json({ id: await rpc(req, 'rag_create_library', { library_name: input.name }) });
}));
router.get('/libraries/:libraryId/streams', asyncHandler(async (req, res) => {
    const libraryId = parse(z.uuid(), req.params.libraryId);
    res.json({ streams: await rpc(req, 'rag_list_streams', { target_library: libraryId }) });
}));
router.post('/libraries/:libraryId/streams', asyncHandler(async (req, res) => {
    const libraryId = parse(z.uuid(), req.params.libraryId);
    const input = parse(streamInput, req.body);
    const id = await rpc(req, 'rag_create_stream', {
        target_library: libraryId, stream_slug: input.slug, stream_name: input.name,
    });
    res.status(201).json({ id });
}));

module.exports = router;
