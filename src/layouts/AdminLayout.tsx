import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Database,
  Globe,
  LayoutDashboard,
  Radio,
  Store,
} from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { Logo } from '../components/Logo';

export function AdminLayout() {
  const { t, dir, toggleLang } = useLanguage();
  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
      isActive
        ? 'bg-ink text-canvas'
        : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <div
        role="status"
        className="bg-accent-amber-soft border-b border-accent-amber/25 px-4 py-2.5 text-xs sm:text-sm text-ink"
      >
        <div className="max-w-6xl mx-auto flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-accent-amber shrink-0" aria-hidden="true" />
          <p className="font-medium">{t.admin.demoBanner}</p>
        </div>
      </div>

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
