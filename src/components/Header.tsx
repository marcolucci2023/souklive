import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Globe, LogOut, Menu, MessageCircle, Plus, X } from 'lucide-react';
import { APP_CONFIG } from '../config';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Logo } from './Logo';
import { ProposeLiveModal } from './ProposeLiveModal';

export function Header() {
  const { t, toggleLang } = useLanguage();
  const { isAdmin, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [proposeOpen, setProposeOpen] = useState(false);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 py-2 transition-colors border-b-2 ${
      isActive
        ? 'text-ink border-live-red'
        : 'text-ink-muted border-transparent hover:text-ink hover:border-border-hairline'
    }`;

  return (
    <>
      <header className="sticky top-0 z-30 bg-canvas/95 backdrop-blur-md border-b border-border-hairline">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-6">
          <Link
            to="/"
            className="inline-flex items-center min-h-[44px] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink shrink-0"
            aria-label={t.brandName}
            onClick={() => setMobileOpen(false)}
          >
            <Logo />
          </Link>

          <nav className="hidden lg:flex items-center gap-6" aria-label="Navigation principale">
            <NavLink to="/" end className={navLinkClass}>
              {t.nav.home}
            </NavLink>
            <NavLink to="/lives" className={navLinkClass}>
              {t.nav.programme}
            </NavLink>
            <NavLink to="/boutiques" className={navLinkClass}>
              {t.nav.shops}
            </NavLink>
            <NavLink to="/confidentialite" className={navLinkClass}>
              {t.nav.privacy}
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                {t.nav.admin}
              </NavLink>
            )}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                setProposeOpen(true);
              }}
              aria-label={t.proposeLive.headerCta}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-semibold text-ink bg-live-red-soft border border-live-red/75 hover:bg-live-red hover:text-white rounded-md shadow-[0_0_12px_rgba(239,68,68,0.2)] transition-all whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">{t.proposeLive.headerCtaShort}</span>
              <span className="hidden sm:inline">{t.proposeLive.headerCta}</span>
            </button>

            <button
              type="button"
              onClick={toggleLang}
              aria-label={t.nav.langAria}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-semibold text-ink bg-surface border border-border-hairline rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap shrink-0"
            >
              <Globe className="hidden sm:inline w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
              <span>{t.nav.langSwitch}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => void signOut()}
                className="hidden sm:inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs sm:text-sm font-medium text-ink bg-surface-elevated border border-border-hairline rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                <span>{t.admin.supabaseSignOut}</span>
              </button>
            )}

            {Boolean(APP_CONFIG.whatsappChannelUrl) && (
              <a
                href={APP_CONFIG.whatsappChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-semibold text-canvas bg-whatsapp hover:bg-whatsapp-hover rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">{t.nav.joinWhatsapp}</span>
                <span className="md:hidden">{t.nav.joinWhatsappShort}</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? t.nav.closeMenu : t.nav.openMenu}
              className="lg:hidden inline-flex items-center justify-center min-h-[40px] min-w-[40px] sm:min-h-[44px] sm:min-w-[44px] p-2 text-ink bg-surface border border-border-hairline rounded-md hover:bg-surface-muted transition-colors shrink-0"
            >
              {mobileOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            className="lg:hidden border-t border-border-hairline bg-surface px-4 py-3 flex flex-col gap-1"
            aria-label="Navigation mobile"
          >
            <NavLink
              to="/"
              end
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `min-h-[44px] px-3 flex items-center rounded-md text-sm font-medium ${
                  isActive ? 'bg-surface-muted text-ink' : 'text-ink-muted hover:text-ink hover:bg-surface-muted/60'
                }`
              }
            >
              {t.nav.home}
            </NavLink>
            <NavLink
              to="/lives"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `min-h-[44px] px-3 flex items-center rounded-md text-sm font-medium ${
                  isActive ? 'bg-surface-muted text-ink' : 'text-ink-muted hover:text-ink hover:bg-surface-muted/60'
                }`
              }
            >
              {t.nav.programme}
            </NavLink>
            <NavLink
              to="/boutiques"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `min-h-[44px] px-3 flex items-center rounded-md text-sm font-medium ${
                  isActive ? 'bg-surface-muted text-ink' : 'text-ink-muted hover:text-ink hover:bg-surface-muted/60'
                }`
              }
            >
              {t.nav.shops}
            </NavLink>
            <NavLink
              to="/confidentialite"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `min-h-[44px] px-3 flex items-center rounded-md text-sm font-medium ${
                  isActive ? 'bg-surface-muted text-ink' : 'text-ink-muted hover:text-ink hover:bg-surface-muted/60'
                }`
              }
            >
              {t.nav.privacy}
            </NavLink>

            {Boolean(APP_CONFIG.whatsappChannelUrl) && (
              <a
                href={APP_CONFIG.whatsappChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileOpen(false)}
                className="sm:hidden mt-2 min-h-[44px] px-3.5 flex items-center justify-center gap-2 rounded-md text-sm font-semibold text-canvas bg-whatsapp hover:bg-whatsapp-hover transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.nav.joinWhatsapp}</span>
              </a>
            )}

            {isAdmin && (
              <>
                <NavLink
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `min-h-[44px] px-3 flex items-center rounded-md text-sm font-medium ${
                      isActive ? 'bg-surface-muted text-ink' : 'text-ink-muted hover:text-ink hover:bg-surface-muted/60'
                    }`
                  }
                >
                  {t.nav.admin}
                </NavLink>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void signOut();
                  }}
                  className="min-h-[44px] px-3 flex items-center gap-2 rounded-md text-sm font-medium text-live-red hover:bg-live-red-soft text-start"
                >
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.admin.supabaseSignOut}</span>
                </button>
              </>
            )}
          </nav>
        )}
      </header>

      <ProposeLiveModal open={proposeOpen} onClose={() => setProposeOpen(false)} />
    </>
  );
}
