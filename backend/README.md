# Cortex backend

The optional Express API provides cloud authentication, encrypted sync, backup metadata, collaboration, and notifications. It runs independently of the desktop app.

## Setup

Use Node.js 22 or later. From this directory, copy `.env.example` to `.env`. Supply the Supabase project URL, anon key, service role key, legacy JWT secret, and PostgreSQL URL for cloud features.

```sh
npm ci
npm run migrate
npm start
```

`GET /health` checks the Express process without using the database. For remote clients, use HTTPS. Use MailerLite in deployments where you need email delivery. The development console provider may write one-time credentials to logs.

## Reference

- [API](docs/API.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database](docs/DATABASE.md)
- [Security and audit](docs/SECURITY.md)
- [Verification](docs/TESTING.md)
