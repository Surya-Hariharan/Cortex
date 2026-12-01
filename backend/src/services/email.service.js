const config = require('../config');
const logger = require('../utils/logger');
const mailerliteProvider = require('./providers/mailerlite.provider');
const accountTemplates = require('../templates/account');
const collaborationTemplates = require('../templates/collaboration');

// Provider interface: send({to, subject, html, text}) -> Promise<void>.
// Every provider is expected to be best-effort — log and return on failure,
// never throw — so a flaky email provider never fails the action that
// triggered the email (registration, invites, etc). mailerlite.provider.js
// already follows this; the console provider trivially can't fail.
const providers = {
    console: {
        async send({ to, subject, text }) {
            const message = `[email:console] to=${to} subject="${subject}"`;
            logger.info(config.env === 'development' ? `${message}\n${text}` : message);
        },
    },
    mailerlite: mailerliteProvider,
};

function getProvider() {
    const provider = providers[config.emailProvider];
    if (!provider) {
        logger.warn(`[email] Unknown EMAIL_PROVIDER "${config.emailProvider}", falling back to console.`);
        return providers.console;
    }
    return provider;
}

async function send(to, { subject, html, text }) {
    await getProvider().send({ to, subject, html, text });
}

// ── Account ──────────────────────────────────────────────────────────────

async function sendVerificationEmail(to, otp) {
    await send(to, accountTemplates.verifyEmail({ otp }));
}

async function sendWelcomeEmail(to, { fullName } = {}) {
    await send(to, accountTemplates.welcome({ fullName }));
}

async function sendPasswordResetEmail(to, otp) {
    await send(to, accountTemplates.passwordReset({ otp }));
}

async function sendLoginNotificationEmail(to, { deviceName }) {
    await send(to, accountTemplates.loginNotification({ deviceName }));
}

async function sendNewDeviceAlertEmail(to, { deviceName }) {
    await send(to, accountTemplates.newDeviceAlert({ deviceName }));
}

async function sendAccountDeletionConfirmationEmail(to) {
    await send(to, accountTemplates.accountDeletionConfirmation());
}

// ── Collaboration ────────────────────────────────────────────────────────

async function sendWorkspaceInvitationEmail(to, workspaceName, inviteLink, inviterName) {
    await send(to, collaborationTemplates.workspaceInvitation({ workspaceName, inviteLink, inviterName }));
}

module.exports = {
    sendVerificationEmail,
    sendWelcomeEmail,
    sendPasswordResetEmail,
    sendLoginNotificationEmail,
    sendNewDeviceAlertEmail,
    sendAccountDeletionConfirmationEmail,
    sendWorkspaceInvitationEmail,
};
