# Cortex

Cortex is a local-first study workspace for students. Create rich-text pages, import text from PDFs, and keep working offline. An optional cloud service adds accounts, encrypted sync for supported resources, backup markers, and collaboration APIs.

[Quick start](#quick-start) · [Try the desktop app](#try-the-desktop-app) · [Feature status](#feature-status) · [Documentation](#documentation)

## Quick start

Install Node.js 22.12 or later, Python, and a C/C++ toolchain for the Electron SQLite rebuild. Run these commands from the repository root.

```sh
npm run setup:frontend
npm --prefix frontend start
```

<details>
<summary>Develop locally or enable local embeddings</summary>

- Run `npm run dev:frontend` for the development app or `npm run build` to build the renderer.
- To enable BGE embeddings, place `model.onnx` and `tokenizer.json` in `frontend/models/bge-small-en-v1.5/` or `models/bge-small-en-v1.5/` under Electron user data. Cortex uses a hash-based fallback when the model is unavailable.

</details>

<details>
<summary>Connect the optional cloud service</summary>

1. Configure and start the [backend](backend/README.md).
2. Copy [the desktop settings template](.env.example) to `.env` in the repository root and set `CORTEX_CLOUD_API_URL` to the backend address.
3. Restart Cortex, open **Settings → Cloud & Sync**, and create or connect a cloud account. Desktop sign-in uses a separate local account.

</details>

## Try the desktop app

1. Create a local account or sign in. The app also offers guest access when offline on a fresh install.
2. Open **Workspace**, create a page, and add a few lines of text. Restart Cortex and reopen the page to see what was saved locally.
3. Open **Search → My Library** and use the PDF upload action with a text-based PDF up to 25 MiB. Image-only scans require OCR before import.

## Feature status

| Area | Current behavior |
| --- | --- |
| Workspace | Rich-text pages are saved on the device. |
| PDF import | The desktop extracts and indexes text locally. |
| Knowledge and projects | The prompt bar supports <kbd>Enter</kbd> to submit and <kbd>Shift</kbd> + <kbd>Enter</kbd> for a newline. The Knowledge screen uses a placeholder adapter for search and chat. Project content is session-only. |
| Account recovery | Local password reset is unavailable. Cloud account recovery is a separate backend flow. |
| Cloud sync and backups | Sync covers notes and workspace pages. Automatic content-key transfer and full historical restore are pending. See the [backend limits](backend/docs/ARCHITECTURE.md#sync-and-backups). |
| LAN sharing | Discovery requires consent. The share action reports reachable peers. |

## Documentation

| I want to… | Start here |
| --- | --- |
| Trace desktop startup, local storage, or cloud sync | [Cortex architecture](docs/ARCHITECTURE.md) |
| Run the cloud API or look up a route | [Backend setup](backend/README.md) · [API reference](backend/docs/API.md) |
| Build, test, or submit a change | [Contributing](CONTRIBUTING.md) · [Verification guide](backend/docs/TESTING.md) |
| See what changed | [Changelog](CHANGELOG.md) |
| Participate or report a concern | [Code of conduct](CODE_OF_CONDUCT.md) · [Security policy](SECURITY.md) |

Cortex is available under the [MIT license](LICENSE).
