import React from 'react';
import PageState from '../layout/PageState';

export default function AcademicHub({ onOpenLibrary }) {
    return <PageState title="Campus sharing is unavailable" detail="Use My Library to import and search personal PDFs."
        actionLabel="Open My Library" onAction={onOpenLibrary} />;
}
