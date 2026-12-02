<h1 align="center">Cortex</h1>

<p align="center"><strong>Find the page you meant to bookmark.</strong></p>

<p align="center">
  A local-first study workspace for notes, projects, and searchable PDFs.<br>
  Import your lecture slides, find a passage, and keep studying offline.
</p>

<p align="center">
  <a href="#quick-start"><img src="https://img.shields.io/badge/LOCAL--FIRST-5B46E8?style=for-the-badge" alt="Local-first desktop setup"></a>
  <a href="#try-the-desktop-app"><img src="https://img.shields.io/badge/PDF_SEARCH-007B78?style=for-the-badge" alt="Try PDF search"></a>
  <a href="#connect-cloud-sync"><img src="https://img.shields.io/badge/OPTIONAL_CLOUD-AD4F18?style=for-the-badge" alt="Set up optional cloud sync"></a>
</p>

<p align="center">
  <a href="https://github.com/Surya-Hariharan/Cortex/actions/workflows/ci.yml"><img src="https://github.com/Surya-Hariharan/Cortex/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-247241" alt="MIT license"></a>
</p>

<p align="center">
  <a href="#quick-start">Run Cortex</a> ·
  <a href="#try-the-desktop-app">Take the tour</a> ·
  <a href="#feature-status">See what works today</a> ·
  <a href="#documentation">Explore the code</a>
</p>

<a href="#try-the-desktop-app"><img src="docs/readme/project-search.png" alt="Cortex showing a Kirchhoff search result from page 1 of a circuit design lecture PDF" width="100%"></a>

## Quick start

Install Node.js 22.12 or later, Python, and a C/C++ build toolchain for the native SQLite dependency. From the repository root, run these commands and create a local account when Cortex opens.

```sh
npm run setup:frontend
npm --prefix frontend start
```

[Desktop development and troubleshooting](frontend/README.md)

## Try the desktop app

Open a walkthrough below. You can use one of your own lecture PDFs or follow along with the screenshots.

<details open>
<summary><strong>🔎 Find a passage in a lecture PDF</strong></summary>

1. Open **Search → My Library** and import a text-based PDF up to **25 MiB**.
2. Select **Search** beside **My Library** and enter a distinctive word from the PDF.
3. Check the filename, page number, and excerpt. Use **Save original PDF** when you need a copy of the source.

</details>

<details>
<summary><strong>📂 Keep PDFs together in a project</strong></summary>

1. Choose **New project** in the sidebar and give it a name.
2. Open the project's **Files** tab and import a PDF.
3. Switch to the project's **Search** tab and try a keyword. Results come from PDFs belonging to that project.

<img src="docs/readme/project-library.png" alt="Circuit Design project library with one indexed lecture PDF and one scanned worksheet marked Needs review" width="100%">

Switch between grid and list views or filter by **All**, **Indexed**, and **Needs review**.

</details>

<details>
<summary><strong>📝 Write notes and reopen them offline</strong></summary>

Open **Workspace**, create a page, and write a few lines of rich text. Restart Cortex while offline and reopen the page. Your saved notes, projects, and indexed PDFs are available on the device.

</details>

<details>
<summary><strong>📄 Try an image-only scan</strong></summary>

Import the scanned PDF and look for it under **Needs review**. Cortex keeps the original and flags pages with no extractable text. Run OCR separately to add a text layer, then import the resulting PDF to search its text.

</details>

<details>
<summary><strong>🧭 Follow a PDF from import to search</strong></summary>

```mermaid
flowchart LR
    PDF["Choose a PDF"] --> Extract["Extract text locally"]
    Extract -->|Text found| Index["Index searchable passages"]
    Extract -->|No text on a page| Review["Flag the page for review"]
    Index --> Result["Show matching excerpts and page numbers"]
    classDef source fill:#5040B7,color:#fff,stroke:#403290
    classDef indexed fill:#006B67,color:#fff,stroke:#00514F
    classDef caution fill:#934813,color:#fff,stroke:#70350C
    class PDF,Extract source
    class Index,Result indexed
    class Review caution
```

[Desktop PDF workflow](frontend/README.md#try-the-pdf-workflow)

</details>

## Connect cloud sync

Cortex encrypts supported notes and workspace pages before uploading them. PDF import and indexing stay on the desktop.

<details>
<summary><strong>☁️ Connect the optional backend</strong></summary>

1. [Configure and start the Cortex backend](backend/README.md#local-setup).
2. Copy the [desktop environment template](.env.example) to `.env` in the repository root and set `CORTEX_CLOUD_API_URL`. Use HTTPS for a remote server.
3. Restart Cortex and open **Settings → Cloud & Sync**. Connect a cloud account using the separate cloud sign-in.

Automatic content-key transfer to a second device and full historical restore are still incomplete. [Sync and backup details](backend/docs/ARCHITECTURE.md#sync-and-backups)

</details>

## Feature status

| Area | Available today | Still ahead |
| --- | --- | --- |
| Documents | PDF text extraction, keyword search, and project-scoped retrieval | Built-in OCR, Word imports, and agent-generated answers |
| Accounts and sync | Local accounts, local password changes, and optional cloud account and sync APIs | Local password recovery, automatic key transfer, and full historical restore |
| Sharing | Opt-in LAN peer discovery | Authenticated peer transfer, Bluetooth pairing, and desktop campus sharing |

## Documentation

| I want to… | Start here |
| --- | --- |
| Develop the desktop app | [Frontend guide](frontend/README.md) |
| Run the cloud service or call its API | [Backend guide](backend/README.md) · [API reference](backend/docs/API.md) |
| Understand the cloud request flow | [Backend architecture](backend/docs/ARCHITECTURE.md) |
| Contribute or verify a change | [Contributing](CONTRIBUTING.md) · [Verification guide](backend/docs/TESTING.md) |
| See what changed or report a security issue | [Changelog](CHANGELOG.md) · [Security policy](SECURITY.md) |

Cortex is available under the [MIT license](LICENSE).
