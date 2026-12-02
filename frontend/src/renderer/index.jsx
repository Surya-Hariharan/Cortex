import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { CoreProvider } from './context/CoreContext';
import PageState from './components/layout/PageState';
import './index.css';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }
    static getDerivedStateFromError(error) {
        return { hasError: true };
    }
    componentDidCatch(error, errorInfo) {
        console.error("Uncaught error:", error, errorInfo);
    }
    render() {
        if (this.state.hasError) {
            return (
                <div className="h-screen bg-white dark:bg-dark-950">
                    <PageState title="Cortex could not open this view" actionLabel="Reload Cortex" onAction={() => window.location.reload()} />
                </div>
            );
        }
        return this.props.children;
    }
}

const root = createRoot(document.getElementById('root'));
root.render(
    <React.StrictMode>
        <ErrorBoundary>
            <CoreProvider>
                <App />
            </CoreProvider>
        </ErrorBoundary>
    </React.StrictMode>
);
