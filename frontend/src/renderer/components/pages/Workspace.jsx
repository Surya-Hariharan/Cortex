import React, { useState, useEffect, useCallback } from 'react';
import { FileText, Plus, Trash2, Hash } from 'lucide-react';
import { workspacePages } from '../../services/api.js';
import CortexEditor from '../editor/CortexEditor';
import PageState from '../layout/PageState';

function generateId() {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
}

export default function Workspace({ onToast }) {
    const [pages, setPages] = useState([]);
    const [selectedPageId, setSelectedPageId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [listFailed, setListFailed] = useState(false);
    const [pageState, setPageState] = useState(null);
    const [pageAttempt, setPageAttempt] = useState(0);

    const loadPages = useCallback(async () => {
        setLoading(true);
        setListFailed(false);
        try {
            const res = await workspacePages.list();
            setPages(res);
            setSelectedPageId((current) => current ?? res[0]?.id ?? null);
        } catch {
            setListFailed(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadPages();
    }, [loadPages]);

    useEffect(() => {
        if (!selectedPageId) return;
        let current = true;
        setPageState({ id: selectedPageId, status: 'loading' });
        workspacePages.get(selectedPageId).then((page) => {
            if (!current) return;
            setPageState(page
                ? { id: selectedPageId, status: 'ready', content: JSON.parse(page.content || '{}') }
                : { id: selectedPageId, status: 'missing' });
        }).catch(() => {
            if (current) setPageState({ id: selectedPageId, status: 'unavailable' });
        });
        return () => { current = false; };
    }, [selectedPageId, pageAttempt]);

    const handleCreatePage = async () => {
        const id = generateId();
        try {
            await workspacePages.create(id, 'Untitled Page', '{}');
            setSelectedPageId(id);
            await loadPages();
        } catch {
            onToast?.('Failed to create page', 'error');
        }
    };

    const handleDeletePage = async (id, e) => {
        e.stopPropagation();
        try {
            await workspacePages.delete(id);
            setSelectedPageId((current) => current === id ? null : current);
            await loadPages();
        } catch {
            onToast?.('Failed to delete page', 'error');
        }
    };

    const handleEditorChange = async (json) => {
        if (!selectedPageId) return;
        // Extract title from the first heading, or fallback to 'Untitled Page'
        let title = 'Untitled Page';
        if (json && json.content && json.content.length > 0) {
            const firstBlock = json.content[0];
            if (firstBlock && firstBlock.content && firstBlock.content.length > 0) {
                title = firstBlock.content.map(c => c.text).join('') || 'Untitled Page';
            }
        }

        try {
            await workspacePages.update(selectedPageId, title, JSON.stringify(json));
            setPages(prev => prev.map(p => p.id === selectedPageId ? { ...p, title } : p));
        } catch (err) {
            onToast?.(`Failed to save page: ${err.message}`, 'error');
        }
    };

    return (
        <div className="h-full flex bg-white dark:bg-dark-950 animate-fade-in overflow-hidden">
            {/* Sidebar */}
            <aside className="w-60 flex-shrink-0 border-r border-slate-200/80 dark:border-dark-800 bg-slate-50/60 dark:bg-dark-900/30 flex flex-col">
                <div className="px-4 py-3.5 border-b border-slate-200/70 dark:border-dark-800 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <FileText size={14} className="text-synapse-600 dark:text-synapse-400" />
                        <h2 className="text-xs font-bold text-slate-800 dark:text-dark-50 uppercase tracking-wider">Workspace</h2>
                    </div>
                    <button
                        type="button"
                        onClick={handleCreatePage}
                        aria-label="Create new page"
                        title="New Page"
                        className="h-7 w-7 inline-flex items-center justify-center hover:bg-slate-200/70 dark:hover:bg-dark-800 rounded-lg text-slate-500 dark:text-dark-400 hover:text-slate-800 dark:hover:text-dark-100 transition-colors"
                    >
                        <Plus size={15} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-2.5 space-y-1 custom-scrollbar">
                    {loading ? (
                        <div role="status" className="px-3 py-2 text-xs font-medium text-slate-400 dark:text-dark-500">Loading pages…</div>
                    ) : listFailed ? (
                        <div className="space-y-2 px-3 py-2 text-xs">
                            <p>Could not load pages.</p>
                            <button type="button" className="text-synapse-600 underline" onClick={loadPages}>Try again</button>
                        </div>
                    ) : pages.length === 0 ? (
                        <div className="px-3 py-6 text-center">
                            <p className="text-xs font-medium text-slate-400 dark:text-dark-500 mb-3">No pages yet</p>
                            <button
                                type="button"
                                onClick={handleCreatePage}
                                className="h-8 px-3 inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-dark-800 border border-slate-200 dark:border-dark-700 text-xs font-semibold text-slate-700 dark:text-dark-200 hover:bg-slate-50 dark:hover:bg-dark-700 transition-colors shadow-sm"
                            >
                                <Plus size={13} /> New Page
                            </button>
                        </div>
                    ) : (
                        pages.map(page => {
                            const isActive = selectedPageId === page.id;
                            return (
                                <div
                                    key={page.id}
                                    className={`h-9 flex items-center gap-1 rounded-xl px-2 group transition-all ${
                                        isActive
                                            ? 'bg-synapse-50 dark:bg-synapse-900/25 text-synapse-600 dark:text-synapse-300 ring-1 ring-synapse-200/80 dark:ring-synapse-700/50'
                                            : 'text-slate-600 dark:text-dark-300 hover:bg-slate-100 dark:hover:bg-dark-800/70 hover:text-slate-900 dark:hover:text-dark-100'
                                    }`}
                                >
                                    <button
                                        type="button"
                                        onClick={() => setSelectedPageId(page.id)}
                                        className="flex-1 min-w-0 h-full flex items-center gap-2.5 px-1 text-left text-[13px] font-medium"
                                    >
                                        <FileText size={14} className={`shrink-0 ${isActive ? 'text-synapse-500 dark:text-synapse-400' : 'text-slate-400 dark:text-dark-500'}`} />
                                        <span className={`truncate ${isActive ? 'font-semibold' : ''}`}>{page.title}</span>
                                    </button>
                                    <button
                                        type="button"
                                        aria-label={`Delete ${page.title}`}
                                        onClick={(e) => handleDeletePage(page.id, e)}
                                        className="h-6 w-6 inline-flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-900/30 text-slate-400 hover:text-red-500 rounded-md transition-all shrink-0"
                                    >
                                        <Trash2 size={12} />
                                    </button>
                                </div>
                            );
                        })
                    )}
                </div>
            </aside>

            {/* Editor Area */}
            <main className="flex-1 overflow-hidden bg-white dark:bg-dark-950 relative flex flex-col min-w-0">
                {selectedPageId && (pageState?.id !== selectedPageId || pageState.status === 'loading') ? (
                    <PageState title="Loading workspace page…" loading />
                ) : selectedPageId && pageState?.status === 'missing' ? (
                    <PageState title="Page not found" detail="This page may have been deleted."
                        actionLabel="Back to pages" onAction={() => { setSelectedPageId(null); loadPages(); }} />
                ) : selectedPageId && pageState?.status === 'unavailable' ? (
                    <PageState title="Could not open this page" actionLabel="Try again"
                        onAction={() => setPageAttempt((attempt) => attempt + 1)} />
                ) : selectedPageId && pageState?.status === 'ready' ? (
                    <CortexEditor
                        key={selectedPageId} // forces remount for new initialContent
                        initialContent={pageState.content}
                        onChange={handleEditorChange}
                    />
                ) : loading ? <PageState title="Loading workspace…" loading /> : listFailed ? (
                    <PageState title="Could not load the workspace" actionLabel="Try again" onAction={loadPages} />
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-dark-800 flex items-center justify-center text-slate-400 dark:text-dark-500 mb-3.5">
                            <Hash size={22} />
                        </div>
                        <h3 className="text-base font-bold tracking-tight text-slate-800 dark:text-dark-50 mb-1">
                            {pages.length === 0 ? 'Create your first page' : 'No page selected'}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-dark-400 max-w-xs mb-5 leading-relaxed">
                            {pages.length === 0
                                ? 'Start writing structured notes, outlines, and study guides offline.'
                                : 'Choose a page from the sidebar or create a new one to begin.'}
                        </p>
                        <button
                            type="button"
                            onClick={handleCreatePage}
                            className="h-9 px-4 inline-flex items-center gap-2 bg-synapse-600 hover:bg-synapse-700 text-white text-xs font-semibold rounded-xl transition-colors shadow-sm"
                        >
                            <Plus size={15} /> New Page
                        </button>
                    </div>
                )}
            </main>
        </div>
    );
}
