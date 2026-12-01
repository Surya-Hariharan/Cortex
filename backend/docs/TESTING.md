# Verification guide

## Local checks

```sh
npm test
npm run build
npm --prefix frontend audit
npm --prefix backend audit
```

Desktop tests use Electron's Node runtime, SQLite, encryption, and a simulated cloud connection. Backend tests cover the health endpoint, private route authentication, and selected service or repository behavior. A live Supabase or MailerLite account is needed to verify hosted integration.

## Cold start checklist

1. Build the renderer. Start with a dedicated, empty Electron user-data directory and with the backend and local models unavailable.
2. Confirm the window opens, a key and database are created, and a workspace page survives a restart.
3. Import a multi-page text PDF. Confirm import completes and persists while offline.
4. Verify LAN discovery stays idle before consent and starts only after it is enabled.
5. Start Express and request `/health`. Test database connectivity and migrations separately against a disposable Supabase project.

## Hosted checks

Verify registration, email confirmation, token refresh, role restrictions, one-time invitation consumption, sync between devices sharing a key, and the [backup restore limit](ARCHITECTURE.md#sync-and-backups).
