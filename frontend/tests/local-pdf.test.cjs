const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { normalizePdf } = require('../src/main/services/storage/pdf-handler');
const { createPdfTokenHasher } = require('../src/main/services/storage/local-pdf-search');
const { encryptText, _encryptBuffer } = require('../src/main/services/storage/encryption');
const { initializeDatabase, getDatabase } = require('../src/main/services/storage/database');
const keyStore = require('../src/main/services/storage/keyStore');

function mixedPdf() {
    const page = 'BT /F1 12 Tf 10 50 Td (Kirchhoff circuit law) Tj ET';
    const objects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 /MediaBox [0 0 200 200] >>',
        '<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>',
        '<< /Type /Page /Parent 2 0 R >>',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        `<< /Length ${page.length} >>\nstream\n${page}\nendstream`,
    ];
    let pdf = '%PDF-1.4\n';
    const offsets = objects.map((object, index) => {
        const offset = pdf.length;
        pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
        return offset;
    });
    const xref = pdf.length;
    const entries = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${entries}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Buffer.from(pdf);
}

test('offline import preserves PDF bytes, flags blank pages, and scopes evidence by account and stream', async (t) => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cortex-pdf-test-'));
    const file = path.join(temp, 'lecture.pdf');
    const sqlite = initializeDatabase(':memory:');
    t.after(() => {
        sqlite.close();
        keyStore._reset();
        fs.unlinkSync(file);
        fs.rmdirSync(temp);
    });
    keyStore._reset(randomBytes(32));
    const source = mixedPdf();
    fs.writeFileSync(file, source);
    const pdf = await normalizePdf(file);
    assert.deepEqual(pdf.pagesNeedingReview, [2]);
    assert.match(pdf.chunks[0].content, /Kirchhoff circuit law/);
    assert.equal(pdf.chunks[0].pageNumber, 1);

    const db = getDatabase();
    const owner = db.createUser('owner@example.invalid', 'fixture', 'Owner');
    const other = db.createUser('other@example.invalid', 'fixture', 'Other');
    const saved = db.saveLocalPdf(owner, 'electronics', 'Lecture', pdf);
    assert.deepEqual(db.getLocalPdf(owner, 'electronics', saved.id).original, source);
    assert.notDeepEqual(sqlite.prepare('SELECT original FROM local_pdf_originals WHERE owner_id = ? AND checksum = ?').get(owner, pdf.checksum).original, source);
    assert.equal(db.saveLocalPdf(owner, 'electronics', 'Duplicate', pdf).id, saved.id);
    assert.equal(db.searchLocalPdfs(owner, 'electronics', 'circuit')[0].pageNumber, 1);
    assert.deepEqual(db.searchLocalPdfs(other, 'electronics', 'circuit'), []);
    assert.deepEqual(db.searchLocalPdfs(owner, 'mechanical', 'circuit'), []);
    assert.equal(db.getLocalPdf(other, 'electronics', saved.id), null);
    assert.equal(db.getLocalPdf(owner, 'mechanical', saved.id), null);
    assert.equal(db.listLocalPdfs(owner, 'electronics')[0].status, 'review');
    assert.deepEqual(db.listLocalPdfs(other, 'electronics'), []);
    assert.equal(db.reindexLocalPdf(other, 'electronics', saved.id, pdf), false);
    assert.equal(db.reindexLocalPdf(owner, 'electronics', saved.id, { ...pdf, checksum: 'wrong' }), false);
    assert.throws(() => db.reindexLocalPdf(owner, 'electronics', saved.id, {
        ...pdf, chunks: [...pdf.chunks, ...pdf.chunks],
    }));
    assert.equal(db.searchLocalPdfs(owner, 'electronics', 'circuit').length, 1);
    assert.equal(db.reindexLocalPdf(owner, 'electronics', saved.id, pdf), true);
    assert.equal(db.deleteLocalPdf(other, 'electronics', saved.id), false);
    assert.equal(db.deleteLocalPdf(owner, 'electronics', saved.id), true);
    assert.deepEqual(db.searchLocalPdfs(owner, 'electronics', 'circuit'), []);
    assert.equal(sqlite.prepare('SELECT count(*) as total FROM local_pdf_chunks').get().total, 0);
    assert.notEqual(db.saveLocalPdf(owner, 'electronics', 'Lecture again', pdf).id, saved.id);
    const project = db.createLocalProject(owner, 'Electronics project');
    const projectPdf = db.saveLocalPdf(owner, project.stream, 'Project lecture', pdf);
    const otherPdf = db.saveLocalPdf(other, 'electronics', 'Other account lecture', pdf);
    assert.equal(sqlite.prepare('SELECT count(*) FROM local_pdf_originals WHERE owner_id = ?').pluck().get(owner), 1);
    assert.equal(sqlite.prepare('SELECT count(*) FROM local_pdf_originals').pluck().get(), 2);
    assert.deepEqual(db.getLocalPdf(owner, project.stream, projectPdf.id).original, source);
    assert.equal(db.getLocalPdf(owner, project.stream, projectPdf.id).title, 'Project lecture');
    assert.equal(db.searchLocalPdfs(owner, project.stream, 'circuit')[0].docId, projectPdf.id);
    const hashInLibrary = createPdfTokenHasher(owner, 'electronics')('circuit')[0];
    const hashInProject = createPdfTokenHasher(owner, project.stream)('circuit')[0];
    assert.notDeepEqual(hashInLibrary, hashInProject);
    assert.notDeepEqual(hashInLibrary, createPdfTokenHasher(other, 'electronics')('circuit')[0]);
    assert.deepEqual(db.searchLocalPdfs(owner, project.stream, 'CＩRCUIT circuit missing')[0].score, 0.5);
    assert.equal(db.reindexLocalPdf(owner, project.stream, projectPdf.id, {
        ...pdf, chunks: [{ chunkIndex: 0, pageNumber: 2, content: 'Updated project evidence' }],
    }), true);
    assert.deepEqual(db.searchLocalPdfs(owner, project.stream, 'circuit'), []);
    assert.equal(db.searchLocalPdfs(owner, project.stream, 'evidence')[0].pageNumber, 2);
    assert.equal(db.searchLocalPdfs(owner, 'electronics', 'circuit').length, 1);
    assert.equal(db.hasLocalProject(other, project.id), false);
    assert.deepEqual(db.listLocalProjects(other), []);
    assert.equal(db.renameLocalProject(other, project.id, 'Wrong account'), false);
    assert.equal(db.renameLocalProject(owner, project.id, 'Lab project'), true);
    assert.equal(db.listLocalProjects(owner)[0].title, 'Lab project');
    assert.equal(db.deleteLocalProject(other, project.id), false);
    assert.equal(db.deleteLocalProject(owner, project.id), true);
    assert.deepEqual(db.listLocalPdfs(owner, project.stream), []);
    const remaining = db.listLocalPdfs(owner, 'electronics');
    assert.equal(remaining.length, 1);
    assert.deepEqual(db.getLocalPdf(owner, 'electronics', remaining[0].id).original, source);
    assert.equal(db.deleteLocalPdf(owner, 'electronics', remaining[0].id), true);
    assert.equal(sqlite.prepare('SELECT count(*) FROM local_pdf_originals WHERE owner_id = ?').pluck().get(owner), 0);
    assert.deepEqual(db.getLocalPdf(other, 'electronics', otherPdf.id).original, source);
    fs.writeFileSync(file, 'This is not a PDF');
    await assert.rejects(normalizePdf(file), /PDF header/);
});

