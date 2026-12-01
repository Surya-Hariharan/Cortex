const activityLogRepository = require('../repositories/activity-log.repository');
const logger = require('../utils/logger');

// Best-effort audit trail: a logging failure must never break the action
// being logged (e.g. a DB hiccup while recording "login" must not fail the
// login itself), so failures are swallowed here, not propagated.
async function record(userId, action, { resourceType = null, resourceId = null, metadata = {} } = {}) {
    try {
        await activityLogRepository.insert(userId, action, { resourceType, resourceId, metadata });
    } catch (err) {
        logger.warn(`[activityLog] failed to record "${action}" for user ${userId}: ${err.message}`);
    }
}

async function listForUser(userId, { limit = 100 } = {}) {
    return activityLogRepository.listForUser(userId, limit);
}

module.exports = { record, listForUser };
