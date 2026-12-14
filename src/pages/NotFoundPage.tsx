import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export function NotFoundPage() {
  const { t } = useLanguage();

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5">
      <p className="text-sm font-semibold text-live-red tabular-nums">{t.notFound.code}</p>
      <h1 className="text-3xl sm:text-4xl font-bold text-ink">{t.notFound.title}</h1>
      <p className="text-base text-ink-muted max-w-md mx-auto">{t.notFound.desc}</p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          to="/"
          className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 rounded-md transition-colors whitespace-nowrap"
        >
          {t.notFound.backHome}
        </Link>
        <Link
          to="/lives"
          className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-medium text-ink bg-surface border border-border-hairline hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
        >
          {t.notFound.browseProgramme}
        </Link>
      </div>
    </div>
  );
}
