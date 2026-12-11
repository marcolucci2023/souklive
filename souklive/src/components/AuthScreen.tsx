import { useState, type FormEvent } from 'react';
import { Loader2, ShoppingBag, Store } from 'lucide-react';
import { useAuth, type SignupRoleChoice } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { isValidEmail } from '../lib/validation';

export function AuthScreen() {
  const { t } = useI18n();
  const { signInWithEmail, signUpWithEmail, signInWithGoogle } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [roleChoice, setRoleChoice] = useState<SignupRoleChoice>('buyer');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const formatAuthError = (raw: string) => {
    const lower = raw.toLowerCase();
    if (lower.includes('rate limit')) return t.validation.emailRateLimit;
    if (lower.includes('not confirmed')) return t.validation.emailNotConfirmed;
    if (lower.includes('not enabled') || lower.includes('unsupported provider')) {
      return t.validation.providerNotEnabled;
    }
    return `${t.validation.authError} (${raw})`;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!isValidEmail(email)) {
      setErrorMsg(t.validation.emailInvalid);
      return;
    }
    if (password.length < 6) {
      setErrorMsg(t.validation.passwordShort);
      return;
    }
    if (mode === 'signup') {
      const trimmedName = fullName.trim();
      if (trimmedName.length < 2 || trimmedName.length > 100) {
        setErrorMsg(t.validation.fullNameLength);
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        const { error } = await signInWithEmail(email, password);
        if (error) {
          setErrorMsg(formatAuthError(error));
        }
      } else {
        const { error, needsEmailConfirmation } = await signUpWithEmail(
          email,
          password,
          fullName,
          roleChoice
        );
        if (error) {
          setErrorMsg(formatAuthError(error));
        } else if (needsEmailConfirmation) {
          setInfoMsg(t.auth.checkEmailNotice);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setGoogleLoading(true);
    try {
      const { error } = await signInWithGoogle(roleChoice);
      if (error) {
        setErrorMsg(formatAuthError(error));
        setGoogleLoading(false);
      }
    } catch {
      setErrorMsg(t.validation.genericError);
      setGoogleLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {mode === 'signin' ? t.auth.signInTitle : t.auth.signUpTitle}
        </h1>
        <p className="text-sm text-slate-600">{t.auth.subtitle}</p>
      </div>

      {/* Sélecteur Connexion / Inscription */}
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => {
            setMode('signin');
            setErrorMsg(null);
            setInfoMsg(null);
          }}
          className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
            mode === 'signin'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {t.auth.tabSignIn}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('signup');
            setErrorMsg(null);
            setInfoMsg(null);
          }}
          className={`min-h-[44px] rounded-lg px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
            mode === 'signup'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {t.auth.tabSignUp}
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
        {/* Choix du rôle lors de l'inscription (Email ou Google) */}
        {mode === 'signup' && (
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-slate-900">
              {t.auth.roleLabel}
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRoleChoice('buyer')}
                className={`min-h-[68px] flex flex-col items-start justify-center gap-1 rounded-xl border p-3 text-start transition-colors ${
                  roleChoice === 'buyer'
                    ? 'border-teal-700 bg-teal-50/70 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.auth.roleBuyer}</span>
                </div>
                <span className="text-xs text-slate-600 leading-snug">
                  {t.auth.roleBuyerDesc}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRoleChoice('seller')}
                className={`min-h-[68px] flex flex-col items-start justify-center gap-1 rounded-xl border p-3 text-start transition-colors ${
                  roleChoice === 'seller'
                    ? 'border-teal-700 bg-teal-50/70 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.auth.roleSeller}</span>
                </div>
                <span className="text-xs text-slate-600 leading-snug">
                  {t.auth.roleSellerDesc}
                </span>
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {mode === 'signup' && (
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-900">
                {t.auth.fullNameLabel}
              </span>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t.auth.fullNamePlaceholder}
                className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              />
            </label>
          )}

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-900">
              {t.auth.emailLabel}
            </span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t.auth.emailPlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-900">
              {t.auth.passwordLabel}
            </span>
            <input
              type="password"
              required
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.auth.passwordPlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
            />
          </label>

          {errorMsg && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-sm text-teal-900">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-base font-semibold text-white hover:bg-teal-800 active:scale-[0.99] disabled:opacity-60 transition-colors"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{mode === 'signin' ? t.auth.signInButton : t.auth.signUpButton}</span>
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-slate-200" />
          <span className="mx-3 shrink-0 text-xs font-medium text-slate-500">
            {t.auth.orSeparator}
          </span>
          <div className="flex-grow border-t border-slate-200" />
        </div>

        <div className="space-y-2">
          <button
            type="button"
            disabled={googleLoading}
            onClick={handleGoogle}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60 transition-colors"
          >
            {googleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            <span>{t.auth.googleButton}</span>
          </button>

          {mode === 'signup' && (
            <p className="text-center text-xs text-slate-500">{t.auth.googleRoleNote}</p>
          )}
        </div>
      </div>
    </div>
  );
}
