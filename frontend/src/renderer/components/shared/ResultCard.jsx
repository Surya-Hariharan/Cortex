import React, { useState } from 'react';

const SUBJECT_COLORS = {
    'Thermodynamics': { bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-200' },
    'Data Structures': { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
    'Linear Algebra': { bg: 'bg-synapse-50', text: 'text-synapse-700', border: 'border-synapse-200' },
    'Organic Chemistry': { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
    'Machine Learning': { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
    'Quantum Mechanics': { bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-200' },
    'Operating Systems': { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
    'Calculus': { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
    'Computer Networks': { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
    'Probability & Statistics': { bg: 'bg-synapse-50', text: 'text-synapse-700', border: 'border-synapse-200' },
};

const DEFAULT_COLOR = { bg: 'bg-dark-100 dark:bg-dark-800', text: 'text-dark-600 dark:text-dark-300', border: 'border-dark-200 dark:border-dark-700' };

function generateExplanation(result) {
    return result.relevancePercent + '% of the query terms match this passage.';
}

function getScoreColor(score) {
    if (score >= 0.8) return 'from-emerald-400 to-emerald-500';
    if (score >= 0.6) return 'from-synapse-500 to-synapse-600';
    if (score >= 0.4) return 'from-amber-400 to-amber-500';
    return 'from-dark-300 to-dark-400';
}

export default function ResultCard({ result, index, onToast }) {
    const [saving, setSaving] = useState(false);
    const [isExpanded, setIsExpanded] = useState(false);

    const colors = SUBJECT_COLORS[result.subject] || DEFAULT_COLOR;
    const scoreColor = getScoreColor(result.score);
    const delay = `stagger-${Math.min(index + 1, 5)}`;

    const saveOriginal = async () => {
        if (saving) return;
        setSaving(true);
        try {
            const response = await window.electronAPI.saveOriginalPdf(result.docId, result.stream);
            if (response.error) throw new Error(response.error);
            if (response.success) onToast?.('Original PDF saved.', 'success');
        } catch (error) {
            onToast?.(error.message, 'error');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className={`glass-panel dark:bg-dark-900/80 dark:border-dark-700/60 p-4 animate-slide-up ${delay} hover:border-dark-300 dark:hover:border-dark-500 hover:shadow-md transition-all duration-200 group`}>
            {/* Top row: rank, title, subject, score */}
            <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                    {/* Rank badge */}
                    <div className="flex-shrink-0 w-7 h-7 rounded-lg bg-dark-100 dark:bg-dark-800 flex items-center justify-center text-xs font-bold text-dark-500 dark:text-dark-400 border border-dark-200 dark:border-dark-700">
                        {result.rank}
                    </div>

                    <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-bold text-dark-800 dark:text-dark-50 truncate">{result.title}</h3>
                        <div className="flex items-center gap-2 mt-0.5">
                            <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-bold rounded-md border ${colors.bg} ${colors.text} ${colors.border}`}>
                                {result.subject}
                            </span>
                            <span className="text-[10px] text-dark-400 dark:text-dark-500 font-medium">Page {result.pageNumber}</span>
                        </div>
                    </div>
                </div>

                {/* Score + expand */}
                <div className="flex items-start gap-2 flex-shrink-0">
                    <div className="text-right">
                        <div className="text-lg font-extrabold text-dark-700 dark:text-dark-200">{result.relevancePercent}%</div>
                        <div className="w-16 h-1.5 bg-dark-200 dark:bg-dark-800 rounded-full mt-1 overflow-hidden shadow-inner">
                            <div
                                className={`score-bar ${scoreColor}`}
                                style={{ width: `${result.relevancePercent}%` }}
                            />
                        </div>
                    </div>
                    <button
                        onClick={() => setIsExpanded((v) => !v)}
                        className="mt-1.5 w-5 h-5 flex items-center justify-center text-dark-400 dark:text-dark-500 hover:text-dark-700 dark:hover:text-dark-200 bg-dark-50 dark:bg-dark-800/50 hover:bg-dark-100 dark:hover:bg-dark-700 rounded transition-all duration-200"
                        title="Explain why this matched"
                    >
                        <svg
                            width="14" height="14" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                            style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}
                        >
                            <polyline points="6 9 12 15 18 9" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Content preview */}
            <p className="text-xs text-dark-600 dark:text-dark-300 font-medium leading-relaxed mt-2 line-clamp-3">
                {result.content}
            </p>

            {/* Expand: why this matched */}
            {isExpanded && (
                <div className="mt-3 p-3 bg-synapse-50/50 dark:bg-synapse-900/10 rounded-lg border border-synapse-200/50 dark:border-synapse-800/30 animate-slide-down shadow-sm">
                    <div className="flex items-center gap-1.5 mb-1.5">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-synapse-600 dark:text-synapse-500">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                        <span className="text-[10px] font-bold text-synapse-700 dark:text-synapse-400 uppercase tracking-wider">Why this matched</span>
                    </div>
                    <p className="text-[11px] text-dark-600 dark:text-dark-300 font-medium leading-relaxed">
                        {generateExplanation(result)}
                    </p>
                </div>
            )}

            {/* AI Actions */}
            <div className="flex items-center gap-1.5 mt-3 pt-2.5 border-t border-dark-100 dark:border-dark-800 overflow-x-auto">
                {[
                    { label: 'Summarize', emoji: '📋' },
                    { label: 'Explain', emoji: '💡' },
                    { label: 'Quiz', emoji: '❓' },
                    { label: 'Citations', emoji: '📎' },
                    { label: 'Flashcards', emoji: '🃏' },
                ].map(action => (
                    <button
                        key={action.label}
                        onClick={() => onToast(`${action.label}: AI processing "${result.title}"...`)}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold text-slate-500 dark:text-dark-400 hover:text-synapse-600 dark:hover:text-synapse-400 bg-slate-50 dark:bg-dark-800/50 hover:bg-synapse-50 dark:hover:bg-synapse-900/20 border border-slate-200 dark:border-dark-700 hover:border-synapse-200 dark:hover:border-synapse-800 transition-all whitespace-nowrap"
                    >
                        <span>{action.emoji}</span> {action.label}
                    </button>
                ))}
            </div>

            <div className="flex justify-end mt-2 pt-2 border-t border-dark-100/50 dark:border-dark-800/50">
                <button type="button" disabled={saving} onClick={saveOriginal}
                    className="rounded-lg border border-dark-200 px-3 py-1 text-xs font-semibold dark:border-dark-700">
                    {saving ? 'Saving…' : 'Save original PDF'}
                </button>
            </div>
        </div>
    );
}
