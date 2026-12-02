import React, { useState, useEffect } from 'react';
import { documents as docsApi, notes as notesApi, mesh, getUserId } from '../../services/api.js';
import {
    Home,
    Search,
    FileText,
    Users,
    Globe,
    ArrowUpRight,
    Activity,
    Zap,
    TrendingUp,
    BookOpen,
} from 'lucide-react';

const MOCK_ACTIVITY_FEED = [];

const QUICK_ACTIONS = [
    { id: 'search', label: 'New Search', icon: Search, color: 'from-synapse-500 to-synapse-700', shadow: 'shadow-synapse-200/40' },
    { id: 'note', label: 'Create Note', icon: FileText, color: 'from-amber-500 to-amber-600', shadow: 'shadow-amber-200/40' },
    { id: 'group', label: 'Study Group', icon: Users, color: 'from-blue-500 to-blue-600', shadow: 'shadow-blue-200/40' },
];

const StatCard = ({ label, value, icon: Icon, trend, color, accent }) => (
    <div className="bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-xl px-3.5 py-2.5 flex items-center gap-3">
        <div className={`w-9 h-9 rounded-lg ${accent} flex items-center justify-center shrink-0`}>
            <Icon size={16} className={color} />
        </div>
        <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
                <p className="text-base font-bold tracking-tight tabular-nums text-slate-900 dark:text-dark-50 leading-none">{value}</p>
                {trend && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded-full border border-emerald-200/70 dark:border-emerald-800/50">
                        <TrendingUp size={10} /> {trend}
                    </span>
                )}
            </div>
            <p className="text-[10px] font-semibold text-slate-400 dark:text-dark-400 uppercase tracking-wider mt-1 leading-none">{label}</p>
        </div>
    </div>
);

