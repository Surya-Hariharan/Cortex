import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Zap, X, Paperclip } from 'lucide-react';
import PromptBar from '../shared/PromptBar';
import ResultCard from '../shared/ResultCard';
import { search as searchApi } from '../../services/api.js';

const SEARCH_STAGES = [
    'Searching this stream…',
];

export default function SearchTab({ onToast, onUploadPdf, userStream, savedState, onFirstSearch, onSearchComplete, isProject = false }) {
    const [query, setQuery] = useState('');
    const [messages, setMessages] = useState([]);
    const [isSearching, setIsSearching] = useState(false);
    const [searchStage, setSearchStage] = useState(-1);

    const inputRef = useRef(null);
    const messagesEndRef = useRef(null);
    const pendingSearchRef = useRef(null);
    const stageTimerRef = useRef(null);
    const firstSearchReportedRef = useRef(!!savedState?.query);


    // Auto-focus
    useEffect(() => { inputRef.current?.focus(); }, []);

    // Scroll to bottom on new messages
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    useEffect(() => () => {
        pendingSearchRef.current = null;
        clearInterval(stageTimerRef.current);
    }, []);

    // Restore saved state as chat messages
    useEffect(() => {
        if (savedState?.query && messages.length === 0) {
            const msgs = [{ id: 'saved-user', role: 'user', content: savedState.query }];
            if (savedState.synthesizedAnswer) {
                msgs.push({
                    id: 'saved-ai',
                    role: 'ai',
                    content: savedState.synthesizedAnswer,
                    results: savedState.results || [],
                    isStreaming: false,
                });
            }
            setMessages(msgs);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Core submit logic - accepts the query string directly
    const submitQuery = useCallback(async (userQuery) => {
        if (!userQuery.trim() || pendingSearchRef.current) return;

        if (stageTimerRef.current) clearInterval(stageTimerRef.current);

        const aiMsgId = `ai-${Date.now()}`;
        const pendingSearch = { messageId: aiMsgId };
        pendingSearchRef.current = pendingSearch;
        setMessages(prev => [
            ...prev,
            { id: `user-${Date.now()}`, role: 'user', content: userQuery },
            { id: aiMsgId, role: 'ai', content: '', isStreaming: true, results: null },
        ]);
        setIsSearching(true);
        setSearchStage(0);

        if (!firstSearchReportedRef.current) {
            firstSearchReportedRef.current = true;
            onFirstSearch?.(userQuery);
        }

        let stage = 0;
        stageTimerRef.current = setInterval(() => {
            stage = Math.min(stage + 1, SEARCH_STAGES.length - 1);
            setSearchStage(stage);
        }, 160);

        try {
            const [res] = await Promise.all([
                searchApi.query(userQuery, userStream),
                new Promise(r => setTimeout(r, 640)),
            ]);
            if (pendingSearchRef.current !== pendingSearch) return;
            clearInterval(stageTimerRef.current);
            setSearchStage(-1);

            const uiResults = (res.results || []).map((r, idx) => ({
                rank: idx + 1,
                docId: r.docId,
                title: r.title,
                subject: 'Library',
                content: r.content,
                score: r.score,
                relevancePercent: Math.round(r.score * 100),
                chunkIndex: r.chunkIndex,
                pageNumber: r.pageNumber,
                stream: userStream,
            }));

            onSearchComplete?.({ query: userQuery, results: uiResults.slice(0, 3), searchMeta: { total: res.total || uiResults.length } });

            if (uiResults.length > 0) {
                setMessages(prev => prev.map(m => m.id === aiMsgId
                    ? { ...m, results: uiResults, content: 'Matching passages from your PDFs.', isStreaming: false }
                    : m));
            } else {
                setMessages(prev => prev.map(m =>
                    m.id === aiMsgId ? { ...m, isStreaming: false, content: 'No relevant documents found in your library. Try uploading more study materials.' } : m
                ));
            }
        } catch (error) {
            if (pendingSearchRef.current !== pendingSearch) return;
            onToast?.('Search failed: ' + error.message, 'error');
            setMessages(prev => prev.map(m =>
                m.id === aiMsgId ? { ...m, isStreaming: false, content: 'Search failed. Please try again.' } : m
            ));
        } finally {
            if (pendingSearchRef.current === pendingSearch) {
                pendingSearchRef.current = null;
                clearInterval(stageTimerRef.current);
                setIsSearching(false);
                setSearchStage(-1);
            }
        }
    }, [onFirstSearch, onSearchComplete, onToast, userStream]);

    const stopSearch = () => {
        const pendingSearch = pendingSearchRef.current;
        if (!pendingSearch) return;
        pendingSearchRef.current = null;
        clearInterval(stageTimerRef.current);
        setIsSearching(false);
        setSearchStage(-1);
        setMessages(prev => prev.map(message => message.id === pendingSearch.messageId
            ? { ...message, content: 'Search stopped.', isStreaming: false }
            : message));
        inputRef.current?.focus();
    };

    const handleSuggestion = (q) => {
        setQuery('');
        submitQuery(q);
    };

    const promptBox = (

                    <PromptBar
                        value={query}
                        onChange={setQuery}
                        onSend={handleSuggestion}
                        placeholder={isProject ? "Search project PDFs…" : "Search your study materials…"}
                        inputRef={inputRef}
                        busy={isSearching}
                        onStop={stopSearch}
                    >
                        <button type="button" className="cortex-prompt__tool" onClick={() => onUploadPdf?.()}
                            aria-label="Import PDF" title="Import PDF">
                            <Paperclip size={16} />
                        </button>
                    </PromptBar>
    );

    // ── Render ────────────────────────────────────────────────────────────────
    return (
        <div className="h-full w-full bg-white dark:bg-dark-950 flex flex-col overflow-hidden">
            {messages.length === 0 ? (
                /* ── ChatGPT-style centered idle screen ────────────────────── */
                <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col items-center justify-center px-6 pb-10">
                    <div className="w-full max-w-[720px] flex flex-col items-center animate-fade-in">
                        <h1 className="text-3xl font-bold mb-2.5 text-center text-dark-800 dark:text-dark-50 tracking-tight leading-tight">
                            Search your{' '}
                            <span className="text-synapse-600 dark:text-synapse-400">knowledge</span>
                        </h1>
                        <p className="text-dark-500 dark:text-dark-400 text-sm font-medium text-center mb-7 max-w-lg leading-relaxed">
                            {isProject ? 'Find matching passages in the PDFs imported into this project.' : 'Find matching passages in the PDFs imported into your current stream.'}
                        </p>

                        <div className="w-full">
                            {promptBox}
                        </div>

                        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                            {[
                                { q: 'What is entropy?', icon: '🔥' },
                                { q: 'BST complexity',  icon: '🌳' },
                                { q: 'SN2 mechanism',   icon: '🧪' },
                                { q: 'Gradient descent', icon: '📉' },
                            ].map(s => (
                                <button
                                    key={s.q}
                                    type="button"
                                    onClick={() => handleSuggestion(s.q)}
                                    className="px-4 py-2 bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-full text-xs font-semibold text-slate-600 dark:text-dark-300 hover:border-synapse-400 dark:hover:border-synapse-500 hover:text-synapse-600 dark:hover:text-synapse-300 transition-all flex items-center gap-2 shadow-sm"
                                >
                                    <span>{s.icon}</span> {s.q}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            ) : (
                <>
                    {/* ── Message area (scrollable) ─────────────────────────── */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar">
                        <div className="max-w-[760px] mx-auto px-6 py-8 space-y-6">
                            {messages.map((msg) => (
                                <div
                                    key={msg.id}
                                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'} animate-fade-in`}
                                >
                                    {msg.role === 'ai' && (
                                        <div className="w-8 h-8 rounded-full bg-synapse-600 flex items-center justify-center text-white shadow-sm flex-shrink-0 mr-3.5 mt-0.5">
                                            <Zap size={15} fill="white" />
                                        </div>
                                    )}

                                    <div className={msg.role === 'user' ? 'max-w-[75%]' : 'flex-1 min-w-0'}>
                                        {msg.role === 'user' ? (
                                            <div className="bg-slate-100 dark:bg-dark-800 text-slate-900 dark:text-dark-50 px-5 py-3 rounded-3xl text-[15px] font-medium leading-relaxed">
                                                {msg.content}
                                            </div>
                                        ) : (
                                            <div className="space-y-4 pt-0.5">
                                                {msg.isStreaming && !msg.content ? (
                                                    <div className="flex items-center gap-2.5 text-synapse-600 dark:text-synapse-400 text-sm font-semibold py-1">
                                                        <div className="w-4 h-4 border-2 border-synapse-300 border-t-synapse-600 rounded-full animate-spin flex-shrink-0" />
                                                        <span>{SEARCH_STAGES[Math.min(Math.max(searchStage, 0), SEARCH_STAGES.length - 1)]}</span>
                                                    </div>
                                                ) : (
                                                    <p className="text-[15px] font-normal leading-7 text-slate-800 dark:text-dark-100 whitespace-pre-wrap">
                                                        {msg.content}
                                                        {msg.isStreaming && (
                                                            <span className="inline-block w-2 h-[1.1em] bg-synapse-500 animate-pulse ml-1 align-middle rounded-sm" />
                                                        )}
                                                    </p>
                                                )}

                                                {/* Source cards */}
                                                {msg.results && msg.results.length > 0 && !msg.isStreaming && (
                                                    <div className="space-y-3 pt-2">
                                                        <div className="flex items-center gap-3">
                                                            <span className="text-[10px] font-bold uppercase text-slate-400 dark:text-dark-500 tracking-[0.25em] flex-shrink-0">Sources</span>
                                                            <div className="h-px flex-1 bg-slate-100 dark:bg-dark-800" />
                                                        </div>
                                                        {msg.results.map((result, idx) => (
                                                            <ResultCard
                                                                key={result.docId + '-' + result.rank}
                                                                result={result}
                                                                index={idx}
                                                                onToast={onToast}
                                                            />
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                            <div ref={messagesEndRef} />
                        </div>
                    </div>

                    {/* ── Input - docked seamlessly at bottom without divider line ── */}
                    <div className="flex-shrink-0 px-6 pb-4 pt-2 bg-white dark:bg-dark-950">
                        <div className="max-w-[720px] mx-auto">
                            {promptBox}
                            <p className="text-[11px] text-center text-slate-400 dark:text-dark-500 mt-2">
                                Cortex can make mistakes. Verify important information against your sources.
                            </p>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
