const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { encryptText, decryptText, _encryptBuffer, _decryptBuffer } = require('./encryption');
const { getMasterKey } = require('./keyStore');
const { createPdfTokenHasher } = require('./local-pdf-search');

let db = null;

function noteSyncValue(row) {
    return {
        title: row.title,
        content: decryptText(row.content),
        type: row.type,
        dueDate: row.due_date,
        completed: !!row.completed,
    };
}

function pageSyncValue(row) {
    return { title: row.title, content: decryptText(row.content), parentId: row.parent_id };
}

function initializePdfStorage(database) {
    database.transaction(() => {
        const legacy = database.pragma('table_info(local_pdf_sources)').some(column => column.name === 'original');
        if (legacy) {
            database.exec(`
                ALTER TABLE local_pdf_chunks RENAME TO legacy_pdf_chunks;
                ALTER TABLE local_pdf_sources RENAME TO legacy_pdf_sources;
            `);
        }
        database.exec(`
            CREATE TABLE IF NOT EXISTS local_pdf_originals (
                owner_id INTEGER NOT NULL REFERENCES users(id),
                checksum TEXT NOT NULL,
                original BLOB NOT NULL,
                PRIMARY KEY (owner_id, checksum)
            ) WITHOUT ROWID;

            CREATE TABLE IF NOT EXISTS local_pdf_sources (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                owner_id INTEGER NOT NULL REFERENCES users(id),
                stream TEXT NOT NULL,
                checksum TEXT NOT NULL,
                title TEXT NOT NULL,
                original_size INTEGER NOT NULL CHECK (original_size > 0),
                pages_needing_review TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (owner_id, stream, checksum),
                FOREIGN KEY (owner_id, checksum) REFERENCES local_pdf_originals(owner_id, checksum)
            );
            CREATE INDEX IF NOT EXISTS idx_local_pdf_source_original ON local_pdf_sources(owner_id, checksum);
            CREATE TRIGGER IF NOT EXISTS delete_unreferenced_pdf_original AFTER DELETE ON local_pdf_sources
            WHEN NOT EXISTS (SELECT 1 FROM local_pdf_sources WHERE owner_id = OLD.owner_id AND checksum = OLD.checksum)
            BEGIN
                DELETE FROM local_pdf_originals WHERE owner_id = OLD.owner_id AND checksum = OLD.checksum;
            END;

            CREATE TABLE IF NOT EXISTS local_pdf_chunks (
                source_id INTEGER NOT NULL REFERENCES local_pdf_sources(id) ON DELETE CASCADE,
                ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
                page_number INTEGER NOT NULL CHECK (page_number >= 1),
                content TEXT NOT NULL,
                PRIMARY KEY (source_id, ordinal)
            );

            CREATE TABLE IF NOT EXISTS local_pdf_terms (
                token BLOB NOT NULL,
                source_id INTEGER NOT NULL,
                ordinal INTEGER NOT NULL,
                PRIMARY KEY (token, source_id, ordinal),
                FOREIGN KEY (source_id, ordinal) REFERENCES local_pdf_chunks(source_id, ordinal) ON DELETE CASCADE
            ) WITHOUT ROWID;
            CREATE INDEX IF NOT EXISTS idx_local_pdf_terms_chunk ON local_pdf_terms(source_id, ordinal);
        `);
        if (!legacy) return;

        database.exec(`
            INSERT INTO local_pdf_originals (owner_id, checksum, original)
                SELECT owner_id, checksum, original
                FROM legacy_pdf_sources
                WHERE id IN (SELECT MIN(id) FROM legacy_pdf_sources GROUP BY owner_id, checksum);
            INSERT INTO local_pdf_sources (id, owner_id, stream, checksum, title, original_size, pages_needing_review, created_at)
                SELECT id, owner_id, stream, checksum, title, original_size, pages_needing_review, created_at
                FROM legacy_pdf_sources;
            INSERT INTO local_pdf_chunks SELECT * FROM legacy_pdf_chunks;
            INSERT INTO sqlite_sequence (name, seq)
                SELECT 'local_pdf_sources', 0 WHERE NOT EXISTS (SELECT 1 FROM sqlite_sequence WHERE name = 'local_pdf_sources');
            UPDATE sqlite_sequence SET seq = MAX(seq, COALESCE(
                (SELECT seq FROM sqlite_sequence WHERE name = 'legacy_pdf_sources'), 0
            )) WHERE name = 'local_pdf_sources';
            DROP TABLE legacy_pdf_chunks;
            DROP TABLE legacy_pdf_sources;
        `);
        const chunks = database.prepare(`
            SELECT c.rowid AS cursor, c.source_id, c.ordinal, c.content, s.owner_id, s.stream
            FROM local_pdf_chunks c JOIN local_pdf_sources s ON s.id = c.source_id
            WHERE c.rowid > ? ORDER BY c.rowid LIMIT 256
        `);
        const insert = database.prepare('INSERT INTO local_pdf_terms (token, source_id, ordinal) VALUES (?, ?, ?)');
        let cursor = 0;
        for (let batch = chunks.all(cursor); batch.length; batch = chunks.all(cursor)) {
            for (const chunk of batch) {
                const hash = createPdfTokenHasher(chunk.owner_id, chunk.stream);
                for (const token of hash(decryptText(chunk.content))) insert.run(token, chunk.source_id, chunk.ordinal);
            }
            cursor = batch[batch.length - 1].cursor;
        }
    }).immediate();
}

