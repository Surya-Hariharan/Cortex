# PostgreSQL schema

Run `npm run migrate` from `backend/` against Supabase PostgreSQL. The runner applies files in filename order, records them in `schema_migrations`, and commits each migration in a transaction.

| Migration | Data |
| --- | --- |
| [001](../src/db/migrations/001_users.sql) | Profiles, devices, preferences, and subscriptions tied to Supabase users |
| [002](../src/db/migrations/002_auth_tokens.sql) | Compatibility migration for Supabase Auth |
| [003](../src/db/migrations/003_sync.sql) | Current ciphertext, replaced versions, and device sync metadata |
| [004](../src/db/migrations/004_collaboration.sql) | Friends, workspaces, organizations, role grants and invitations |
| [005](../src/db/migrations/005_notifications.sql) | Notifications and push token records |
| [006](../src/db/migrations/006_backup.sql) | Backup cursors, counts, and restore status |
| [007](../src/db/migrations/007_activity_logs.sql) | Account and sync audit events |

Sync rows are unique by account, resource type, and resource ID. The server can see timestamps, versions, and deletion status. The desktop encrypts content before sending it. The backend must enforce authorization independently of database foreign keys. Review the [audit](SECURITY.md) before granting direct Supabase client access.
