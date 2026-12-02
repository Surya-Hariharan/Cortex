# Cortex backend

The optional Express API provides cloud authentication, encrypted sync, backup markers, collaboration, and notifications. The desktop can run independently.

[Local setup](#local-setup) · [Check the service](#check-the-service) · [Reference](#reference)

## Local setup

Use Node.js 22 or later. From this directory, copy [the environment template](.env.example) to `.env`.

| Setting | Purpose |
| --- | --- |
| `SUPABASE_JWT_SECRET` | Legacy HS256 secret used for bearer verification. Required at API startup. |
| `SUPABASE_URL` and `SUPABASE_ANON_KEY` | Identify the project and support sign-in, refresh, and verification. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only credential for account administration. |
| `DATABASE_URL` | Supabase PostgreSQL connection string for migrations and API queries. |
| `PORT` and `CORS_ORIGINS` | Listening port, which defaults to 4000, and optional browser origin allowlist. |

```sh
npm ci
npm run migrate
npm start
```

<details>
<summary>Configure email delivery and remote access</summary>

The default console provider writes development email to logs, which may contain one-time codes or invitation links. For hosted delivery, configure `EMAIL_PROVIDER=mailerlite` and the MailerLite settings in the template. Verify delivery with a test account before depending on it. Use HTTPS for remote API access and keep deployment credentials in the backend secret store.

</details>

## Check the service

Run this in another terminal. Replace the port if you changed `PORT`.

```sh
curl http://localhost:4000/health
```

The response includes `"status": "ok"` when Express is running. Check migrations, Supabase Auth, and email delivery separately using the [verification guide](docs/TESTING.md).

## Reference

| Task | Guide |
| --- | --- |
| Call a route | [Cloud API](docs/API.md) |
| Understand tokens, sync, and collaboration | [Backend architecture](docs/ARCHITECTURE.md) |
| Apply migrations or locate a table | [Database reference](docs/DATABASE.md) |
| Review data handling and deployment risks | [Security review](docs/SECURITY.md) |
| Connect the desktop app | [Cortex quick start](../README.md#quick-start) |
