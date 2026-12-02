# Cortex

**A local-first study workspace for your notes, projects, and PDFs.**

Write lecture notes, organize your work by project, and find the right page in a PDF without an internet connection. The desktop app runs without a server. Connect an optional cloud account when you want to sync supported notes and workspace pages.

[![CI status](https://github.com/Surya-Hariharan/Cortex/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Surya-Hariharan/Cortex/actions/workflows/ci.yml)

[Run Cortex](#quick-start) · [Try it with a lecture PDF](#try-the-desktop-app) · [Connect cloud sync](#connect-cloud-sync) · [Explore the code](#documentation)

## What you can do with Cortex

| If you want to… | Use Cortex to… |
| --- | --- |
| Keep a lecture and your notes together | Write rich-text notes in **Workspace** and keep related PDFs in a named project. |
| Find a passage later | Search the text of imported PDFs by keyword and see which file and page each match came from. |
| Work with a patchy connection | Open saved pages, import PDFs, and search indexed text on your device. |
| Tidy up your reading list | Filter for **Indexed** or **Needs review**, switch between grid and list views, and reindex, export, or delete PDFs. |

## Quick start

Run the desktop app from source. Install Node.js 22.12 or later, Python, and a C/C++ build toolchain for the native SQLite dependency. Run these commands from the repository root.

```sh
npm run setup:frontend
npm --prefix frontend start
```

Create a local account when Cortex opens. [Desktop development and troubleshooting](frontend/README.md)

## Try the desktop app

1. Open **Workspace**, create a page, and write a few lines of lecture notes.
2. Open **Search → My Library** and import a text-based PDF up to **25 MiB**.
3. Select the **Search** tab next to **My Library** and enter a distinctive word from the PDF. Check the filename and page number in the matching excerpt.
4. Create a project from the sidebar, import a PDF under **Files**, and try the project's **Search** tab. Restart Cortex to reopen your saved pages and projects.

<details>
<summary>Try an image-only scan</summary>

Cortex can keep the original PDF and flag pages with no extractable text for review. Run OCR separately to add a text layer, then import the resulting PDF to make that text searchable.

</details>

## Connect cloud sync

1. [Configure and start the Cortex backend](backend/README.md#local-setup).
2. Copy the [desktop environment template](.env.example) to `.env` in the repository root and set `CORTEX_CLOUD_API_URL`. Use HTTPS for a remote server.
3. Restart Cortex and open **Settings → Cloud & Sync** to connect a cloud account. Desktop sign-in uses a separate local account.

Cortex encrypts supported notes and workspace pages before uploading them. PDF import and indexing stay on the desktop. Automatic content-key transfer to a second device and full historical restore are still incomplete. [Sync and backup details](backend/docs/ARCHITECTURE.md#sync-and-backups)

## Feature status

| Area | Available today | Still ahead |
| --- | --- | --- |
| Documents | Text extraction from PDFs, keyword search, and project-scoped retrieval | Built-in OCR, Word imports, and agent-generated answers |
| Accounts and sync | Local accounts, local password changes, and optional cloud account and sync APIs | Local password recovery, automatic key transfer, and full historical restore |
| Sharing | Opt-in LAN peer discovery | Authenticated peer transfer, Bluetooth pairing, and desktop campus sharing |

## Documentation

| I want to… | Start here |
| --- | --- |
| Develop the desktop app | [Frontend guide](frontend/README.md) |
| Run the cloud service or call its API | [Backend guide](backend/README.md) · [API reference](backend/docs/API.md) |
| Trace a PDF or cloud request through the app | [Desktop PDF workflow](frontend/README.md#try-the-pdf-workflow) · [Backend architecture](backend/docs/ARCHITECTURE.md) |
| Contribute or verify a change | [Contributing](CONTRIBUTING.md) · [Verification guide](backend/docs/TESTING.md) |
| See releases or report a security issue | [Changelog](CHANGELOG.md) · [Security policy](SECURITY.md) |

Cortex is available under the [MIT license](LICENSE).
