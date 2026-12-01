const { z } = require('zod');

// Ciphertext/nonce travel as base64 over the wire — the server never
// decodes them into anything but opaque bytes.
const blobSchema = z.object({
    resourceType: z.string().min(1),
    resourceId: z.string().min(1),
    ciphertext: z.string().min(1), // base64
    nonce: z.string().min(1), // base64
    baseVersion: z.number().int().min(0),
    deleted: z.boolean().optional().default(false),
});

const pushSchema = z.object({
    deviceId: z.string().uuid(),
    blobs: z.array(blobSchema).min(1).max(200),
});

const pullQuerySchema = z.object({
    since: z.string().optional(),
    limit: z.coerce.number().int().min(1).max(1000).optional(),
    deviceId: z.string().uuid().optional(),
});

module.exports = { blobSchema, pushSchema, pullQuerySchema };
