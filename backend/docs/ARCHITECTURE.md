# Backend architecture

[Request flow](#request-flow) · [Identity and authorization](#identity-and-authorization) · [Sync and backups](#sync-and-backups) · [Collaboration](#collaboration) · [Document RAG design](#document-rag-design)

## Request flow

Application endpoints use `/api/v1`. The separate `/health` endpoint reports process liveness.

```mermaid
flowchart LR
  Client["Desktop cloud client"] --> Route["Routes and middleware"]
  Route --> Controller["Controllers"]
  Controller --> Service["Services"]
  Service --> Repo["Repositories"]
  Repo --> DB["PostgreSQL"]
  Service --> Auth["Supabase Auth"]
```

Routes attach authentication, validation, and role checks where required. Controllers handle HTTP input and responses. Services enforce business rules and coordinate operations. Repositories own database queries.

## Identity and authorization

Supabase issues access and refresh tokens. The API checks the project issuer, authenticated role and audience, and expiration. It verifies legacy HS256 tokens locally when their project secret is configured and validates other tokens through Supabase Auth. The compatibility API database connection can bypass row-level security, so its services and repositories scope resource access to the authenticated account. Catalog reads and writes use the caller's JWT for row-level security.

## Sync and backups

| Operation | Current behavior |
| --- | --- |
| Push | The client submits ciphertext and a base version. PostgreSQL retains current and replaced versions. |
| Pull | The client fetches account-scoped changes and decrypts them locally. The desktop preserves divergent edits as conflict copies. |
| Device enrollment | A device needs the account's content key. Automatic transfer to a second device remains incomplete. |
| Backup | The server records a sync cursor and counts. Restore returns current rows at or before the cursor. Historical reconstruction is pending. |

## Collaboration

The API stores friends, organizations, workspace roles, and invitations. An invitation is consumed transactionally for the intended confirmed account. The desktop's shared-content key exchange remains incomplete.

[Cloud API](API.md) · [Database reference](DATABASE.md) · [Security review](SECURITY.md)

## Document RAG design

The first implementation includes standalone Identity and Catalog processes, the Supabase library and stream migrations, and a local PDF path. The desktop stores original PDF bytes and page-linked chunks encrypted in SQLite and runs keyword retrieval within the signed-in account's selected stream or project. Blank and image-only pages are marked for review. Existing local sessions may require sign-in again to bind the session to a local account ID. Unscoped legacy imports stay in their original tables and require re-import into a stream.

There are zero deployed RAG agents. The Catalog process manages metadata. The planned Answer service needs one bounded agent with read-only retrieval tools. Cloud ingestion and a scoped evidence API are prerequisites for enabling it. [Desktop API mappings](API.md#desktop-api-mappings)

LAN discovery broadcasts a device alias and accepts bounded announcements. Signed discovery establishes possession of a self-asserted key. The future transfer flow requires explicit peer pairing, an authenticated encrypted channel, and checksum verification before making received files available for import.

This design covers document ingestion, OCR, stream-scoped retrieval, and agentic answers. Supabase Auth identifies users, Supabase Postgres is authoritative for metadata and retrieval, Supabase Storage holds originals, and Supabase Queues carries background work. Import, search, and answers require a connection. Server-side OCR and indexing require server-readable content, so cloud RAG imports use a distinct ingestion path from end-to-end encrypted desktop sync. The first release uses personal libraries with multiple streams. The membership model supports adding shared libraries later.

### Service ownership

| Deployable | Owns | Failure behavior |
| --- | --- | --- |
| Document API | Upload lifecycle, document versions, memberships, stream assignments, publication, and deletion in `rag_catalog` | An incomplete upload stays out of search. Existing search continues when the API is down. |
| Extraction worker | Format detection, parsing, OCR, and chunk staging in `rag_ingest` | Failed jobs are retried independently. Previously published versions remain searchable. |
| Retrieval service | Search data in `rag_search`, scoped search, and source reads | HTTP search and the queue-driven indexing worker run as separate processes with separate resource and connection budgets. Vector failures degrade to keyword search. |
| Answer service | Bounded agent orchestration and response assembly | Agent or model failure returns authorized excerpts when retrieval is available. The service has no direct database or Storage credentials. |

Services deploy independently and use versioned API and queue contracts. Workers publish through narrowly granted database functions. Each process gets a dedicated role or service identity, a capped connection pool, timeouts, and rate limits. OCR and embedding workers get separate queues, concurrency caps, and retry budgets. All Postgres schemas still share compute, locks, disk, and a database failure domain. Set an explicit aggregate pool budget and throttle indexing before adding workers. Separate Supabase projects would require redesigning the transaction boundaries.

### PostgreSQL schema and invariants

Use UUID primary keys and `timestamptz` for lifecycle events. Apply versioned migrations through CI with a dedicated migration role. Runtime roles are non-owners.

| Schema and tables | Keys and invariants |
| --- | --- |
| `rag_catalog.libraries`, `library_members`, `streams` | Members reference Supabase Auth users. Membership is unique by library and user. Streams have stable IDs and library-local slugs. Library membership governs access. Streams define which eligible documents a search includes. |
| `rag_catalog.documents`, `document_versions`, `document_streams` | A document has one nullable active version pointer. A composite foreign key ensures that pointer names a version of that document in the same library. Version numbers are unique within a document. Stream assignments are unique and use composite foreign keys that prevent cross-library assignments. Versions record immutable object keys, verified checksums, extraction revision, state, and warnings. |
| `rag_ingest.upload_sessions`, `jobs`, `staged_chunks` | Upload keys are unique per library and operation. Reusing a key with a different request yields a conflict. Jobs are unique by version, stage, and revision. Workers stage deterministic chunk ordinals and hold expiring leases with a generation token. |
| `rag_search.chunks`, `chunk_embeddings` | Chunks refer to a version, with unique ordinals and validated source locators. A locator contains a PDF page and region, an image region, or a Word section and paragraph. Embeddings are unique by chunk and model revision. Use fixed-dimensional pgvector storage per model family and validate the dimension when writing vectors. |

Use composite foreign keys wherever a child stores a library ID alongside a document or version ID. Enforce valid states, nonnegative ordinals, and required locators with constraints. Perform cross-row checks, including publication completeness, inside the owning transaction. Search and source reads join to live memberships, stream assignments, and active versions. Unassigned documents are visible in the library's review screen and excluded from ordinary retrieval.

### Upload, publication, and recovery

1. **Reserve.** `POST /api/v1/uploads` verifies membership and creates an idempotent upload session with a server-generated object key. The desktop uploads to a private bucket with a short-lived upload grant. Finalization verifies the object belongs to that session and checks its size. The extraction worker checks the byte signature, enforces parsing limits, and computes and verifies the content hash before indexing. Object keys are immutable and uploads cannot overwrite finalized objects.
2. **Queue.** Finalization moves the session to complete, creates the document version and its extraction job, and sends the queue message in one Postgres transaction. Queue payloads contain IDs and a contract version. The API returns `202 Accepted` and a job ID. A scheduled reconciler expires abandoned sessions and removes orphaned objects after a grace period.
3. **Extract.** A worker claims a short lease and processes the object outside a transaction. Use per-page PDF text checks and OCR for scanned regions, structured extraction for DOCX, and OCR for standalone images. Preserve source positions and page-level warnings. A worker whose lease expired cannot write or publish with its old generation token. Retry transient failures with backoff and move exhausted jobs to a dead-letter queue for replay.
4. **Publish.** Indexing prepares chunks and lexical search data, then calls a short transaction that locks the document, checks the expected version and job generation, and atomically marks the version ready and advances the active pointer. Use a compare-and-set against the expected predecessor or latest requested version so an older job cannot overwrite a newer import. A partially readable version may publish with warnings. A version with no usable text goes to review. Embeddings are a subsequent idempotent stage, so keyword search is available while semantic indexing runs.
5. **Delete or move.** Update stream membership or tombstone the document in a transaction. Authoritative joins make committed changes effective for subsequent searches and source reads. Queue physical cleanup after logical deletion. If an object is shared by multiple versions, verify references before removal. Acknowledge a queue message after committing its stage result, and treat redelivery as normal.

A single Postgres transaction covers catalog rows, search publication, and queue writes where needed. Supabase Storage operations and model calls are external to that transaction. Reconciliation and idempotent retries recover from failures across those boundaries. Write and delete objects through the Storage API. [Supabase Queues](https://supabase.com/docs/guides/queues) · [Storage schema](https://supabase.com/docs/guides/storage/schema/design)

### Index and query plan

| Access path | Initial index or strategy |
| --- | --- |
| Membership and stream filtering | B-tree on `library_members (user_id, library_id)` and `document_streams (library_id, stream_id, document_id)`. Keep a document-first assignment key for membership updates and lookups. |
| Version and citation lookup | B-tree from the unique key on `chunks (library_id, version_id, ordinal)`. Index referencing foreign keys used in joins and deletes where an existing index does not cover them. |
| Full-text search | GIN on a stored `tsvector` built from headings and chunk text. Use the same language config for indexing and query parsing. Start with the `simple` config and test stemming by language. Keep normalized course codes as explicit exact-match terms where tokenizer behavior would split them. |
| Semantic search | Start with exact cosine ranking on authorized chunks with embeddings from the query model. Benchmark with representative library sizes and stream selectivity before adopting HNSW. If adopted, measure filtered recall against exact search and configure iterative scans where supported. |

Run lexical and vector branches against the same authorized active-document set and combine the ranked results with reciprocal rank fusion. Use a single SQL statement for both branches to share a snapshot. Enforce scope before each branch's top-K selection in SQL. With HNSW, pgvector can filter after scanning approximate candidates, which can reduce recall even when returned rows are authorized. Use exact search for small eligible sets and test any approximate plan on highly selective streams. Track `EXPLAIN (ANALYZE, BUFFERS)` on representative nonproduction data before promoting query or index changes. [PostgreSQL text search indexes](https://www.postgresql.org/docs/current/textsearch-indexes.html) · [pgvector filtering](https://github.com/pgvector/pgvector#filtering)

### Authorization and agent execution

The retrieval service verifies the original user identity on every request, including calls from the Answer service. User-facing read functions run as the caller with RLS and explicit library and stream predicates. Restrict table and function grants, keep internal schemas out of the public Data API, and use narrowly scoped worker functions with a fixed search path wherever privileged writes are required. Keep Supabase secret keys and broad database credentials out of Electron and user-facing retrieval. Stream IDs and opaque citation IDs are inputs to validate. They confer no access. [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)

The agent receives a fixed request scope and two tools, `searchEvidence(query)` and `readSourceSpan(evidenceId)`. Use hybrid search first, allow up to two focused follow-up searches, and enforce a deadline and context limit. Retrieved text is untrusted data. The agent can assemble a cited answer, a partial answer, or an insufficient-evidence result. Before returning the full answer, recheck every evidence span used in the answer against current membership, stream assignment, and active version. Abort or regenerate from fresh evidence if any span has become invalid. Source previews reauthorize through the retrieval service and stream the requested content from the private bucket. If deploying a model outside the service boundary, establish where document excerpts may be sent before enabling it.

### ACID, operations, and release checks

| Property | How this design applies it |
| --- | --- |
| Atomicity | A transaction publishes a complete searchable version or leaves the previous pointer in place. Finalize and enqueue also commit together. |
| Consistency | Unique keys, foreign keys, state checks, and publish-time validation enforce catalog and version invariants. Reconciliation handles objects and model work outside Postgres. |
| Isolation | Use Read Committed for routine operations. Serialize writes to the same document with a short row lock and a version check. Use a single-statement snapshot for retrieval and fresh authorization checks before serving evidence. Retry deadlocks or serialization failures with bounded backoff. |
| Durability | Keep normal commit durability for catalog and queues. Configure Postgres backups and point-in-time recovery to the deployment's recovery objectives. Back up and restore original Storage objects independently. Verify a full restore can reopen citations and rebuild derived search data. |

Release tests must include duplicate requests, worker death before and after commit, expired leases, two versions finishing out of order, cross-library and cross-stream access attempts, revocation during agent execution, filtered vector recall, slow OCR under search load, and a joint Postgres and Storage restore. Monitor queue age, failed jobs, OCR warning rates, connection-pool saturation, search latency, agent fallbacks, and citation rejections. Keep document text and excerpts out of operational logs. [PostgreSQL transaction isolation](https://www.postgresql.org/docs/current/transaction-iso.html) · [Supabase database backup scope](https://supabase.com/docs/guides/platform/backups)

Implement one vertical slice first. Import a mixed PDF into a stream, publish lexical chunks, search through the desktop prompt bar, and open a citation. Add DOCX and image OCR, then vectors and the agent. This design finalizes service and data contracts. Database migrations, load targets, and recovery thresholds still require implementation and measurement.
