import React, { useState } from 'react';
import {
    GraduationCap,
    Code,
    Cpu,
    Settings,
    CheckCircle2,
    ArrowRight,
    X
} from 'lucide-react';

const STREAMS = [
    { id: 'ai-ml', label: 'AI & ML', icon: <Cpu size={16} />, description: 'Neural networks, ONNX, and RAG' },
    { id: 'cs-core', label: 'Computer Science', icon: <Code size={16} />, description: 'Algorithms, OS, and Systems' },
    { id: 'mechanical', label: 'Mechanical', icon: <Settings size={16} />, description: 'Thermodynamics and CAD' },
    { id: 'electronics', label: 'Electronics', icon: <ZapIcon size={16} />, description: 'Embedded systems and VLSI' },
    { id: 'others', label: 'Others', icon: <GraduationCap size={16} />, description: 'General academic notes' },
];

function ZapIcon({ size, className }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
        >
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
        </svg>
    );
}

export default function StreamSelectorModal({ onSelect, onSkip }) {
    const [selectedStream, setSelectedStream] = useState(null);

    const handleConfirm = () => {
        if (selectedStream) {
            onSelect(selectedStream);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-dark-950/75 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-dark-900 w-full max-w-md max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-2xl shadow-2xl shadow-black/40 border border-slate-200 dark:border-dark-800 animate-scale-in">

                {/* Header */}
                <div className="px-6 pt-6 pb-4 text-center relative">
                    <button
                        type="button"
                        aria-label="Close"
                        onClick={onSkip}
                        className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-dark-200 hover:bg-slate-100 dark:hover:bg-dark-800 transition-colors"
                    >
                        <X size={18} />
                    </button>

                    <div className="w-11 h-11 bg-synapse-600 rounded-xl flex items-center justify-center text-white mx-auto mb-3 shadow-lg shadow-synapse-200 dark:shadow-none">
                        <GraduationCap size={22} />
                    </div>

                    <h2 className="text-lg font-bold text-slate-800 dark:text-dark-50 mb-1">Personalize your Experience</h2>
                    <p className="text-slate-500 dark:text-dark-400 text-xs font-medium leading-relaxed max-w-xs mx-auto">
                        Select your academic stream to tailor notes and AI insights for your curriculum.
                    </p>
                </div>

                {/* Stream Options */}
                <div className="px-6 pb-4 space-y-2">
                    {STREAMS.map(stream => (
                        <button
                            type="button"
                            key={stream.id}
                            onClick={() => setSelectedStream(stream.id)}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all duration-200 group ${selectedStream === stream.id
                                    ? 'bg-synapse-50 dark:bg-synapse-900/20 border-synapse-300 dark:border-synapse-700 shadow-sm'
                                    : 'bg-slate-50/50 dark:bg-dark-950/40 border-slate-100 dark:border-dark-800 hover:border-slate-300 dark:hover:border-dark-700'
                                }`}
                        >
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${selectedStream === stream.id
                                    ? 'bg-synapse-600 text-white'
                                    : 'bg-white dark:bg-dark-800 text-slate-500 dark:text-dark-400 group-hover:text-slate-700 dark:group-hover:text-dark-100'
                                }`}>
                                {stream.icon}
                            </div>
                            <div className="text-left flex-1 min-w-0">
                                <h4 className={`text-xs font-bold ${selectedStream === stream.id ? 'text-synapse-700 dark:text-synapse-300' : 'text-slate-700 dark:text-dark-200'}`}>
                                    {stream.label}
                                </h4>
                                <p className="text-[11px] text-slate-400 dark:text-dark-500 font-medium truncate">{stream.description}</p>
                            </div>
                            {selectedStream === stream.id && (
                                <CheckCircle2 className="text-synapse-600 dark:text-synapse-400 shrink-0 animate-scale-in" size={16} />
                            )}
                        </button>
                    ))}
                </div>

                {/* Footer */}
                <div className="px-6 pb-6 pt-2 flex items-center gap-3">
                    <button
                        type="button"
                        onClick={onSkip}
                        className="h-10 flex-1 rounded-xl text-[11px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600 dark:hover:text-dark-200 hover:bg-slate-100 dark:hover:bg-dark-800 transition-colors"
                    >
                        Skip for now
                    </button>
                    <button
                        type="button"
                        disabled={!selectedStream}
                        onClick={handleConfirm}
                        className={`h-10 flex-[2] rounded-xl text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${selectedStream
                                ? 'bg-synapse-600 hover:bg-synapse-700 text-white shadow-md shadow-synapse-200 dark:shadow-none active:scale-[0.99]'
                                : 'bg-slate-100 dark:bg-dark-800 text-slate-400 cursor-not-allowed opacity-50'
                            }`}
                    >
                        Confirm Preference <ArrowRight size={14} />
                    </button>
                </div>
            </div>
        </div>
    );
}
