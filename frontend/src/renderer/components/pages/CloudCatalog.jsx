import React, { useEffect, useState } from 'react';
import PageState from '../layout/PageState';
import { cloudCatalog } from '../../services/api';

const inputClass = 'min-w-0 rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-dark-700';
const buttonClass = 'rounded-lg bg-synapse-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50';

export default function CloudCatalog() {
    const [libraries, setLibraries] = useState(null);
    const [streams, setStreams] = useState([]);
    const [selected, setSelected] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [revision, setRevision] = useState(0);
    const [libraryName, setLibraryName] = useState('');
    const [streamName, setStreamName] = useState('');
    const [slug, setSlug] = useState('');

    useEffect(() => {
        let current = true;
        cloudCatalog.listLibraries().then(({ libraries }) => {
            if (!current) return;
            setLibraries(libraries);
            setSelected(id => libraries.some(library => library.id === id) ? id : libraries[0]?.id ?? '');
        }).catch(err => { if (current) setError(err.message); });
        return () => { current = false; };
    }, [revision]);

    useEffect(() => {
        if (!selected) return;
        let current = true;
        setStreams([]);
        cloudCatalog.listStreams(selected).then(({ streams }) => {
            if (current) setStreams(streams);
        }).catch(err => { if (current) setError(err.message); });
        return () => { current = false; };
    }, [selected, revision]);

    async function submit(event, action) {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError('');
        try {
            await action();
            setRevision(value => value + 1);
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    if (!libraries) return error
        ? <PageState title="Cloud catalog unavailable" detail={error} actionLabel="Try again"
            onAction={() => { setError(''); setRevision(value => value + 1); }} />
        : <PageState title="Loading cloud catalog…" loading />;

    return (
        <div className="h-full overflow-y-auto px-6 py-6 text-slate-800 dark:text-dark-100">
            <div className="mx-auto max-w-xl space-y-6">
                <h1 className="text-lg font-bold">Cloud catalog</h1>
                {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
                <form className="flex flex-wrap gap-2" onSubmit={event => submit(event, async () => {
                    await cloudCatalog.createLibrary(libraryName.trim());
                    setLibraryName('');
                })}>
                    <input aria-label="Library name" placeholder="Library name" value={libraryName} maxLength={120} required
                        onChange={event => setLibraryName(event.target.value)} className={inputClass} />
                    <button type="submit" disabled={busy || !libraryName.trim()} className={buttonClass}>Create library</button>
                </form>
                {libraries.length > 0 && <>
                    <label className="flex items-center gap-3 text-sm font-semibold">Library
                        <select value={selected} onChange={event => { setError(''); setSelected(event.target.value); }} className={inputClass}>
                            {libraries.map(library => <option key={library.id} value={library.id}>{library.name}</option>)}
                        </select>
                    </label>
                    <form className="flex flex-wrap gap-2" onSubmit={event => submit(event, async () => {
                        await cloudCatalog.createStream(selected, { name: streamName.trim(), slug });
                        setStreamName('');
                        setSlug('');
                    })}>
                        <input aria-label="Stream name" placeholder="Stream name" value={streamName} maxLength={120} required
                            onChange={event => setStreamName(event.target.value)} className={inputClass} />
                        <input aria-label="Stream slug" placeholder="stream-slug" value={slug} maxLength={64}
                            pattern="[a-z0-9]([a-z0-9\-]{0,62}[a-z0-9])?" required
                            onChange={event => setSlug(event.target.value)} className={inputClass} />
                        <button type="submit" disabled={busy || !selected || !streamName.trim() || !slug} className={buttonClass}>Create stream</button>
                    </form>
                    <ul aria-label="Streams" className="space-y-2">
                        {streams.map(stream => <li key={stream.id} className="rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-dark-700">
                            {stream.name} <span className="text-slate-500 dark:text-dark-400">({stream.slug})</span>
                        </li>)}
                    </ul>
                </>}
            </div>
        </div>
    );
}
