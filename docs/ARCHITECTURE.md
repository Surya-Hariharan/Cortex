# Cortex architecture

The desktop app is the local source of truth. The React renderer asks Electron main to read and write data through a limited preload bridge. The optional Express API stores cloud coordination metadata and ciphertext.

```mermaid
flowchart TD
  A["React"] --> B["Preload IPC"]
  B --> C["Electron main"]
  C --> D["Local SQLite"]
  C --> E["PDF extraction and vector search"]
  C --> F["Consent-based LAN discovery"]
  C -->|Optional encrypted sync| G["Express API"]
  G --> H["Supabase Auth and PostgreSQL"]
```

## Startup and local work

Electron initializes the key and SQLite database, opens the renderer, and starts the optional embedding engine separately. Core workspace editing has no cloud dependency. Without a model, the engine uses hash-based vectors with limited retrieval quality. The Knowledge screen still uses a placeholder adapter.

## Sync

The desktop encrypts notes and pages before upload. The server checks the submitted base version. When edits diverge, the desktop saves the pending local version as a conflict copy and applies the remote version to the original. Devices must share a content key to exchange data.

See [backend architecture](../backend/docs/ARCHITECTURE.md) and the [security audit](../backend/docs/SECURITY.md) for current limits.
