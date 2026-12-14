import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  CalendarPlus,
  ExternalLink,
  Flame,
  MessageCircle,
} from 'lucide-react';
import type { LiveEvent, Shop } from '../types';
import { useDataService } from '../context/DataContext';
import { useLanguage } from '../context/LanguageContext';
import { getLocalizedText } from '../utils/i18n';
import { formatCasablancaDateTime } from '../utils/date';
import { buildLiveInquiryMessage, buildWhatsAppUrl } from '../utils/whatsapp';
import { triggerPlatformDeepLink } from '../utils/deeplink';
import { registerClick } from '../lib/supabase';
import { downloadLiveIcs } from '../utils/ics';
import { ArtworkPreview } from './ArtworkPreview';
import { StatusBadge } from './StatusBadge';
import { PlatformIcon } from './PlatformIcon';

interface LiveCardProps {
  live: LiveEvent;
  shop?: Shop;
}

export function LiveCard({ live, shop }: LiveCardProps) {
  const { service } = useDataService();
  const { lang, t } = useLanguage();
  const [interestCount, setInterestCount] = useState(live.interestCount);

  const title = getLocalizedText(live.titleFr, live.titleAr, lang);
  const description = getLocalizedText(live.descriptionFr, live.descriptionAr, lang);
  const dateLabel = formatCasablancaDateTime(live.startsAt, lang);

  const isLive = live.status === 'live';
  const isScheduled = live.status === 'scheduled';
  const isEnded = live.status === 'ended';
  const isCancelled = live.status === 'cancelled';

  const canWatch = !isCancelled;
  const canAddCalendar = isLive || isScheduled;

  const handleInterestBump = () => {
    setInterestCount((c) => c + 1);
    void service.incrementInterest(live.id);
    void registerClick(live.id);
  };

  const whatsappUrl = shop
    ? buildWhatsAppUrl(shop.whatsappNumber, buildLiveInquiryMessage(title, lang))
    : '#';

  const handleDownloadIcs = () => {
    if (!shop || !canAddCalendar) return;
    downloadLiveIcs({ live, shop, title, description });
  };

  return (
    <article
      className={`group flex flex-col bg-surface border rounded-xl overflow-hidden transition-colors duration-200 ${
        isLive
          ? 'border-live-red/40 hover:border-live-red/70'
          : 'border-border-hairline hover:border-white/20'
      } ${isCancelled ? 'opacity-70' : ''}`}
    >
      <Link
        to={`/lives/${live.slug}`}
        className="relative block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        aria-label={title}
      >
        <ArtworkPreview
          theme={live.visual ?? shop?.visual}
          category={live.category}
          title={title}
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-surface/90 via-transparent to-black/35 pointer-events-none"
          aria-hidden="true"
        />
        <div className="absolute top-3 start-3 end-3 flex items-center justify-between gap-2">
          <StatusBadge status={live.status} startsAt={live.startsAt} />
          <div className="px-2 py-1 rounded bg-canvas/85 backdrop-blur-xs border border-border-hairline">
            <PlatformIcon platform={live.platform} />
          </div>
        </div>
      </Link>

      <div className="flex flex-col flex-1 p-5 gap-3.5">
        <div className="flex items-center justify-between gap-2">
          {shop ? (
            <Link
              to={`/boutiques/${shop.slug}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:underline min-w-0"
            >
              <span className="truncate">{shop.name}</span>
              {shop.isVerified && (
                <BadgeCheck
                  className="w-4 h-4 text-whatsapp shrink-0"
                  aria-label={t.liveDetail.verifiedShop}
                />
              )}
            </Link>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={handleInterestBump}
            className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink transition-colors tabular-nums shrink-0"
            title={t.home.interestedCount.replace('{count}', String(interestCount))}
          >
            <Flame className="w-3.5 h-3.5 text-accent-amber shrink-0" aria-hidden="true" />
            <span>{t.home.interestedCount.replace('{count}', String(interestCount))}</span>
          </button>
        </div>

        <h3 className="text-base sm:text-lg font-semibold leading-snug text-ink line-clamp-2">
          <Link to={`/lives/${live.slug}`} className="hover:underline">
            {title}
          </Link>
        </h3>

        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-ink-muted">
          <span>{t.cities[live.city]}</span>
          <span aria-hidden="true">·</span>
          <span>{t.categories[live.category]}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={live.startsAt} className="tabular-nums">
            {dateLabel}
          </time>
        </div>

        <div className="mt-auto pt-3 border-t border-border-hairline space-y-2">
          {canWatch ? (
            <a
              href={live.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) =>
                triggerPlatformDeepLink(e, live.platform, live.liveUrl, handleInterestBump)
              }
              className={`inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                isLive
                  ? 'bg-live-red hover:bg-live-red-hover text-white'
                  : 'bg-ink hover:bg-ink/90 text-canvas'
              }`}
            >
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isEnded ? t.home.watchReplay : t.home.watchLive}</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-ink-muted bg-surface-muted border border-border-hairline rounded-md cursor-not-allowed opacity-60 whitespace-nowrap"
            >
              <span>{t.status.cancelled}</span>
            </button>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {shop && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-semibold text-whatsapp bg-whatsapp-soft border border-whatsapp/25 hover:bg-whatsapp/20 rounded-md transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{t.home.whatsappOrder}</span>
              </a>
            )}

            {canAddCalendar ? (
              <button
                type="button"
                onClick={handleDownloadIcs}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-ink bg-surface-elevated border border-border-hairline hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
              >
                <CalendarPlus className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                <span className="truncate">{t.home.addCalendar}</span>
              </button>
            ) : (
              <Link
                to={`/lives/${live.slug}`}
                className="inline-flex items-center justify-center min-h-[44px] px-3 py-2 text-xs font-medium text-ink-muted bg-surface-elevated border border-border-hairline hover:text-ink hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
              >
                <span>{t.home.viewDetails}</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
