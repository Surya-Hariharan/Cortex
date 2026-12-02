const usersRepo = require('../repositories/users.repository');
const devicesRepo = require('../repositories/devices.repository');
const activityLog = require('./activity-log.service');
const emailService = require('./email.service');
// Required as a namespace object (not destructured) so tests can
// vi.spyOn(supabase, 'supabaseAdmin') and have it take effect here - a
// destructured const would capture the original function reference at
// require-time, before any spy is installed (see tests/unit/auth.service.test.js).
const supabase = require('../config/supabase');
const { ApiError } = require('../middleware/error-handler');
const logger = require('../utils/logger');

function publicUser(user, fallbackFullName) {
    return {
        id: user.id,
        email: user.email,
        full_name: user.user_metadata?.full_name || fallbackFullName || null,
        email_verified: !!user.email_confirmed_at,
    };
}

function assertAuthReachable(error) {
    if (supabase.isSupabaseUnavailable(error)) {
        throw new ApiError(503, 'auth_unavailable', 'Cloud authentication is unavailable.');
    }
    if (error?.status === 429) throw new ApiError(429, 'rate_limited', 'Too many attempts. Try again later.');
}

async function register({ email, password, full_name: fullName, device }) {
    const { data, error } = await supabase.supabaseAnon().auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
    });
    assertAuthReachable(error);
    if (error) {
        if (error.code === 'user_already_exists') return { verificationPending: true };
        throw new ApiError(400, 'registration_failed', 'Could not create the cloud account.');
    }
    if (!data?.session) return { verificationPending: true };
    const { user, session } = data;

    const deviceRow = await devicesRepo.upsertDevice({ userId: user.id, ...device });
    await usersRepo.upsertProfile(user.id, { displayName: fullName });
    await activityLog.record(user.id, 'account_created', { resourceType: 'device', resourceId: deviceRow.id });
    await emailService.sendWelcomeEmail(email, { fullName });

    return {
        user: publicUser(user, fullName),
        device: deviceRow,
        accessToken: session.access_token,
        refreshToken: session.refresh_token,
    };
}

async function login({ email, password, device }) {
    const { data, error } = await supabase.supabaseAnon().auth.signInWithPassword({ email, password });
    assertAuthReachable(error);
    if (error?.code === 'email_not_confirmed') {
        throw new ApiError(403, 'email_not_confirmed', 'Confirm your cloud account email before signing in.');
    }
    if (error || !data?.session) throw new ApiError(401, 'invalid_credentials', 'Invalid email or password.');

    const isNewDevice = !(await devicesRepo.findByFingerprint(data.user.id, device.fingerprint));
    const deviceRow = await devicesRepo.upsertDevice({ userId: data.user.id, ...device });
    await usersRepo.ensureProfile(data.user.id, data.user.user_metadata?.full_name);
    await activityLog.record(data.user.id, 'login', { resourceType: 'device', resourceId: deviceRow.id });

    // Best-effort - email.service.js never throws, so a flaky email provider
    // can't fail login.
    await emailService.sendLoginNotificationEmail(data.user.email, { deviceName: deviceRow.name });
    if (isNewDevice) {
        await emailService.sendNewDeviceAlertEmail(data.user.email, { deviceName: deviceRow.name });
    }

    return {
        user: publicUser(data.user),
        device: deviceRow,
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
    };
}

async function refresh({ refreshToken, deviceId }) {
    const { data, error } = await supabase.supabaseAnon().auth.refreshSession({ refresh_token: refreshToken });
    assertAuthReachable(error);
    if (error || !data?.session) throw new ApiError(401, 'invalid_token', 'Refresh token invalid or expired.');

    if (deviceId) await devicesRepo.touchLastSeen(deviceId, data.user.id).catch(() => {});

    return {
        user: publicUser(data.user),
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
    };
}

// Signs out the single session tied to this access token ("log out of this
// device"). See signOutAllDevices for "sign out everywhere."
async function logout(accessToken) {
    try {
        await supabase.supabaseAdmin().auth.admin.signOut(accessToken, 'local');
    } catch (err) {
        logger.warn(`[auth] logout signOut failed: ${err.message}`);
    }
    return { success: true };
}

