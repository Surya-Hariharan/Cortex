import React, { useState, useEffect, useCallback } from 'react';
import { documents as docsApi, system as systemApi, getUserId } from '../../services/api.js';
import { useCore } from '../../context/CoreContext';
import {
    Database,
    Zap,
    RefreshCcw,
    CheckCircle2,
    AlertCircle,
    Clock,
    FileText,
    Activity,
    Play,
    Pause
} from 'lucide-react';

const StatCard = ({ label, value, icon: Icon, color }) => (
    <div className="bg-slate-50/70 dark:bg-dark-900/60 border border-slate-200/80 dark:border-dark-800 rounded-xl px-3.5 py-3 flex items-center gap-3">
        <div className={`w-8 h-8 rounded-lg ${color} bg-opacity-10 flex items-center justify-center shrink-0`}>
            <Icon size={15} className={color.replace('bg-', 'text-')} />
        </div>
        <div className="min-w-0">
            <p className="text-sm font-semibold tabular-nums text-slate-900 dark:text-dark-50 leading-none truncate">{value}</p>
            <p className="text-[11px] font-medium text-slate-500 dark:text-dark-400 mt-1 leading-none truncate">{label}</p>
        </div>
    </div>
);

const ProgressBar = ({ progress, color = 'bg-synapse-600' }) => (
    <div className="w-full h-1.5 bg-slate-100 dark:bg-dark-800 rounded-full overflow-hidden">
        <div
            className={`h-full ${color} transition-all duration-500 ease-out relative`}
            style={{ width: `${progress}%` }}
        >
            <div className="absolute inset-0 bg-white/20 animate-progress-shimmer" />
        </div>
    </div>
);

