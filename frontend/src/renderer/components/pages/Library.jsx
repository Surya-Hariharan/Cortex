import React, { useState, useEffect } from 'react';
import {
    BookOpen,
    FileText,
    Upload,
    Search,
    Grid3X3,
    List,
    Clock,
    HardDrive,
    CheckCircle2,
    AlertCircle,
    Trash2,
    Download,
    Zap,
    Mic,
    Image as ImageIcon,
    File,
    Plus,
    RefreshCw,
} from 'lucide-react';
import { documents as docsApi } from '../../services/api.js';

function inferType(mimeType = '', fileName = '') {
    if (mimeType === 'application/pdf' || fileName.endsWith('.pdf')) return 'pdf';
    if (mimeType.startsWith('image/')) return 'scan';
    if (mimeType.startsWith('audio/')) return 'recording';
    return 'default';
}

function formatSize(bytes) {
    if (!bytes) return '-';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1048576).toFixed(1)} MB`;
}

function formatDate(iso) {
    if (!iso) return '-';
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

const TYPE_ICONS = {
    pdf: { icon: FileText, color: 'text-red-500 bg-red-50 dark:bg-red-900/20' },
    scan: { icon: ImageIcon, color: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20' },
    research: { icon: BookOpen, color: 'text-synapse-500 bg-synapse-50 dark:bg-synapse-900/20' },
    recording: { icon: Mic, color: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20' },
    default: { icon: File, color: 'text-slate-400 bg-slate-50 dark:bg-dark-800' },
};

const STATUS_CONFIG = {
    indexed: { label: 'Indexed', icon: CheckCircle2, color: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-800/50' },
    processing: { label: 'Processing', icon: Zap, color: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20 border-amber-100 dark:border-amber-800/50' },
    pending: { label: 'Pending', icon: Clock, color: 'text-slate-400 bg-slate-50 dark:bg-dark-800 border-slate-200 dark:border-dark-700' },
    failed: { label: 'Failed', icon: AlertCircle, color: 'text-red-500 bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800/50' },
    review: { label: 'Needs review', icon: AlertCircle, color: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20 border-amber-100 dark:border-amber-800/50' },
};

const FILTERS = ['All', 'PDFs', 'Scans', 'Research', 'Recordings'];

export default function Library({ onUploadPdf, onToast, userStream }) {
    const [files, setFiles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState('list');
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilter, setActiveFilter] = useState('All');

    useEffect(() => {
        loadDocuments();
    }, [userStream]);

    async function loadDocuments() {
        setLoading(true);
        try {
            const res = await docsApi.list(userStream);
            setFiles(res.documents);
        } catch (err) {
            onToast?.(`Failed to load library: ${err.message}`, 'error');
        } finally {
            setLoading(false);
        }
    }

    async function importPdf() {
        if (await onUploadPdf?.()) await loadDocuments();
    }

    async function handleDelete(id) {
        try {
            const result = await docsApi.delete(id, userStream);
            if (!result.deleted) return;
            setFiles(prev => prev.filter(f => f.id !== id));
            onToast?.('File deleted', 'success');
        } catch (err) {
            onToast?.(`Delete failed: ${err.message}`, 'error');
        }
    }

    async function saveOriginal(id) {
        try {
            const result = await docsApi.saveOriginal(id, userStream);
            if (result.success) onToast?.('Original PDF saved.', 'success');
        } catch (err) {
            onToast?.(err.message, 'error');
        }
    }

    async function handleReindex(id) {
        try {
            const result = await docsApi.reindex(id, userStream);
            onToast?.(result.pagesNeedingReview.length ? 'Text reindexed. Some pages still need OCR or review.' : 'PDF reindexed.', 'success');
            await loadDocuments();
        } catch (err) {
            onToast?.(`Reindex failed: ${err.message}`, 'error');
        }
    }

    const displayFiles = files.map(doc => ({
        id: doc.id,
        name: doc.title || doc.file_name || 'Untitled',
        subject: doc.subject || doc.project_id || 'Library',
        type: inferType(doc.mime_type, doc.file_name || ''),
        status: doc.status || 'pending',
        chunks: doc.chunk_count ?? '-',
        size: formatSize(doc.file_size),
        date: formatDate(doc.created_at),
        _raw: doc,
    }));

    const filteredFiles = displayFiles.filter(f => {
        const matchesSearch = f.name.toLowerCase().includes(searchQuery.toLowerCase()) || f.subject.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesFilter = activeFilter === 'All' ||
            (activeFilter === 'PDFs' && f.type === 'pdf') ||
            (activeFilter === 'Scans' && f.type === 'scan') ||
            (activeFilter === 'Research' && f.type === 'research') ||
            (activeFilter === 'Recordings' && f.type === 'recording');
        return matchesSearch && matchesFilter;
    });

    const totalSizeBytes = files.reduce((acc, d) => acc + (d.file_size || 0), 0);
    const totalSize = formatSize(totalSizeBytes);
    const indexedCount = files.filter(f => f.status === 'indexed').length;
    const totalChunks = files.reduce((s, d) => s + (d.chunk_count || 0), 0);

    const stats = [
        { label: 'Total Files', value: files.length, icon: FileText, iconBg: 'bg-synapse-50 dark:bg-synapse-900/20', iconColor: 'text-synapse-500' },
        { label: 'Indexed', value: indexedCount, icon: CheckCircle2, iconBg: 'bg-emerald-50 dark:bg-emerald-900/20', iconColor: 'text-emerald-500' },
        { label: 'AI Chunks', value: totalChunks, icon: Zap, iconBg: 'bg-blue-50 dark:bg-blue-900/20', iconColor: 'text-blue-500' },
        { label: 'Storage', value: totalSize, icon: HardDrive, iconBg: 'bg-amber-50 dark:bg-amber-900/20', iconColor: 'text-amber-500' },
    ];

    const emptyState = files.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-dark-800 flex items-center justify-center mb-3.5 text-slate-400 dark:text-dark-500">
                <BookOpen size={22} />
            </div>
            <h3 className="text-base font-bold tracking-tight text-slate-800 dark:text-dark-50 mb-1">No documents yet</h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-dark-400 max-w-xs mb-5 leading-relaxed">
                Upload your first document to start building your searchable knowledge base.
            </p>
            <button
                type="button"
                onClick={importPdf}
                className="h-9 px-4 inline-flex items-center gap-2 bg-synapse-600 hover:bg-synapse-700 text-white text-xs font-semibold rounded-xl transition-colors shadow-sm"
            >
                <Plus size={15} /> Import PDF
            </button>
        </div>
    ) : (
        <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-dark-800 flex items-center justify-center mb-3.5 text-slate-400 dark:text-dark-500">
                <Search size={22} />
            </div>
            <h3 className="text-base font-bold tracking-tight text-slate-800 dark:text-dark-50 mb-1">No matching files</h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-dark-400 max-w-xs leading-relaxed">
                Try adjusting your search query or clearing the active filter.
            </p>
        </div>
    );

    return (
        <div className="h-full flex flex-col bg-white dark:bg-dark-950 animate-fade-in overflow-hidden">
            {/* Header */}
            <header className="flex-shrink-0 px-8 pt-6 pb-5">
                <div className="max-w-[1240px] mx-auto">
                    <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-600 flex items-center justify-center text-white shrink-0 shadow-md shadow-amber-500/15 dark:shadow-none">
                                <BookOpen size={20} />
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-dark-50 leading-tight">
                                    My <span className="text-amber-500">Library</span>
                                </h1>
                                <p className="text-xs sm:text-sm text-slate-500 dark:text-dark-400 font-medium mt-0.5 truncate">
                                    Your personal knowledge base - the raw dataset for Cortex AI.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                            <button
                                type="button"
                                onClick={loadDocuments}
                                aria-label="Refresh library"
                                className="h-9 w-9 inline-flex items-center justify-center border border-slate-200 dark:border-dark-700 rounded-xl hover:bg-slate-50 dark:hover:bg-dark-800 transition-colors text-slate-500 dark:text-dark-400"
                            >
                                <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
                            </button>
                            <button
                                type="button"
                                onClick={importPdf}
                                className="h-9 px-4 inline-flex items-center gap-2 bg-synapse-600 hover:bg-synapse-700 text-white text-xs font-semibold rounded-xl transition-colors shadow-sm"
                            >
                                <Plus size={15} /> Import PDF
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            <div className="flex-1 flex flex-col min-h-0 px-8 pb-6">
                <div className="max-w-[1240px] w-full mx-auto flex flex-col min-h-0 gap-4 h-full">

                    {/* Storage Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                        {stats.map(({ label, value, icon: StatIcon, iconBg, iconColor }) => (
                            <div key={label} className="bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-2xl px-4 py-3.5 flex items-center gap-3.5">
                                <div className={`w-10 h-10 rounded-xl ${iconBg} flex items-center justify-center shrink-0`}>
                                    <StatIcon size={18} className={iconColor} />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-lg font-bold tracking-tight tabular-nums text-slate-900 dark:text-dark-50 leading-none">{value}</p>
                                    <p className="text-[11px] font-semibold text-slate-400 dark:text-dark-400 uppercase tracking-wider mt-1.5 leading-none">{label}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Toolbar */}
                    <div className="bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-2xl p-2 flex flex-wrap items-center gap-2.5">
                        <div className="flex-1 min-w-[200px] relative">
                            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search your library..."
                                className="w-full h-9 pl-9 pr-3.5 bg-slate-50 dark:bg-dark-950 border border-slate-200 dark:border-dark-800 rounded-xl text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-synapse-500/25 focus:border-synapse-500 transition-all text-slate-800 dark:text-dark-50 placeholder-slate-400 dark:placeholder-dark-500"
                            />
                        </div>
                        <div className="flex items-center gap-1 h-9 px-1 bg-slate-100/80 dark:bg-dark-950 border border-slate-200/70 dark:border-dark-800 rounded-xl">
                            {FILTERS.map(f => (
                                <button
                                    type="button"
                                    key={f}
                                    onClick={() => setActiveFilter(f)}
                                    className={`h-7 px-3 text-xs font-semibold rounded-lg transition-all ${activeFilter === f ? 'bg-synapse-600 text-white shadow-sm' : 'text-slate-500 dark:text-dark-400 hover:text-slate-800 dark:hover:text-dark-100'}`}
                                >
                                    {f}
                                </button>
                            ))}
                        </div>
                        <div className="flex items-center gap-1 h-9 px-1 bg-slate-100/80 dark:bg-dark-950 border border-slate-200/70 dark:border-dark-800 rounded-xl">
                            <button
                                type="button"
                                aria-label="List view"
                                onClick={() => setViewMode('list')}
                                className={`h-7 w-7 inline-flex items-center justify-center rounded-lg transition-all ${viewMode === 'list' ? 'bg-white dark:bg-dark-800 text-slate-800 dark:text-dark-100 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-dark-200'}`}
                            >
                                <List size={15} />
                            </button>
                            <button
                                type="button"
                                aria-label="Grid view"
                                onClick={() => setViewMode('grid')}
                                className={`h-7 w-7 inline-flex items-center justify-center rounded-lg transition-all ${viewMode === 'grid' ? 'bg-white dark:bg-dark-800 text-slate-800 dark:text-dark-100 shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-dark-200'}`}
                            >
                                <Grid3X3 size={15} />
                            </button>
                        </div>
                    </div>

                    {/* File List / Grid */}
                    {loading ? (
                        <div className="flex-1 bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-2xl flex items-center justify-center text-slate-400 dark:text-dark-500">
                            <RefreshCw size={20} className="animate-spin mr-2.5" />
                            <span className="text-sm font-medium">Loading library…</span>
                        </div>
                    ) : viewMode === 'list' ? (
                        <div className="bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-2xl overflow-hidden flex flex-col flex-1 min-h-0">
                            {filteredFiles.length > 0 ? (
                                <div className="overflow-auto flex-1 custom-scrollbar">
                                    <table className="w-full text-left relative">
                                        <thead className="bg-slate-50/70 dark:bg-dark-950/40 border-b border-slate-100 dark:border-dark-800 sticky top-0 z-10 backdrop-blur-sm">
                                            <tr>
                                                <th className="px-5 py-3 text-[11px] font-semibold uppercase text-slate-400 dark:text-dark-400 tracking-wider">File</th>
                                                <th className="px-5 py-3 text-[11px] font-semibold uppercase text-slate-400 dark:text-dark-400 tracking-wider">Subject</th>
                                                <th className="px-5 py-3 text-[11px] font-semibold uppercase text-slate-400 dark:text-dark-400 tracking-wider text-center">Status</th>
                                                <th className="px-5 py-3 text-[11px] font-semibold uppercase text-slate-400 dark:text-dark-400 tracking-wider text-center">Chunks</th>
                                                <th className="px-5 py-3 text-[11px] font-semibold uppercase text-slate-400 dark:text-dark-400 tracking-wider">Size</th>
                                                <th className="px-5 py-3 text-[11px] font-semibold uppercase text-slate-400 dark:text-dark-400 tracking-wider">Date</th>
                                                <th className="px-5 py-3 text-[11px] font-semibold uppercase text-slate-400 dark:text-dark-400 tracking-wider text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-dark-800">
                                            {filteredFiles.map(file => {
                                                const typeConfig = TYPE_ICONS[file.type] || TYPE_ICONS.default;
                                                const statusConfig = STATUS_CONFIG[file.status];
                                                const StatusIcon = statusConfig.icon;
                                                return (
                                                    <tr key={file.id} className="hover:bg-slate-50/50 dark:hover:bg-dark-800/30 transition-colors group">
                                                        <td className="px-5 py-3.5">
                                                            <div className="flex items-center gap-3">
                                                                <div className={`w-9 h-9 rounded-xl ${typeConfig.color} flex items-center justify-center flex-shrink-0`}>
                                                                    <typeConfig.icon size={17} />
                                                                </div>
                                                                <span className="text-sm font-semibold text-slate-800 dark:text-dark-100 truncate max-w-[240px]">{file.name}</span>
                                                            </div>
                                                        </td>
                                                        <td className="px-5 py-3.5">
                                                            <span className="text-xs font-semibold text-slate-500 dark:text-dark-400">{file.subject}</span>
                                                        </td>
                                                        <td className="px-5 py-3.5 text-center">
                                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${statusConfig.color}`}>
                                                                <StatusIcon size={11} /> {statusConfig.label}
                                                            </span>
                                                        </td>
                                                        <td className="px-5 py-3.5 text-center">
                                                            <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-dark-200">{file.chunks || '-'}</span>
                                                        </td>
                                                        <td className="px-5 py-3.5">
                                                            <span className="text-xs font-medium tabular-nums text-slate-500 dark:text-dark-400">{file.size}</span>
                                                        </td>
                                                        <td className="px-5 py-3.5">
                                                            <div className="flex items-center gap-1.5 text-slate-500 dark:text-dark-400 text-xs font-medium tabular-nums">
                                                                <Clock size={12} /> {file.date}
                                                            </div>
                                                        </td>
                                                        <td className="px-5 py-3.5 text-right">
                                                            <div className="flex items-center justify-end gap-1.5">
                                                                {file.type === 'pdf' && (
                                                                    <button type="button" onClick={() => handleReindex(file.id)} className="h-8 w-8 inline-flex items-center justify-center hover:bg-white dark:hover:bg-dark-700 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-dark-600 transition-all text-amber-400 hover:text-amber-600 opacity-0 group-hover:opacity-100" title="Reindex PDF" aria-label="Reindex PDF">
                                                                        <RefreshCw size={14} />
                                                                    </button>
                                                                )}
                                                                <button type="button" onClick={() => handleDelete(file.id)} aria-label="Delete file" className="h-8 w-8 inline-flex items-center justify-center hover:bg-white dark:hover:bg-dark-700 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-dark-600 transition-all text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100">
                                                                    <Trash2 size={14} />
                                                                </button>
                                                                <button type="button" onClick={() => saveOriginal(file.id)} aria-label="Save original PDF" className="h-8 w-8 inline-flex items-center justify-center hover:bg-slate-100 dark:hover:bg-dark-800 rounded-lg transition-all text-slate-400">
                                                                    <Download size={14} />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                emptyState
                            )}
                        </div>
                    ) : filteredFiles.length > 0 ? (
                        <div className="overflow-auto flex-1 custom-scrollbar">
                            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                                {filteredFiles.map(file => {
                                    const typeConfig = TYPE_ICONS[file.type] || TYPE_ICONS.default;
                                    const statusConfig = STATUS_CONFIG[file.status];
                                    return (
                                        <div key={file.id} className="bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-2xl p-4 hover:shadow-md hover:border-slate-300 dark:hover:border-dark-700 transition-all group cursor-pointer relative">
                                            <button type="button" aria-label="Delete file" onClick={() => handleDelete(file.id)} className="absolute top-3 right-3 h-7 w-7 inline-flex items-center justify-center rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-900/20 text-slate-400 hover:text-red-500 transition-all">
                                                <Trash2 size={13} />
                                            </button>
                                            <div className={`w-10 h-10 rounded-xl ${typeConfig.color} flex items-center justify-center mb-3.5`}>
                                                <typeConfig.icon size={20} />
                                            </div>
                                            <h4 className="text-sm font-semibold text-slate-800 dark:text-dark-100 mb-1 truncate">{file.name}</h4>
                                            <p className="text-xs text-slate-400 dark:text-dark-400 font-medium mb-3">{file.subject} · {file.size}</p>
                                            <div className="flex items-center justify-between">
                                                <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${statusConfig.color.split(' ').filter(c => c.startsWith('text-')).join(' ')}`}>
                                                    <statusConfig.icon size={11} /> {statusConfig.label}
                                                </span>
                                                <span className="text-[11px] tabular-nums text-slate-400 dark:text-dark-500">{file.date}</span>
                                            </div>
                                        </div>
                                    );
                                })}
                                {/* Upload Card */}
                                <button
                                    type="button"
                                    onClick={importPdf}
                                    className="border-2 border-dashed border-slate-200 dark:border-dark-800 rounded-2xl p-4 flex flex-col items-center justify-center gap-2.5 text-slate-400 dark:text-dark-500 hover:border-synapse-400 hover:text-synapse-500 transition-all min-h-[164px]"
                                >
                                    <Upload size={24} />
                                    <span className="text-xs font-semibold">Upload New File</span>
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-800 rounded-2xl flex flex-col flex-1 min-h-0">
                            {emptyState}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
