# Cortex architecture

[System map](#system-map) · [Desktop startup and storage](#desktop-startup-and-storage) · [Sync and collaboration](#sync-and-collaboration)

## System map

The React renderer requests local operations through a limited preload bridge. Electron main owns storage and coordinates with the optional cloud service.

```mermaid
flowchart LR
  A["React renderer"] --> B["Preload IPC"]
  B --> C["Electron main"]
  C --> D["Local SQLite"]
  C --> E["PDF extraction and vector search"]
  C --> F["Consent-based LAN discovery"]
  C -->|Optional encrypted sync| G["Express API"]
  G --> H["Supabase Auth"]
  G --> I["PostgreSQL"]
```

## Desktop startup and storage

1. Electron initializes the device key and SQLite database in its user-data directory.
2. The renderer opens, and Electron initializes the optional embedding engine separately.
3. The workspace writes rich-text pages through preload IPC. PDF import extracts text and stores indexed chunks locally.

<details>
<summary>How local search differs from the Knowledge screen</summary>

The main process exposes an IPC handler that ranks indexed excerpts and can combine them into a cited answer. The embedding engine uses hash-based vectors when BGE files are unavailable, which limits retrieval quality. The Knowledge screen still uses a placeholder search and chat adapter.

</details>

## Sync and collaboration

When enabled, the desktop encrypts notes and pages before upload. The server checks each submitted base version. When edits diverge, the desktop saves the pending local edit as a conflict copy and applies the remote version to the original.

Each device needs the account's content key to decrypt synchronized records. See [backend architecture](../backend/docs/ARCHITECTURE.md#sync-and-backups) for enrollment and restore limits, and the [security review](../backend/docs/SECURITY.md) for current risks.
