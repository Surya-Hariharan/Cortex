import React, { useCallback, useEffect, useState } from 'react';
import PageState from '../layout/PageState';
import { system } from '../../services/api';

export default function PerformanceTab() {
    const [status, setStatus] = useState(null);
    const refresh = useCallback(async () => {
        setStatus(null);
        try { setStatus({ stats: await system.performance() }); }
        catch (error) { setStatus({ error: error.message }); }
    }, []);

    useEffect(() => { refresh(); }, [refresh]);
    if (!status) return <PageState title="Loading engine status…" loading />;
    if (status.error) return <PageState title="Engine status unavailable" detail={status.error} actionLabel="Try again" onAction={refresh} />;
    const { ready, provider, avgEmbedTimeMs, embedHistory } = status.stats;
    return (
        <section className="space-y-3 p-6 text-sm text-slate-700 dark:text-dark-200">
            <h3 className="font-bold">Desktop embedding engine</h3>
            <dl className="space-y-2">
                <div className="flex justify-between"><dt>State</dt><dd>{ready ? 'Ready' : 'Unavailable'}</dd></div>
                <div className="flex justify-between"><dt>Provider</dt><dd>{ready ? provider : 'Unavailable'}</dd></div>
                <div className="flex justify-between"><dt>Mean embedding time</dt><dd>{embedHistory?.length ? `${avgEmbedTimeMs} ms` : 'No samples'}</dd></div>
            </dl>
            <button type="button" onClick={refresh} className="font-semibold text-synapse-600">Refresh</button>
        </section>
    );
}
