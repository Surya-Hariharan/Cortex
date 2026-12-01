const { z } = require('zod');

const registerPushTokenSchema = z.object({
    deviceId: z.string().uuid(),
    platform: z.enum(['windows', 'macos', 'linux']),
    token: z.string().min(1),
});

module.exports = { registerPushTokenSchema };
