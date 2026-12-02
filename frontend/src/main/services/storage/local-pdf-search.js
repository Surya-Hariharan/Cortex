const { createHmac } = require('node:crypto');
const { getMasterKey } = require('./keyStore');

function createPdfTokenHasher(ownerId, stream) {
    // A token shared by two streams or accounts has a different on-disk value.
    const key = createHmac('sha256', getMasterKey())
        .update(JSON.stringify(['cortex-pdf-search-v1', ownerId, stream])).digest();
    return (text) => {
        const tokens = new Set(text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
        return Array.from(tokens, (token) => createHmac('sha256', key).update(token).digest());
    };
}

module.exports = { createPdfTokenHasher };
