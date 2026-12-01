# Cloud API reference

Application routes use `/api/v1` and JSON. `GET /health` is outside that prefix and checks process liveness. Routes below require a Supabase bearer access token unless marked public. API errors use `{ error, detail }`.

## Accounts

| Method and route | Input or behavior |
| --- | --- |
| `POST /auth/register` | Public. `{ email, password, full_name, device }`. Creates a cloud account and requests verification. |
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

A device contains `fingerprint` and `name`, with optional `platform` and `publicKey`.

## Sync and backup

| Method and route | Input or behavior |
| --- | --- |
| `POST /sync/push` | `{ deviceId, blobs }`. Each blob includes `resourceType`, `resourceId`, `ciphertext`, `nonce`, `baseVersion` and optional `deleted`. Returns HTTP 207 with `accepted` and `conflicts`. |
| `GET /sync/pull` | Optional `since` ISO timestamp, `limit` and `deviceId`. Returns `{ blobs, cursor, hasMore }`. |
| `GET /sync/resource/:type/:id/versions` | Get account-scoped replaced versions. |
| `GET /sync/status` | List account sync metadata. |
| `POST /backups` | Create a backup marker with optional `deviceId`, `kind` and `label`. |
| `GET /backups` | List backup markers. |
| `POST /backups/:backupId/restore` | Fetch ciphertext covered by the current restore implementation. |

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

See the [security model](SECURITY.md) and [database reference](DATABASE.md).
