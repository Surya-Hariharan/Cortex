const { z } = require('zod');

const createBackupSchema = z.object({
    deviceId: z.string().uuid().optional(),
    kind: z.enum(['manual', 'automatic']).optional().default('manual'),
    label: z.string().min(1).max(200).optional(),
});

module.exports = { createBackupSchema };
