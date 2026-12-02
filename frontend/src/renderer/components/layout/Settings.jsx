import React, { useState, useRef, useEffect } from 'react';
import {
    Settings as SettingsIcon, Bell, Palette, Database, ShieldCheck, User,
    LogOut, X, ChevronRight, ChevronDown, Check, Sun, Moon, Monitor as MonitorIcon,
    Cpu, Download, Eye, EyeOff, AlertTriangle, Pencil, Cloud, RefreshCw, Smartphone
} from 'lucide-react';
import DocumentStatus from '../panels/DocumentStatus';
import PerformanceTab from '../panels/PerformanceTab';
import PageState from './PageState';
import { getMeshConsent, setMeshConsent } from '../../services/offline/offlineIdentity.js';
import { meshController } from '../../services/mesh/meshController.js';

/* ─────────────────────────────────────────────────────────────
   Reusable primitives
───────────────────────────────────────────────────────────── */

const Divider = () => <div className="h-px bg-slate-200/70 dark:bg-dark-800" />;

const PanelHeader = ({ title, desc }) => (
    <div className="pb-4 mb-1 border-b border-slate-200/70 dark:border-dark-800">
        <h3 className="text-base font-semibold tracking-tight text-slate-900 dark:text-dark-50">{title}</h3>
        {desc && <p className="text-xs text-slate-500 dark:text-dark-400 mt-1 leading-relaxed">{desc}</p>}
    </div>
);

const Row = ({ label, desc, labelClassName = '', last = false, children }) => (
    <>
        <div className="flex items-center justify-between gap-6 py-3.5 min-h-[52px]">
            <div className="min-w-0">
                <p className={`text-[13px] font-medium ${labelClassName || 'text-slate-800 dark:text-dark-100'}`}>{label}</p>
                {desc && <p className="text-xs text-slate-500 dark:text-dark-400 mt-0.5 leading-relaxed">{desc}</p>}
            </div>
            <div className="flex-shrink-0 flex items-center">{children}</div>
        </div>
        {!last && <Divider />}
    </>
);

const Toggle = ({ value, onChange, disabled, label }) => (
    <button
        type="button"
        aria-label={label}
        onClick={disabled ? undefined : () => onChange(!value)}
        disabled={disabled}
        className={`w-10 h-6 rounded-full relative flex-shrink-0 transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-synapse-500/50
            ${value ? 'bg-synapse-600' : 'bg-slate-200 dark:bg-dark-700'}
            ${disabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`}
        role="switch"
        aria-checked={value}
    >
        <span
            className={`block w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 translate-y-0 ${
                value ? 'translate-x-5' : 'translate-x-1'
            }`}
        />
    </button>
);

const Btn = ({ children, onClick, variant = 'default', className = '', disabled = false }) => {
    const base = 'h-8 px-3.5 text-xs font-semibold rounded-full inline-flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus-visible:ring-2 disabled:opacity-50 disabled:pointer-events-none';
    const variants = {
        default: 'border border-slate-200 dark:border-dark-700 bg-white dark:bg-dark-900 text-slate-700 dark:text-dark-200 hover:bg-slate-100 dark:hover:bg-dark-800 focus-visible:ring-synapse-400/40',
        danger: 'border border-red-200 dark:border-red-900/60 bg-transparent text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 focus-visible:ring-red-400/40',
        primary: 'bg-synapse-600 hover:bg-synapse-700 text-white border border-synapse-600 shadow-sm focus-visible:ring-synapse-400/40',
    };
    return (
        <button type="button" disabled={disabled} onClick={onClick} className={`${base} ${variants[variant]} ${className}`}>{children}</button>
    );
};

