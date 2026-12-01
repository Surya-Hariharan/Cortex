const { query } = require('../db/pool');

async function insert(userId, action, { resourceType, resourceId, metadata }) {
    await query(
        `INSERT INTO activity_logs (user_id, action, resource_type, resource_id, metadata)
         VALUES ($1, $2, $3, $4, $5)`,
        [userId, action, resourceType, resourceId, JSON.stringify(metadata)]
    );
}

async function listForUser(userId, limit) {
    const { rows } = await query(
        'SELECT * FROM activity_logs WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
        [userId, limit]
    );
    return rows;
}

module.exports = { insert, listForUser };
