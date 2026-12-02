const { open } = require('node:fs/promises');
const { extname } = require('node:path');
const { createHash } = require('node:crypto');
const { Worker } = require('node:worker_threads');
const MAX_PDF_BYTES = 25 * 1024 * 1024;

async function readPdf(filePath) {
    if (extname(filePath).toLowerCase() !== '.pdf') throw new Error('Select a PDF document.');
    const file = await open(filePath, 'r');
    try {
        const metadata = await file.stat();
        if (!metadata.isFile()) throw new Error('Select a regular PDF file.');
        const { size } = metadata;
        if (size > MAX_PDF_BYTES) throw new Error('PDF exceeds the 25 MB import limit.');
        const buffer = Buffer.alloc(size + 1);
        let bytesRead = 0;
        while (bytesRead < buffer.length) {
            const { bytesRead: count } = await file.read(buffer, bytesRead, buffer.length - bytesRead, bytesRead);
            if (count === 0) break;
            bytesRead += count;
        }
        if (size !== bytesRead) throw new Error('The PDF changed while it was being read.');
        if (!buffer.subarray(0, Math.min(1024, bytesRead)).includes('%PDF-')) {
            throw new Error('The selected file does not contain a PDF header.');
        }
        return buffer.subarray(0, bytesRead);
    } finally {
        await file.close();
    }
}

function extractPages(original) {
    return new Promise((resolve, reject) => {
        const worker = new Worker(require.resolve('./pdf-worker'), {
            workerData: original,
            resourceLimits: { maxOldGenerationSizeMb: 192 },
        });
        const timer = setTimeout(() => {
            reject(new Error('PDF extraction exceeded the time limit.'));
            void worker.terminate();
        }, 30_000);
        worker.once('message', ({ pages, error }) => {
            if (error) reject(new Error(error));
            else resolve(pages);
        });
        worker.once('error', () => reject(new Error('Could not read the PDF.')));
        worker.once('exit', () => {
            clearTimeout(timer);
            reject(new Error('PDF extraction stopped before it completed.'));
        });
    });
}

async function normalizePdf(filePath) {
    const original = await readPdf(filePath);
    return normalizePdfBytes(original);
}

async function normalizePdfBytes(original) {
    const pages = await extractPages(original);
    const chunks = [];
    const pagesNeedingReview = [];
    for (const [index, page] of pages.entries()) {
        const pageNumber = index + 1;
        const text = page.normalize('NFC').replace(/\u0000/g, '').trim();
        if (!text) {
            pagesNeedingReview.push(pageNumber);
            continue;
        }
        for (const { content } of chunkText(text)) {
            if (content) chunks.push({ pageNumber, content, chunkIndex: chunks.length });
        }
    }
    return { original, checksum: createHash('sha256').update(original).digest('hex'), chunks, pagesNeedingReview };
}

/**
 * Split text into overlapping chunks
 */
function chunkText(text, chunkSize = 512, overlap = 50) {
    if (!Number.isSafeInteger(chunkSize) || chunkSize < 1 || !Number.isSafeInteger(overlap) || overlap < 0 || overlap >= chunkSize) {
        throw new RangeError('Chunk overlap must be smaller than the positive chunk size.');
    }
    // Clean up text
    const cleanText = text
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/\s+/g, ' ')
        .trim();

    if (cleanText.length <= chunkSize) {
        return [{ content: cleanText, chunkIndex: 0 }];
    }

    const chunks = [];
    let start = 0;
    let chunkIndex = 0;

    while (start < cleanText.length) {
        let end = Math.min(start + chunkSize, cleanText.length);

        // Try to break at a sentence boundary
        if (end < cleanText.length) {
            const lastPeriod = cleanText.lastIndexOf('. ', end - 1);
            if (lastPeriod > start + Math.max(chunkSize / 2, overlap)) {
                end = lastPeriod + 1;
            }
        }

        const chunk = cleanText.slice(start, end).trim();
        if (chunk) {
            chunks.push({ content: chunk, chunkIndex });
            chunkIndex++;
        }

        if (end === cleanText.length) break;
        start = Math.max(start + 1, end - overlap);
    }

    return chunks;
}

module.exports = { normalizePdf, normalizePdfBytes, chunkText };
