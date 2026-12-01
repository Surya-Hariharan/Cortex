const { z } = require('zod');

const deviceSchema = z.object({
    fingerprint: z.string().min(1),
    name: z.string().min(1).default('Unknown device'),
    platform: z.string().optional(),
    publicKey: z.string().optional(),
});

const registerSchema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    full_name: z.string().min(1),
    device: deviceSchema,
});

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
    device: deviceSchema,
});

const refreshSchema = z.object({
    refreshToken: z.string().min(1),
    // Optional — if the caller knows which device it's refreshing on, we use
    // it to keep devices.last_seen_at fresh. Supabase's refresh flow itself
    // doesn't carry a device id.
    deviceId: z.string().uuid().optional(),
});

const forgotPasswordSchema = z.object({
    email: z.string().email(),
});

const resetPasswordSchema = z.object({
    // Supabase's verifyOtp is scoped by email, unlike the old design where
    // the reset token alone (hashed, looked up in our own DB) was enough.
    email: z.string().email(),
    token: z.string().min(1),
    new_password: z.string().min(8),
});

const verifyEmailConfirmSchema = z.object({
    token: z.string().min(1),
});

// Uploads this device's RSA-OAEP-wrapped copy of the user's cloud content
// key (wrapped client-side — see frontend/src/main/services/cloud/contentKey.js).
// The server stores it opaquely and can never unwrap it.
const setDeviceKeySchema = z.object({
    wrappedUserKey: z.string().min(1),
});

module.exports = {
    deviceSchema,
    registerSchema,
    loginSchema,
    refreshSchema,
    forgotPasswordSchema,
    resetPasswordSchema,
    verifyEmailConfirmSchema,
    setDeviceKeySchema,
};
