# Backend architecture

[Request flow](#request-flow) · [Identity and authorization](#identity-and-authorization) · [Sync and backups](#sync-and-backups) · [Collaboration](#collaboration)

## Request flow

Application endpoints use `/api/v1`. The separate `/health` endpoint reports process liveness.

```mermaid
flowchart LR
  Client["Desktop cloud client"] --> Route["Routes and middleware"]
  Route --> Controller["Controllers"]
  Controller --> Service["Services"]
  Service --> Repo["Repositories"]
  Repo --> DB["PostgreSQL"]
  Service --> Auth["Supabase Auth"]
```

Routes attach authentication, validation, and role checks where required. Controllers handle HTTP input and responses. Services enforce business rules and coordinate operations. Repositories own database queries.

## Identity and authorization

Supabase issues access and refresh tokens. The API requires an HS256 access token with an authenticated audience and expiration, and checks the project issuer when configured. The API database connection can bypass row-level security, so services and repositories must scope resource access to the authenticated account.

## Sync and backups

| Operation | Current behavior |
| --- | --- |
| Push | The client submits ciphertext and a base version. PostgreSQL retains current and replaced versions. |
| Pull | The client fetches account-scoped changes and decrypts them locally. The desktop preserves divergent edits as conflict copies. |
| Device enrollment | A device needs the account's content key. Automatic transfer to a second device remains incomplete. |
| Backup | The server records a sync cursor and counts. Restore returns current rows at or before the cursor. Historical reconstruction is pending. |

## Collaboration

The API stores friends, organizations, workspace roles, and invitations. An invitation is consumed transactionally for the intended confirmed account. The desktop's shared-content key exchange remains incomplete.

[Cloud API](API.md) · [Database reference](DATABASE.md) · [Security review](SECURITY.md)