async function signOutAllDevices(userId, accessToken) {
    try {
        await supabase.supabaseAdmin().auth.admin.signOut(accessToken, 'global');
    } catch (err) {
        logger.warn(`[auth] signOutAllDevices failed: ${err.message}`);
    }
    await devicesRepo.revokeAllForUser(userId);
    await activityLog.record(userId, 'signed_out_all_devices');
    return { success: true };
}

async function requestEmailVerification(userId, email) {
    const { data, error } = await supabase.supabaseAdmin().auth.admin.generateLink({ type: 'signup', email });
    if (error) {
        logger.warn(`[auth] generateLink(signup) failed for ${email}: ${error.message}`);
        return;
    }
    const otp = data?.properties?.email_otp;
    if (otp) await emailService.sendVerificationEmail(email, otp);
}

async function confirmEmailVerification(email, token) {
    const { data, error } = await supabase.supabaseAnon().auth.verifyOtp({ email, token, type: 'signup' });
    if (error || !data?.user) {
        throw new ApiError(400, 'invalid_token', 'This verification code is invalid or has expired.');
    }
    await activityLog.record(data.user.id, 'email_verified');
    return { success: true };
}

// Always returns the same shape regardless of whether the email exists -
// prevents account enumeration via the forgot-password flow.
async function requestPasswordReset(email) {
    const { data, error } = await supabase.supabaseAdmin().auth.admin.generateLink({ type: 'recovery', email });
    if (!error && data?.properties?.email_otp) {
        await emailService.sendPasswordResetEmail(email, data.properties.email_otp);
    } else if (error) {
        logger.warn(`[auth] generateLink(recovery) failed for ${email}: ${error.message}`);
    }
    return { message: 'If that email is registered, a reset code has been sent.' };
}

async function resetPassword({ email, token, new_password: newPassword }) {
    const { data, error } = await supabase.supabaseAnon().auth.verifyOtp({ email, token, type: 'recovery' });
    if (error || !data?.user) {
        throw new ApiError(400, 'invalid_token', 'This reset code is invalid or has expired.');
    }

    const admin = supabase.supabaseAdmin();
    const { error: updateErr } = await admin.auth.admin.updateUserById(data.user.id, { password: newPassword });
    if (updateErr) throw new ApiError(500, 'reset_failed', 'Could not update password.');

    // Revoke every existing session - matches the old behaviour of revoking
    // all device sessions on a successful password reset.
    if (data.session?.access_token) {
        await admin.auth.admin.signOut(data.session.access_token, 'global').catch(() => {});
    }
    await devicesRepo.revokeAllForUser(data.user.id);
    await activityLog.record(data.user.id, 'password_reset');

    return { message: 'Password reset. You can now log in with your new password.' };
}

async function listDevices(userId) {
    return devicesRepo.listForUser(userId);
}

async function revokeDevice(deviceId, userId) {
    await devicesRepo.revoke(deviceId, userId);
    await activityLog.record(userId, 'device_revoked', { resourceType: 'device', resourceId: deviceId });
    return { success: true };
}

async function setDeviceWrappedKey(deviceId, userId, wrappedUserKey) {
    const device = await devicesRepo.setWrappedUserKey(deviceId, userId, wrappedUserKey);
    if (!device) throw new ApiError(404, 'not_found', 'Device not found.');
    return { success: true };
}

async function deleteAccount(userId, email) {
    await emailService.sendAccountDeletionConfirmationEmail(email);
    await activityLog.record(userId, 'account_deleted');
    const { error } = await supabase.supabaseAdmin().auth.admin.deleteUser(userId);
    if (error) throw new ApiError(500, 'deletion_failed', 'Could not delete account.');
    return { success: true };
}

module.exports = {
    register,
    login,
    refresh,
    logout,
    signOutAllDevices,
    requestEmailVerification,
    confirmEmailVerification,
    requestPasswordReset,
    resetPassword,
    listDevices,
    revokeDevice,
    setDeviceWrappedKey,
    deleteAccount,
    publicUser,
};
