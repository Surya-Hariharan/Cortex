# Security review

This page records the December 1, 2026 review, which used source inspection, local checks, and the npm advisory feed. Live Supabase role policies and multi-device sync remain deployment verification items.

[Resolved findings](#resolved-findings) · [Open findings](#open-findings) · [Deployment checks](#deployment-checks)

<details>
<summary>Dependency audit snapshot</summary>

The December 1 post-update audit found zero high or critical advisories in either package, four low or moderate findings in the frontend, and two moderate findings in the backend. The initial backend report included the [proxy-addr advisory](https://github.com/advisories/GHSA-jqcg-44mw-7w3h) and the [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). Use the [verification commands](TESTING.md#automated-checks) for a fresh result.

</details>

## Resolved findings

| Finding | Change |
| --- | --- |
| High · Organization membership changes lacked administrator checks. | Enforce the admin role and require organization membership when creating a linked workspace. |
| High · Invitation responses were not bound to the intended account or consumed atomically. | Require a matching confirmed email and consume the invitation inside the membership transaction. |
| High · API operations could attribute changes to another user's device ID. | Require an active device owned by the account for sync, backup creation, and push token registration when those calls carry a device ID. Scope refresh bookkeeping to the authenticated account. |
| High · PDF chunking could hang Electron main. | Stop at the end of the input, validate chunk settings, cap the file size, and write the batch transactionally. |
| High · A malformed device key file could be replaced and strand encrypted local data. | Fail protected storage initialization while retaining the file for recovery. |
| Startup · Optional models delayed the renderer, and LAN discovery could start before consent. | Open the window first and start discovery through the consent path. |
| Dependencies · The initial audit reported high and critical findings. | Apply compatible updates and upgrade affected runtime dependencies. |

## Open findings

| Priority | Finding and impact | Evidence |
| --- | --- | --- |
| High | Local cloud key and sync state are shared across sign-ins on the same OS profile. Account switching can send data to the wrong account or make it unreadable. Scope keys, pending writes, and cursors to the verified cloud account. | [Content key](../../frontend/src/main/services/cloud/contentKey.js), [sync engine](../../frontend/src/main/services/cloud/syncEngine.js) |
| High until migration 010 is applied | Migration 010 removes the recursive collaboration policies and revokes direct client access. Collaboration requests go through the compatibility API's workspace and organization role checks. Apply and verify the migration in each deployed database. | [Access migration](../src/db/migrations/010_restrict_collaboration_access.sql) |
| High | Device revocation updates device metadata. The general bearer middleware accepts valid access tokens until expiry, including for account operations that do not take a device ID. | [Device repository](../src/repositories/devices.repository.js), [bearer middleware](../src/middleware/authenticate.js) |
| High | Current backups omit rows changed after the backup cursor. Automatic content-key transfer to the next device is incomplete, limiting recovery after device loss. | [Sync repository](../src/repositories/sync.repository.js), [enrollment](../../frontend/src/main/services/cloud/syncEngine.js) |
| Medium | Timestamp-only sync pagination can skip records near page boundaries. Use a stable timestamp and unique tie-breaker. | [Sync repository](../src/repositories/sync.repository.js) |
| Medium | Local profiles share the OS user data and device key. PDF parsing runs in Electron main, and the file-size cap does not bound decoded content. | [Electron main](../../frontend/src/main/index.js) |

## Deployment checks

The Electron renderer uses sandboxing and context isolation. Main blocks renderer-initiated navigation, new windows, and session permission requests. Cloud payloads are encrypted on the device.

Desktop IPC validates the calling window, main frame, and bundled page URL. The renderer cannot initiate network connections. When the window is hidden or the system suspends, Cortex stops LAN discovery, pauses automatic sync, and cancels background cloud requests. Cloud requests use HTTPS for remote hosts and reject redirects. LAN announcements support discovery only.

Electron imports only its supported settings from the root dotenv file. PostgreSQL, Supabase service role, JWT, and MailerLite credentials belong in `backend/.env` or the backend deployment's secret store.

- [ ] Serve the remote API over HTTPS and protect user data and server credentials.
- [ ] Verify Supabase grants and row-level policies with the deployed roles.
- [ ] Verify device enrollment and restore behavior before relying on cloud recovery.

[Hosted verification guide](TESTING.md#hosted-checks) · [Private reporting policy](../../SECURITY.md)
