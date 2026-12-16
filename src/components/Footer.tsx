import { Link } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { APP_CONFIG } from '../config';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Logo } from './Logo';

export function Footer() {
  const { t } = useLanguage();
  const { isAdmin } = useAuth();

  return (
    <footer className="border-t border-border-hairline bg-surface mt-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl space-y-2.5">
          <Logo />
          <p className="text-sm text-ink-muted leading-relaxed">{t.footer.disclaimer}</p>
        </div>

        <nav className="flex flex-wrap items-center gap-5 text-sm font-medium text-ink-muted">
          {Boolean(APP_CONFIG.whatsappChannelUrl) && (
            <a
              href={APP_CONFIG.whatsappChannelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] inline-flex items-center gap-1.5 text-whatsapp hover:underline whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.footer.whatsappChannelLink}</span>
            </a>
          )}
          <Link
            to="/boutiques"
            className="min-h-[44px] inline-flex items-center hover:text-ink transition-colors whitespace-nowrap"
          >
            {t.nav.shops}
          </Link>
          <Link
            to="/confidentialite"
            className="min-h-[44px] inline-flex items-center hover:text-ink transition-colors whitespace-nowrap"
          >
            {t.footer.privacyLink}
          </Link>
          {isAdmin && (
            <Link
              to="/admin"
              className="min-h-[44px] inline-flex items-center hover:text-ink transition-colors whitespace-nowrap"
            >
              {t.nav.admin}
            </Link>
          )}
        </nav>
      </div>
    </footer>
  );
}