function fmtDate(iso) {
    if (!iso) return '-';
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function DocumentStatus() {
    const { showToast } = useCore();
    const [isPaused, setIsPaused] = useState(false);
    const [indexedDocs, setIndexedDocs] = useState([]);
    const [queueDocs, setQueueDocs] = useState([]);
    const [failedDocs, setFailedDocs] = useState([]);
    const [health, setHealth] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isTogglingPause, setIsTogglingPause] = useState(false);
    const [showAllDocs, setShowAllDocs] = useState(false);

    const loadData = useCallback(async ({ withSpinner = false } = {}) => {
        const userId = getUserId();
        if (withSpinner) setIsRefreshing(true);
        try {
            const [h, all] = await Promise.all([
                systemApi.health(),
                docsApi.list(userId),
            ]);
            const docs = Array.isArray(all) ? all : (all?.documents ?? []);
            setHealth(h);
            setIndexedDocs(docs.filter(d => d.status === 'indexed' || d.status === 'completed'));
            setQueueDocs(docs.filter(d => d.status === 'processing' || d.status === 'pending'));
            setFailedDocs(docs.filter(d => d.status === 'failed' || d.status === 'error'));
            const sched = h?.subsystems?.task_scheduler;
            if (sched?.paused !== undefined) setIsPaused(sched.paused);
        } catch (_) {}
        setLoading(false);
        setIsRefreshing(false);
    }, []);

    const handleRefresh = async () => {
        await loadData({ withSpinner: true });
        showToast('Pipeline data refreshed', 'success');
    };

    const togglePause = async () => {
        if (isTogglingPause) return;
        setIsTogglingPause(true);
        try {
            if (isPaused) {
                await systemApi.resumeScheduler();
                await loadData({ withSpinner: true });
                showToast('Pipeline resumed - processing is active', 'success');
            } else {
                await systemApi.pauseScheduler();
                await loadData({ withSpinner: true });
                showToast('Pipeline paused - new tasks will queue up', 'info');
            }
        } catch (err) {
            console.warn('Failed to toggle pipeline pause:', err);
            await loadData({ withSpinner: true });
            showToast('Failed to update pipeline state. Is the backend running?', 'error');
        } finally {
            setIsTogglingPause(false);
        }
    };

    useEffect(() => { loadData(); }, [loadData]);

    return (
        <div className="h-full flex flex-col bg-white dark:bg-dark-950 animate-fade-in overflow-hidden px-7 py-5 gap-4">

            {/* ── Header ────────────────────────────────────────────── */}
            <div className="flex-shrink-0 pb-3 flex items-center justify-between border-b border-slate-100 dark:border-dark-800">
                <div>
                    <h3 className="text-sm font-semibold text-slate-800 dark:text-dark-50">AI Processing Pipeline</h3>
                    <p className="text-xs text-slate-400 dark:text-dark-500 mt-0.5">OCR, embedding generation, and indexing</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={handleRefresh}
                        disabled={isRefreshing || isTogglingPause}
                        className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 border ${isRefreshing ? 'bg-synapse-50 text-synapse-700 border-synapse-200 dark:bg-synapse-900/20 dark:text-synapse-300 dark:border-synapse-700' : 'bg-slate-50 dark:bg-dark-900 text-slate-600 dark:text-dark-200 border-slate-200 dark:border-dark-700 hover:bg-slate-100 dark:hover:bg-dark-800'} ${(isRefreshing || isTogglingPause) ? 'cursor-not-allowed opacity-80' : ''}`}
                    >
                        <RefreshCcw size={12} className={(loading || isRefreshing) ? 'animate-spin' : ''} />
                        {isRefreshing ? 'Refreshing…' : 'Refresh'}
                    </button>
                    <button
                        type="button"
                        onClick={togglePause}
                        disabled={isTogglingPause || isRefreshing}
                        className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 border ${isPaused ? 'bg-emerald-50 text-emerald-600 border-emerald-100 hover:bg-emerald-100' : 'bg-slate-50 dark:bg-dark-900 text-slate-600 dark:text-dark-200 border-slate-200 dark:border-dark-700 hover:bg-slate-100 dark:hover:bg-dark-800'} ${(isTogglingPause || isRefreshing) ? 'cursor-not-allowed opacity-80' : ''}`}
                    >
                        {(isRefreshing || isTogglingPause)
                            ? <RefreshCcw size={12} className="animate-spin" />
                            : (isPaused ? <Play size={12} /> : <Pause size={12} />)}
                        {isTogglingPause ? 'Updating…' : (isPaused ? 'Resume' : 'Pause')}
                    </button>
                </div>
            </div>

            {/* ── Body ──────────────────────────────────────────────── */}
            <div className="flex-1 min-h-0 flex flex-col gap-3.5">

                {/* Row 1 - 3 Minimal Stat Cards */}
                <div className="flex-shrink-0 grid grid-cols-3 gap-3">
                    <StatCard
                        label="Indexed Files"
                        value={loading ? '…' : indexedDocs.length.toLocaleString()}
                        icon={Database}
                        color="bg-synapse-500"
                    />
                    <StatCard
                        label="Engine Status"
                        value={loading ? '…' : (health?.subsystems?.models?.status === 'ok' ? 'Online' : health?.subsystems?.models?.status ?? 'Ready')}
                        icon={Zap}
                        color="bg-amber-500"
                    />
                    <StatCard
                        label="In Queue"
                        value={loading ? '…' : queueDocs.length}
                        icon={Clock}
                        color="bg-emerald-500"
                    />
                </div>

                {/* Inline Error Alert (only shown when errors exist) */}
                {failedDocs.length > 0 && (
                    <div className="flex-shrink-0 px-3.5 py-2.5 bg-red-50/50 dark:bg-red-900/10 border border-red-200/70 dark:border-red-900/40 rounded-xl flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                            <AlertCircle size={14} className="text-red-500 shrink-0" />
                            <p className="text-xs font-medium text-red-600 dark:text-red-400 truncate">
                                {failedDocs.length} document{failedDocs.length !== 1 ? 's' : ''} failed to process ({failedDocs[0].title || failedDocs[0].filename})
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => docsApi.reindex(failedDocs[0].id).then(loadData)}
                            className="h-7 px-2.5 bg-white dark:bg-dark-800 hover:bg-slate-50 text-slate-700 dark:text-dark-200 text-[11px] font-semibold rounded-lg border border-slate-200 dark:border-dark-700 transition-colors inline-flex items-center gap-1.5 shrink-0"
                        >
                            <RefreshCcw size={10} /> Retry
                        </button>
                    </div>
                )}

                {/* Row 2 - Processing Queue */}
                <div className="flex-shrink-0 bg-white dark:bg-dark-900/60 border border-slate-200/80 dark:border-dark-800 rounded-xl overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-slate-100 dark:border-dark-800 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Activity size={13} className="text-synapse-500" />
                            <h3 className="text-xs font-semibold text-slate-700 dark:text-dark-100">Processing Queue</h3>
                        </div>
                        <span className="text-[11px] font-medium text-slate-400">{queueDocs.length} active</span>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-dark-800 max-h-[110px] overflow-y-auto scrollbar-thin">
                        {queueDocs.map(doc => (
                            <div key={doc.id} className="px-4 py-2.5 hover:bg-slate-50/50 dark:hover:bg-dark-800/30 transition-colors">
                                <div className="flex justify-between items-center mb-1.5">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="w-6 h-6 rounded-md bg-slate-100 dark:bg-dark-800 flex items-center justify-center text-slate-400 flex-shrink-0">
                                            <FileText size={11} />
                                        </div>
                                        <div className="min-w-0">
                                            <h4 className="text-xs font-semibold text-slate-800 dark:text-dark-100 truncate">{doc.title || doc.filename}</h4>
                                            <p className="text-[10px] text-slate-400 font-medium flex items-center gap-1.5">
                                                <span className="w-1 h-1 rounded-full bg-synapse-500 animate-pulse flex-shrink-0" />
                                                {doc.status} · {fmtDate(doc.created_at)}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="text-xs font-semibold tabular-nums text-synapse-600 dark:text-synapse-400 ml-3 flex-shrink-0">
                                        {doc.status === 'processing' ? '50%' : '0%'}
                                    </span>
                                </div>
                                <ProgressBar progress={doc.status === 'processing' ? 50 : 10} />
                            </div>
                        ))}
                        {queueDocs.length === 0 && (
                            <div className="flex items-center justify-center py-5">
                                <p className="text-xs text-slate-400 font-medium">Queue is empty</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Row 3 - Recently Indexed */}
                <div className="flex-1 min-h-0 bg-white dark:bg-dark-900/60 border border-slate-200/80 dark:border-dark-800 rounded-xl overflow-hidden flex flex-col">
                    <div className="px-4 py-2.5 border-b border-slate-100 dark:border-dark-800 flex items-center justify-between shrink-0">
                        <h3 className="text-xs font-semibold text-slate-700 dark:text-dark-100">Recently Indexed</h3>
                        <button
                            type="button"
                            onClick={() => setShowAllDocs(v => !v)}
                            className="text-[11px] font-semibold text-synapse-600 dark:text-synapse-400 hover:underline"
                        >
                            {showAllDocs ? 'Show Less' : `View All (${indexedDocs.length})`}
                        </button>
                    </div>
                    <div className="flex-1 min-h-0 overflow-auto scrollbar-thin">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50/60 dark:bg-dark-950/30 border-b border-slate-100 dark:border-dark-800 sticky top-0">
                                <tr>
                                    <th className="px-4 py-2 text-[10px] font-semibold uppercase text-slate-400 tracking-wider">File</th>
                                    <th className="px-4 py-2 text-[10px] font-semibold uppercase text-slate-400 tracking-wider">Status</th>
                                    <th className="px-4 py-2 text-[10px] font-semibold uppercase text-slate-400 tracking-wider text-right">Date</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-dark-800">
                                {(showAllDocs ? indexedDocs : indexedDocs.slice(0, 5)).map(doc => (
                                    <tr key={doc.id} className="hover:bg-slate-50/50 dark:hover:bg-dark-800/30 transition-colors">
                                        <td className="px-4 py-2">
                                            <div className="flex items-center gap-2">
                                                <div className="w-5 h-5 rounded-md bg-slate-50 dark:bg-dark-800 flex items-center justify-center text-slate-400 flex-shrink-0">
                                                    <FileText size={10} />
                                                </div>
                                                <span className="text-xs font-medium text-slate-700 dark:text-dark-200 truncate">{doc.title || doc.filename}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-2">
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-800/40">
                                                <CheckCircle2 size={9} /> Indexed
                                            </span>
                                        </td>
                                        <td className="px-4 py-2 text-right">
                                            <span className="text-[11px] font-medium tabular-nums text-slate-400">{fmtDate(doc.created_at)}</span>
                                        </td>
                                    </tr>
                                ))}
                                {indexedDocs.length === 0 && !loading && (
                                    <tr>
                                        <td colSpan={3} className="px-4 py-8 text-center text-xs text-slate-400 font-medium">No indexed documents yet</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

        </div>
    );
}
