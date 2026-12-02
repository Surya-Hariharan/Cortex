# Cortex Cloud

**Add cloud accounts and sync to the Cortex desktop workspace.** This optional Express API uses Supabase for identity and PostgreSQL for application data. It handles sign-in, encrypted note and page sync, and a catalog for libraries and streams.

[Start the API](#local-setup) · [Check readiness](#check-the-service) · [Choose a service](#service-entry-points) · [Explore the API](#reference)

## Local setup

Use Node.js 22.12 or later. From this directory, copy the [environment template](.env.example) to `.env`. Use a Supabase project you control for local development.

| Set this | To enable |
| --- | --- |
| `SUPABASE_URL` and `SUPABASE_ANON_KEY` | Supabase Auth and user-scoped catalog requests |
| `DATABASE_URL` | PostgreSQL migrations, compatibility API queries, and database readiness |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side account administration |
| `SUPABASE_JWT_SECRET` | Optional local verification of legacy HS256 tokens |
| `PORT` and `CORS_ORIGINS` | A custom API port and browser origin allowlist |

```sh
npm ci
npm run migrate
npm start
```

[Connect Cortex to your API](../README.md#connect-cloud-sync)

<details>
<summary>Configure email delivery and remote access</summary>

The default console provider records delivery status without sending email. Configure `EMAIL_PROVIDER=mailerlite` with a verified sender for app-managed email, and configure email delivery in Supabase for its authentication flows. Use HTTPS for remote access and keep server credentials in the backend environment. [Verify cloud and email flows](docs/TESTING.md)

</details>

## Check the service

Run these from a second terminal. Adjust the port if you set `PORT`.

```sh
curl http://localhost:4000/health
curl http://localhost:4000/ready
```

| Check | What it tells you |
| --- | --- |
| `/health` returns **200** with status `ok` | Express is running. |
| `/ready` returns **200** | The configured datastore answered the readiness check. |
| `/ready` returns **503** | The process is up and the datastore check failed. Check credentials, connectivity, and the catalog migration where applicable. |

## Service entry points

| Process | Run from `backend/` | Default port | Use it for |
| --- | --- | --- | --- |
| Compatibility API | `npm start` | 4000 | Connecting the desktop to the full API |
| Identity | `npm run start:auth` | 4001 | Running `/api/v1/auth` independently |
| Catalog | `npm run start:catalog` | 4002 | Running `/api/v1/rag` library and stream metadata routes independently |

Set `IDENTITY_PORT` or `CATALOG_PORT` to override the standalone ports. Catalog uses the caller's JWT with Supabase row-level security and checks its schema through the Supabase Data API. Apply the migrations through the [database guide](docs/DATABASE.md) before running it.

<details>
<summary>See what the cloud handles today</summary>

The sync API receives encrypted notes and pages from the desktop. The catalog stores library and stream metadata. PDF files and their keyword index live on the desktop. Hosted document ingestion, OCR, and agent-generated answers are described in the [document RAG design](docs/ARCHITECTURE.md#document-rag-design).

</details>

## Reference

| I want to… | Start here |
| --- | --- |
| Call an endpoint | [API reference](docs/API.md) |
| Follow a request through the service | [Architecture](docs/ARCHITECTURE.md) |
| Apply migrations or find a table | [Database reference](docs/DATABASE.md) |
| Review data handling | [Security review](docs/SECURITY.md) |
| Run tests and integration checks | [Verification guide](docs/TESTING.md) |

[Return to Cortex](../README.md)
