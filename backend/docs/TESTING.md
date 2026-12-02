# Verification guide

[Automated checks](#automated-checks) · [Desktop smoke test](#desktop-smoke-test) · [Hosted checks](#hosted-checks)

## Automated checks

Run these commands from the repository root after [desktop setup](../../README.md#quick-start) and `npm run setup:backend`.

```sh
npm test
npm run build
npm --prefix frontend audit --audit-level=high
npm --prefix backend audit --audit-level=high
```

| Suite | Exercises |
| --- | --- |
| Desktop | Electron's Node runtime, PDF chunking, local key handling, embedding fallback, and sync conflicts against a simulated connection |
| Backend | Health and authentication responses, authorization rules, nested preferences, and sync repository conflict handling |

## Desktop smoke test

Use a dedicated empty Electron user-data directory. Keep the cloud backend and local model files unavailable for the cold-start checks.

- [ ] Launch the desktop app. Confirm it opens, creates its key and database, and can sign in locally.
- [ ] Create a workspace page. Restart Cortex and confirm the edits persist.
- [ ] Import a multi-page, text-based PDF while offline. Confirm the import completes.
- [ ] Confirm LAN discovery stays idle before consent and starts after it is enabled.
- [ ] Open **Search** in the sidebar. Confirm <kbd>Enter</kbd> submits and <kbd>Shift</kbd> + <kbd>Enter</kbd> inserts a newline. The renderer search and chat adapters are placeholders.
- [ ] Open a project and check its prompt and file-picker controls. Project state is session-only.

## Hosted checks

<details>
<summary>Check a disposable cloud deployment</summary>

- [ ] Run the migrations and start Express. Request `GET /health`, then check Supabase connectivity separately.
- [ ] Verify registration, email confirmation, password reset, and token refresh with a test cloud account.
- [ ] Check workspace role restrictions and confirm that an invitation can only be consumed once by its intended confirmed account.
- [ ] Verify note and page sync between devices with a shared content key.
- [ ] Check a backup restore against its documented cursor behavior. [Sync and backup limits](ARCHITECTURE.md#sync-and-backups)

</details>