/**
 * Initialize SQLite database with schema
 */
function initializeDatabase(dbPath) {
    // Lazy-load the native addon so the module can be imported in test environments
    // where the Electron-compiled binary is unavailable.
    const Database = require('better-sqlite3');

    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

    db = new Database(dbPath);

    // Enable WAL mode for better performance
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');

    // Create tables
    db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subject TEXT DEFAULT 'General',
      content TEXT NOT NULL,
      chunk_index INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS embeddings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doc_id INTEGER NOT NULL,
      vector BLOB NOT NULL,
      FOREIGN KEY (doc_id) REFERENCES documents(id)
    );

    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      content TEXT DEFAULT '',
      type TEXT DEFAULT 'note',
      due_date TEXT DEFAULT NULL,
      completed INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS workspace_pages (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT,
      parent_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Deletions of dirty-tracked rows (notes/pages, below) can't carry a
    -- "dirty" flag once the row is gone, so a pending cloud-sync deletion is
    -- recorded here instead until syncEngine.js confirms it reached the
    -- server (see markTombstoneSynced). resource_id is the note's sync_id
    -- (see notes.sync_id) or the page's own id.
    CREATE TABLE IF NOT EXISTS cortex_sync_tombstones (
      resource_type TEXT NOT NULL,
      resource_id TEXT NOT NULL,
      deleted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      synced INTEGER DEFAULT 0,
      PRIMARY KEY (resource_type, resource_id)
    );

    -- The server's sync_blobs uses optimistic concurrency keyed by a
    -- baseVersion the client must supply on every push (see
    -- backend/src/repositories/sync.repository.js upsertBlob). This is
    -- this device's last-known server_version per resource, updated after
    -- every successful push or pull.
    CREATE TABLE IF NOT EXISTS cortex_sync_versions (
      resource_type TEXT NOT NULL,
      resource_id TEXT NOT NULL,
      server_version INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (resource_type, resource_id)
    );

    -- Small generic key/value store for sync-engine bookkeeping that doesn't
    -- fit the tables above - currently just the incremental-pull cursor.
    CREATE TABLE IF NOT EXISTS cortex_sync_state (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_documents_subject ON documents(subject);
    CREATE INDEX IF NOT EXISTS idx_embeddings_doc_id ON embeddings(doc_id);

    CREATE TABLE IF NOT EXISTS local_projects (
      id TEXT PRIMARY KEY,
      owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_local_projects_owner ON local_projects(owner_id, created_at);
  `);
    try {
        initializePdfStorage(db);
    } catch (error) {
        db.close();
        db = null;
        throw error;
    }

    // Additive columns for optional cloud sync - better-sqlite3 has no
    // "ALTER TABLE ... ADD COLUMN IF NOT EXISTS", so guard with a
    // column-existence check (keeps this idempotent across app restarts).
    const ensureColumn = (table, column, ddl) => {
        const cols = db.prepare(`PRAGMA table_info(${table})`).all();
        if (!cols.some((c) => c.name === column)) {
            db.exec(`ALTER TABLE ${table} ADD COLUMN ${ddl}`);
        }
    };
    // dirty = 1 means "not yet pushed to the cloud." Defaults to 1 so
    // pre-existing local data is picked up automatically the first time
    // cloud sync is enabled.
    ensureColumn('notes', 'dirty', 'dirty INTEGER NOT NULL DEFAULT 1');
    // notes.id is a per-device AUTOINCREMENT integer - not safe to use as a
    // cross-device sync identity (two offline devices can both mint "note
    // #7"). sync_id is a UUID assigned lazily the first time a note is
    // synced (see ensureNoteSyncId) and is what actually travels to the
    // server as sync_blobs.resource_id. workspace_pages.id is already a
    // client-generated stable id, so pages don't need an equivalent column.
    ensureColumn('notes', 'sync_id', 'sync_id TEXT');
    ensureColumn('workspace_pages', 'dirty', 'dirty INTEGER NOT NULL DEFAULT 1');
    db.exec('CREATE INDEX IF NOT EXISTS idx_notes_sync_id ON notes(sync_id)');

    return db;
}

function getDatabase() {
    return db ? new DatabaseWrapper(db) : null;
}

class DatabaseWrapper {
    constructor(database) {
        this.db = database;
    }

    listLocalProjects(ownerId) {
        return this.db.prepare('SELECT id, title, created_at FROM local_projects WHERE owner_id = ? ORDER BY created_at DESC, rowid DESC')
            .all(ownerId).map((row) => ({ ...row, title: decryptText(row.title), stream: `project-${row.id}` }));
    }

    hasLocalProject(ownerId, id) {
        return Boolean(this.db.prepare('SELECT 1 FROM local_projects WHERE owner_id = ? AND id = ?').get(ownerId, id));
    }

    createLocalProject(ownerId, title) {
        const id = crypto.randomUUID();
        this.db.prepare('INSERT INTO local_projects (id, owner_id, title) VALUES (?, ?, ?)').run(id, ownerId, encryptText(title));
        return { id, title, stream: `project-${id}` };
    }

    renameLocalProject(ownerId, id, title) {
        return this.db.prepare('UPDATE local_projects SET title = ? WHERE owner_id = ? AND id = ?')
            .run(encryptText(title), ownerId, id).changes > 0;
    }

    deleteLocalProject(ownerId, id) {
        return this.db.transaction(() => {
            const removed = this.db.prepare('DELETE FROM local_projects WHERE owner_id = ? AND id = ?').run(ownerId, id);
            if (!removed.changes) return false;
            this.db.prepare('DELETE FROM local_pdf_sources WHERE owner_id = ? AND stream = ?').run(ownerId, `project-${id}`);
            return true;
        })();
    }

    saveLocalPdf(ownerId, stream, title, pdf) {
        const findSource = this.db.prepare(
            'SELECT id FROM local_pdf_sources WHERE owner_id = ? AND stream = ? AND checksum = ?'
        );
        const insertSource = this.db.prepare(`
            INSERT INTO local_pdf_sources (owner_id, stream, checksum, title, original_size, pages_needing_review)
            VALUES (?, ?, ?, ?, ?, ?)
        `);
        return this.db.transaction(() => {
            const existing = findSource.get(ownerId, stream, pdf.checksum);
            if (existing) return { id: existing.id, duplicate: true };
            if (!this.db.prepare('SELECT 1 FROM local_pdf_originals WHERE owner_id = ? AND checksum = ?').get(ownerId, pdf.checksum)) {
                this.db.prepare('INSERT INTO local_pdf_originals (owner_id, checksum, original) VALUES (?, ?, ?)')
                    .run(ownerId, pdf.checksum, _encryptBuffer(pdf.original, getMasterKey()));
            }
            const source = insertSource.run(ownerId, stream, pdf.checksum, encryptText(title),
                pdf.original.length, JSON.stringify(pdf.pagesNeedingReview));
            this.#insertPdfChunks(ownerId, stream, source.lastInsertRowid, pdf.chunks);
            return { id: source.lastInsertRowid, duplicate: false };
        }).immediate();
    }

    #insertPdfChunks(ownerId, stream, sourceId, chunks) {
        const hash = createPdfTokenHasher(ownerId, stream);
        const insert = this.db.prepare('INSERT INTO local_pdf_chunks (source_id, ordinal, page_number, content) VALUES (?, ?, ?, ?)');
        const index = this.db.prepare('INSERT INTO local_pdf_terms (token, source_id, ordinal) VALUES (?, ?, ?)');
        for (const chunk of chunks) {
            insert.run(sourceId, chunk.chunkIndex, chunk.pageNumber, encryptText(chunk.content));
            for (const token of hash(chunk.content)) index.run(token, sourceId, chunk.chunkIndex);
        }
    }

    searchLocalPdfs(ownerId, stream, query) {
        const hashes = createPdfTokenHasher(ownerId, stream)(query);
        if (!hashes.length) return [];
        const params = hashes.map(() => '?').join(', ');
        const rows = this.db.prepare(`
            WITH ranked AS (
                SELECT t.source_id, t.ordinal, s.checksum, COUNT(*) AS matched
                FROM local_pdf_terms t CROSS JOIN local_pdf_sources s ON s.id = t.source_id
                WHERE t.token IN (${params}) AND s.owner_id = ? AND s.stream = ?
                GROUP BY t.source_id, t.ordinal
                ORDER BY matched DESC, s.checksum, t.ordinal
                LIMIT 5
            )
            SELECT s.id, s.title, c.ordinal, c.page_number, c.content, r.matched
            FROM ranked r
            JOIN local_pdf_sources s ON s.id = r.source_id
            JOIN local_pdf_chunks c ON c.source_id = r.source_id AND c.ordinal = r.ordinal
            ORDER BY r.matched DESC, r.checksum, r.ordinal
        `).all(...hashes, ownerId, stream);
        return rows.map(row => ({
            docId: row.id, title: decryptText(row.title), content: decryptText(row.content),
            pageNumber: row.page_number, chunkIndex: row.ordinal, score: row.matched / hashes.length,
        }));
    }

    getLocalPdf(ownerId, stream, sourceId) {
        const row = this.db.prepare(`
            SELECT s.title, o.original FROM local_pdf_sources s
            JOIN local_pdf_originals o ON o.owner_id = s.owner_id AND o.checksum = s.checksum
            WHERE s.owner_id = ? AND s.stream = ? AND s.id = ?
        `).get(ownerId, stream, sourceId);
        if (!row) return null;
        return { title: decryptText(row.title), original: _decryptBuffer(row.original, getMasterKey()) };
    }

    listLocalPdfs(ownerId, stream) {
        const rows = this.db.prepare(`
            SELECT s.id, s.title, s.stream, strftime('%Y-%m-%dT%H:%M:%SZ', s.created_at) AS created_at, s.pages_needing_review,
                s.original_size, count(c.ordinal) AS chunk_count
            FROM local_pdf_sources s LEFT JOIN local_pdf_chunks c ON c.source_id = s.id
            WHERE s.owner_id = ? AND s.stream = ?
            GROUP BY s.id ORDER BY s.id DESC
        `).all(ownerId, stream);
        return rows.map((row) => ({
            id: row.id, title: decryptText(row.title), subject: row.stream,
            created_at: row.created_at, mime_type: 'application/pdf', chunk_count: row.chunk_count,
            file_size: row.original_size,
            status: row.pages_needing_review === '[]' ? 'indexed' : 'review',
        }));
    }

    deleteLocalPdf(ownerId, stream, sourceId) {
        return this.db.prepare('DELETE FROM local_pdf_sources WHERE owner_id = ? AND stream = ? AND id = ?')
            .run(ownerId, stream, sourceId).changes > 0;
    }

    reindexLocalPdf(ownerId, stream, sourceId, pdf) {
        return this.db.transaction(() => {
            const updated = this.db.prepare(`
                UPDATE local_pdf_sources SET pages_needing_review = ?
                WHERE owner_id = ? AND stream = ? AND id = ? AND checksum = ?
            `).run(JSON.stringify(pdf.pagesNeedingReview), ownerId, stream, sourceId, pdf.checksum);
            if (!updated.changes) return false;
            this.db.prepare('DELETE FROM local_pdf_chunks WHERE source_id = ?').run(sourceId);
            this.#insertPdfChunks(ownerId, stream, sourceId, pdf.chunks);
            return true;
        })();
    }

    // ── Users ─────────────────────────────────────────────────────────────

    createUser(email, passwordHash, fullName) {
        const stmt = this.db.prepare(
            'INSERT INTO users (email, password_hash, full_name) VALUES (?, ?, ?)'
        );
        const result = stmt.run(email, passwordHash, fullName);
        return result.lastInsertRowid;
    }

    getUserByEmail(email) {
        return this.db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    }

    getUserById(id) {
        return this.db.prepare('SELECT id, email, full_name FROM users WHERE id = ?').get(id);
    }

    updateLocalPassword(id, previousHash, newHash) {
        return this.db.prepare('UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?')
            .run(newHash, id, previousHash).changes > 0;
    }

    getStats() {
        const docCount = this.db.prepare('SELECT COUNT(*) as count FROM documents').get();
        const embCount = this.db.prepare('SELECT COUNT(*) as count FROM embeddings').get();
        const subjects = this.db.prepare('SELECT DISTINCT subject FROM documents').all();
        return {
            documents: docCount.count,
            embeddings: embCount.count,
            subjects: subjects.map((s) => s.subject),
        };
    }

    // ── Notes & Deadlines ─────────────────────────────────────────────────

    addNote(title, content, type = 'note', dueDate = null) {
        const stmt = this.db.prepare(
            'INSERT INTO notes (title, content, type, due_date) VALUES (?, ?, ?, ?)'
        );
        const result = stmt.run(title, encryptText(content), type, dueDate);
        return result.lastInsertRowid;
    }

    getNotes() {
        const rows = this.db.prepare(
            'SELECT * FROM notes ORDER BY completed ASC, due_date ASC, created_at DESC'
        ).all();
        return rows.map((r) => ({
            id: r.id,
            title: r.title,
            content: decryptText(r.content),
            type: r.type,
            dueDate: r.due_date,
            completed: !!r.completed,
            createdAt: r.created_at,
        }));
    }

    deleteNote(id) {
        this.transaction(() => {
            const row = this.db.prepare('SELECT sync_id FROM notes WHERE id = ?').get(id);
            this.db.prepare('DELETE FROM notes WHERE id = ?').run(id);
            if (row?.sync_id) this.recordTombstone('note', row.sync_id);
        });
    }

    toggleNoteComplete(id) {
        this.db.prepare('UPDATE notes SET completed = CASE WHEN completed = 0 THEN 1 ELSE 0 END, dirty = 1 WHERE id = ?').run(id);
    }

    // ── Workspace Pages ───────────────────────────────────────────────────

    createPage(id, title, content = '{}', parentId = null) {
        this.transaction(() => {
            this.db.prepare(
                'INSERT INTO workspace_pages (id, title, content, parent_id) VALUES (?, ?, ?, ?)'
            ).run(id, title, encryptText(content), parentId);
            this.db.prepare('DELETE FROM cortex_sync_tombstones WHERE resource_type = ? AND resource_id = ?').run('page', id);
        });
        return id;
    }

    updatePage(id, title, content) {
        const stmt = this.db.prepare(
            'UPDATE workspace_pages SET title = ?, content = ?, updated_at = CURRENT_TIMESTAMP, dirty = 1 WHERE id = ?'
        );
        return stmt.run(title, encryptText(content), id).changes > 0;
    }

    getPage(id) {
        const row = this.db.prepare('SELECT * FROM workspace_pages WHERE id = ?').get(id);
        if (!row) return null;
        return {
            id: row.id,
            title: row.title,
            content: decryptText(row.content),
            parentId: row.parent_id,
            createdAt: row.created_at,
            updatedAt: row.updated_at
        };
    }

    getPages() {
        const rows = this.db.prepare('SELECT id, title, parent_id, created_at, updated_at FROM workspace_pages ORDER BY created_at DESC').all();
        return rows.map(r => ({
            id: r.id,
            title: r.title,
            parentId: r.parent_id,
            createdAt: r.created_at,
            updatedAt: r.updated_at
        }));
    }

    deletePage(id) {
        this.transaction(() => {
            const children = this.db.prepare('SELECT id FROM workspace_pages WHERE parent_id = ?').all(id);
            const deleted = this.db.prepare('DELETE FROM workspace_pages WHERE id = ?').run(id);
            this.db.prepare('DELETE FROM workspace_pages WHERE parent_id = ?').run(id);
            if (deleted.changes) this.recordTombstone('page', id);
            children.forEach((c) => this.recordTombstone('page', c.id));
        });
    }

    // ── Optional cloud sync (dirty-tracking + tombstones) ────────────────
    // Used only by services/cloud/syncEngine.js - every method here is a
    // no-op from the local-first app's point of view when cloud sync is
    // disabled, since nothing calls them.

    transaction(work) {
        return this.db.transaction(work)();
    }

    ensureNoteSyncId(id) {
        const row = this.db.prepare('SELECT sync_id FROM notes WHERE id = ?').get(id);
        if (row?.sync_id) return row.sync_id;
        const syncId = crypto.randomUUID();
        this.db.prepare('UPDATE notes SET sync_id = ? WHERE id = ?').run(syncId, id);
        return syncId;
    }

    getPendingSyncResources() {
        for (const { id } of this.db.prepare('SELECT id FROM notes WHERE dirty = 1 AND sync_id IS NULL').all()) {
            this.ensureNoteSyncId(id);
        }
        return this.db.prepare(`
            SELECT 'note' AS resourceType, sync_id AS resourceId FROM notes WHERE dirty = 1
            UNION
            SELECT 'page', id FROM workspace_pages WHERE dirty = 1
            UNION
            SELECT resource_type, resource_id FROM cortex_sync_tombstones WHERE synced = 0
        `).all();
    }

    markNoteSynced(id) {
        this.db.prepare('UPDATE notes SET dirty = 0 WHERE id = ?').run(id);
    }

    upsertNoteFromCloud({ syncId, title, content, type, dueDate, completed }) {
        const existing = this.db.prepare('SELECT id FROM notes WHERE sync_id = ?').get(syncId);
        if (existing) {
            this.db.prepare(
                'UPDATE notes SET title = ?, content = ?, type = ?, due_date = ?, completed = ?, dirty = 0 WHERE id = ?'
            ).run(title, encryptText(content), type, dueDate, completed ? 1 : 0, existing.id);
        } else {
            this.db.prepare(
                'INSERT INTO notes (title, content, type, due_date, completed, dirty, sync_id) VALUES (?, ?, ?, ?, ?, 0, ?)'
            ).run(title, encryptText(content), type, dueDate, completed ? 1 : 0, syncId);
        }
    }

    markPageSynced(id) {
        this.db.prepare('UPDATE workspace_pages SET dirty = 0 WHERE id = ?').run(id);
    }

    getPendingSyncChange(resourceType, resourceId) {
        if (resourceType === 'note') {
            const row = this.db.prepare('SELECT * FROM notes WHERE sync_id = ? AND dirty = 1').get(resourceId);
            if (row) return { deleted: false, value: noteSyncValue(row), localId: row.id };
        } else if (resourceType === 'page') {
            const row = this.db.prepare('SELECT * FROM workspace_pages WHERE id = ? AND dirty = 1').get(resourceId);
            if (row) return { deleted: false, value: pageSyncValue(row), localId: row.id };
        }

        const tombstone = this.db.prepare(
            'SELECT 1 FROM cortex_sync_tombstones WHERE resource_type = ? AND resource_id = ? AND synced = 0'
        ).get(resourceType, resourceId);
        return tombstone ? { deleted: true, value: null } : null;
    }

    saveSyncConflictCopy(resourceType, value) {
        const title = `${value.title} (conflict copy)`;
        if (resourceType === 'note') {
            const id = this.addNote(title, value.content, value.type, value.dueDate);
            if (value.completed) this.toggleNoteComplete(id);
        } else {
            this.createPage(crypto.randomUUID(), title, value.content, value.parentId);
        }
        return title;
    }

    upsertPageFromCloud({ id, title, content, parentId }) {
        const existing = this.db.prepare('SELECT id FROM workspace_pages WHERE id = ?').get(id);
        if (existing) {
            this.db.prepare(
                'UPDATE workspace_pages SET title = ?, content = ?, parent_id = ?, dirty = 0 WHERE id = ?'
            ).run(title, encryptText(content), parentId, id);
        } else {
            this.db.prepare(
                'INSERT INTO workspace_pages (id, title, content, parent_id, dirty) VALUES (?, ?, ?, ?, 0)'
            ).run(id, title, encryptText(content), parentId);
        }
    }

    applyRemoteDelete(resourceType, resourceId) {
        if (resourceType === 'note') {
            this.db.prepare('DELETE FROM notes WHERE sync_id = ?').run(resourceId);
        } else if (resourceType === 'page') {
            this.db.prepare('DELETE FROM workspace_pages WHERE id = ?').run(resourceId);
        }
    }

    recordTombstone(resourceType, resourceId) {
        this.db.prepare(
            'INSERT OR REPLACE INTO cortex_sync_tombstones (resource_type, resource_id, deleted_at, synced) VALUES (?, ?, CURRENT_TIMESTAMP, 0)'
        ).run(resourceType, resourceId);
    }

    markTombstoneSynced(resourceType, resourceId) {
        this.db.prepare(
            'UPDATE cortex_sync_tombstones SET synced = 1 WHERE resource_type = ? AND resource_id = ?'
        ).run(resourceType, resourceId);
    }

    getSyncVersion(resourceType, resourceId) {
        const row = this.db.prepare(
            'SELECT server_version FROM cortex_sync_versions WHERE resource_type = ? AND resource_id = ?'
        ).get(resourceType, resourceId);
        return row ? row.server_version : 0;
    }

    setSyncVersion(resourceType, resourceId, serverVersion) {
        this.db.prepare(
            `INSERT INTO cortex_sync_versions (resource_type, resource_id, server_version) VALUES (?, ?, ?)
             ON CONFLICT (resource_type, resource_id) DO UPDATE SET server_version = excluded.server_version`
        ).run(resourceType, resourceId, serverVersion);
    }

    getSyncState(key) {
        return this.db.prepare('SELECT value FROM cortex_sync_state WHERE key = ?').get(key)?.value ?? null;
    }

    setSyncState(key, value) {
        this.db.prepare(
            `INSERT INTO cortex_sync_state (key, value) VALUES (?, ?)
             ON CONFLICT (key) DO UPDATE SET value = excluded.value`
        ).run(key, value);
    }
}

module.exports = { initializeDatabase, getDatabase, DatabaseWrapper };
