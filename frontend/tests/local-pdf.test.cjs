const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { normalizePdf } = require('../src/main/services/storage/pdfHandler');
const { searchLocalPdf } = require('../src/main/services/storage/localPdfSearch');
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
    assert.notDeepEqual(sqlite.prepare('SELECT original FROM local_pdf_sources WHERE id = ?').get(saved.id).original, source);
    assert.equal(db.saveLocalPdf(owner, 'electronics', 'Duplicate', pdf).id, saved.id);
    assert.equal(searchLocalPdf('circuit', db.localPdfChunks(owner, 'electronics'))[0].pageNumber, 1);
    assert.deepEqual(searchLocalPdf('circuit', db.localPdfChunks(other, 'electronics')), []);
    assert.deepEqual(searchLocalPdf('circuit', db.localPdfChunks(owner, 'mechanical')), []);
    assert.equal(db.getLocalPdf(other, 'electronics', saved.id), null);
    assert.equal(db.getLocalPdf(owner, 'mechanical', saved.id), null);
    assert.equal(db.listLocalPdfs(owner, 'electronics')[0].status, 'review');
    assert.deepEqual(db.listLocalPdfs(other, 'electronics'), []);
    assert.equal(db.deleteLocalPdf(other, 'electronics', saved.id), false);
    assert.equal(db.deleteLocalPdf(owner, 'electronics', saved.id), true);
    assert.deepEqual(searchLocalPdf('circuit', db.localPdfChunks(owner, 'electronics')), []);
    assert.equal(sqlite.prepare('SELECT count(*) as total FROM local_pdf_chunks').get().total, 0);
    assert.notEqual(db.saveLocalPdf(owner, 'electronics', 'Lecture again', pdf).id, saved.id);
    fs.writeFileSync(file, 'This is not a PDF');
    await assert.rejects(normalizePdf(file), /PDF header/);
});
