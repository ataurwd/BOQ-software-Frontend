import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, ShieldCheck, Building2, KeyRound, Mail, UserCheck } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleAuthProvider, isFirebaseClientConfigured } from '../lib/firebase';
import { apiFetch, setSessionContext } from '../lib/api';
import { BoqWizLogo } from './BoqWizLogo';
import { ShimmerBar } from './Skeleton';
import loginBackdropUrl from '../assets/images/login_architecture_backdrop_1795784200887.jpg';

interface AuthScreenProps {
  onAuthenticated: (payload: any) => void;
}

type AuthMode = 'login' | 'register' | 'forgot' | 'invite';

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const resolveAuthMode = (path: string, search: string): AuthMode => {
    const params = new URLSearchParams(search);
    if (params.get('inviteToken')) return 'invite';
    if (params.get('resetToken') || path === '/reset-password') return 'forgot';
    if (path === '/register') return 'register';
    return 'login';
  };
  const [mode, setMode] = useState<AuthMode>(() => resolveAuthMode(location.pathname, location.search));

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [twoFactorCode, setTwoFactorCode] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [needs2FA, setNeeds2FA] = useState(false);

  // Register state
  const [companyName, setCompanyName] = useState('');
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Forgot/Reset state (out-of-band email token only — never returned in API response)
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStage, setResetStage] = useState<'request' | 'confirm'>('request');

  // Consent-based workspace invite state
  const [inviteToken, setInviteToken] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteFullName, setInviteFullName] = useState('');
  const [invitePassword, setInvitePassword] = useState('');

  // Server auth capabilities & optional demo role launcher (disabled by default in production)
  const [firebaseEnabled, setFirebaseEnabled] = useState(false);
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
    const params = new URLSearchParams(location.search);
    const urlResetToken = params.get('resetToken');
    const urlInviteToken = params.get('inviteToken');
    const urlEmail = params.get('email') || '';

    if (urlInviteToken) {
      setInviteToken(urlInviteToken);
      if (urlEmail) setInviteEmail(urlEmail);
      setMode('invite');
      return;
    }
    if (urlResetToken) {
      setResetCode(urlResetToken);
      if (urlEmail) setResetEmail(urlEmail);
      setResetStage('confirm');
      setMode('forgot');
      return;
    }
    if (location.pathname === '/login' || location.pathname === '/register' || location.pathname === '/reset-password') {
      setMode(resolveAuthMode(location.pathname, location.search));
    }
  }, [location.pathname, location.search]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError('');
    setInfo('');
    const targetPath = nextMode === 'register' ? '/register' : nextMode === 'forgot' ? '/reset-password' : '/login';
    if (location.pathname !== targetPath) {
      navigate(targetPath);
    }
  };

  useEffect(() => {
    apiFetch('/api/auth/config')
      .then((cfg) => {
        setFirebaseEnabled(Boolean(cfg?.firebaseEnabled) && isFirebaseClientConfigured);
        if (!cfg?.demoModeEnabled) {
          setDemoMeta({ available: false, roles: [] });
          return null;
        }
        return apiFetch('/api/auth/demo-meta');
      })
      .then((res) => {
        if (!res) return;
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
        body: JSON.stringify({
          identifier,
          password,
          rememberMe,
          ...(twoFactorCode ? { twoFactorCode } : {}),
          ...(challengeToken ? { challengeToken } : {}),
        }),
      });
      if (res.requires2FA) {
        setNeeds2FA(true);
        setChallengeToken(res.challengeToken || '');
        setInfo(res.message);
        setLoading(false);
        return;
      }
      setSessionContext({ csrfToken: res.csrfToken, companyId: res.companyId, persistCompany: rememberMe });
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
      setSessionContext({ csrfToken: res.csrfToken, companyId: res.company?.id, persistCompany: true });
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
        setResetCode('');
        setNewPassword('');
      }
    } catch (err: any) {
      setError(err.message || 'Password recovery failed');
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/invites/accept', {
        method: 'POST',
        body: JSON.stringify({
          token: inviteToken,
          ...(inviteFullName ? { fullName: inviteFullName } : {}),
          ...(invitePassword ? { password: invitePassword } : {}),
        }),
      });
      setSessionContext({ csrfToken: res.csrfToken, companyId: res.company?.id, persistCompany: true });
      onAuthenticated(res);
    } catch (err: any) {
      setError(err.message || 'Could not accept invitation');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!auth) {
      setError('Google Sign-In is not configured for this environment.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      const res = await apiFetch('/api/auth/firebase', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
      setSessionContext({ csrfToken: res.csrfToken, companyId: res.companyId || res.company?.id, persistCompany: true });
      onAuthenticated(res);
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
      setSessionContext({ csrfToken: res.csrfToken, companyId: res.company?.id, persistCompany: true });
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
          src={loginBackdropUrl}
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
              {mode === 'invite' && 'Accept Team Invitation'}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {mode === 'login' && 'Access your projects, BOQ spreadsheets, and company ledger.'}
              {mode === 'register' && 'Create an isolated company workspace with Bangladeshi defaults.'}
              {mode === 'forgot' && 'Request a secure password reset link sent to your verified email.'}
              {mode === 'invite' && 'Confirm your details to join the invited workspace.'}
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
                    maxLength={128}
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
                    Authenticator App Code (or Recovery Code)
                  </label>
                  <input
                    id="login-2fa"
                    type="text"
                    required
                    autoComplete="one-time-code"
                    value={twoFactorCode}
                    onChange={(e) => setTwoFactorCode(e.target.value)}
                    placeholder="6-digit TOTP or XXXXX-XXXXX"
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
                  onClick={() => switchMode('forgot')}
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
                <span>{loading ? 'Signing in...' : needs2FA ? 'Verify & Sign In' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {firebaseEnabled && (
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full py-2.5 px-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <Mail className="w-4 h-4 text-[#2563EB]" />
                  <span>Continue with Google Account</span>
                </button>
              )}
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
                  Password (10–128 characters)
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={10}
                  maxLength={128}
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
                  <div>
                    <label htmlFor="reset-code" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Reset Token (from your email)
                    </label>
                    <input
                      id="reset-code"
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="Paste reset token from email"
                      className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="reset-new-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      New Password (10–128 characters)
                    </label>
                    <input
                      id="reset-new-pw"
                      type="password"
                      required
                      minLength={10}
                      maxLength={128}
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
                <span>{resetStage === 'request' ? 'Send Reset Email' : 'Confirm Password Reset'}</span>
              </button>
              {resetStage === 'request' && (
                <button
                  type="button"
                  onClick={() => setResetStage('confirm')}
                  className="w-full text-xs text-[#2563EB] hover:underline"
                >
                  Already have a reset token from email?
                </button>
              )}
            </form>
          )}

          {mode === 'invite' && (
            <form onSubmit={handleAcceptInvite} className="space-y-3.5">
              {inviteEmail && (
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                  Invited Email: <strong>{inviteEmail}</strong>
                </div>
              )}
              <div>
                <label htmlFor="invite-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Full Name (for new accounts)
                </label>
                <input
                  id="invite-name"
                  type="text"
                  value={inviteFullName}
                  onChange={(e) => setInviteFullName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div>
                <label htmlFor="invite-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Password (required if new account; 10–128 chars)
                </label>
                <input
                  id="invite-pw"
                  type="password"
                  minLength={10}
                  maxLength={128}
                  value={invitePassword}
                  onChange={(e) => setInvitePassword(e.target.value)}
                  placeholder="Leave blank if you already have an account"
                  className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-[#10B981] hover:bg-emerald-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
              >
                <UserCheck className="w-4 h-4" />
                <span>{loading ? 'Joining Workspace...' : 'Accept Workspace Invitation'}</span>
              </button>
            </form>
          )}

          {/* Demonstration Company Launcher (only displayed when ENABLE_DEMO_MODE=true on backend) */}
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
                  disabled={loading}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-semibold transition-colors disabled:opacity-60"
                >
                  Launch Live Demo
                </button>
              </div>
              {demoMeta.projectNames && demoMeta.projectNames.length > 0 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pre-loaded sandbox projects: {demoMeta.projectNames.join(' · ')}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
