const config = require('../../config');
const logger = require('../../utils/logger');

const MAILERLITE_TRANSACTIONAL_URL = 'https://connect.mailerlite.com/api/emails';
const MAX_ATTEMPTS = 3;

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// Best-effort: after MAX_ATTEMPTS failures this logs and returns rather than
// throwing, so a MailerLite outage never fails the caller's primary action
// (e.g. account registration must succeed even if the welcome email can't
// be delivered right now).
async function send({ to, subject, html, text }) {
    if (!config.mailerlite.apiKey) {
        logger.warn('[email:mailerlite] API key missing. Delivery skipped.');
        return;
    }

    const body = {
        from: { email: config.mailerlite.fromEmail, name: config.mailerlite.fromName },
        to: [{ email: to }],
        subject,
        html,
        text,
    };

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
            const res = await fetch(MAILERLITE_TRANSACTIONAL_URL, {
                method: 'POST',
                redirect: 'error',
                signal: AbortSignal.timeout(5_000),
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    Authorization: `Bearer ${config.mailerlite.apiKey}`,
                },
                body: JSON.stringify(body),
            });
            if (res.body) void res.body.cancel().catch(() => {});
            if (res.ok) {
                logger.info('[email:mailerlite] Delivery accepted.');
                return;
            }
            logger.warn(`[email:mailerlite] Delivery returned HTTP ${res.status}.`);
        } catch {
            logger.warn('[email:mailerlite] Delivery request failed.');
        }
        if (attempt === MAX_ATTEMPTS) {
            logger.error(`[email:mailerlite] Delivery failed after ${MAX_ATTEMPTS} attempts.`);
            return;
        }
        await sleep(2 ** attempt * 250);
    }
}

module.exports = { send };
