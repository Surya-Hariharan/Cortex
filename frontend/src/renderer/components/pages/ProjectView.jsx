import React, { useState } from 'react';
import { Folder, Trash2 } from 'lucide-react';
import SearchTab from '../panels/SearchTab';
import Library from './Library';

export default function ProjectView({ project, onUploadPdf, onToast, onDeleteProject, onRenameProject }) {
    const [tab, setTab] = useState('search');
    const [title, setTitle] = useState(null);

    return (
        <div className="flex h-full min-h-0 flex-col bg-white dark:bg-dark-950">
            <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-6 py-4 dark:border-dark-800">
                <Folder size={21} className="text-synapse-600" aria-hidden="true" />
                {title === null ? (
                    <h1 className="min-w-0 flex-1 truncate text-xl font-bold">{project.title}</h1>
                ) : (
                    <form className="flex min-w-0 flex-1 items-center gap-2" onSubmit={async (event) => {
                        event.preventDefault();
                        if (await onRenameProject(project.id, title)) setTitle(null);
                    }}>
                        <input aria-label="Project name" autoFocus value={title} maxLength={120}
                            onChange={(event) => setTitle(event.target.value)}
                            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-transparent px-3 py-1.5 dark:border-dark-700" />
                        <button type="submit" disabled={!title.trim()} className="text-sm font-semibold">Save</button>
                        <button type="button" onClick={() => setTitle(null)} className="text-sm">Cancel</button>
                    </form>
                )}
                {title === null && <button type="button" onClick={() => setTitle(project.title)} className="text-sm font-semibold">Rename</button>}
                <button type="button" aria-label="Delete project" onClick={() => onDeleteProject(project.id)}
                    className="rounded-lg p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20">
                    <Trash2 size={16} />
                </button>
                <nav aria-label="Project views" className="flex w-full gap-2">
                    {[['search', 'Search'], ['files', 'Files']].map(([id, label]) => (
                        <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}
                            className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === id ? 'bg-synapse-50 text-synapse-700 dark:bg-dark-800 dark:text-synapse-300' : ''}`}>
                            {label}
                        </button>
                    ))}
                </nav>
            </header>
            <div className="min-h-0 flex-1 overflow-hidden">
                <div hidden={tab !== 'search'} className="h-full">
                    <SearchTab onToast={onToast} onUploadPdf={onUploadPdf} userStream={project.stream} isProject />
                </div>
                {tab === 'files' && <Library onToast={onToast} onUploadPdf={onUploadPdf} userStream={project.stream} />}
            </div>
        </div>
    );
}
