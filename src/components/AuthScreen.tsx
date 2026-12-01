import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, ShieldCheck, Building2, KeyRound, Mail } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { apiFetch, setAuthToken } from '../lib/api';
import { BoqWizLogo } from './BoqWizLogo';
import { ShimmerBar } from './Skeleton';

interface AuthScreenProps {
  onAuthenticated: (payload: any) => void;
}

type AuthMode = 'login' | 'register' | 'forgot';

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const resolveAuthMode = (path: string): AuthMode => {
    if (path === '/register') return 'register';
    if (path === '/reset-password') return 'forgot';
    return 'login';
  };
  const [mode, setMode] = useState<AuthMode>(() => resolveAuthMode(location.pathname));

  useEffect(() => {
    if (location.pathname === '/login' || location.pathname === '/register' || location.pathname === '/reset-password') {
      setMode(resolveAuthMode(location.pathname));
    }
  }, [location.pathname]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError('');
    const targetPath = nextMode === 'register' ? '/register' : nextMode === 'forgot' ? '/reset-password' : '/login';
    if (location.pathname !== targetPath) {
      navigate(targetPath);
    }
  };
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [needs2FA, setNeeds2FA] = useState(false);

  // Register state
  const [companyName, setCompanyName] = useState('');
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Forgot/Reset state
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStage, setResetStage] = useState<'request' | 'confirm'>('request');
  const [previewResetCode, setPreviewResetCode] = useState('');

  // Demo role launcher (loaded dynamically from MongoDB)
  const [demoRole, setDemoRole] = useState('');
  const [demoMeta, setDemoMeta] = useState<{
    available: boolean;
    companyName?: string;
    projectNames?: string[];
    roles: Array<{ roleCode: string; roleName: string }>;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    apiFetch('/api/auth/demo-meta')
      .then((res) => {
        setDemoMeta(res);
        if (res?.roles?.length) {
          const preferred = res.roles.find((r: any) => r.roleCode === 'owner') || res.roles[0];
          setDemoRole(preferred.roleCode);
        }
      })
      .catch(() => {
        setDemoMeta({ available: false, roles: [] });
      });
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password, rememberMe, twoFactorCode }),
      });
      if (res.requires2FA) {
        setNeeds2FA(true);
        setInfo(res.message);
        setLoading(false);
        return;
      }
      setAuthToken(res.token, res.companyId, rememberMe);
      onAuthenticated(res);
    } catch (err: any) {
      setError(err.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          companyName,
          fullName,
          email: regEmail,
          phone: regPhone,
          password: regPassword,
        }),
      });
      setAuthToken(res.token, res.company?.id);
      onAuthenticated(res);
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (resetStage === 'request') {
        const res = await apiFetch('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email: resetEmail }),
        });
        setPreviewResetCode(res.previewResetCode || '');
        setResetStage('confirm');
        setInfo(res.message);
      } else {
        const res = await apiFetch('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ email: resetEmail, code: resetCode, newPassword }),
        });
        setInfo(res.message);
        setMode('login');
        setResetStage('request');
      }
    } catch (err: any) {
      setError(err.message || 'Password recovery failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      setAuthToken(idToken, undefined, false);
      const me = await apiFetch('/api/auth/me');
      onAuthenticated(me);
    } catch (err: any) {
      setError(err.message || 'Google Sign-In was cancelled or failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLaunch = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/demo-session', {
        method: 'POST',
        body: JSON.stringify({ roleCode: demoRole }),
      });
      setAuthToken(res.token, res.company?.id);
      onAuthenticated(res);
    } catch (err: any) {
      setError(err.message || 'Failed to launch demo workspace');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100">
      {/* Left Architectural Studio Panel */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden bg-[#0F172A]">
        <img
          src="/src/assets/images/login_architecture_backdrop_1795784200887.jpg"
          alt="Dhaka architectural interior design studio with custom walnut joinery"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/65 to-[#0F172A]/35" />

        <div className="relative z-10 flex flex-col justify-between p-12 w-full">
          <div>
            <BoqWizLogo size={40} lightText />
          </div>

          <div className="max-w-xl space-y-6">
            <p className="text-xs font-medium tracking-wider uppercase text-emerald-400">
              Interior Architecture · Quantity Surveying · Financial Control
            </p>
            <h1 className="font-display text-4xl font-bold leading-tight text-white">
              Measure Smart. Estimate Accurately. Manage Profitably.
            </h1>
            <p className="text-base text-slate-300 leading-relaxed">
              Built for Bangladeshi interior architecture and turnkey firms. Native{' '}
              <span className="font-mono text-white">9.4 = 9′-4″</span> feet-inch shorthand engine,
              multi-version BOQ control, client-safe quotations, and double-entry BDT project accounting.
            </p>

            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/15">
              <div>
                <div className="font-mono text-xl font-semibold text-white tabular-nums">9.4 × 5.11</div>
                <div className="text-xs text-slate-300 mt-1">55.22 SFT exact unrounded area</div>
              </div>
              <div>
                <div className="font-mono text-xl font-semibold text-emerald-400 tabular-nums">৳ BDT</div>
                <div className="text-xs text-slate-300 mt-1">Lakh &amp; Crore ledger precision</div>
              </div>
              <div>
                <div className="font-mono text-xl font-semibold text-blue-400 tabular-nums">9 Roles</div>
                <div className="text-xs text-slate-300 mt-1">Enforced company isolation</div>
              </div>
            </div>
          </div>

          <div className="text-xs text-slate-400 flex items-center gap-3">
            <span>Asia/Dhaka (UTC+6)</span>
            <span aria-hidden="true">·</span>
            <span>Double-Entry BDT Accounting</span>
            <span aria-hidden="true">·</span>
            <span>PDF &amp; Excel Reporting</span>
          </div>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="lg:col-span-5 flex flex-col justify-center px-6 py-10 sm:px-12 bg-white dark:bg-[#0B1120]">
        <div className="w-full max-w-md mx-auto space-y-6">
          <div className="lg:hidden mb-4">
            <BoqWizLogo size={36} />
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold text-[#0F172A] dark:text-white">
              {mode === 'login' && 'Sign in to BOQ WIZ'}
              {mode === 'register' && 'Register Your Firm'}
              {mode === 'forgot' && 'Recover Account Access'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {mode === 'login' && 'Access your projects, BOQ spreadsheets, and company ledger.'}
              {mode === 'register' && 'Create an isolated company workspace with Bangladeshi defaults.'}
              {mode === 'forgot' && 'Request a verification code to reset your password.'}
            </p>
          </div>

          {/* Mode Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Register Company
            </button>
            <button
              type="button"
              onClick={() => switchMode('forgot')}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                mode === 'forgot'
                  ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Reset Password
            </button>
          </div>

          {error && (
            <div className="p-3 text-sm rounded-lg border border-red-200 bg-red-50 text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300">
              {error}
            </div>
          )}
          {info && (
            <div className="p-3 text-sm rounded-lg border border-blue-200 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:border-blue-900 dark:text-blue-300">
              {info}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-identifier" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Email or Username
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="name@company.bd"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {needs2FA && (
                <div>
                  <label htmlFor="login-2fa" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Two-Factor Verification Code
                  </label>
                  <input
                    id="login-2fa"
                    type="text"
                    required
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value)}
                    placeholder="6-digit code"
                    className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
              )}

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                  />
                  <span>Remember me on this device</span>
                </label>
                <button
                  type="button"
                  onClick={() => setMode('forgot')}
                  className="text-[#2563EB] hover:underline font-medium"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0F172A] hover:bg-slate-800 dark:bg-[#2563EB] dark:hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <Mail className="w-4 h-4 text-[#2563EB]" />
                <span>Continue with Google Account</span>
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label htmlFor="reg-company" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Company / Studio Name
                </label>
                <input
                  id="reg-company"
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Company or Studio Name"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phone (BD)
                  </label>
                  <input
                    id="reg-phone"
                    type="text"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="+880 17..."
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Work Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="founder@studio.bd"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Password (min 6 characters)
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <Building2 className="w-4 h-4" />
                <span>{loading ? 'Provisioning Company...' : 'Create Company Workspace'}</span>
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgotSubmit} className="space-y-4">
              <div>
                <label htmlFor="reset-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Account Email
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              {resetStage === 'confirm' && (
                <>
                  {previewResetCode && (
                    <div className="p-2.5 text-xs font-mono rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                      Verification Code: <strong>{previewResetCode}</strong>
                    </div>
                  )}
                  <div>
                    <label htmlFor="reset-code" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Verification Code
                    </label>
                    <input
                      id="reset-code"
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="reset-new-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      New Password
                    </label>
                    <input
                      id="reset-new-pw"
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                </>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0F172A] dark:bg-[#2563EB] text-white text-sm font-semibold flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>{resetStage === 'request' ? 'Send Verification Code' : 'Confirm Password Reset'}</span>
              </button>
            </form>
          )}

          {/* Demonstration Company Launcher (loaded dynamically from MongoDB) */}
          {demoMeta === null && (
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3" aria-busy="true">
              <div className="flex items-center justify-between">
                <ShimmerBar className="h-3.5 w-44" />
                <ShimmerBar className="h-3 w-28" />
              </div>
              <div className="flex gap-2">
                <ShimmerBar className="h-9 w-40 rounded-lg" />
                <ShimmerBar className="h-9 flex-1 rounded-lg" />
              </div>
              <ShimmerBar className="h-3 w-64" />
            </div>
          )}

          {demoMeta?.available && (
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                  <span>Demonstration Company Workspace</span>
                </span>
                {demoMeta.companyName && <span className="text-xs text-slate-500">{demoMeta.companyName}</span>}
              </div>

              <div className="flex gap-2">
                <select
                  aria-label="Select demo user role"
                  value={demoRole}
                  onChange={(e) => setDemoRole(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
                >
                  {demoMeta.roles.map((r) => (
                    <option key={r.roleCode} value={r.roleCode}>
                      {r.roleName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleDemoLaunch}
                  disabled={loading || !demoRole}
                  className="flex-1 py-2 px-4 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  Enter Demo Workspace
                </button>
              </div>
              {demoMeta.projectNames && demoMeta.projectNames.length > 0 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Projects in database: {demoMeta.projectNames.join(', ')}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