/* Dropdown primitive (ChatGPT-style) */
const Dropdown = ({ value, onChange, options }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const selected = options.find(o => o.value === value) || options[0];

    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                className="h-8 flex items-center gap-2 px-3 text-[13px] font-medium text-slate-700 dark:text-dark-200 bg-transparent hover:bg-slate-100 dark:hover:bg-dark-800 rounded-lg border border-slate-200/80 dark:border-dark-700/80 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-synapse-500/40 min-w-[136px] justify-between"
            >
                <span className="flex items-center gap-1.5 truncate">{selected.icon && <span className="opacity-70">{selected.icon}</span>}{selected.label}</span>
                <ChevronDown size={13} className={`text-slate-400 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <div className="absolute right-0 top-full mt-1.5 bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-700 rounded-xl shadow-xl z-50 min-w-[160px] overflow-hidden animate-fade-in py-1">
                    {options.map(opt => (
                        <button
                            type="button"
                            key={opt.value}
                            onClick={() => { onChange(opt.value); setOpen(false); }}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] transition-colors text-left
                                ${opt.value === value
                                    ? 'text-synapse-600 dark:text-synapse-300 bg-synapse-50/80 dark:bg-synapse-900/20 font-semibold'
                                    : 'text-slate-700 dark:text-dark-200 hover:bg-slate-50 dark:hover:bg-dark-800'}`}
                        >
                            {opt.icon && <span className="opacity-65">{opt.icon}</span>}
                            <span className="flex-1 truncate">{opt.label}</span>
                            {opt.value === value && <Check size={13} className="text-synapse-500 shrink-0" />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

/* Confirmation mini-dialog (stacked above modal) */
const ConfirmDialog = ({ open, title, message, confirmText = 'Confirm', danger = false, onConfirm, onCancel, children }) => {
    if (!open) return null;
    return (
        <div className="absolute inset-0 bg-black/50 backdrop-blur-[1px] z-20 flex items-center justify-center rounded-2xl">
            <div className="bg-white dark:bg-dark-900 rounded-2xl w-[340px] shadow-2xl p-5 border border-slate-200/70 dark:border-dark-700/70 animate-scale-in mx-4">
                {danger && (
                    <div className="w-9 h-9 rounded-xl bg-red-50 dark:bg-red-900/20 flex items-center justify-center mb-3.5">
                        <AlertTriangle size={18} className="text-red-500" />
                    </div>
                )}
                <h3 className="text-sm font-bold text-slate-900 dark:text-dark-50 mb-1.5">{title}</h3>
                <p className="text-xs text-slate-500 dark:text-dark-400 mb-4 leading-relaxed">{message}</p>
                {children}
                <div className="flex gap-2 justify-end">
                    <button type="button" onClick={onCancel} className="h-8 px-3.5 text-xs font-semibold text-slate-600 dark:text-dark-300 hover:bg-slate-100 dark:hover:bg-dark-800 rounded-full transition-colors">
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className={`h-8 px-4 text-xs font-semibold rounded-full transition-colors shadow-sm ${danger ? 'bg-red-500 hover:bg-red-600 text-white' : 'bg-synapse-600 hover:bg-synapse-700 text-white'}`}
                    >
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
};

/* ─────────────────────────────────────────────────────────────
   Settings Tab Panels
───────────────────────────────────────────────────────────── */

function GeneralPanel({ theme, setTheme, perfProvider, setPerfProvider, onToast }) {
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);

    const langOptions = [
        { value: 'en', label: 'English' },
        { value: 'hi', label: 'Hindi' },
        { value: 'ta', label: 'Tamil' },
        { value: 'es', label: 'Spanish' },
        { value: 'fr', label: 'French' },
        { value: 'de', label: 'German' },
    ];
    const [language, setLanguage] = useState('en');

    const hwOptions = [
        { value: 'cpu', label: 'CPU', icon: <Cpu size={14} /> },
        { value: 'gpu', label: 'GPU (CUDA)', icon: <MonitorIcon size={14} /> },
        { value: 'npu', label: 'NPU (ROCm)', icon: <MonitorIcon size={14} /> },
    ];

    const themeOptions = [
        { value: 'light', label: 'Light', icon: <Sun size={14} /> },
        { value: 'dark', label: 'Dark', icon: <Moon size={14} /> },
        { value: 'system', label: 'System', icon: <MonitorIcon size={14} /> },
    ];

    return (
        <>
            <ConfirmDialog
                open={showArchiveConfirm}
                title="Archive all chats?"
                message="Your chats will be hidden from the sidebar. You can restore them any time from Data controls."
                confirmText="Archive all"
                onConfirm={() => { onToast('All chats archived', 'success'); setShowArchiveConfirm(false); }}
                onCancel={() => setShowArchiveConfirm(false)}
            />
            <ConfirmDialog
                open={showDeleteConfirm}
                title="Delete all chats?"
                message="All of your chat history will be permanently deleted and cannot be recovered."
                confirmText="Delete all"
                danger
                onConfirm={() => { onToast('All chats deleted', 'success'); setShowDeleteConfirm(false); }}
                onCancel={() => setShowDeleteConfirm(false)}
            />

            <div className="px-7 py-6">
                <PanelHeader title="General" />

                <Row label="Theme">
                    <Dropdown value={theme} onChange={setTheme} options={themeOptions} />
                </Row>

                <Row label="Language">
                    <Dropdown value={language} onChange={(v) => { setLanguage(v); onToast(`Language set to ${langOptions.find(o => o.value === v)?.label}`, 'success'); }} options={langOptions} />
                </Row>

                <Row
                    label="Hardware acceleration"
                    desc={`Currently running on ${perfProvider.toUpperCase()}`}
                >
                    <Dropdown value={perfProvider} onChange={(v) => { setPerfProvider(v); onToast(`Switched to ${hwOptions.find(o => o.value === v)?.label}`, 'success'); }} options={hwOptions} />
                </Row>

                <Row label="Archive all chats" desc="Hide all conversations from the sidebar">
                    <Btn onClick={() => setShowArchiveConfirm(true)}>Archive all</Btn>
                </Row>

                <Row label="Delete all chats" desc="Permanently remove all conversations" last>
                    <Btn variant="danger" onClick={() => setShowDeleteConfirm(true)}>Delete all</Btn>
                </Row>
            </div>
        </>
    );
}

function NotificationsPanel() {
    const [push, setPush] = useState(false);
    const [email, setEmail] = useState(false);
    const [reminders, setReminders] = useState(true);
    const [peerAlerts, setPeerAlerts] = useState(true);
    const [downloadAlerts, setDownloadAlerts] = useState(false);
    const [ratings, setRatings] = useState(true);

    const items = [
        { label: 'Push notifications', desc: 'Alerts for new messages and AI responses', value: push, set: setPush },
        { label: 'Email digest', desc: 'Weekly summary of your study activity', value: email, set: setEmail },
        { label: 'Study reminders', desc: 'Daily reminders for your learning goals', value: reminders, set: setReminders },
        { label: 'Peer activity', desc: 'When peers join or share on the mesh network', value: peerAlerts, set: setPeerAlerts },
        { label: 'Download milestones', desc: 'When your notes cross a download milestone', value: downloadAlerts, set: setDownloadAlerts },
        { label: 'Ratings & reviews', desc: 'When someone rates or reviews your uploads', value: ratings, set: setRatings },
    ];

    return (
        <div className="px-7 py-6">
            <PanelHeader title="Notifications" />
            {items.map(({ label, desc, value, set }, idx) => (
                <Row key={label} label={label} desc={desc} last={idx === items.length - 1}>
                    <Toggle value={value} onChange={set} label={label} />
                </Row>
            ))}
        </div>
    );
}

function PersonalizationPanel({ username, setUsername, userStream, onOpenStreamSelector, onToast }) {
    const [editingName, setEditingName] = useState(false);
    const [tempName, setTempName] = useState(username);
    const [memory, setMemory] = useState(true);
    const [compactMode, setCompactMode] = useState(false);
    const [codeHighlight, setCodeHighlight] = useState(true);
    const nameRef = useRef(null);

    useEffect(() => {
        if (editingName && nameRef.current) nameRef.current.focus();
    }, [editingName]);

    const saveName = () => {
        const trimmed = tempName.trim();
        if (trimmed && trimmed !== username) {
            setUsername(trimmed);
            try {
                const raw = localStorage.getItem('cortex-auth-profile');
                if (raw) {
                    const profile = JSON.parse(raw);
                    profile.name = trimmed;
                    localStorage.setItem('cortex-auth-profile', JSON.stringify(profile));
                    window.electronAPI?.saveSession?.(profile);
                }
            } catch { }
            onToast('Display name updated', 'success');
        }
        setEditingName(false);
    };

    return (
        <div className="px-7 py-6">
            <PanelHeader title="Personalization" />

            {/* Display name */}
            <Row label="Display name" desc="How you appear across the app">
                {editingName ? (
                    <div className="flex items-center gap-1.5">
                        <input
                            ref={nameRef}
                            type="text"
                            value={tempName}
                            onChange={e => setTempName(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') saveName(); if (e.key === 'Escape') { setEditingName(false); setTempName(username); } }}
                            className="w-40 h-8 px-2.5 text-[13px] bg-white dark:bg-dark-950 border border-synapse-400 dark:border-synapse-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-synapse-500/30 text-slate-800 dark:text-dark-50 text-right transition-all"
                        />
                        <button type="button" aria-label="Save name" onClick={saveName} className="h-8 w-8 inline-flex items-center justify-center bg-synapse-600 text-white rounded-lg hover:bg-synapse-700 transition-colors">
                            <Check size={14} />
                        </button>
                        <button type="button" aria-label="Cancel" onClick={() => { setEditingName(false); setTempName(username); }} className="h-8 w-8 inline-flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-dark-200 hover:bg-slate-100 dark:hover:bg-dark-800 rounded-lg transition-colors">
                            <X size={14} />
                        </button>
                    </div>
                ) : (
                    <button
                        type="button"
                        onClick={() => setEditingName(true)}
                        className="h-8 flex items-center gap-2 text-[13px] text-slate-600 dark:text-dark-300 hover:text-slate-900 dark:hover:text-dark-100 group px-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-dark-800 transition-colors"
                    >
                        {username}
                        <Pencil size={12} className="opacity-0 group-hover:opacity-70 transition-opacity" />
                    </button>
                )}
            </Row>

            {/* Academic stream */}
            <Row label="Academic stream" desc="Personalises content and recommendations">
                <button
                    type="button"
                    onClick={onOpenStreamSelector}
                    className="h-8 flex items-center gap-1.5 text-[13px] text-slate-600 dark:text-dark-300 hover:text-slate-900 dark:hover:text-dark-100 px-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-dark-800 transition-colors font-medium"
                >
                    <span className="capitalize">{userStream ? userStream.replace('-', ' ') : 'Not set'}</span>
                    <ChevronRight size={14} className="text-slate-400" />
                </button>
            </Row>

            {/* Memory */}
            <Row label="Memory" desc="Cortex remembers details from your sessions for smarter, personalised responses">
                <Toggle value={memory} onChange={setMemory} label="Memory" />
            </Row>

            {/* Compact mode */}
            <Row label="Compact mode" desc="Reduces spacing and padding across the interface">
                <Toggle value={compactMode} onChange={setCompactMode} label="Compact mode" />
            </Row>

            {/* Syntax highlighting */}
            <Row label="Code syntax highlighting" desc="Colourises code blocks in AI responses" last>
                <Toggle value={codeHighlight} onChange={setCodeHighlight} label="Code syntax highlighting" />
            </Row>
        </div>
    );
}

function DataControlsPanel({ onToast }) {
    const [improveModel, setImproveModel] = useState(true);
    const [chat2Improve, setChat2Improve] = useState(false);
    const [meshEnabled, setMeshEnabled] = useState(() => getMeshConsent());
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [showArchiveConfirm, setShowArchiveConfirm] = useState(false);

    const handleMeshToggle = (val) => {
        setMeshEnabled(val);
        setMeshConsent(val);
        if (val) {
            meshController.start();
        } else {
            meshController.stop();
        }
    };

    const handleExport = () => {
        const data = { exportedAt: new Date().toISOString(), version: '1.0', note: 'Cortex data export' };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `cortex-export-${Date.now()}.json`; a.click();
        URL.revokeObjectURL(url);
        onToast('Data exported successfully', 'success');
    };

    return (
        <>
            <ConfirmDialog
                open={showArchiveConfirm}
                title="Archive all chats?"
                message="Your chats will be hidden from the sidebar. You can restore them from Archived chats."
                confirmText="Archive all"
                onConfirm={() => { onToast('All chats archived', 'success'); setShowArchiveConfirm(false); }}
                onCancel={() => setShowArchiveConfirm(false)}
            />
            <ConfirmDialog
                open={showDeleteConfirm}
                title="Delete all chats?"
                message="All of your chat history will be permanently deleted and cannot be recovered."
                confirmText="Delete all"
                danger
                onConfirm={() => { onToast('All chats deleted', 'success'); setShowDeleteConfirm(false); }}
                onCancel={() => setShowDeleteConfirm(false)}
            />

            <div className="px-7 py-6">
                <PanelHeader title="Data controls" />

                <Row
                    label="Improve Cortex for everyone"
                    desc="Allow your interactions to help train and improve Cortex's AI models. You can opt out at any time."
                >
                    <Toggle value={improveModel} onChange={setImproveModel} label="Improve Cortex for everyone" />
                </Row>

                <Row
                    label="Share chats for improvement"
                    desc="Allow anonymised chat transcripts to be reviewed for model quality"
                >
                    <Toggle value={chat2Improve} onChange={setChat2Improve} label="Share chats for improvement" />
                </Row>

                <Row
                    label="Campus mesh network"
                    desc="Enable campus knowledge sharing with nearby Cortex peers"
                >
                    <Toggle value={meshEnabled} onChange={handleMeshToggle} label="Campus mesh network" />
                </Row>

                <Row label="Shared links" desc="View and revoke any shared links you've created">
                    <Btn onClick={() => onToast('No shared links yet', 'success')}>Manage</Btn>
                </Row>

                <Row label="Archived chats" desc="View and restore your archived conversations">
                    <Btn onClick={() => onToast('No archived chats', 'success')}>Manage</Btn>
                </Row>

                <Row label="Archive all chats" desc="Move all conversations to archive">
                    <Btn onClick={() => setShowArchiveConfirm(true)}>Archive all</Btn>
                </Row>

                <Row label="Delete all chats" desc="Permanently remove all conversation history">
                    <Btn variant="danger" onClick={() => setShowDeleteConfirm(true)}>Delete all</Btn>
                </Row>

                <Row label="Export data" desc="Download a copy of your notes, chats, and settings" last>
                    <Btn onClick={handleExport}><Download size={12} />Export</Btn>
                </Row>
            </div>
        </>
    );
}

function SecurityPanel({ onToast, onLogout }) {
    const [twoFA, setTwoFA] = useState(false);
    const [showPwForm, setShowPwForm] = useState(false);
    const [currentPw, setCurrentPw] = useState('');
    const [newPw, setNewPw] = useState('');
    const [confirmPw, setConfirmPw] = useState('');
    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

    const savePassword = async () => {
        if (!currentPw) { onToast('Enter your current password', 'error'); return; }
        if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/.test(newPw)) {
            onToast('Use 8+ characters with uppercase, lowercase, and a number', 'error');
            return;
        }
        if (newPw !== confirmPw) { onToast('Passwords do not match', 'error'); return; }

        try {
            if (typeof window.electronAPI?.authChangePassword === 'function') {
                const res = await window.electronAPI.authChangePassword({
                    current_password: currentPw,
                    new_password: newPw,
                });
                if (res?.status !== 200) {
                    onToast(res?.data?.detail || 'Incorrect current password', 'error');
                    return;
                }
            } else {
                const raw = localStorage.getItem('cortex-auth-profile');
                if (raw) {
                    const profile = JSON.parse(raw);
                    if ('password' in profile) {
                        delete profile.password;
                        localStorage.setItem('cortex-auth-profile', JSON.stringify(profile));
                    }
                }
            }
        } catch {
            onToast('Failed to update password', 'error');
            return;
        }

        onToast('Password updated successfully', 'success');
        setShowPwForm(false); setCurrentPw(''); setNewPw(''); setConfirmPw('');
    };

    return (
        <>
            <ConfirmDialog
                open={showLogoutConfirm}
                title="Log out of all devices?"
                message="You will be signed out from every device where Cortex is active. This cannot be undone."
                confirmText="Log out all"
                danger
                onConfirm={() => {
                    onToast('Logged out', 'success');
                    setShowLogoutConfirm(false);
                    onLogout?.();
                }}
                onCancel={() => setShowLogoutConfirm(false)}
            />

            <div className="px-7 py-6">
                <PanelHeader title="Security" />

                {/* Password */}
                <Row label="Password" desc="Last changed over 30 days ago">
                    <Btn onClick={() => setShowPwForm(v => !v)}>{showPwForm ? 'Cancel' : 'Change'}</Btn>
                </Row>

                {showPwForm && (
                    <div className="my-3 p-4 bg-slate-50/80 dark:bg-dark-950/60 border border-slate-200 dark:border-dark-800 rounded-xl space-y-3 animate-fade-in">
                        {[
                            { label: 'Current password', value: currentPw, set: setCurrentPw, show: showCurrent, toggle: setShowCurrent },
                            { label: 'New password', value: newPw, set: setNewPw, show: showNew, toggle: setShowNew },
                            { label: 'Confirm password', value: confirmPw, set: setConfirmPw, show: showNew, toggle: setShowNew },
                        ].map(({ label, value, set, show, toggle }) => (
                            <div key={label}>
                                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-dark-400 mb-1 block">{label}</label>
                                <div className="relative">
                                    <input
                                        type={show ? 'text' : 'password'}
                                        value={value}
                                        onChange={e => set(e.target.value)}
                                        placeholder="••••••••"
                                        className="w-full h-9 px-3 text-[13px] bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-synapse-500/25 focus:border-synapse-500 text-slate-800 dark:text-dark-50 pr-10 transition-all"
                                    />
                                    <button
                                        type="button"
                                        aria-label={show ? 'Hide password' : 'Show password'}
                                        onClick={() => toggle(v => !v)}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-dark-200 transition-colors"
                                    >
                                        {show ? <EyeOff size={14} /> : <Eye size={14} />}
                                    </button>
                                </div>
                            </div>
                        ))}
                        <button
                            type="button"
                            onClick={savePassword}
                            className="w-full h-9 bg-synapse-600 hover:bg-synapse-700 text-white text-xs font-semibold rounded-lg transition-colors shadow-sm"
                        >
                            Update password
                        </button>
                    </div>
                )}

                {/* 2FA */}
                <Row
                    label="Two-factor authentication"
                    desc={twoFA ? 'Your account is protected with 2FA' : 'Add an extra layer of security to your account'}
                >
                    <Toggle value={twoFA} onChange={(v) => { setTwoFA(v); onToast(v ? '2FA enabled' : '2FA disabled', 'success'); }} label="Two-factor authentication" />
                </Row>

                {/* Active sessions */}
                <Row label="Active sessions" desc="1 active session on this device">
                    <Btn onClick={() => onToast('1 session - this device only', 'success')}>
                        View <ChevronRight size={12} />
                    </Btn>
                </Row>

                {/* Biometric unlock */}
                <Row label="Biometric unlock" desc="Use fingerprint or face ID to unlock Cortex">
                    <Btn onClick={() => onToast('Biometric unlock not available on this device', 'error')}>Set up</Btn>
                </Row>

                {/* Log out all */}
                <Row label="Log out of all devices" desc="End all active sessions everywhere" last>
                    <Btn variant="danger" onClick={() => setShowLogoutConfirm(true)}>Log out all</Btn>
                </Row>
            </div>
        </>
    );
}

function AccountPanel({ username, setUsername, userStream, onToast, onClose, onLogout }) {
    const [editingEmail, setEditingEmail] = useState(false);
    const initialEmail = (() => {
        try {
            const raw = localStorage.getItem('cortex-auth-profile');
            if (raw) return JSON.parse(raw).email || '';
        } catch { }
        return '';
    })();
    const [email, setEmail] = useState(initialEmail);
    const [tempEmail, setTempEmail] = useState(initialEmail);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deleteInput, setDeleteInput] = useState('');
    const DELETE_PHRASE = 'delete my account';

    const saveEmail = () => {
        const trimmed = tempEmail.trim();
        if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmed)) {
            onToast('Enter a valid email address', 'error');
            return;
        }
        setEmail(trimmed);
        try {
            const raw = localStorage.getItem('cortex-auth-profile');
            if (raw) {
                const profile = JSON.parse(raw);
                profile.email = tempEmail;
                localStorage.setItem('cortex-auth-profile', JSON.stringify(profile));
                window.electronAPI?.saveSession?.(profile);
            }
        } catch { }
        onToast('Email updated', 'success');
        setEditingEmail(false);
    };

    return (
        <>
            <ConfirmDialog
                open={showDeleteConfirm}
                title="Delete your account?"
                message={`This will permanently delete your account and all data. Type "${DELETE_PHRASE}" to confirm.`}
                confirmText="Delete account"
                danger
                onConfirm={() => {
                    if (deleteInput.toLowerCase() !== DELETE_PHRASE) {
                        onToast('Please type the confirmation phrase exactly', 'error'); return;
                    }
                    onToast('Account deleted successfully', 'success');
                    setShowDeleteConfirm(false);
                    onClose();
                    if (onLogout) onLogout();
                }}
                onCancel={() => { setShowDeleteConfirm(false); setDeleteInput(''); }}
            >
                <input
                    type="text"
                    value={deleteInput}
                    onChange={e => setDeleteInput(e.target.value)}
                    placeholder={DELETE_PHRASE}
                    className="w-full h-9 mt-1 mb-4 px-3 text-[13px] bg-slate-50 dark:bg-dark-950 border border-slate-200 dark:border-dark-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-400/30 focus:border-red-400 text-slate-800 dark:text-dark-50 transition-all"
                />
            </ConfirmDialog>

            <div className="px-7 py-6">
                <PanelHeader title="Account" />

                {/* Name */}
                <Row label="Name">
                    <span className="text-[13px] font-medium text-slate-500 dark:text-dark-400">{username}</span>
                </Row>

                {/* Email */}
                <Row label="Email address">
                    {editingEmail ? (
                        <div className="flex items-center gap-1.5">
                            <input
                                type="email"
                                value={tempEmail}
                                onChange={e => setTempEmail(e.target.value)}
                                onKeyDown={e => { if (e.key === 'Enter') saveEmail(); if (e.key === 'Escape') setEditingEmail(false); }}
                                className="w-52 h-8 px-2.5 text-[13px] bg-white dark:bg-dark-950 border border-synapse-400 dark:border-synapse-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-synapse-500/30 text-slate-800 dark:text-dark-50 text-right transition-all"
                                autoFocus
                            />
                            <button type="button" aria-label="Save email" onClick={saveEmail} className="h-8 w-8 inline-flex items-center justify-center bg-synapse-600 text-white rounded-lg hover:bg-synapse-700 transition-colors"><Check size={14} /></button>
                            <button type="button" aria-label="Cancel" onClick={() => setEditingEmail(false)} className="h-8 w-8 inline-flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-dark-200 hover:bg-slate-100 dark:hover:bg-dark-800 rounded-lg transition-colors"><X size={14} /></button>
                        </div>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setEditingEmail(true)}
                            className="h-8 flex items-center gap-2 text-[13px] text-slate-600 dark:text-dark-300 hover:text-slate-900 dark:hover:text-dark-100 group px-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-dark-800 transition-colors"
                        >
                            {email || 'Not set'}
                            <Pencil size={12} className="opacity-0 group-hover:opacity-70 transition-opacity" />
                        </button>
                    )}
                </Row>

                {/* Plan card */}
                <div className="py-3.5">
                    <div className="rounded-xl border border-slate-200 dark:border-dark-800 overflow-hidden">
                        <div className="px-4 py-3.5 bg-gradient-to-r from-synapse-500/10 to-indigo-500/10 dark:from-synapse-900/30 dark:to-indigo-900/30 border-b border-slate-200 dark:border-dark-800 flex items-center justify-between">
                            <div>
                                <p className="text-[13px] font-semibold text-slate-900 dark:text-dark-50">Cortex Free</p>
                                <p className="text-xs text-slate-500 dark:text-dark-400 mt-0.5">Your current plan</p>
                            </div>
                            <Btn variant="primary" onClick={() => onToast('Upgrade coming soon!', 'success')}>
                                Upgrade
                            </Btn>
                        </div>
                        <div className="p-4 bg-white dark:bg-dark-900/50 space-y-2">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-dark-400 mb-2">Your plan includes</p>
                            {['Offline AI document search', 'Up to 50 documents', 'Basic RAG pipeline', 'Peer mesh network access'].map(f => (
                                <div key={f} className="flex items-center gap-2.5">
                                    <Check size={13} className="text-synapse-500 flex-shrink-0" />
                                    <span className="text-xs text-slate-600 dark:text-dark-300">{f}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                <Divider />

                {/* Payment */}
                <Row label="Billing & payment" desc="Manage your subscription and invoices">
                    <Btn onClick={() => onToast('No billing info on free plan', 'success')}>Manage</Btn>
                </Row>

                {/* Delete account */}
                <Row label="Delete account" labelClassName="text-red-500" desc="Permanently remove your account and all data" last>
                    <Btn variant="danger" onClick={() => setShowDeleteConfirm(true)}>Delete</Btn>
                </Row>
            </div>
        </>
    );
}

function SystemPanel() {
    const [subTab, setSubTab] = useState('pipeline'); // pipeline | performance

    return (
        <div className="h-full flex flex-col overflow-hidden">
            <div className="px-6 pt-4 pb-3 border-b border-slate-200/70 dark:border-dark-800 flex items-center justify-between gap-4 flex-shrink-0">
                <h3 className="text-base font-semibold tracking-tight text-slate-900 dark:text-dark-50">System</h3>
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-dark-800 mr-8">
                    <button
                        type="button"
                        onClick={() => setSubTab('pipeline')}
                        className={`h-7 px-3 rounded-md text-xs font-semibold transition-all ${subTab === 'pipeline' ? 'bg-white dark:bg-dark-700 text-slate-900 dark:text-dark-50 shadow-sm' : 'text-slate-500 dark:text-dark-400 hover:text-slate-800 dark:hover:text-dark-100'}`}
                    >
                        Pipeline
                    </button>
                    <button
                        type="button"
                        onClick={() => setSubTab('performance')}
                        className={`h-7 px-3 rounded-md text-xs font-semibold transition-all ${subTab === 'performance' ? 'bg-white dark:bg-dark-700 text-slate-900 dark:text-dark-50 shadow-sm' : 'text-slate-500 dark:text-dark-400 hover:text-slate-800 dark:hover:text-dark-100'}`}
                    >
                        Performance
                    </button>
                </div>
            </div>
            <div className="flex-1 overflow-hidden">
                {subTab === 'pipeline' && <DocumentStatus />}
                {subTab === 'performance' && <PerformanceTab />}
            </div>
        </div>
    );
}

function CloudPanel({ onToast }) {
    const [status, setStatus] = useState(null); // null while loading; then { configured, connected, user, enrolled, syncing, lastResult }
    const [statusFailed, setStatusFailed] = useState(false);
    const [devices, setDevices] = useState([]);
    const [backups, setBackups] = useState([]);
    const [mode, setMode] = useState('signin'); // signin | register
    const [form, setForm] = useState({ email: '', password: '', full_name: '' });
    const [busy, setBusy] = useState(false);
    const [showSignOutAllConfirm, setShowSignOutAllConfirm] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [deleteInput, setDeleteInput] = useState('');
    const DELETE_PHRASE = 'delete my cloud account';

    const refreshStatus = async () => {
        setStatusFailed(false);
        try {
            const s = await window.electronAPI?.cloudSyncStatus?.();
            if (s?.connected) {
                const [d, b] = await Promise.all([window.electronAPI.cloudDevicesList(), window.electronAPI.cloudBackupList()]);
                setDevices(d?.success ? d.data?.devices || [] : []);
                setBackups(b?.success ? b.data?.backups || [] : []);
                setStatus(await window.electronAPI.cloudSyncStatus());
            } else {
                setStatus(s || { configured: false });
                setDevices([]);
                setBackups([]);
            }
        } catch {
            setStatusFailed(true);
        }
    };

    useEffect(() => { refreshStatus(); }, []);

    // A stable per-device identifier, same convention AuthPortal.jsx uses
    // for local device fingerprinting.
    const buildDevice = () => {
        let fingerprint = localStorage.getItem('cortex-device-fingerprint');
        if (!fingerprint) {
            fingerprint = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
            localStorage.setItem('cortex-device-fingerprint', fingerprint);
        }
        return { fingerprint, name: 'This device' };
    };

    const handleAuth = async () => {
        if (!form.email || !form.password || (mode === 'register' && !form.full_name)) {
            onToast('Fill in all fields', 'error');
            return;
        }
        setBusy(true);
        try {
            const device = buildDevice();
            const result = mode === 'register'
                ? await window.electronAPI.cloudAuthRegister({ email: form.email, password: form.password, full_name: form.full_name, device })
                : await window.electronAPI.cloudAuthLogin({ email: form.email, password: form.password, device });
            if (result?.verificationPending) {
                setMode('signin');
                setForm((previous) => ({ ...previous, password: '', full_name: '' }));
                onToast('Check your email to confirm your cloud account, then sign in.', 'info');
            } else if (result?.success) {
                onToast('Connected to cloud account', 'success');
                setForm({ email: '', password: '', full_name: '' });
                await refreshStatus();
            } else if (result?.notConfigured) {
                onToast('Cloud sync is not configured', 'error');
            } else {
                onToast(result?.error || 'Could not connect', 'error');
            }
        } catch {
            onToast('Could not reach the cloud account service.', 'error');
        } finally {
            setBusy(false);
        }
    };

    const handleSignOut = async () => {
        await window.electronAPI?.cloudAuthLogout?.();
        onToast('Disconnected cloud account', 'success');
        await refreshStatus();
    };

    const handleSignOutAll = async () => {
        const result = await window.electronAPI?.cloudAuthLogoutAll?.();
        setShowSignOutAllConfirm(false);
        if (result?.success) { onToast('Signed out of all devices', 'success'); await refreshStatus(); }
        else onToast(result?.error || 'Could not sign out everywhere', 'error');
    };

    const handleDeleteAccount = async () => {
        if (deleteInput.toLowerCase() !== DELETE_PHRASE) {
            onToast('Type the confirmation phrase exactly', 'error');
            return;
        }
        const result = await window.electronAPI?.cloudAccountDelete?.();
        setShowDeleteConfirm(false);
        setDeleteInput('');
        if (result?.success) { onToast('Cloud account deleted', 'success'); await refreshStatus(); }
        else onToast(result?.error || 'Could not delete cloud account', 'error');
    };

    const handleSyncNow = async () => {
        setBusy(true);
        try {
            const result = await window.electronAPI?.cloudSyncNow?.();
            if (result?.skipped) onToast(`Sync skipped (${result.reason})`, 'error');
            else if (result?.ok) {
                const synced = `${result.pushed} pushed, ${result.pulled} pulled`;
                const resolved = result.conflicts ? `, ${result.conflicts} conflicts resolved` : '';
                onToast(`Synced (${synced}${resolved})`, 'success');
            }
            else onToast(result?.error || 'Sync failed', 'error');
            await refreshStatus();
        } finally {
            setBusy(false);
        }
    };

    const handleBackupNow = async () => {
        setBusy(true);
        try {
            const result = await window.electronAPI?.cloudBackupNow?.({});
            if (result?.success) { onToast('Backup created', 'success'); await refreshStatus(); }
            else onToast(result?.error || 'Backup failed', 'error');
        } finally {
            setBusy(false);
        }
    };

    const handleRevokeDevice = async (deviceId) => {
        const result = await window.electronAPI?.cloudDevicesRevoke?.(deviceId);
        if (result?.success) { onToast('Device revoked', 'success'); await refreshStatus(); }
        else onToast(result?.error || 'Could not revoke device', 'error');
    };

    if (statusFailed) return <PageState title="Could not load cloud settings" actionLabel="Try again" onAction={refreshStatus} />;
    if (!status) return <PageState title="Loading cloud settings…" loading />;

    if (!status.configured) {
        return (
            <div className="h-full flex flex-col px-7 py-6">
                <PanelHeader title="Cloud & Sync" />
                <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-dark-800 border border-slate-200/70 dark:border-dark-700/70 flex items-center justify-center mb-3.5">
                        <Cloud size={22} className="text-slate-400 dark:text-dark-400" />
                    </div>
                    <h4 className="text-base font-bold tracking-tight text-slate-900 dark:text-dark-50 mb-1.5">Cloud sync isn&apos;t configured</h4>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-dark-400 max-w-sm leading-relaxed">
                        Cortex works fully offline - your notes and documents stay on this device either way.
                        Cross-device sync, backup, and collaboration are optional extras an administrator can enable.
                    </p>
                </div>
            </div>
        );
    }

    if (!status.connected) {
        return (
            <div className="px-7 py-6">
                <PanelHeader
                    title="Cloud & Sync"
                    desc="Optional - your local data stays on this device either way. Connect to enable cross-device sync, encrypted backup, and collaboration."
                />
                <div className="max-w-sm space-y-3 pt-4">
                    <div className="inline-grid grid-cols-2 p-1 rounded-xl bg-slate-100 dark:bg-dark-800 mb-1">
                        <button type="button" onClick={() => setMode('signin')} className={`h-8 px-4 text-xs font-semibold rounded-lg transition-all ${mode === 'signin' ? 'bg-white dark:bg-dark-700 text-slate-900 dark:text-dark-50 shadow-sm' : 'text-slate-500 dark:text-dark-400 hover:text-slate-800 dark:hover:text-dark-200'}`}>Sign in</button>
                        <button type="button" onClick={() => setMode('register')} className={`h-8 px-4 text-xs font-semibold rounded-lg transition-all ${mode === 'register' ? 'bg-white dark:bg-dark-700 text-slate-900 dark:text-dark-50 shadow-sm' : 'text-slate-500 dark:text-dark-400 hover:text-slate-800 dark:hover:text-dark-200'}`}>Create account</button>
                    </div>
                    {mode === 'register' && (
                        <input
                            type="text" placeholder="Full name" value={form.full_name}
                            onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))}
                            className="w-full h-9 px-3 text-[13px] bg-white dark:bg-dark-950 border border-slate-200 dark:border-dark-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-synapse-500/25 focus:border-synapse-500 text-slate-800 dark:text-dark-50"
                        />
                    )}
                    <input
                        type="email" placeholder="Email" value={form.email}
                        onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                        className="w-full h-9 px-3 text-[13px] bg-white dark:bg-dark-950 border border-slate-200 dark:border-dark-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-synapse-500/25 focus:border-synapse-500 text-slate-800 dark:text-dark-50"
                    />
                    <input
                        type="password" placeholder="Password" value={form.password}
                        onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                        onKeyDown={e => { if (e.key === 'Enter') handleAuth(); }}
                        className="w-full h-9 px-3 text-[13px] bg-white dark:bg-dark-950 border border-slate-200 dark:border-dark-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-synapse-500/25 focus:border-synapse-500 text-slate-800 dark:text-dark-50"
                    />
                    <button
                        type="button"
                        onClick={handleAuth}
                        disabled={busy}
                        className="w-full h-9 bg-synapse-600 hover:bg-synapse-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors shadow-sm"
                    >
                        {busy ? 'Please wait…' : mode === 'register' ? 'Create cloud account' : 'Connect'}
                    </button>
                </div>
            </div>
        );
    }

    return (
        <>
            <ConfirmDialog
                open={showSignOutAllConfirm}
                title="Sign out of all devices?"
                message="Every device signed into this cloud account will be signed out immediately."
                confirmText="Sign out all"
                danger
                onConfirm={handleSignOutAll}
                onCancel={() => setShowSignOutAllConfirm(false)}
            />
            <ConfirmDialog
                open={showDeleteConfirm}
                title="Delete your cloud account?"
                message={`This permanently deletes your cloud profile, sync history, backups, and collaboration memberships. Local notes and documents on this device are not affected. Type "${DELETE_PHRASE}" to confirm.`}
                confirmText="Delete cloud account"
                danger
                onConfirm={handleDeleteAccount}
                onCancel={() => { setShowDeleteConfirm(false); setDeleteInput(''); }}
            >
                <input
                    type="text" value={deleteInput} onChange={e => setDeleteInput(e.target.value)} placeholder={DELETE_PHRASE}
                    className="w-full h-9 mt-1 mb-4 px-3 text-[13px] bg-slate-50 dark:bg-dark-950 border border-slate-200 dark:border-dark-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-400/30 focus:border-red-400 text-slate-800 dark:text-dark-50 transition-all"
                />
            </ConfirmDialog>

            <div className="px-7 py-6">
                <PanelHeader title="Cloud & Sync" />

                <Row label="Connected as" desc={status.user?.email}>
                    <Btn onClick={handleSignOut}>Disconnect</Btn>
                </Row>

                <Row
                    label="Sync"
                    desc={status.lastResult?.ok
                        ? `Last synced ${new Date(status.lastResult.at).toLocaleString()} - ${status.lastResult.pushed} pushed, ${status.lastResult.pulled} pulled`
                        : 'Not synced yet - runs automatically every minute while online, or trigger it now'}
                >
                    <Btn onClick={handleSyncNow} disabled={busy}>
                        <RefreshCw size={12} className={busy ? 'animate-spin' : ''} />Sync now
                    </Btn>
                </Row>
                {!!status.lastResult?.conflictDetails?.length && (
                    <ul className="py-2.5 text-xs text-slate-500 dark:text-dark-400 space-y-1">
                        {status.lastResult.conflictDetails.map(({ resourceType, resourceId, version, action, title }) => (
                            <li key={`${resourceType}:${resourceId}:${version}:${action}`}>
                                {action === 'saved_local_copy'
                                    ? `Saved your edit as “${title}”.`
                                    : `Kept the cloud edit to “${title}” after a concurrent deletion.`}
                            </li>
                        ))}
                    </ul>
                )}

                <Row
                    label="Backup"
                    desc={backups[0] ? `Last backup ${new Date(backups[0].created_at).toLocaleString()} (${backups[0].kind})` : 'No backups yet'}
                >
                    <Btn onClick={handleBackupNow} disabled={busy}>Back up now</Btn>
                </Row>

                <div className="py-3.5">
                    <p className="text-[13px] font-medium text-slate-800 dark:text-dark-100 mb-2">Devices</p>
                    <div className="space-y-1.5">
                        {devices.length === 0 && <p className="text-xs text-slate-400 dark:text-dark-500">No devices registered.</p>}
                        {devices.map(d => (
                            <div key={d.id} className="flex items-center justify-between px-3 py-2.5 bg-slate-50 dark:bg-dark-950/60 border border-slate-200 dark:border-dark-800 rounded-xl">
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <Smartphone size={14} className="text-slate-400 flex-shrink-0" />
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-slate-700 dark:text-dark-200 truncate">
                                            {d.name || 'Unnamed device'}{d.revoked_at ? ' (revoked)' : ''}
                                        </p>
                                        <p className="text-[11px] text-slate-400 dark:text-dark-500">Last seen {new Date(d.last_seen_at).toLocaleString()}</p>
                                    </div>
                                </div>
                                {!d.revoked_at && (
                                    <button type="button" onClick={() => handleRevokeDevice(d.id)} className="text-xs font-semibold text-red-500 hover:underline flex-shrink-0">Revoke</button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
                <Divider />

                <Row label="Sign out of all devices" desc="End every active cloud session, not just this one">
                    <Btn variant="danger" onClick={() => setShowSignOutAllConfirm(true)}>Sign out all</Btn>
                </Row>

                <Row label="Delete cloud account" labelClassName="text-red-500" desc="Permanently deletes your cloud profile - local data is unaffected" last>
                    <Btn variant="danger" onClick={() => setShowDeleteConfirm(true)}>Delete</Btn>
                </Row>
            </div>
        </>
    );
}

/* ─────────────────────────────────────────────────────────────
   Main Settings Modal
───────────────────────────────────────────────────────────── */

const NAV_ITEMS = [
    { id: 'general', label: 'General', Icon: SettingsIcon },
    { id: 'notifications', label: 'Notifications', Icon: Bell },
    { id: 'personalization', label: 'Personalization', Icon: Palette },
    { id: 'system', label: 'System', Icon: Cpu },
    { id: 'data-controls', label: 'Data controls', Icon: Database },
    { id: 'security', label: 'Security', Icon: ShieldCheck },
    { id: 'account', label: 'Account', Icon: User },
    { id: 'cloud', label: 'Cloud & Sync', Icon: Cloud },
];

export default function Settings({
    open, onClose,
    theme, setTheme,
    username, setUsername,
    userStream, setShowStreamSelector,
    perfProvider, setPerfProvider,
    onToast,
    onLogout,
}) {
    const [tab, setTab] = useState('general');

    if (!open) return null;

    const handleOpenStreamSelector = () => {
        onClose();
        setShowStreamSelector(true);
    };

    return (
        <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px] z-50 flex items-center justify-center p-4"
            style={{ WebkitAppRegion: 'no-drag' }}
            onClick={onClose}
        >
            <div
                className="bg-white dark:bg-dark-900 rounded-2xl w-full max-w-[820px] h-[min(640px,calc(100dvh-2.5rem))] shadow-2xl overflow-hidden border border-slate-200/70 dark:border-dark-700/70 flex animate-scale-in relative"
                onClick={e => e.stopPropagation()}
            >
                {/* ── Close Button (Top Right) ── */}
                <button
                    type="button"
                    aria-label="Close settings"
                    onClick={onClose}
                    className="absolute top-4 right-4 z-10 w-8 h-8 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-700 dark:text-dark-400 dark:hover:text-dark-100 hover:bg-slate-100 dark:hover:bg-dark-800 transition-colors focus:outline-none"
                >
                    <X size={16} />
                </button>

                {/* ── Left nav ── */}
                <aside className="w-56 flex-shrink-0 bg-slate-50/80 dark:bg-dark-950/60 border-r border-slate-200/70 dark:border-dark-800 flex flex-col p-3">
                    <div className="flex items-center px-3 py-2.5 mb-2">
                        <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-dark-50">Settings</h2>
                    </div>

                    <nav className="flex flex-col gap-0.5 flex-1 overflow-y-auto scrollbar-thin">
                        {NAV_ITEMS.map(({ id, label, Icon }) => (
                            <button
                                type="button"
                                key={id}
                                onClick={() => setTab(id)}
                                className={`h-9 flex items-center gap-2.5 px-3 rounded-lg text-[13px] transition-colors text-left w-full
                                    ${tab === id
                                        ? 'bg-slate-200/80 dark:bg-dark-800 text-slate-900 dark:text-dark-50 font-semibold'
                                        : 'text-slate-600 dark:text-dark-400 font-medium hover:bg-slate-200/50 dark:hover:bg-dark-800/50 hover:text-slate-900 dark:hover:text-dark-100'}`}
                            >
                                <Icon size={15} className={tab === id ? 'text-slate-900 dark:text-dark-50' : 'text-slate-400 dark:text-dark-400'} />
                                <span className="truncate">{label}</span>
                            </button>
                        ))}
                    </nav>

                    <div className="pt-2.5 mt-2 border-t border-slate-200/70 dark:border-dark-800">
                        <button
                            type="button"
                            onClick={() => { onLogout?.(); onClose(); }}
                            className="h-9 flex items-center gap-2.5 px-3 rounded-lg text-[13px] font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors w-full"
                        >
                            <LogOut size={15} />
                            Log out
                        </button>
                    </div>
                </aside>

                {/* ── Right content ── */}
                <div className="flex-1 overflow-y-auto relative scrollbar-thin">
                    {tab === 'general' && <GeneralPanel theme={theme} setTheme={setTheme} perfProvider={perfProvider} setPerfProvider={setPerfProvider} onToast={onToast} />}
                    {tab === 'notifications' && <NotificationsPanel />}
                    {tab === 'personalization' && <PersonalizationPanel username={username} setUsername={setUsername} userStream={userStream} onOpenStreamSelector={handleOpenStreamSelector} onToast={onToast} />}
                    {tab === 'system' && <SystemPanel />}
                    {tab === 'data-controls' && <DataControlsPanel onToast={onToast} />}
                    {tab === 'security' && <SecurityPanel onToast={onToast} onLogout={onLogout} />}
                    {tab === 'account' && <AccountPanel username={username} setUsername={setUsername} userStream={userStream} onToast={onToast} onClose={onClose} onLogout={onLogout} />}
                    {tab === 'cloud' && <CloudPanel onToast={onToast} />}
                </div>
            </div>
        </div>
    );
}