test('existing libraries migrate deduplicated originals and searchable chunks without changing document IDs', (t) => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'cortex-pdf-upgrade-'));
    const filename = path.join(temp, 'cortex.db');
    const legacy = new (require('better-sqlite3'))(filename);
    const key = randomBytes(32);
    keyStore._reset(key);
    let sqlite;
    t.after(() => {
        if (legacy.open) legacy.close();
        if (sqlite?.open) sqlite.close();
        keyStore._reset();
        fs.unlinkSync(filename);
        fs.rmdirSync(temp);
    });
    legacy.exec(`
        CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL, full_name TEXT NOT NULL, created_at TEXT);
        INSERT INTO users (id, email, password_hash, full_name) VALUES (1, 'legacy@example.test', 'test', 'Legacy');
        CREATE TABLE local_pdf_sources (
            id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id INTEGER NOT NULL REFERENCES users(id),
            stream TEXT NOT NULL, checksum TEXT NOT NULL, title TEXT NOT NULL,
            original BLOB NOT NULL, original_size INTEGER NOT NULL, pages_needing_review TEXT NOT NULL,
            created_at TEXT NOT NULL, UNIQUE(owner_id, stream, checksum)
        );
        CREATE TABLE local_pdf_chunks (
            source_id INTEGER NOT NULL REFERENCES local_pdf_sources(id) ON DELETE CASCADE,
            ordinal INTEGER NOT NULL, page_number INTEGER NOT NULL, content TEXT NOT NULL,
            PRIMARY KEY (source_id, ordinal)
        );
    `);
    const original = mixedPdf();
    const source = legacy.prepare("INSERT INTO local_pdf_sources VALUES (?, 1, ?, 'checksum', ?, ?, ?, '[]', '2020-01-01 00:00:00')");
    source.run(9, 'general', encryptText('Original title'), _encryptBuffer(original, key), original.length);
    source.run(12, 'project-first', encryptText('Project title'), _encryptBuffer(original, key), original.length);
    const chunks = legacy.prepare('INSERT INTO local_pdf_chunks VALUES (?, 0, ?, ?)');
    chunks.run(9, 1, encryptText('Café statements'));
    chunks.run(12, 2, encryptText('Café experiments'));
    legacy.exec("UPDATE sqlite_sequence SET seq = 30 WHERE name = 'local_pdf_sources'");
    legacy.close();

    keyStore._reset();
    assert.throws(() => initializeDatabase(filename), /KeyStore/);
    const rolledBack = new (require('better-sqlite3'))(filename);
    try {
        assert.equal(rolledBack.prepare('SELECT COUNT(original) FROM local_pdf_sources').pluck().get(), 2);
    } finally {
        rolledBack.close();
    }

    keyStore._reset(key);
    sqlite = initializeDatabase(filename);
    const db = getDatabase();
    assert.equal(sqlite.prepare('SELECT COUNT(*) FROM local_pdf_originals').pluck().get(), 1);
    assert.deepEqual(sqlite.pragma('foreign_key_check'), []);
    assert.deepEqual(db.getLocalPdf(1, 'project-first', 12), { title: 'Project title', original });
    assert.equal(db.listLocalPdfs(1, 'general')[0].created_at, '2020-01-01T00:00:00Z');
    assert.deepEqual(db.searchLocalPdfs(1, 'general', 'CAFE\u0301 experiments'), [{
        docId: 9, title: 'Original title', content: 'Café statements', pageNumber: 1, chunkIndex: 0, score: 0.5,
    }]);
    assert.equal(db.searchLocalPdfs(1, 'project-first', 'café')[0].pageNumber, 2);
    assert.equal(db.saveLocalPdf(1, 'third', 'New link', {
        checksum: 'checksum', original, chunks: [], pagesNeedingReview: [],
    }).id, 31);
    sqlite.close();
    sqlite = initializeDatabase(filename);
    assert.equal(getDatabase().searchLocalPdfs(1, 'general', 'café')[0].docId, 9);
});
