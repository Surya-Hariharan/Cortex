import React, { useEffect, useState } from 'react';
import PageState from '../layout/PageState';
import { documents } from '../../services/api';
import { useCore } from '../../context/CoreContext';

export default function DocumentStatus() {
    const { userStream } = useCore();
    const [status, setStatus] = useState(null);
    const [revision, setRevision] = useState(0);

    useEffect(() => {
        let current = true;
        setStatus(null);
        documents.list(userStream).then(({ documents }) => {
            if (current) setStatus({ documents });
        }).catch(error => { if (current) setStatus({ error: error.message }); });
        return () => { current = false; };
    }, [userStream, revision]);

    const refresh = () => setRevision(value => value + 1);
    if (!status) return <PageState title="Loading document status…" loading />;
    if (status.error) return <PageState title="Document status unavailable" detail={status.error} actionLabel="Try again" onAction={refresh} />;
    const review = status.documents.filter(document => document.status === 'review').length;
    return (
        <section className="space-y-3 p-6 text-sm text-slate-700 dark:text-dark-200">
            <h3 className="font-bold">Current stream</h3>
            <dl className="space-y-2">
                <div className="flex justify-between"><dt>PDFs</dt><dd>{status.documents.length}</dd></div>
                <div className="flex justify-between"><dt>PDFs needing review</dt><dd>{review}</dd></div>
            </dl>
            <button type="button" onClick={refresh} className="font-semibold text-synapse-600">Refresh</button>
        </section>
    );
}
