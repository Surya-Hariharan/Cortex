const path = require('node:path');
const { parentPort, workerData } = require('node:worker_threads');

async function readPages() {
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const packagePath = path.dirname(require.resolve('pdfjs-dist/package.json'));
    const job = getDocument({
        data: new Uint8Array(workerData),
        isEvalSupported: false,
        standardFontDataUrl: path.join(packagePath, 'standard_fonts') + '/',
        cMapUrl: path.join(packagePath, 'cmaps') + '/',
        useWasm: false,
    });
    try {
        const pdf = await job.promise;
        if (pdf.numPages > 500) throw new Error('The PDF exceeds the 500-page import limit.');
        const pages = [];
        let characters = 0;
        for (let number = 1; number <= pdf.numPages; number++) {
            const page = await pdf.getPage(number);
            const { items } = await page.getTextContent();
            const text = items.map((item) => typeof item.str === 'string' ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('');
            characters += text.length;
            if (characters > 2_000_000) throw new Error('The PDF exceeds the extracted-text limit.');
            pages.push(text);
            page.cleanup();
        }
        return pages;
    } finally {
        await job.destroy();
    }
}

readPages().then(
    (pages) => parentPort.postMessage({ pages }),
    (error) => parentPort.postMessage({
        error: error.name === 'PasswordException' ? 'This PDF is password protected.'
            : error.message?.startsWith('The PDF exceeds') ? error.message : 'Could not parse the PDF.',
    }),
);
