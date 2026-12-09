import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandLogo } from '../common/BrandLogo';
import { useAuth } from '../../context/authContextStore';
import { useToast } from '../../context/toastContext';
import { sanitizeInternalPath } from '../../utils/security';
import { Mail, Key, User, ArrowRight, ShieldCheck, X, AlertCircle, CheckCircle2, Lock } from 'lucide-react';

export const SignInModal: React.FC = () => {
  const {
    signInModalOpen,
    closeSignIn,
    pendingRedirect,
    authPromptReason,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    isSupabaseEnabled
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'signin' | 'signup' | 'google'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [googleName, setGoogleName] = useState('');
  const [googleEmail, setGoogleEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!signInModalOpen) return null;

  const resetAndClose = () => {
    setErrorMsg(null);
    closeSignIn();
  };

  const completeNavigation = () => {
    const dest = sanitizeInternalPath(pendingRedirect, '/dashboard');
    resetAndClose();
    navigate(dest);
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    const res =
      mode === 'signup'
        ? await signUpWithEmail(name, email, password)
        : await signInWithEmail(email, password);

    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Authentication failed.');
      return;
    }

    showToast(
      mode === 'signup' ? 'Account created & signed in!' : 'Welcome back! Signed in successfully.',
      'success'
    );
    completeNavigation();
  };

  const handleGoogleTrigger = async () => {
    setErrorMsg(null);
    if (isSupabaseEnabled) {
      setSubmitting(true);
      const res = await signInWithGoogle();
      setSubmitting(false);
      if (!res.ok) setErrorMsg(res.error || 'Google OAuth failed.');
      return;
    }
    setMode('google');
  };

  const handleGoogleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    const res = await signInWithGoogle({ name: googleName, email: googleEmail });
    setSubmitting(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Please enter a valid Google email.');
      return;
    }

    showToast(`Signed in with Google (${googleEmail})`, 'success');
    completeNavigation();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-fade-in">
      <div className="max-w-md w-full rounded-[6px] bg-white border-[1.5px] border-[#141513] p-6 sm:p-8 shadow-[10px_10px_0px_rgba(20,21,19,0.2)] relative">
        <button
          onClick={resetAndClose}
          className="absolute top-4 right-4 text-[#5C5F58] hover:text-[#141513] p-1"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-5">
          <BrandLogo size="md" theme="light" className="justify-center mb-3" />
          <h3 className="font-editorial text-2xl font-semibold text-[#141513]">
            {mode === 'signup'
              ? 'Create Your Account'
              : mode === 'google'
              ? 'Continue with Google'
              : 'Sign In to DECEPTRA AI'}
          </h3>
          <p className="text-xs font-mono text-[#5C5F58] mt-1">
            {isSupabaseEnabled ? 'CLOUD OAUTH & EMAIL AUTH ACTIVE' : 'STANDARD USER ACCESS GATEWAY'}
          </p>
        </div>

        {/* Reason banner when redirected from a protected Dashboard CTA */}
        {authPromptReason && (
          <div className="mb-4 p-3 rounded-[4px] bg-[#D4FA37] border border-[#141513] text-[#141513] text-xs font-bold flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>{authPromptReason}</span>
          </div>
        )}

        {/* Mode Switcher Tabs (Sign In / Create Account) */}
        {mode !== 'google' && (
          <div className="grid grid-cols-2 border border-[#D4D6D0] rounded-[4px] overflow-hidden mb-5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrorMsg(null);
              }}
              className={`py-2 transition-colors ${
                mode === 'signin' ? 'bg-[#141513] text-white' : 'bg-[#F7F7F4] text-[#5C5F58] hover:text-[#141513]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
              }}
              className={`py-2 transition-colors ${
                mode === 'signup' ? 'bg-[#141513] text-white' : 'bg-[#F7F7F4] text-[#5C5F58] hover:text-[#141513]'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {/* Error Message Banner */}
        {errorMsg && (
          <div className="mb-4 p-3 rounded-[4px] bg-[#FEE2E2] border border-[#DC2626] text-[#991B1B] text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {mode === 'google' ? (
          <form onSubmit={handleGoogleProfileSubmit} className="space-y-4">
            <div className="p-3 rounded-[4px] bg-[#F7F7F4] border border-[#D4D6D0] text-xs text-[#4A4D46] leading-relaxed">
              Enter your Google account details to continue. (For live Google Cloud OAuth in production, set <code className="font-mono bg-white px-1 border border-[#D4D6D0]">VITE_SUPABASE_URL</code> in <code className="font-mono">.env.local</code>.)
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#141513] mb-1.5">Full Name *</label>
              <input
                type="text"
                required
                placeholder="e.g., Alex Morgan"
                value={googleName}
                onChange={(e) => setGoogleName(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#F7F7F4] border border-[#C6C8C1] focus:border-[#141513] focus:outline-none rounded-[4px] text-xs text-[#141513]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#141513] mb-1.5">Google Email *</label>
              <input
                type="email"
                required
                placeholder="yourname@gmail.com"
                value={googleEmail}
                onChange={(e) => setGoogleEmail(e.target.value)}
                className="w-full px-3 py-2.5 bg-[#F7F7F4] border border-[#C6C8C1] focus:border-[#141513] focus:outline-none rounded-[4px] text-xs font-mono text-[#141513]"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMsg(null);
                }}
                className="px-4 py-2.5 rounded-[4px] border border-[#D4D6D0] text-xs font-semibold text-[#141513] hover:bg-[#F3F4F0]"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 min-h-[44px] py-2.5 rounded-[4px] bg-[#141513] hover:bg-[#292B27] text-white text-xs font-bold flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-[#D4FA37]" />
                <span>Continue with Google</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              onClick={handleGoogleTrigger}
              disabled={submitting}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-[4px] bg-white hover:bg-[#F7F7F4] border border-[#141513] text-xs font-semibold text-[#141513] flex items-center justify-center gap-2.5 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" xmlns="http://www.w3.org/2000/svg">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#E6E8E2]" />
              <span className="shrink mx-3 text-[10px] font-mono text-[#6E716A] uppercase">or with email</span>
              <div className="flex-grow border-t border-[#E6E8E2]" />
            </div>

            <form onSubmit={handleEmailAuth} className="space-y-3.5">
              {mode === 'signup' && (
                <div>
                  <label className="block text-xs font-semibold text-[#141513] mb-1">Full Name *</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#5C5F58] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      placeholder="Your full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 bg-[#F7F7F4] border border-[#C6C8C1] focus:border-[#141513] focus:outline-none rounded-[4px] text-xs text-[#141513]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#141513] mb-1">Email Address *</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#5C5F58] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-[#F7F7F4] border border-[#C6C8C1] focus:border-[#141513] focus:outline-none rounded-[4px] text-xs font-mono text-[#141513]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#141513] mb-1">Password *</label>
                <div className="relative">
                  <Key className="w-4 h-4 text-[#5C5F58] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Minimum 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 bg-[#F7F7F4] border border-[#C6C8C1] focus:border-[#141513] focus:outline-none rounded-[4px] text-xs font-mono text-[#141513]"
                  />
                </div>
              </div>

              {!authPromptReason && (
                <div className="p-2.5 rounded-[4px] bg-[#EFEFE9] border border-[#D4D6D0] flex items-center gap-2 text-[11px] font-medium text-[#141513]">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>
                    {mode === 'signup'
                      ? 'Password is SHA-256 hashed locally or secured via Supabase Auth.'
                      : 'New user? Switch to "Create Account" or use Google Sign-In above.'}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] py-3 rounded-[4px] text-xs font-bold text-white bg-[#141513] hover:bg-[#292B27] transition-colors flex items-center justify-center gap-2"
              >
                <span>{submitting ? 'Authenticating...' : mode === 'signup' ? 'Create Account & Continue' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4 text-[#D4FA37]" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
