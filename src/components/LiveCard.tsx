import { useState } from 'react';
import { BadgeCheck, Calendar, CalendarPlus, Radio, Store } from 'lucide-react';
import { useI18n } from '../i18n';
import { downloadLiveCalendarIcs } from '../lib/whatsapp';
import type { LiveWithSeller } from '../types/database';

interface LiveCardProps {
  live: LiveWithSeller;
  productsCount?: number;
  showReminderButton?: boolean;
  onOpenLive: (liveId: string) => void;
  onOpenShop: (sellerId: string) => void;
}

export function LiveCard({
  live,
  productsCount = 0,
  showReminderButton = false,
  onOpenLive,
  onOpenShop,
}: LiveCardProps) {
  const { t, locale } = useI18n();
  const [imgError, setImgError] = useState(false);

  const isLiveNow = live.status === 'live';
  const categoryLabel = t.categories[live.category as keyof typeof t.categories] || live.category;
  const cityKey = (live.city || live.seller?.city || '') as keyof typeof t.cities;
  const cityLabel = t.cities[cityKey] || live.city || live.seller?.city || '';

  const formattedDate = (() => {
    try {
      return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-MA' : 'fr-MA', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(live.scheduled_at));
    } catch {
      return live.scheduled_at;
    }
  })();

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white transition-colors hover:border-slate-300">
      <button
        type="button"
        onClick={() => onOpenLive(live.id)}
        className="relative aspect-video w-full overflow-hidden bg-slate-900 text-start"
      >
        {live.thumbnail_url && !imgError ? (
          <img
            src={live.thumbnail_url}
            alt={live.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#111315] to-[#0E3F3B] text-teal-300">
            <Radio className="h-9 w-9" aria-hidden="true" />
          </div>
        )}

        <div className="absolute top-3 start-3 flex items-center gap-1.5">
          {isLiveNow ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-xs">
              <Radio className="h-3 w-3" aria-hidden="true" />
              <span>{t.statuses.live.live}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#111315]/85 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
              <Calendar className="h-3 w-3 text-teal-300" aria-hidden="true" />
              <span className="tabular-nums">{formattedDate}</span>
            </span>
          )}
        </div>

        <span className="absolute bottom-3 end-3 rounded-full bg-black/75 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
          {t.platforms[live.platform]}
        </span>
      </button>

      <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => onOpenLive(live.id)}
            className="text-start w-full"
          >
            <h3 className="text-base font-extrabold text-[#111315] line-clamp-2 group-hover:text-teal-800 transition-colors">
              {live.title}
            </h3>
          </button>

          <p className="text-xs text-slate-600 truncate">
            <span>{categoryLabel}</span>
            {cityLabel && (
              <>
                <span aria-hidden="true"> · </span>
                <span>{cityLabel}</span>
              </>
            )}
            <span aria-hidden="true"> · </span>
            <span className="tabular-nums">
              {productsCount} {t.home.productsCount}
            </span>
            {live.interests_count > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">
                  {live.interests_count} {t.home.interestedCount}
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
          {live.seller ? (
            <button
              type="button"
              onClick={() => onOpenShop(live.seller!.id)}
              className="min-h-[40px] flex items-center gap-2 min-w-0 text-start hover:text-teal-800"
            >
              <span className="h-7 w-7 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-slate-100 flex items-center justify-center">
                {live.seller.logo_url ? (
                  <img
                    src={live.seller.logo_url}
                    alt={live.seller.shop_name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Store className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                )}
              </span>
              <span className="text-xs font-bold text-[#111315] truncate">
                {live.seller.shop_name}
              </span>
              {live.seller.verified && (
                <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
              )}
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            {showReminderButton && live.status === 'scheduled' && (
              <button
                type="button"
                onClick={() =>
                  downloadLiveCalendarIcs(live, live.seller?.shop_name || t.app.name)
                }
                aria-label={t.home.remindIcsButton}
                title={t.home.remindIcsButton}
                className="min-h-[40px] inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-900 hover:bg-teal-100 transition-colors whitespace-nowrap"
              >
                <CalendarPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t.home.remindIcsButton}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenLive(live.id)}
              className="min-h-[40px] shrink-0 rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-bold text-[#111315] hover:bg-teal-700 hover:text-white transition-colors whitespace-nowrap"
            >
              {t.home.watchLive}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
