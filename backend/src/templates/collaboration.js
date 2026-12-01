const { renderLayout } = require('./layout');

function workspaceInvitation({ workspaceName, inviteLink, inviterName }) {
    const from = inviterName || 'Someone';
    const subject = `You've been invited to "${workspaceName}" on Cortex`;
    const text = `${from} invited you to the "${workspaceName}" notebook on Cortex. Open the invite: ${inviteLink}`;
    const html = renderLayout({
        title: subject,
        bodyHtml: `<p>${from} invited you to collaborate on <strong>${workspaceName}</strong>.</p>
            <p><a href="${inviteLink}" style="color:#2563eb;">Open the invitation</a></p>`,
    });
    return { subject, html, text };
}

module.exports = { workspaceInvitation };
