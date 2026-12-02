function tokens(text) {
    return text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

function searchLocalPdf(query, chunks, limit = 5) {
    const terms = new Set(tokens(query));
    if (!terms.size) return [];
    const results = [];
    for (const chunk of chunks) {
        const words = new Set(tokens(chunk.content));
        const matched = Array.from(terms).filter((term) => words.has(term)).length;
        if (!matched) continue;
        results.push({ ...chunk, score: matched / terms.size });
        results.sort((a, b) => b.score - a.score);
        if (results.length > limit) results.pop();
    }
    return results;
}

module.exports = { searchLocalPdf };
