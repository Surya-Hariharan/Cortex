# Cortex

Cortex is a local-first study workspace for students. The Electron app supports local sign-in, an offline guest mode, rich-text workspace pages, and text extraction from PDFs. An optional Express backend provides cloud accounts, encrypted sync, backup metadata, and collaboration APIs.

## Start the desktop app

Install Node.js 22.12 or later, Python, and a C/C++ toolchain for the Electron SQLite rebuild. Run these commands from the repository root.

```sh
npm run setup:frontend
npm --prefix frontend start
```

Use `npm run dev:frontend` for development or `npm run build` to build the renderer. A BGE model is optional. Put its `model.onnx` and `tokenizer.json` in `frontend/models/bge-small-en-v1.5/` or the corresponding directory in Electron user data.

## Current feature boundaries

- Workspace editing and PDF import use local storage. The PDF importer extracts text and accepts files up to 25 MB. Scanned documents need OCR elsewhere.
- The local search service can return ranked excerpts, while the Knowledge screen still uses a placeholder. The generation providers are simulated.
- Cloud sync supports notes and workspace pages. A second device needs the account's content key, whose automatic transfer is pending.
- LAN discovery requires consent. The share action reports reachable peers.

## Repository guide

- `frontend/src/main/` contains Electron startup, preload IPC, SQLite, PDF import, local AI, and the desktop cloud client.
- `frontend/src/renderer/` contains the React interface.
- `backend/` contains the optional API and PostgreSQL migrations. Follow the [backend setup](backend/README.md), then set `CORTEX_CLOUD_API_URL` in the root `.env` to connect.
- Run `npm test` for both packages. Package-specific commands are `npm run test:frontend` and `npm run test:backend`.

See [architecture](docs/ARCHITECTURE.md), [contributing](CONTRIBUTING.md), the [security policy](SECURITY.md), and the [MIT license](LICENSE).
