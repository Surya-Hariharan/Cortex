import React from 'react';
import { FileQuestion, Loader2 } from 'lucide-react';

export default function PageState({ title, detail, loading = false, actionLabel, onAction }) {
    return (
        <div className="flex h-full min-h-40 flex-col items-center justify-center gap-3 px-6 text-center text-slate-700 dark:text-dark-200"
            role={loading ? 'status' : undefined}>
            {loading ? <Loader2 className="animate-spin" size={24} aria-hidden="true" />
                : <FileQuestion size={25} aria-hidden="true" />}
            <h2 className="text-base font-semibold">{title}</h2>
            {detail && <p className="max-w-sm text-sm text-slate-500 dark:text-dark-400">{detail}</p>}
            {onAction && <button type="button" onClick={onAction}
                className="rounded-lg bg-synapse-600 px-4 py-2 text-sm font-semibold text-white hover:bg-synapse-700">
                {actionLabel}
            </button>}
        </div>
    );
}
