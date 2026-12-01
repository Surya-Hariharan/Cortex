# Security review

Reviewed December 1, 2026. Findings come from source inspection, local checks, and the npm advisory feed. Live Supabase role policies and multi-device synchronization still require deployment verification.

The post-update dependency audit found zero high or critical advisories in either package. Four frontend findings remain at low or moderate severity and two backend findings remain at moderate severity. The initial backend report included the [proxy-addr advisory](https://github.com/advisories/GHSA-jqcg-44mw-7w3h) and the [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5).

## Fixed in the workspace

| Finding | Change |
| --- | --- |
| High · Organization membership changes lacked administrator checks. | Enforce the admin role and require organization membership when creating a linked workspace. |
| High · Invitation responses were not bound to the intended account or consumed atomically. | Require a matching confirmed email and consume the invitation inside the membership transaction. |
| High · API operations could attribute changes to another user's device ID. | Require an active device owned by the account for sync, backup creation, and push token registration when those calls carry a device ID. Scope refresh bookkeeping to the authenticated account. |
| High · PDF chunking could hang Electron main. | Stop at the end of the input, validate chunk settings, cap the file size, and write the batch transactionally. |
| High · A malformed device key file could be replaced and strand encrypted local data. | Fail protected storage initialization while retaining the file for recovery. |
| Startup · Optional models delayed the renderer, and LAN discovery could start before consent. | Open the window first and start discovery through the consent path. |
| Dependencies · The initial audit reported high and critical findings. | Apply compatible updates and upgrade affected runtime dependencies. |

## Remaining findings

| Priority | Finding and impact | Evidence |
| --- | --- | --- |
| High | Local cloud key and sync state are shared across sign-ins on the same OS profile. Account switching can send data to the wrong account or make it unreadable. Scope keys, pending writes, and cursors to the verified cloud account. | [Content key](../../frontend/src/main/services/cloud/contentKey.js), [sync engine](../../frontend/src/main/services/cloud/syncEngine.js) |
| High | Collaboration RLS has self-referencing policies and broad write predicates. Direct Supabase access depends on grants. Verify access with actual database roles. | [Collaboration migration](../src/db/migrations/004_collaboration.sql) |
| High | Device revocation updates device metadata. The general bearer middleware accepts valid access tokens until expiry, including for account operations that do not take a device ID. | [Device repository](../src/repositories/devices.repository.js), [bearer middleware](../src/middleware/authenticate.js) |
| High | Current backups omit rows changed after the backup cursor. Automatic content-key transfer to the next device is incomplete, limiting recovery after device loss. | [Sync repository](../src/repositories/sync.repository.js), [enrollment](../../frontend/src/main/services/cloud/syncEngine.js) |
| Medium | Timestamp-only sync pagination can skip records near page boundaries. Use a stable timestamp and unique tie-breaker. | [Sync repository](../src/repositories/sync.repository.js) |
| Medium | Local profiles share the OS user data and device key. PDF parsing runs in Electron main, and the file-size cap does not bound decoded content. | [Electron main](../../frontend/src/main/index.js) |
| Medium | Development email logging can expose one-time codes and invite links to log readers. | [Email service](../src/services/email.service.js) |

The Electron renderer uses sandboxing and context isolation. Main blocks renderer-initiated navigation, new windows, and session permission requests. Cloud payloads are encrypted on the device. Use HTTPS for remote access, protect server secrets and user data, and follow the [reporting policy](../../SECURITY.md).

Electron imports only its supported settings from the root dotenv file. PostgreSQL, Supabase service role, JWT, and MailerLite credentials belong in `backend/.env` or the backend deployment's secret store.
