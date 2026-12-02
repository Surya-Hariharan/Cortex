# Cloud API reference

[Make a request](#make-a-request) · [Accounts](#accounts) · [Sync and backup](#sync-and-backup) · [Collaboration and notifications](#collaboration-and-notifications) · [Desktop API mappings](#desktop-api-mappings)

## Make a request

Application routes use the `/api/v1` prefix and JSON. Routes below require `Authorization: Bearer <access token>` with a Supabase access token unless marked public. `GET /health` is public and uses the server root.

<details>
<summary>Check liveness and read the current profile</summary>

Run these examples against the default local port. Set the shell variable `CORTEX_ACCESS_TOKEN` to the access token from a successful cloud sign-in before calling the profile route.

```sh
curl http://localhost:4000/health
curl -H "Authorization: Bearer ${CORTEX_ACCESS_TOKEN}" http://localhost:4000/api/v1/users/me
```

Application errors typically use `{ error, detail }`. The general rate limiter can also return a plain-text response. Check the HTTP status before parsing the body.

</details>

## Accounts

| Method and route | Input or behavior |
| --- | --- |
| `POST /auth/register` | Public. `{ email, password, full_name, device }`. Returns 202 and `{ verificationPending: true }` when Supabase requires email confirmation. Returns 201 with the session when sign-up completes immediately. |
| `POST /auth/login` | Public. `{ email, password, device }`. Returns the user, device and session tokens. |
| `POST /auth/refresh` | Public. `{ refreshToken, deviceId? }`. Returns rotated tokens. |
| `POST /auth/logout` and `POST /auth/logout-all` | Sign out one or all cloud sessions. |
| `POST /auth/verify-email/request` | Request an email code. |
| `POST /auth/verify-email/confirm` | Confirm with `{ token }`. |
| `POST /auth/password/forgot` | Public. `{ email }`. Returns an acknowledgement regardless of account existence. |
| `POST /auth/password/reset` | Public. `{ email, token, new_password }`. |
| `GET /auth/devices` | List account devices. |
| `DELETE /auth/devices/:deviceId` | Mark the device revoked. |
| `PUT /auth/devices/:deviceId/key` | Store `{ wrappedUserKey }` opaquely. |
| `DELETE /auth/account` | Delete the authenticated cloud account. |
| `GET` and `PATCH /users/me` | Read identity and profile, or update `full_name`, `display_name` and `avatar_url`. |
| `GET` and `PUT /users/me/preferences` | Read or replace `{ preferences }`. |
| `GET /users/me/subscription` | Read plan and status. |

A device contains `fingerprint` and `name`, with optional `platform` and `publicKey`. Desktop local sign-in uses a separate identity path.

## Sync and backup

| Method and route | Input or behavior |
| --- | --- |
| `POST /sync/push` | `{ deviceId, blobs }` with 1 to 200 blobs. Each blob includes `resourceType`, `resourceId`, base64 `ciphertext` and `nonce`, `baseVersion`, and optional `deleted`. Returns HTTP 207 with `accepted` and `conflicts`. |
| `GET /sync/pull` | Optional `since` ISO timestamp, `limit` from 1 to 1,000, and `deviceId`. Returns `{ blobs, cursor, hasMore }`. |
| `GET /sync/resource/:type/:id/versions` | Get account-scoped replaced versions. |
| `GET /sync/status` | List account sync metadata. |
| `POST /backups` | Create a backup marker with optional `deviceId`, `kind` and `label`. |
| `GET /backups` | List backup markers. |
| `POST /backups/:backupId/restore` | Returns `{ backup, blobs }`. See [restore limits](ARCHITECTURE.md#sync-and-backups). |

## Collaboration and notifications

| Method and route | Input or authorization |
| --- | --- |
| `GET` and `POST /friends/requests` | List incoming requests or submit `{ addresseeEmail }`. |
| `POST /friends/requests/:id/respond` | Respond with `{ accept }`. |
| `GET /friends` | List accepted friends. |
| `GET` and `POST /workspaces` | List accessible workspaces or create one using `{ name, kind?, organizationId? }`. Organization-linked creation requires membership. |
| `GET`, `PATCH` and `DELETE /workspaces/:id` | Viewer for reads. Owner for updates and deletes. |
| `GET /workspaces/:id/members` | Viewer or higher. |
| `PATCH` and `DELETE /workspaces/:id/members/:userId` | Owner. PATCH accepts `{ role }`. |
| `GET` and `POST /workspaces/:id/invitations` | Editor or higher. POST accepts `{ inviteeEmail, role? }`. |
| `POST /invitations/:token/accept` and `POST /invitations/:token/decline` | Intended account with a confirmed email and a pending, unexpired invitation. Accept optionally accepts `wrappedContentKey`. |
| `POST /organizations` | `{ name }`. Creator becomes an admin. |
| `POST /organizations/:id/members` and `DELETE /organizations/:id/members/:userId` | Organization administrator. POST accepts `{ userId, role? }`. |
| `GET /notifications` | Optional `unread=true` filter. |
| `PATCH /notifications/:id/read` and `PATCH /notifications/read-all` | Mark one or all notifications read. |
| `POST /notifications/push-tokens` and `DELETE /notifications/push-tokens/:id` | Register with `{ deviceId, platform, token }` or delete a token. |

## Desktop API mappings

| Desktop action | Electron API | Storage or HTTP API |
| --- | --- | --- |
| Change a local password | `authChangePassword` | Verifies the current password and updates the signed-in account's bcrypt hash. |
| List or mark cloud notifications read | `cloudNotificationsList`, `cloudNotificationsMarkRead` | `GET /api/v1/notifications` and `PATCH /api/v1/notifications/:id/read`. |
| Create, list, rename, or delete a project | `createLocalProject`, `listLocalProjects`, `renameLocalProject`, `deleteLocalProject` | Account-scoped SQLite projects. Deleting a project also deletes its imported PDFs after confirmation. |
| Search personal or project PDFs | `search` | SQLite keyword index with keyed term hashes scoped to the account and stream or project. Results include PDF page numbers. |
| Import, list, export, reindex, or delete PDFs | `uploadPdf`, `listLocalPdfs`, `saveOriginalPdf`, `reindexLocalPdf`, `deleteLocalPdf` | SQLite stores one encrypted original per account and PDF checksum. Each link keeps its own title, page chunks, and review status. Reindexing replaces the link's chunks and index entries atomically. |
| List or create a cloud library | `cloudRagListLibraries`, `cloudRagCreateLibrary` | `GET` and `POST /api/v1/rag/libraries` under the user's Supabase JWT. |
| List or create a cloud stream | `cloudRagListStreams`, `cloudRagCreateStream` | `GET` and `POST /api/v1/rag/libraries/:libraryId/streams` under the user's Supabase JWT. |
| Refresh PDF and engine status | `listLocalPdfs`, `getPerfStats` | SQLite and the desktop embedding engine. |

The cloud catalog manages library and stream metadata. Cloud PDF indexing, generated answers, public campus sharing, and peer document transfer require additional services. Navigation, display filters, and window controls run on the desktop.

See the [security model](SECURITY.md) and [database reference](DATABASE.md).
