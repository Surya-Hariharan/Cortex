import React, { useState, useEffect, useCallback, memo } from 'react';
import { ArrowRight, GraduationCap, Lock, Mail, School, UserCircle2, Check, Eye, EyeOff, Loader2, WifiOff, Radio } from 'lucide-react';
import GradientASCII from '../backgrounds/GradientASCII';
import WindowControls from '../layout/WindowControls';
import { useCore } from '../../context/CoreContext';
import { hasLocalIdentity, getValidatedLocalIdentity, setMeshConsent } from '../../services/offline/offlineIdentity.js';
import { useMeshDiscovery } from '../../hooks/useMeshDiscovery.js';
import { auth as authApi } from '../../services/api.js';
import { ensureDeviceProfile } from '../../services/system/deviceCapability.js';

const NAME_REGEX = /^[A-Za-z][A-Za-z\s'.-]{1,79}$/;
const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/;
const OTP_REGEX = /^[A-Z0-9]{8}$/;

function validateName(value) {
    const trimmed = value.trim();
    if (!trimmed) return 'Full name is required.';
    if (!NAME_REGEX.test(trimmed)) return 'Enter a valid name (2-80 letters, spaces, hyphens, or apostrophes).';
    return '';
}

function validateEmail(value) {
    const trimmed = value.trim();
    if (!trimmed) return 'Email address is required.';
    if (!EMAIL_REGEX.test(trimmed)) return 'Enter a valid email address (e.g. name@domain.com).';
    return '';
}

function validateStrongPassword(value) {
    if (!value) return 'Password is required.';
    if (!PASSWORD_REGEX.test(value)) return 'Use 8+ characters with uppercase, lowercase, and a number.';
    return '';
}

function validateOtp(value) {
    const normalized = value.trim().toUpperCase();
    if (!OTP_REGEX.test(normalized)) return 'Enter the 8-character alphanumeric code.';
    return '';
}

const InputField = memo(function InputField({
    label,
    value,
    onChange,
    onBlur,
    error = '',
    type = 'text',
    placeholder = '',
    autoComplete,
}) {
    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === 'password';
    const inputType = isPassword && showPassword ? 'text' : type;

    return (
        <label className="block space-y-1">
            <span className="block text-xs font-semibold tracking-wide text-slate-600 dark:text-dark-300 uppercase">
                {label}
            </span>
            <div className="relative">
                <input
                    type={inputType}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onBlur={onBlur}
                    placeholder={placeholder}
                    autoComplete={autoComplete}
                    aria-invalid={Boolean(error)}
                    className={`w-full h-10 rounded-xl border bg-white dark:bg-dark-900 px-3.5 text-sm font-medium text-slate-900 dark:text-dark-100 placeholder:text-slate-400 dark:placeholder:text-dark-500 outline-none transition-all ${
                        error
                            ? 'border-red-400 dark:border-red-500/80 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                            : 'border-slate-200 dark:border-dark-700 focus:border-synapse-500 focus:ring-2 focus:ring-synapse-500/20'
                    } ${isPassword ? 'pr-10' : ''}`}
                />
                {isPassword && (
                    <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:text-dark-400 dark:hover:text-dark-200 transition-colors"
                    >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                )}
            </div>
            {error ? (
                <p className="text-[11px] font-medium text-red-500 dark:text-red-400 leading-tight pt-0.5">
                    {error}
                </p>
            ) : null}
        </label>
    );
});

export default function AuthPortal({ onAuthSuccess }) {
    const { theme } = useCore();
    const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches);
    const [mode, setMode] = useState('signin');
    const [morphClass, setMorphClass] = useState('animate-auth-morph-fade');
    const [error, setError] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const query = window.matchMedia('(prefers-color-scheme: dark)');
        const update = () => setSystemDark(query.matches);
        update();
        query.addEventListener('change', update);
        return () => query.removeEventListener('change', update);
    }, []);

    // ── Offline login detection ──────────────────────────────────────────────
    const [isOffline, setIsOffline] = useState(false);
    const canContinueOffline = isOffline && hasLocalIdentity();
    const canContinueGuest = isOffline && !hasLocalIdentity();
    const { nearbyPeers, isMeshAvailable } = useMeshDiscovery();

    useEffect(() => {
        const check = () => setIsOffline(!navigator.onLine);
        check();
        window.addEventListener('online', check);
        window.addEventListener('offline', check);
        return () => {
            window.removeEventListener('online', check);
            window.removeEventListener('offline', check);
        };
    }, []);

    const handleContinueOffline = async () => {
        const identity = await getValidatedLocalIdentity();
        if (!identity) return;

        // Restore profile from localStorage and login in OFFLINE mode
        const rawProfile = localStorage.getItem('cortex-auth-profile');
        const profile = rawProfile ? JSON.parse(rawProfile) : { name: identity.displayName, email: identity.email };
        localStorage.setItem('cortex-auth-session', 'active');
        onAuthSuccess?.(profile, 'OFFLINE');
    };

    const handleContinueGuest = () => {
        const guestProfile = {
            id: `guest-${Date.now()}`,
            name: 'Guest User',
            email: 'guest@local.cortex',
            guest: true,
            cloudSyncEnabled: false,
            meshSharingEnabled: false,
        };

        localStorage.setItem('cortex-guest-session', JSON.stringify({
            startedAt: new Date().toISOString(),
            userId: guestProfile.id,
        }));
        localStorage.setItem('cortex-auth-profile', JSON.stringify(guestProfile));
        localStorage.setItem('cortex-auth-session', 'active');
        localStorage.setItem('cortex-cloud-sync-enabled', 'false');
        setMeshConsent(false);
        onAuthSuccess?.(guestProfile, 'OFFLINE');
    };

    const [signinEmail, setSigninEmail] = useState('');
    const [signinPassword, setSigninPassword] = useState('');

    const [resetEmail, setResetEmail] = useState('');
    const [resetOtp, setResetOtp] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    const [form, setForm] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
    });

    // Reference fetching removed for local-first

    const clearFieldError = useCallback((field) => {
        setFieldErrors((prev) => {
            if (!prev[field]) return prev;
            const next = { ...prev };
            delete next[field];
            return next;
        });
    }, []);

    const setSingleFieldError = useCallback((field, message) => {
        setFieldErrors((prev) => ({ ...prev, [field]: message }));
    }, []);

    const switchMode = (nextMode) => {
        if (nextMode === mode) return;
        if (mode === 'signin' && nextMode === 'register') {
            setMorphClass('animate-auth-morph-right');
        } else if (mode === 'register' && nextMode === 'signin') {
            setMorphClass('animate-auth-morph-left');
        } else {
            setMorphClass('animate-auth-morph-fade');
        }
        setError('');
        setFieldErrors({});
        setSuccessMsg('');
        setMode(nextMode);
    };

    const updateForm = useCallback((field, value) => {
        setForm((prev) => ({ ...prev, [field]: value }));
        clearFieldError(field);
    }, [clearFieldError]);

    async function buildDevicePayload() {
        const profile = await ensureDeviceProfile();
        let fingerprint = localStorage.getItem('cortex-device-fingerprint');
        if (!fingerprint) {
            const uid = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Date.now());
            fingerprint = `cortex-${uid}`;
            localStorage.setItem('cortex-device-fingerprint', fingerprint);
        }

        return {
            fingerprint,
            ram: profile?.ramGB ?? null,
            cpu: profile?.cpuCores ?? null,
            gpu: profile?.gpuAvailable ?? null,
            npu: profile?.npuAvailable ?? null,
        };
    }

    async function handleRegister(e) {
        e.preventDefault();
        setError('');

        const nextErrors = {
            name: validateName(form.name),
            email: validateEmail(form.email),
            password: validateStrongPassword(form.password),
            confirmPassword: !form.confirmPassword
                ? 'Please confirm your password.'
                : form.password !== form.confirmPassword
                    ? 'Passwords do not match.'
                    : '',
        };

        const activeErrors = Object.fromEntries(Object.entries(nextErrors).filter(([, msg]) => Boolean(msg)));
        if (Object.keys(activeErrors).length > 0) {
            setFieldErrors(activeErrors);
            return;
        }

        setLoading(true);
        try {
            const payload = {
                email: form.email.trim(),
                password: form.password,
                full_name: form.name.trim(),
                device: await buildDevicePayload(),
            };

            const res = await authApi.signup(payload);
            const profile = {
                ...res.user,
                name: res.user?.full_name || form.name.trim(),
                email: res.user?.email || form.email.trim(),
            };

            localStorage.setItem('cortex-auth-profile', JSON.stringify(profile));
            localStorage.setItem('cortex-auth-session', 'active');
            localStorage.setItem('cortex-auth-redirect', 'workspace');
            onAuthSuccess?.(profile, 'ONLINE');
        } catch (err) {
            if (err?.networkError) {
                setError('Cannot reach the server. Please try again when connected.');
                return;
            }

            setError(err?.data?.error || err?.data?.detail || err?.message || 'Registration failed.');
        } finally {
            setLoading(false);
        }
    }

    async function handleSignIn(e) {
        e.preventDefault();
        setError('');

        const nextErrors = {
            signinEmail: validateEmail(signinEmail),
            signinPassword: signinPassword ? '' : 'Password is required.',
        };

        const activeErrors = Object.fromEntries(Object.entries(nextErrors).filter(([, msg]) => Boolean(msg)));
        if (Object.keys(activeErrors).length > 0) {
            setFieldErrors(activeErrors);
            return;
        }

        setLoading(true);
        try {
            const res = await authApi.login({
                email: signinEmail.trim(),
                password: signinPassword,
                device: await buildDevicePayload(),
            });

            const profile = {
                ...res.user,
                name: res.user?.full_name || res.user?.name || 'Cortex User',
            };

            localStorage.setItem('cortex-auth-profile', JSON.stringify(profile));
            localStorage.setItem('cortex-auth-session', 'active');
            localStorage.setItem('cortex-auth-redirect', 'workspace');

            if (profile.must_change_password) {
                setResetEmail(signinEmail.trim());
                setSuccessMsg('Your password must be changed. Check your email for a reset code.');
                switchMode('forgot_otp');
                return;
            }
            onAuthSuccess?.(profile, 'ONLINE');
        } catch (err) {
            if (err?.networkError) {
                setError('Cannot reach the server. Please ensure the app is fully started.');
                return;
            }

            setError(err?.data?.error || err?.data?.detail || err?.message || 'Invalid credentials.');
        } finally {
            setLoading(false);
        }
    }

    async function handleForgotPassword(e) {
        e.preventDefault();
        setError('');
        setSuccessMsg('');

        const emailError = validateEmail(resetEmail);
        if (emailError) {
            setFieldErrors({ resetEmail: emailError });
            return;
        }

        setLoading(true);
        try {
            const res = await window.electronAPI?.authForgotPassword({
                email: resetEmail.trim(),
            });

            if (!res || res.status === 0) {
                setError('Cannot reach the server. Please ensure the app is fully started.');
                return;
            }

            // Always 200 from backend (enumeration prevention) - move to OTP entry
            setSuccessMsg(res.data?.message || 'Check your email for the reset code.');
            switchMode('forgot_otp');
        } catch {
            setError('Cannot reach the server. Please try again.');
        } finally {
            setLoading(false);
        }
    }

    async function handleResetWithOtp(e) {
        e.preventDefault();
        setError('');

        const nextErrors = {
            resetOtp: validateOtp(resetOtp),
            newPassword: validateStrongPassword(newPassword),
            confirmPassword: !confirmPassword
                ? 'Please confirm your password.'
                : newPassword !== confirmPassword
                    ? 'Passwords do not match.'
                    : '',
        };

        const activeErrors = Object.fromEntries(Object.entries(nextErrors).filter(([, msg]) => Boolean(msg)));
        if (Object.keys(activeErrors).length > 0) {
            setFieldErrors(activeErrors);
            return;
        }

        setLoading(true);
        try {
            const res = await window.electronAPI?.authResetPassword({
                token: resetOtp.toUpperCase().trim(),
                new_password: newPassword,
            });

            if (!res || res.status === 0) {
                setError('Cannot reach the server. Please ensure the app is fully started.');
                return;
            }

            if (res.status === 200) {
                setResetOtp('');
                setNewPassword('');
                setConfirmPassword('');
                setSuccessMsg(res.data?.message || 'Password reset! You can now log in.');
                setSigninEmail(resetEmail.trim());
                switchMode('reset_success');
            } else {
                setError(res.data?.detail || 'Reset failed. Check your code and try again.');
            }
        } catch {
            setError('Cannot reach the server. Please try again.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="relative isolate flex min-h-dvh w-full overflow-y-auto bg-[radial-gradient(circle_at_20%_20%,rgba(56,189,248,0.12),transparent_35%),radial-gradient(circle_at_80%_0%,rgba(16,185,129,0.12),transparent_30%),linear-gradient(180deg,#f8fafc_0%,#eef2ff_45%,#f8fafc_100%)] px-4 pb-6 pt-12 sm:px-6 lg:px-8 dark:bg-[radial-gradient(circle_at_20%_20%,rgba(14,116,144,0.2),transparent_35%),radial-gradient(circle_at_80%_0%,rgba(21,128,61,0.2),transparent_30%),linear-gradient(180deg,#020617_0%,#0b1220_45%,#020617_100%)]">
            <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
                <GradientASCII
                    shape="horizon"
                    fontFamily='"JetBrains Mono", monospace'
                    lightMode={theme === 'light' || (theme === 'system' && !systemDark)}
                    gradientOpacity={0.7}
                    speed={0.5}
                    mouseInteraction={false}
                    clickEffect="none"
                    dpr={0.75}
                />
            </div>
            <div className="fixed top-0 right-0 z-[9999]" style={{ WebkitAppRegion: 'no-drag' }}>
                <WindowControls />
            </div>
            <div className="relative z-10 m-auto grid w-full max-w-5xl items-stretch gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-8">
                <section className="flex flex-col justify-between rounded-3xl border border-white/50 dark:border-white/10 ring-1 ring-inset ring-white/30 dark:ring-white/5 bg-white/75 dark:bg-dark-900/65 backdrop-blur-sm shadow-2xl p-8 lg:p-10 md:min-h-[38.5rem]">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black tracking-widest uppercase bg-synapse-50/90 text-synapse-700 dark:bg-synapse-900/50 dark:text-synapse-300 border border-synapse-200/60 dark:border-synapse-700/60">
                            <GraduationCap size={14} />
                            Cortex Student Network
                        </div>
                        <h1 className="mt-5 text-4xl lg:text-5xl font-black tracking-tight text-slate-900 dark:text-dark-50 leading-[1.08]">
                            Learn locally. Sync globally.
                        </h1>
                        <p className="mt-4 text-sm sm:text-base text-slate-600 dark:text-dark-200 max-w-lg leading-relaxed">
                            Join Cortex with your student profile and unlock AI-powered study workflows, offline-first notes, and collaborative campus intelligence.
                        </p>
                    </div>

                    <div className="mt-8 grid sm:grid-cols-2 gap-4">
                        <div className="rounded-2xl p-4 bg-white/65 dark:bg-dark-800/60 border border-slate-200/70 dark:border-white/10">
                            <p className="text-[11px] uppercase tracking-widest font-bold text-slate-500 dark:text-dark-400">Profile Aware</p>
                            <p className="mt-1.5 text-sm font-semibold text-slate-800 dark:text-dark-100 leading-snug">Course-specific insights and campus context.</p>
                        </div>
                        <div className="rounded-2xl p-4 bg-white/65 dark:bg-dark-800/60 border border-slate-200/70 dark:border-white/10">
                            <p className="text-[11px] uppercase tracking-widest font-bold text-slate-500 dark:text-dark-400">Secure Access</p>
                            <p className="mt-1.5 text-sm font-semibold text-slate-800 dark:text-dark-100 leading-snug">Your account and identity are protected by local auth flow.</p>
                        </div>
                    </div>
                </section>

                <section aria-label="Cortex account" className="order-first flex w-full min-w-0 max-w-md flex-col justify-between justify-self-center rounded-3xl border border-white/50 dark:border-white/10 ring-1 ring-inset ring-white/30 dark:ring-white/5 bg-white/75 dark:bg-dark-900/65 backdrop-blur-sm shadow-2xl p-6 sm:p-7 md:order-none md:min-h-[38.5rem]">
                    <div className="relative grid grid-cols-2 rounded-xl bg-slate-100/80 dark:bg-dark-800/70 p-1 mb-5">
                        <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-white dark:bg-dark-700 shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                mode === 'signin'
                                    ? 'translate-x-0 opacity-100 scale-100'
                                    : mode === 'register'
                                        ? 'translate-x-full opacity-100 scale-100'
                                        : 'opacity-0 scale-95'
                            }`}
                        />
                        <button
                            type="button"
                            aria-pressed={mode === 'signin'}
                            onClick={() => switchMode('signin')}
                            className={`relative z-10 h-9 rounded-lg px-3 text-sm font-semibold transition-colors duration-200 ${mode === 'signin' ? 'text-synapse-600 dark:text-synapse-300' : 'text-slate-500 dark:text-dark-400 hover:text-slate-800 dark:hover:text-dark-100'}`}
                        >
                            Sign In
                        </button>
                        <button
                            type="button"
                            aria-pressed={mode === 'register'}
                            onClick={() => switchMode('register')}
                            className={`relative z-10 h-9 rounded-lg px-3 text-sm font-semibold transition-colors duration-200 ${mode === 'register' ? 'text-synapse-600 dark:text-synapse-300' : 'text-slate-500 dark:text-dark-400 hover:text-slate-800 dark:hover:text-dark-100'}`}
                        >
                            Create Account
                        </button>
                    </div>

                    <div className="flex-1 flex flex-col justify-center">
                        <div key={mode} className={morphClass}>
                            {successMsg && (
                                <div role="status" className="mb-4 rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 text-center">
                                    {successMsg}
                                </div>
                            )}

                            {mode === 'signin' && (
                                <form className="flex flex-col gap-3.5" onSubmit={handleSignIn} noValidate>
                                    <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 dark:text-dark-50">
                                        <UserCircle2 size={18} className="text-synapse-500 shrink-0" />
                                        Welcome Back
                                    </h2>

                                    <InputField
                                        label="Email Address"
                                        value={signinEmail}
                                        onChange={(v) => {
                                            setSigninEmail(v);
                                            clearFieldError('signinEmail');
                                        }}
                                        onBlur={() => {
                                            if (signinEmail) {
                                                const msg = validateEmail(signinEmail);
                                                if (msg) setSingleFieldError('signinEmail', msg);
                                            }
                                        }}
                                        error={fieldErrors.signinEmail}
                                        type="email"
                                        placeholder="you@example.com"
                                        autoComplete="email"
                                    />
                                    <InputField
                                        label="Password"
                                        value={signinPassword}
                                        onChange={(v) => {
                                            setSigninPassword(v);
                                            clearFieldError('signinPassword');
                                        }}
                                        error={fieldErrors.signinPassword}
                                        type="password"
                                        placeholder="Enter your password"
                                        autoComplete="current-password"
                                    />

                                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                                        <button
                                            type="button"
                                            onClick={() => switchMode('forgot_password')}
                                            className="text-synapse-600 dark:text-synapse-300 hover:underline"
                                        >
                                            Forgot password?
                                        </button>
                                        <button
                                            type="button"
                                            className="text-slate-500 dark:text-dark-400 hover:text-slate-800 dark:hover:text-dark-100 transition-colors"
                                            onClick={() => switchMode('register')}
                                        >
                                            New to Cortex? Create account
                                        </button>
                                    </div>

                                    {error && (
                                        <p role="alert" className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400">
                                            {error}
                                        </p>
                                    )}

                                    <div className="flex flex-col gap-2.5 pt-1">
                                        <button
                                            type="submit"
                                            disabled={loading}
                                            className="h-10 w-full rounded-xl bg-synapse-600 hover:bg-synapse-700 active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all shadow-sm"
                                        >
                                            {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                                            Sign In <ArrowRight size={16} />
                                        </button>

                                        {canContinueOffline && (
                                            <button
                                                type="button"
                                                onClick={handleContinueOffline}
                                                className="h-10 w-full rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50/80 dark:bg-dark-800/80 hover:bg-slate-100 dark:hover:bg-dark-800 text-slate-700 dark:text-dark-200 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                                            >
                                                <WifiOff size={15} /> Continue Offline
                                            </button>
                                        )}

                                        {canContinueGuest && (
                                            <button
                                                type="button"
                                                onClick={handleContinueGuest}
                                                className="h-10 w-full rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50/80 dark:bg-dark-800/80 hover:bg-slate-100 dark:hover:bg-dark-800 text-slate-700 dark:text-dark-200 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                                            >
                                                <WifiOff size={15} /> Continue in Guest Mode
                                            </button>
                                        )}
                                    </div>

                                    {isOffline && isMeshAvailable && (
                                        <p className="text-xs text-center text-emerald-600 dark:text-emerald-400 font-medium flex items-center justify-center gap-1.5">
                                            <Radio size={13} className="animate-pulse" />
                                            {nearbyPeers.length} nearby peer{nearbyPeers.length !== 1 ? 's' : ''} detected.
                                        </p>
                                    )}
                                </form>
                            )}

                            {mode === 'register' && (
                                <form className="flex flex-col gap-3" onSubmit={handleRegister} noValidate>
                                    <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 dark:text-dark-50">
                                        <UserCircle2 size={18} className="text-synapse-500 shrink-0" />
                                        Create your account
                                    </h2>

                                    <InputField
                                        label="Full Name"
                                        value={form.name}
                                        onChange={(v) => updateForm('name', v)}
                                        onBlur={() => {
                                            if (form.name) {
                                                const msg = validateName(form.name);
                                                if (msg) setSingleFieldError('name', msg);
                                            }
                                        }}
                                        error={fieldErrors.name}
                                        placeholder="Enter your full name"
                                        autoComplete="name"
                                    />
                                    <InputField
                                        label="Email Address"
                                        value={form.email}
                                        onChange={(v) => updateForm('email', v)}
                                        onBlur={() => {
                                            if (form.email) {
                                                const msg = validateEmail(form.email);
                                                if (msg) setSingleFieldError('email', msg);
                                            }
                                        }}
                                        error={fieldErrors.email}
                                        type="email"
                                        placeholder="you@example.com"
                                        autoComplete="email"
                                    />
                                    <InputField
                                        label="Password"
                                        value={form.password}
                                        onChange={(v) => updateForm('password', v)}
                                        onBlur={() => {
                                            if (form.password) {
                                                const msg = validateStrongPassword(form.password);
                                                if (msg) setSingleFieldError('password', msg);
                                            }
                                        }}
                                        error={fieldErrors.password}
                                        type="password"
                                        placeholder="8+ chars, upper, lower & number"
                                        autoComplete="new-password"
                                    />
                                    <InputField
                                        label="Confirm Password"
                                        value={form.confirmPassword}
                                        onChange={(v) => updateForm('confirmPassword', v)}
                                        onBlur={() => {
                                            if (form.confirmPassword && form.password !== form.confirmPassword) {
                                                setSingleFieldError('confirmPassword', 'Passwords do not match.');
                                            }
                                        }}
                                        error={fieldErrors.confirmPassword}
                                        type="password"
                                        placeholder="Confirm your password"
                                        autoComplete="new-password"
                                    />

                                    {error && (
                                        <p role="alert" className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400">
                                            {error}
                                        </p>
                                    )}

                                    <div className="pt-1">
                                        <button
                                            type="submit"
                                            disabled={loading}
                                            className="h-10 w-full rounded-xl bg-synapse-600 hover:bg-synapse-700 active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all shadow-sm"
                                        >
                                            {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                                            Create Account <ArrowRight size={16} />
                                        </button>
                                    </div>
                                </form>
                            )}

                            {mode === 'forgot_password' && (
                                <form className="flex flex-col gap-3.5" onSubmit={handleForgotPassword} noValidate>
                                    <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 dark:text-dark-50">
                                        <Lock size={18} className="text-synapse-500 shrink-0" />
                                        Reset Password
                                    </h2>
                                    <p className="text-xs sm:text-sm text-slate-500 dark:text-dark-400 leading-relaxed">
                                        Enter your registered email. We&apos;ll send an 8-character reset code valid for 15 minutes.
                                    </p>

                                    <InputField
                                        label="Registered Email"
                                        value={resetEmail}
                                        onChange={(v) => {
                                            setResetEmail(v);
                                            clearFieldError('resetEmail');
                                        }}
                                        onBlur={() => {
                                            if (resetEmail) {
                                                const msg = validateEmail(resetEmail);
                                                if (msg) setSingleFieldError('resetEmail', msg);
                                            }
                                        }}
                                        error={fieldErrors.resetEmail}
                                        type="email"
                                        placeholder="you@example.com"
                                        autoComplete="email"
                                    />

                                    {error && (
                                        <p role="alert" className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400">
                                            {error}
                                        </p>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className="h-10 w-full rounded-xl bg-synapse-600 hover:bg-synapse-700 active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all shadow-sm"
                                    >
                                        {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                                        Send Reset Code <ArrowRight size={16} />
                                    </button>

                                    <div className="text-center pt-1">
                                        <button
                                            type="button"
                                            className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-dark-400 dark:hover:text-dark-100 transition-colors"
                                            onClick={() => switchMode('signin')}
                                        >
                                            Back to Sign In
                                        </button>
                                    </div>
                                </form>
                            )}

                            {mode === 'forgot_otp' && (
                                <form className="flex flex-col gap-3" onSubmit={handleResetWithOtp} noValidate>
                                    <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 dark:text-dark-50">
                                        <Lock size={18} className="text-synapse-500 shrink-0" />
                                        Enter Reset Code
                                    </h2>
                                    <p className="text-xs sm:text-sm text-slate-500 dark:text-dark-400 leading-relaxed">
                                        Enter the 8-character code sent to <strong className="text-slate-700 dark:text-dark-200">{resetEmail || 'your email'}</strong> and choose a new password.
                                    </p>

                                    <label className="block space-y-1">
                                        <span className="block text-xs font-semibold tracking-wide text-slate-600 dark:text-dark-300 uppercase">Reset Code</span>
                                        <input
                                            type="text"
                                            value={resetOtp}
                                            onChange={e => {
                                                setResetOtp(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8));
                                                clearFieldError('resetOtp');
                                            }}
                                            placeholder="e.g. AB3K9PQR"
                                            maxLength={8}
                                            aria-invalid={Boolean(fieldErrors.resetOtp)}
                                            className={`w-full h-10 rounded-xl border bg-white dark:bg-dark-900 px-3.5 text-sm font-mono font-bold tracking-[0.2em] text-slate-900 dark:text-dark-100 placeholder:text-slate-400 dark:placeholder:text-dark-500 outline-none transition-all uppercase ${
                                                fieldErrors.resetOtp
                                                    ? 'border-red-400 dark:border-red-500/80 focus:border-red-500 focus:ring-2 focus:ring-red-500/20'
                                                    : 'border-slate-200 dark:border-dark-700 focus:border-synapse-500 focus:ring-2 focus:ring-synapse-500/20'
                                            }`}
                                        />
                                        {fieldErrors.resetOtp ? (
                                            <p className="text-[11px] font-medium text-red-500 dark:text-red-400 leading-tight pt-0.5">
                                                {fieldErrors.resetOtp}
                                            </p>
                                        ) : null}
                                    </label>

                                    <InputField
                                        label="New Password"
                                        value={newPassword}
                                        onChange={(v) => {
                                            setNewPassword(v);
                                            clearFieldError('newPassword');
                                        }}
                                        onBlur={() => {
                                            if (newPassword) {
                                                const msg = validateStrongPassword(newPassword);
                                                if (msg) setSingleFieldError('newPassword', msg);
                                            }
                                        }}
                                        error={fieldErrors.newPassword}
                                        type="password"
                                        placeholder="8+ chars, upper, lower & number"
                                        autoComplete="new-password"
                                    />
                                    <InputField
                                        label="Confirm Password"
                                        value={confirmPassword}
                                        onChange={(v) => {
                                            setConfirmPassword(v);
                                            clearFieldError('confirmPassword');
                                        }}
                                        onBlur={() => {
                                            if (confirmPassword && newPassword !== confirmPassword) {
                                                setSingleFieldError('confirmPassword', 'Passwords do not match.');
                                            }
                                        }}
                                        error={fieldErrors.confirmPassword}
                                        type="password"
                                        placeholder="Repeat new password"
                                        autoComplete="new-password"
                                    />

                                    {error && (
                                        <p role="alert" className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-600 dark:text-red-400">
                                            {error}
                                        </p>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className="h-10 w-full rounded-xl bg-synapse-600 hover:bg-synapse-700 active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all shadow-sm mt-1"
                                    >
                                        {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                                        Set New Password <ArrowRight size={16} />
                                    </button>

                                    <div className="flex justify-between pt-1 text-xs font-semibold">
                                        <button
                                            type="button"
                                            className="text-slate-500 hover:text-slate-800 dark:text-dark-400 dark:hover:text-dark-100 transition-colors"
                                            onClick={() => switchMode('forgot_password')}
                                        >
                                            ← Resend Code
                                        </button>
                                        <button
                                            type="button"
                                            className="text-slate-500 hover:text-slate-800 dark:text-dark-400 dark:hover:text-dark-100 transition-colors"
                                            onClick={() => switchMode('signin')}
                                        >
                                            Back to Sign In
                                        </button>
                                    </div>
                                </form>
                            )}

                            {mode === 'reset_success' && (
                                <div className="text-center py-6 space-y-4">
                                    <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center mx-auto border border-emerald-200 dark:border-emerald-800/60 shadow-inner">
                                        <Check size={28} strokeWidth={3} />
                                    </div>
                                    <h2 className="text-xl font-bold text-slate-900 dark:text-dark-50 tracking-tight">Password Reset Complete</h2>
                                    <p className="text-xs sm:text-sm text-slate-500 dark:text-dark-400 max-w-sm mx-auto leading-relaxed">
                                        Your Cortex account password has been successfully updated in your local profile. You can now securely log in with your new credentials.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => switchMode('signin')}
                                        className="h-10 w-full rounded-xl bg-synapse-600 hover:bg-synapse-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
                                    >
                                        Back to Sign In <ArrowRight size={16} />
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-200/70 dark:border-white/10 grid grid-cols-3 gap-2.5 text-center">
                        <div className="flex flex-col items-center justify-center gap-1 rounded-xl bg-white/65 dark:bg-dark-800/60 border border-slate-200/70 dark:border-white/10 px-2 py-2.5">
                            <Mail size={14} className="text-synapse-500" />
                            <p className="text-[11px] font-semibold text-slate-600 dark:text-dark-300 leading-tight">Campus Email</p>
                        </div>
                        <div className="flex flex-col items-center justify-center gap-1 rounded-xl bg-white/65 dark:bg-dark-800/60 border border-slate-200/70 dark:border-white/10 px-2 py-2.5">
                            <School size={14} className="text-synapse-500" />
                            <p className="text-[11px] font-semibold text-slate-600 dark:text-dark-300 leading-tight">College Mapped</p>
                        </div>
                        <div className="flex flex-col items-center justify-center gap-1 rounded-xl bg-white/65 dark:bg-dark-800/60 border border-slate-200/70 dark:border-white/10 px-2 py-2.5">
                            <Lock size={14} className="text-synapse-500" />
                            <p className="text-[11px] font-semibold text-slate-600 dark:text-dark-300 leading-tight">Secure Access</p>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    );
}
