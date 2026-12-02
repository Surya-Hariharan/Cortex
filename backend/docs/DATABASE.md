# PostgreSQL schema

[Apply migrations](#apply-migrations) · [Find a migration](#find-a-migration) · [Data and access](#data-and-access)

## Apply migrations

From `backend/`, run the following command against configured Supabase PostgreSQL.

```sh
npm run migrate
```

The runner applies files in filename order, logs applied files in `schema_migrations`, and commits each migration in a transaction. [Backend setup](../README.md#local-setup)

## Find a migration

| Migration | Data |
| --- | --- |
| [001](../src/db/migrations/001_users.sql) | Profiles, devices, preferences, and subscriptions tied to Supabase users |
| [003](../src/db/migrations/003_sync.sql) | Current ciphertext, replaced versions, and device sync metadata |
| [004](../src/db/migrations/004_collaboration.sql) | Friends, workspaces, organizations, role grants, and invitations |
| [005](../src/db/migrations/005_notifications.sql) | Notifications and push token records |
| [006](../src/db/migrations/006_backup.sql) | Backup cursors, counts, and restore status |
| [007](../src/db/migrations/007_activity_logs.sql) | Account and sync audit events |
| [008](../src/db/migrations/008_rag_catalog.sql) | RAG libraries, memberships, stream constraints, and caller-scoped catalog RPCs |
| [009](../src/db/migrations/009_catalog_readiness.sql) | Boolean catalog schema readiness probe for the standalone service |
| [010](../src/db/migrations/010_restrict_collaboration_access.sql) | Restricts collaboration data to the server path that enforces workspace roles |

Migration number 002 remains reserved. It was a no-op once Supabase Auth took over token storage. On databases that ran it, its existing `schema_migrations` entry remains part of the history. The runner accepts gaps and applies the remaining filenames in order.

Published migration filenames are used as database history keys. Keep their names stable and apply corrections through a new migration.

## Data and access

<details>
<summary>What the server can see</summary>

Sync rows are unique by account, resource type, and resource ID. PostgreSQL stores ciphertext along with timestamps, version numbers, and deletion status. The desktop encrypts the content before upload.

</details>

<details>
<summary>Where authorization is enforced</summary>

The backend enforces account and role checks independently of foreign keys. Direct Supabase client access has a separate grants and row-level security boundary. Check the [open findings](SECURITY.md#open-findings) before granting direct access.

</details>
