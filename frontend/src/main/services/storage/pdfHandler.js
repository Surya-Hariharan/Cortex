const fs = require('fs');
const path = require('path');
const MAX_PDF_BYTES = 25 * 1024 * 1024;

/**
 * Extract text from a PDF file and chunk it
 * @param {string} filePath - absolute path to the PDF
 * @param {number} chunkSize - characters per chunk
 * @param {number} overlap - overlap between chunks
 * @returns {Promise<Array<{content: string, chunkIndex: number}>>}
 */
async function extractPdfText(filePath, chunkSize = 512, overlap = 50) {
    if (path.extname(filePath).toLowerCase() !== '.pdf') throw new Error('Select a PDF document.');
    const file = await fs.promises.open(filePath, 'r');
    let buffer;
    try {
        const { size } = await file.stat();
        if (size > MAX_PDF_BYTES) throw new Error('PDF exceeds the 25 MB import limit.');
        buffer = await file.readFile();
        if (buffer.length > MAX_PDF_BYTES) throw new Error('PDF exceeds the 25 MB import limit.');
    } finally {
        await file.close();
    }
    // Load the parser only when a PDF is imported so chunking can run on its own.
    // Use .default || mod to support both the real CJS export and ESM-interop mocks.
    const pdfParseModule = require('pdf-parse');
    const pdfParse = pdfParseModule.default || pdfParseModule;
    const data = await pdfParse(buffer);
    const text = data.text || '';

    if (!text.trim()) {
        return [{ content: `[Empty PDF: ${path.basename(filePath)}]`, chunkIndex: 0 }];
    }

    return chunkText(text, chunkSize, overlap);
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

module.exports = { extractPdfText, chunkText };
