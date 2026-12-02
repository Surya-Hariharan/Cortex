# Cortex desktop

**The study workspace that runs on your device.** The Electron app brings together notes, projects, and a searchable PDF library. Start here if you want to run the app, work on the interface, or follow a PDF from import to search.

[Run the desktop](#run-the-desktop) · [Try the PDF workflow](#try-the-pdf-workflow) · [Find the code](#find-the-code) · [Verify a change](#verify-a-change)

## Run the desktop

Install Node.js 22.12 or later, Python, and a C/C++ build toolchain. Run these commands from the repository root.

```sh
npm run setup:frontend
npm --prefix frontend start
```

For active development, run `npm run dev:frontend`. Webpack watches the renderer files. Reload the window to pick up renderer changes and restart Electron after changing the main process or preload.

<details>
<summary>Fix a native SQLite module error</summary>

Run `npm --prefix frontend run rebuild` from the repository root. This rebuilds the native binding for Electron. If setup still fails, check that Python and the C/C++ compiler are available to the same terminal.

</details>

## Try the PDF workflow

1. Sign in with a local account and import a text-based PDF under **Search → My Library**.
2. Try the **All**, **Indexed**, and **Needs review** filters. Switch between grid and list to find the same file actions in both views.
3. Search for a keyword under **Search**. Import a second PDF under a project's **Files** tab and repeat the search in that project to verify that results stay within it.

```mermaid
flowchart LR
    A["Choose a PDF"] --> B["Extract text in a worker"]
    B --> C["Store the PDF and index locally"]
    C --> D["Search within a stream or project"]
    D --> E["Show matching excerpts and page numbers"]
```

## Find the code

| Area | Location |
| --- | --- |
| App shell, pages, and settings | [React renderer](src/renderer/) |
| Supported renderer-to-main calls | [Electron preload](src/main/preload.js) |
| Startup, window lifecycle, and desktop handlers | [Electron main](src/main/index.js) |
| Local data, PDF extraction, and keyword retrieval | [Storage services](src/main/services/storage/) |
| Optional cloud connection and sync | [Cloud services](src/main/services/cloud/) · [Connect cloud sync](../README.md#connect-cloud-sync) |

## Verify a change

Run these from the repository root.

```sh
npm run test:frontend
npm run build
```

[Return to Cortex](../README.md) · [Read the verification guide](../backend/docs/TESTING.md)
