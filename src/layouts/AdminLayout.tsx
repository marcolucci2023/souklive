import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Database,
  Globe,
  LayoutDashboard,
  Lock,
  LogOut,
  Radio,
  Store,
} from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Logo } from '../components/Logo';

export function AdminLayout() {
  const { t, dir, toggleLang } = useLanguage();
  const { isAdmin, authLoading, isConfigured, signIn, signOut } = useAuth();
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setSubmitting(true);
    const { error } = await signIn(email, password);
    setSubmitting(false);
    if (error) {
      setLoginError(
        error === 'SUPABASE_NOT_CONFIGURED' ? t.admin.supabaseMissingEnv : error
      );
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas text-ink">
        <div className="w-8 h-8 rounded-full border-2 border-border-hairline border-t-ink animate-spin" />
      </div>
    );
  }

  // Strict gate: unauthenticated users ONLY see the Email / Password login form,
  // with zero editable data or admin tools exposed in the DOM.
  if (!isAdmin) {
    return (
      <div className="min-h-screen flex flex-col bg-canvas text-ink">
        <header className="bg-surface border-b border-border-hairline">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <Link to="/" className="inline-flex items-center min-h-[44px]">
              <Logo />
            </Link>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleLang}
                aria-label={t.nav.langAria}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-sm font-semibold text-ink bg-canvas border border-border-hairline rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap"
              >
                <Globe className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                <span>{t.nav.langSwitch}</span>
              </button>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 text-sm font-medium text-ink bg-surface-elevated border border-border-hairline rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap"
              >
                <BackIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.admin.backToSite}</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-surface border border-border-hairline rounded-xl p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-ink-muted">
                <Lock className="w-4 h-4 text-live-red shrink-0" aria-hidden="true" />
                <span>Supabase Auth</span>
              </div>
              <h1 className="text-2xl font-bold text-ink">{t.admin.supabaseLoginTitle}</h1>
              <p className="text-sm text-ink-muted">{t.admin.supabaseLoginSubtitle}</p>
            </div>

            {!isConfigured && (
              <div
                role="status"
                className="flex items-start gap-2.5 p-3.5 rounded-md bg-accent-amber-soft border border-accent-amber/25 text-xs sm:text-sm text-ink"
              >
                <AlertCircle className="w-4 h-4 text-accent-amber shrink-0 mt-0.5" aria-hidden="true" />
                <p>{t.admin.supabaseMissingEnv}</p>
              </div>
            )}

            {loginError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-md bg-live-red-soft border border-live-red/30 text-sm text-live-red"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p>{loginError}</p>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="admin-login-email" className="block text-xs font-semibold text-ink-muted mb-1.5">
                  {t.admin.supabaseEmail}
                </label>
                <input
                  id="admin-login-email"
                  type="email"
                  dir="ltr"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@souklive.ma"
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="admin-login-password" className="block text-xs font-semibold text-ink-muted mb-1.5">
                  {t.admin.supabasePassword}
                </label>
                <input
                  id="admin-login-password"
                  type="password"
                  dir="ltr"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-live-red hover:bg-live-red-hover disabled:opacity-60 rounded-md transition-colors"
              >
                {t.admin.supabaseSignIn}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
      isActive
        ? 'bg-ink text-canvas'
        : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <header className="bg-surface border-b border-border-hairline">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6 flex-wrap">
            <Link to="/" className="inline-flex items-center min-h-[44px]">
              <Logo />
            </Link>
            <nav className="flex items-center gap-2 flex-wrap" aria-label="Administration">
              <NavLink to="/admin" end className={navClass}>
                <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.admin.navDashboard}</span>
              </NavLink>
              <NavLink to="/admin/boutiques" className={navClass}>
                <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.admin.navShops}</span>
              </NavLink>
              <NavLink to="/admin/lives" className={navClass}>
                <Radio className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.admin.navLives}</span>
              </NavLink>
              <NavLink to="/admin/supabase" className={navClass}>
                <Database className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.admin.navSupabase}</span>
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={t.nav.langAria}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-sm font-semibold text-ink bg-canvas border border-border-hairline rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap"
            >
              <Globe className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
              <span>{t.nav.langSwitch}</span>
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 text-sm font-medium text-live-red bg-live-red-soft border border-live-red/25 rounded-md hover:bg-live-red/20 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.admin.supabaseSignOut}</span>
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 text-sm font-medium text-ink bg-surface-elevated border border-border-hairline rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap"
            >
              <BackIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.admin.backToSite}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