export default function HomePage({ onTabChange }) {
    const [stats, setStats] = useState({ docs: 0, peers: 0, contributions: 0 });

    useEffect(() => {
        const userId = getUserId();
        Promise.all([
            docsApi.list(userId).catch(() => []),
            mesh.peers().catch(() => ({ peers: [] })),
            notesApi.list(userId).catch(() => []),
        ]).then(([docs, peersRes, notes]) => {
            const allDocs = Array.isArray(docs) ? docs : (docs?.documents ?? []);
            const allPeers = Array.isArray(peersRes) ? peersRes : (peersRes?.peers ?? []);
            const allNotes = Array.isArray(notes) ? notes : (notes?.notes ?? []);
            const sharedNotes = allNotes.filter(n => n.visibility === 'public' || n.is_shared === 1);
            setStats({ docs: allDocs.length, peers: allPeers.length, contributions: sharedNotes.length });
        });
    }, []);

    return (
        <div className="h-full flex flex-col bg-white dark:bg-dark-950 animate-fade-in overflow-hidden">
            {/* Header */}
            <header className="flex-shrink-0 px-6 pt-4 pb-3">
                <div className="max-w-[1240px] mx-auto">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-synapse-500 to-synapse-600 flex items-center justify-center text-white shrink-0 shadow-md shadow-synapse-500/15 dark:shadow-none">
                            <Home size={18} />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-dark-50 leading-tight">
                                Welcome to <span className="text-synapse-600 dark:text-synapse-400">Cortex</span>
                            </h1>
                            <p className="text-xs text-slate-500 dark:text-dark-400 font-medium">
                                Your AI-powered second brain - fully offline, fully yours.
                            </p>
                        </div>
                    </div>
                </div>
            </header>

            <div className="flex-1 min-h-0 px-6 pb-4">
                <div className="max-w-[1240px] h-full mx-auto flex flex-col gap-3">

                    {/* Quick Actions */}
                    <div className="flex-shrink-0 grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {QUICK_ACTIONS.map(action => (
                            <button
                                type="button"
                                key={action.id}
                                onClick={() => {
                                    if (action.id === 'search') onTabChange?.('knowledge');
                                    else if (action.id === 'note') onTabChange?.('workspace');
                                    else if (action.id === 'group') onTabChange?.('campus');
                                }}
                                className="relative overflow-hidden group flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 hover:border-synapse-500/50 dark:hover:border-synapse-500/50 hover:bg-slate-50/70 dark:hover:bg-dark-800/50 transition-all duration-200 shadow-sm hover:shadow-md dark:shadow-none"
                            >
                                <div className={`w-8 h-8 rounded-lg bg-gradient-to-tr ${action.color} flex items-center justify-center text-white shadow-sm ${action.shadow} dark:shadow-none flex-shrink-0 group-hover:scale-105 transition-transform duration-200`}>
                                    <action.icon size={15} />
                                </div>
                                <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-dark-100 group-hover:text-synapse-600 dark:group-hover:text-synapse-400 transition-colors">{action.label}</span>
                                <div className="ml-auto w-7 h-7 rounded-full flex items-center justify-center bg-slate-100/80 dark:bg-dark-950 group-hover:bg-synapse-50 dark:group-hover:bg-synapse-900/30 transition-colors">
                                    <ArrowUpRight size={13} className="text-slate-400 dark:text-dark-500 group-hover:text-synapse-600 dark:group-hover:text-synapse-400 transition-colors" />
                                </div>
                            </button>
                        ))}
                    </div>

                    {/* Stats Grid */}
                    <div className="flex-shrink-0 grid grid-cols-2 md:grid-cols-4 gap-3">
                        <StatCard label="Documents" value={stats.docs} icon={FileText} color="text-synapse-500" accent="bg-synapse-50 dark:bg-synapse-900/20" />
                        <StatCard label="Active Peers" value={stats.peers} icon={Globe} color="text-emerald-500" accent="bg-emerald-50 dark:bg-emerald-900/20" />
                        <StatCard label="Contributions" value={stats.contributions} icon={BookOpen} color="text-blue-500" accent="bg-blue-50 dark:bg-blue-900/20" />
                        <StatCard label="AI Queries" value="0" icon={Zap} color="text-amber-500" accent="bg-amber-50 dark:bg-amber-900/20" />
                    </div>

                    {/* Trending on Campus */}
                    <div className="flex-[1.35] min-h-0 bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-2xl p-4 flex flex-col">
                        <div className="flex items-center justify-between mb-3 shrink-0">
                            <div className="flex items-center gap-2">
                                <TrendingUp size={14} className="text-amber-500" />
                                <h3 className="text-[11px] font-bold uppercase text-slate-800 dark:text-dark-50 tracking-wider">Trending on Campus</h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => onTabChange?.('knowledge')}
                                className="h-7 px-2.5 text-[11px] font-semibold rounded-lg bg-slate-50 dark:bg-dark-950 text-slate-600 dark:text-dark-300 hover:bg-slate-100 dark:hover:bg-dark-800 transition-colors border border-slate-200/70 dark:border-dark-700/70"
                            >
                                View All
                            </button>
                        </div>
                        <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-4 text-center bg-slate-50/50 dark:bg-dark-950/30 rounded-xl border border-dashed border-slate-200 dark:border-dark-800">
                            <div className="w-10 h-10 rounded-xl bg-white dark:bg-dark-900 flex items-center justify-center text-slate-400 dark:text-dark-500 mb-2.5 shadow-sm border border-slate-100 dark:border-dark-800">
                                <TrendingUp size={18} />
                            </div>
                            <h4 className="text-sm font-semibold text-slate-700 dark:text-dark-200 mb-0.5">No trending notes</h4>
                            <p className="text-xs font-medium text-slate-500 dark:text-dark-400">Start sharing to see what&apos;s popular on campus.</p>
                        </div>
                    </div>

                    {/* Two-Column Layout */}
                    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-5 gap-3 items-stretch">

                        {/* Campus Activity Feed */}
                        <div className="lg:col-span-3 min-h-0 bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-2xl overflow-hidden flex flex-col">
                            <div className="px-4 py-2.5 border-b border-slate-100 dark:border-dark-800 flex items-center justify-between bg-slate-50/50 dark:bg-dark-950/30 shrink-0">
                                <div className="flex items-center gap-2">
                                    <div className="relative flex items-center justify-center w-2 h-2">
                                        <div className="absolute w-full h-full rounded-full bg-emerald-400 opacity-40 animate-ping" />
                                        <div className="relative w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    </div>
                                    <h3 className="text-[11px] font-bold uppercase text-slate-800 dark:text-dark-50 tracking-wider">Campus Activity</h3>
                                </div>
                                <button
                                    type="button"
                                    className="h-7 px-2.5 text-[11px] font-semibold rounded-lg bg-white dark:bg-dark-900 text-slate-600 dark:text-dark-300 hover:bg-slate-50 dark:hover:bg-dark-800 transition-colors border border-slate-200/70 dark:border-dark-700/70"
                                >
                                    View All
                                </button>
                            </div>
                            <div className="divide-y divide-slate-100 dark:divide-dark-800 flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-col">
                                {MOCK_ACTIVITY_FEED.length > 0 ? MOCK_ACTIVITY_FEED.map(item => (
                                    <div key={item.id} className="px-4 py-3 flex items-start gap-3 hover:bg-slate-50/80 dark:hover:bg-dark-800/50 transition-colors group cursor-pointer">
                                        <div className={`w-8 h-8 rounded-lg ${item.color} flex items-center justify-center flex-shrink-0 shadow-sm`}>
                                            {item.icon}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-dark-200 leading-snug mb-0.5">{item.message}</p>
                                            <div className="flex items-center gap-2">
                                                <span className="text-[10px] font-semibold text-slate-400 dark:text-dark-500 uppercase tracking-wider">{item.user}</span>
                                                <span className="text-[10px] text-slate-300 dark:text-dark-600">•</span>
                                                <span className="text-[10px] font-semibold text-slate-400 dark:text-dark-500 uppercase tracking-wider">{item.time}</span>
                                            </div>
                                        </div>
                                        <div className="w-7 h-7 rounded-full flex items-center justify-center bg-white dark:bg-dark-900 border border-slate-100 dark:border-dark-800 opacity-0 group-hover:opacity-100 transition-all">
                                            <ArrowUpRight size={13} className="text-synapse-500" />
                                        </div>
                                    </div>
                                )) : (
                                    <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
                                        <div className="w-9 h-9 rounded-xl bg-slate-50 dark:bg-dark-950 flex items-center justify-center text-slate-400 dark:text-dark-500 mb-2 border border-slate-100 dark:border-dark-800">
                                            <Activity size={16} />
                                        </div>
                                        <h4 className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-dark-200 mb-0.5">It&apos;s quiet here</h4>
                                        <p className="text-[11px] font-medium text-slate-500 dark:text-dark-400">Activity from your peers will appear here.</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Peers Nearby */}
                        <div className="lg:col-span-2 min-h-0 bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-2xl p-4 flex flex-col">
                            <div className="flex items-center justify-between mb-3 shrink-0">
                                <h3 className="text-[11px] font-bold uppercase text-slate-800 dark:text-dark-50 tracking-wider flex items-center gap-2">
                                    <Activity size={13} className="text-emerald-500" /> Peers Nearby
                                </h3>
                                <span className="h-6 px-2 text-[10px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 rounded-full border border-emerald-200/70 dark:border-emerald-800/50 inline-flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    {stats.peers} ONLINE
                                </span>
                            </div>
                            {stats.peers > 0 ? (
                                <div className="flex flex-col gap-2 flex-1 min-h-0 overflow-y-auto">
                                    <div className="text-sm font-medium text-slate-600 dark:text-dark-300 bg-slate-50 dark:bg-dark-950 p-2.5 rounded-xl border border-slate-100 dark:border-dark-800 flex items-center gap-2.5">
                                        <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                                            <Globe size={13} />
                                        </div>
                                        <span className="flex-1 text-xs font-semibold">Connected to campus mesh</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex-1 min-h-0 flex flex-col items-center justify-center p-3 text-center bg-slate-50/50 dark:bg-dark-950/30 rounded-xl border border-dashed border-slate-200 dark:border-dark-800">
                                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-dark-900 flex items-center justify-center text-slate-400 dark:text-dark-500 mb-1.5 shadow-sm border border-slate-100 dark:border-dark-800">
                                        <Globe size={15} />
                                    </div>
                                    <h4 className="text-xs font-semibold text-slate-700 dark:text-dark-200 leading-tight">No peers nearby</h4>
                                    <p className="text-[11px] font-medium text-slate-500 dark:text-dark-400">Waiting for others to join.</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
