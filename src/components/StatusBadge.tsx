import { Clock, Play, XCircle } from 'lucide-react';
import type { LiveStatus } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { formatCasablancaTime, isTodayInCasablanca } from '../utils/date';

interface StatusBadgeProps {
  status: LiveStatus;
  startsAt?: string;
}

export function StatusBadge({ status, startsAt }: StatusBadgeProps) {
  const { lang, t } = useLanguage();

  if (status === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-live-red text-white whitespace-nowrap shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-white live-dot-pulse shrink-0" aria-hidden="true" />
        <span>{t.status.live}</span>
      </span>
    );
  }

  if (status === 'scheduled') {
    const label =
      startsAt && isTodayInCasablanca(startsAt)
        ? t.home.tonightAt.replace('{time}', formatCasablancaTime(startsAt, lang))
        : t.status.scheduled;

    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-accent-amber-soft text-accent-amber border border-accent-amber/25 whitespace-nowrap shrink-0 tabular-nums">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (status === 'ended') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-surface-muted text-ink-muted border border-border-hairline whitespace-nowrap shrink-0">
        <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{t.status.ended}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium bg-surface-muted text-ink-muted border border-border-hairline whitespace-nowrap shrink-0">
      <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{t.status.cancelled}</span>
    </span>
  );
}
