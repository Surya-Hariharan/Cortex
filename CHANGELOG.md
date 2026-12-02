# Changelog

This file tracks user-facing changes and changes to setup or deployment.

[Desktop](#desktop) · [Project and tooling](#project-and-tooling) · [Reliability and security](#reliability-and-security)

## Unreleased

### Desktop

- Redesigned sign-in and account creation with inline validation, password visibility controls, and animated transitions.
- Refreshed the Knowledge and project composers with a shared prompt bar. Press <kbd>Enter</kbd> to submit or <kbd>Shift</kbd> + <kbd>Enter</kbd> for a newline.
- Made the academic stream selector more compact and scrollable on short windows.

### Project and tooling

- Split the desktop frontend and cloud backend into independent packages with separate CI jobs.
- Updated dependencies identified by the npm security audit.
- Refreshed all project guides with linked workflows, expandable setup steps, and verification checklists.

### Reliability and security

- Preserve concurrent sync edits as conflict copies, including edits that arrive while a push is in flight.
- Check organization membership privileges and bind invitation responses to the intended confirmed account.
- Allow offline PDF import, terminate PDF chunking, and limit file size.
- Open the desktop window before optional model initialization and start LAN discovery through the consent setting.
- Preserve an unreadable encryption key for recovery.

<details>
<summary>Check current feature limits and open security findings</summary>

See [feature status](README.md#feature-status) for desktop and cloud limitations and the [security review](backend/docs/SECURITY.md) for open findings.

</details>
