# Backend architecture

Application endpoints use `/api/v1`. `/health` reports process liveness. Routes validate inputs, controllers shape responses, services enforce business and authorization rules, and repositories query PostgreSQL.

## Identity and authorization

Supabase issues access and refresh tokens. The API verifies HS256, the authenticated audience, expiry, and the project issuer when configured. Since the API database connection can bypass row-level security, resource-level checks remain necessary.

## Sync and backups

Clients push ciphertext and a base version and pull account-scoped revisions. PostgreSQL retains current and replaced ciphertext. The desktop decrypts locally and saves divergent edits as conflict copies. Device key transfer remains incomplete.

Backups store timestamps and counts. Restore currently returns live rows that fall within the stored timestamp. Full historical reconstruction is pending.

## Collaboration

The backend stores friends, organizations, workspace roles and invitations. An invitation is consumed transactionally for the intended confirmed account. The desktop's shared-content key exchange remains incomplete.

The [API](API.md), [database reference](DATABASE.md), and [security audit](SECURITY.md) give additional implementation details.
