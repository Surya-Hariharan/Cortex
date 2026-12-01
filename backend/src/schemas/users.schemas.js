const { z } = require('zod');

const updateProfileSchema = z.object({
    full_name: z.string().min(1).optional(),
    avatar_url: z.string().url().optional(),
    display_name: z.string().min(1).optional(),
});

const updatePreferencesSchema = z.object({
    preferences: z.record(z.string(), z.unknown()),
});

module.exports = { updateProfileSchema, updatePreferencesSchema };
