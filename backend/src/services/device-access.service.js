const devices = require('../repositories/devices.repository');
const { ApiError } = require('../middleware/error-handler');

async function requireActiveDevice(userId, deviceId) {
    if (!deviceId) return;
    const device = await devices.findById(deviceId);
    if (!device || device.user_id !== userId || device.revoked_at) {
        throw new ApiError(403, 'forbidden', 'Active device required.');
    }
}

module.exports = { requireActiveDevice };
