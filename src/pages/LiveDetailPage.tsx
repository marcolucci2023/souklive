import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  BadgeCheck,
  CalendarPlus,
  ExternalLink,
  Flame,
  MessageCircle,
  Share2,
} from 'lucide-react';
import { useDataService } from '../context/DataContext';
import { useLanguage } from '../context/LanguageContext';
import type { LiveEvent, Product, Shop } from '../types';
import { getLocalizedText } from '../utils/i18n';
import {
  formatCasablancaFullDate,
  formatCasablancaTime,
  formatPriceMad,
} from '../utils/date';
import {
  buildLiveInquiryMessage,
  buildProductInquiryMessage,
  buildWhatsAppShareUrl,
  buildWhatsAppUrl,
} from '../utils/whatsapp';
import { triggerPlatformDeepLink } from '../utils/deeplink';
import {
  fetchSafeSupabaseProductsTable,
  fetchVerifiedSupabaseLives,
  isSupabaseConfigured,
  registerClick,
} from '../lib/supabase';
import { downloadLiveIcs } from '../utils/ics';
import { ArtworkPreview } from '../components/ArtworkPreview';
import { StatusBadge } from '../components/StatusBadge';
import { PlatformIcon } from '../components/PlatformIcon';
import { LiveCard } from '../components/LiveCard';

export function LiveDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { service, revision } = useDataService();
  const { lang, t } = useLanguage();

  const [live, setLive] = useState<LiveEvent | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [otherLives, setOtherLives] = useState<LiveEvent[]>([]);
  const [interestCount, setInterestCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);

    const loadDetail = async () => {
      if (isSupabaseConfigured) {
        const [sbFeed, prodRes] = await Promise.all([
          fetchVerifiedSupabaseLives(),
          fetchSafeSupabaseProductsTable(),
        ]);
        if (!active) return;
        const foundLive = sbFeed.lives.find((l) => l.slug === slug) ?? null;
        if (!foundLive) {
          setLive(null);
          setShop(null);
          setProducts([]);
          setOtherLives([]);
          setLoading(false);
          return;
        }
        const foundShop = sbFeed.shops.find((s) => s.id === foundLive.shopId) ?? null;
        const shopNameLower = foundShop?.name.trim().toLowerCase() ?? '';
        const matchingProducts = prodRes.products.filter(
          (p) =>
            p.liveId === foundLive.id ||
            (foundShop &&
              (p.shopId === `sb-shop-${foundShop.slug}` ||
                p.boutiqueName?.trim().toLowerCase() === shopNameLower))
        );
        setLive(foundLive);
        setInterestCount(foundLive.interestCount);
        setShop(foundShop);
        setProducts(matchingProducts);
        setOtherLives(
          foundShop
            ? sbFeed.lives.filter(
                (item) =>
                  item.id !== foundLive.id &&
                  (sbFeed.shops.find((s) => s.id === item.shopId)?.name.toLowerCase() ===
                    foundShop.name.toLowerCase())
              )
            : []
        );
        setLoading(false);
        return;
      }

      const foundLive = await service.getLiveBySlug(slug);
      if (!active) return;
      if (!foundLive || foundLive.isVerified === false) {
        setLive(null);
        setShop(null);
        setProducts([]);
        setOtherLives([]);
        setLoading(false);
        return;
      }

      const [foundShop, foundProducts, shopLives] = await Promise.all([
        service.getShopById(foundLive.shopId),
        service.getProductsByLiveId(foundLive.id),
        service.getLivesByShopId(foundLive.shopId),
      ]);

      if (!active) return;
      setLive(foundLive);
      setInterestCount(foundLive.interestCount);
      setShop(foundShop);
      setProducts(foundProducts);
      setOtherLives(shopLives.filter((item) => item.id !== foundLive.id));
      setLoading(false);
    };

    void loadDetail();
    return () => {
      active = false;
    };
  }, [slug, service, revision]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="h-8 w-64 bg-surface-muted rounded animate-pulse" />
        <div className="h-96 bg-surface rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!live || !shop || !shop.isActive) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="text-3xl font-bold text-ink">{t.liveDetail.notFoundTitle}</h1>
        <p className="text-sm text-ink-muted">{t.liveDetail.notFoundDesc}</p>
        <Link
          to="/lives"
          className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-canvas bg-ink rounded-md hover:bg-ink/90 transition-colors"
        >
          {t.notFound.browseProgramme}
        </Link>
      </div>
    );
  }

  const title = getLocalizedText(live.titleFr, live.titleAr, lang);
  const description = getLocalizedText(live.descriptionFr, live.descriptionAr, lang);
  const shopDescription = getLocalizedText(shop.descriptionFr, shop.descriptionAr, lang);
  const fullDate = formatCasablancaFullDate(live.startsAt, lang);
  const startTime = formatCasablancaTime(live.startsAt, lang);

  const isLive = live.status === 'live';
  const isCancelled = live.status === 'cancelled';
  const isEnded = live.status === 'ended';
  const canOpenLive = !isCancelled;
  const canAddToCalendar = live.status === 'live' || live.status === 'scheduled';
  const canShare = !isCancelled;

  const handleInterestBump = () => {
    setInterestCount((c) => c + 1);
    void service.incrementInterest(live.id);
    void registerClick(live.id);
  };

  const publicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/lives/${live.slug}`
      : `/lives/${live.slug}`;

  const shopWhatsAppUrl = buildWhatsAppUrl(
    shop.whatsappNumber,
    buildLiveInquiryMessage(title, lang)
  );

  const shareWhatsAppUrl = buildWhatsAppShareUrl({
    title,
    shopName: shop.name,
    formattedDate: `${fullDate} (${startTime})`,
    publicUrl,
    lang,
  });

  const handleDownloadIcs = () => {
    if (!canAddToCalendar) return;
    downloadLiveIcs({ live, shop, title, description });
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-12">
      <nav aria-label="Fil d'Ariane" className="text-xs sm:text-sm text-ink-muted flex items-center flex-wrap gap-2">
        <Link to="/" className="hover:text-ink transition-colors">
          {t.liveDetail.breadcrumbHome}
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/lives" className="hover:text-ink transition-colors">
          {t.liveDetail.breadcrumbProgramme}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink font-medium truncate max-w-xs sm:max-w-md">{title}</span>
      </nav>

      {/* Main Live Header */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-border-hairline bg-surface">
          <ArtworkPreview
            imageUrl={live.imageUrl}
            theme={live.visual ?? shop.visual}
            category={live.category}
            title={title}
            aspect="hero"
          />
        </div>

        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <StatusBadge status={live.status} startsAt={live.startsAt} />
              <PlatformIcon platform={live.platform} />
            </div>

            <button
              type="button"
              onClick={handleInterestBump}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink transition-colors tabular-nums"
            >
              <Flame className="w-4 h-4 text-accent-amber shrink-0" aria-hidden="true" />
              <span>{t.home.interestedCount.replace('{count}', String(interestCount))}</span>
            </button>
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-ink leading-tight">
              {title}
            </h1>
            <p className="text-base text-ink-muted leading-relaxed">{description}</p>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-border-hairline text-sm">
            <div>
              <dt className="text-xs text-ink-muted">{t.programme.dateLabel}</dt>
              <dd className="font-medium text-ink mt-0.5 tabular-nums">
                {fullDate} · {startTime} ({t.liveDetail.timezoneNote})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-muted">
                {t.programme.cityLabel} / {t.programme.categoryLabel}
              </dt>
              <dd className="font-medium text-ink mt-0.5">
                {t.cities[live.city]} · {t.categories[live.category]} · {live.durationMinutes}{' '}
                {t.liveDetail.durationUnit}
              </dd>
            </div>
          </dl>

          {isCancelled && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-4 rounded-md bg-surface-elevated border border-border-hairline text-sm text-ink-muted"
            >
              <AlertCircle className="w-5 h-5 text-accent-amber shrink-0 mt-0.5" aria-hidden="true" />
              <p>{t.liveDetail.cancelledNotice}</p>
            </div>
          )}

          {isEnded && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-4 rounded-md bg-surface-elevated border border-border-hairline text-sm text-ink-muted"
            >
              <AlertCircle className="w-5 h-5 text-ink-muted shrink-0 mt-0.5" aria-hidden="true" />
              <p>{t.liveDetail.endedNotice}</p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {canOpenLive ? (
              <a
                href={live.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) =>
                  triggerPlatformDeepLink(e, live.platform, live.liveUrl, handleInterestBump)
                }
                className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-3 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  isLive
                    ? 'text-white bg-live-red hover:bg-live-red-hover'
                    : 'text-canvas bg-ink hover:bg-ink/90'
                }`}
              >
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isEnded ? t.liveDetail.openReplay : t.liveDetail.openLive}</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-3 text-sm font-semibold text-ink-muted bg-surface-muted border border-border-hairline rounded-md cursor-not-allowed opacity-60 whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.liveDetail.openLive}</span>
              </button>
            )}

            <a
              href={shopWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-3 text-sm font-semibold text-canvas bg-whatsapp hover:bg-whatsapp-hover rounded-md transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.liveDetail.contactShopWhatsApp}</span>
            </a>

            <button
              type="button"
              onClick={handleDownloadIcs}
              disabled={!canAddToCalendar}
              className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium rounded-md border transition-colors whitespace-nowrap ${
                canAddToCalendar
                  ? 'text-ink bg-surface border-border-hairline hover:bg-surface-muted'
                  : 'text-ink-muted bg-surface-muted border-border-hairline cursor-not-allowed opacity-60'
              }`}
            >
              <CalendarPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.liveDetail.addToCalendar}</span>
            </button>

            {canShare ? (
              <a
                href={shareWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-ink bg-surface border border-border-hairline hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
              >
                <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.liveDetail.shareWhatsApp}</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-medium text-ink-muted bg-surface-muted border border-border-hairline rounded-md cursor-not-allowed opacity-60 whitespace-nowrap"
              >
                <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.liveDetail.shareWhatsApp}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Announced Products Grid */}
      <section className="pt-8 border-t border-border-hairline space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-ink">{t.liveDetail.productsTitle}</h2>
            <p className="text-xs text-ink-muted mt-1">
              {t.liveDetail.availabilityDisclaimer}
            </p>
          </div>
          {products.length > 0 && (
            <span className="text-sm font-medium text-ink-muted tabular-nums">
              {t.liveDetail.productsCount.replace('{count}', String(products.length))}
            </span>
          )}
        </div>

        {products.length === 0 ? (
          <div className="bg-surface border border-border-hairline rounded-xl p-8 text-center">
            <p className="text-sm text-ink-muted">{t.liveDetail.noProducts}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => {
              const pName = getLocalizedText(product.nameFr, product.nameAr, lang);
              const pDesc = getLocalizedText(product.descriptionFr, product.descriptionAr, lang);
              const pWaUrl = buildWhatsAppUrl(
                shop.whatsappNumber,
                buildProductInquiryMessage(pName, title, lang)
              );

              return (
                <article
                  key={product.id}
                  className="bg-surface border border-border-hairline rounded-xl overflow-hidden flex flex-col"
                >
                  {product.imageUrl ? (
                    <div className="aspect-[16/9] bg-surface-elevated overflow-hidden">
                      <img
                        src={product.imageUrl}
                        alt={pName}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  ) : (
                    <ArtworkPreview
                      theme={product.visual ?? live.visual ?? shop.visual}
                      category={live.category}
                      title={pName}
                    />
                  )}
                  <div className="p-5 flex-1 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base font-semibold text-ink leading-snug">
                        {pName}
                      </h3>
                      <span className="text-sm font-semibold text-whatsapp tabular-nums whitespace-nowrap shrink-0">
                        {product.priceMad !== undefined
                          ? formatPriceMad(product.priceMad, lang)
                          : t.liveDetail.priceOnRequest}
                      </span>
                    </div>
                    {pDesc && (
                      <p className="text-sm text-ink-muted leading-relaxed">{pDesc}</p>
                    )}
                    <div className="mt-auto pt-3 border-t border-border-hairline">
                      <a
                        href={pWaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-4 py-2 text-sm font-semibold text-whatsapp bg-whatsapp-soft border border-whatsapp/25 hover:bg-whatsapp/20 rounded-md transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>{t.liveDetail.inquireProduct}</span>
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Shop Info Box */}
      <section className="pt-8 border-t border-border-hairline">
        <div className="bg-surface border border-border-hairline rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-ink-muted">
              {t.liveDetail.shopCardTitle}
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-bold text-ink">{shop.name}</h2>
              {shop.isVerified && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-whatsapp">
                  <BadgeCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.liveDetail.verifiedShop}</span>
                </span>
              )}
            </div>
            <p className="text-sm text-ink-muted leading-relaxed">{shopDescription}</p>
          </div>
          <Link
            to={`/boutiques/${shop.slug}`}
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-ink bg-surface-elevated border border-border-hairline hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {t.liveDetail.viewShopPage}
          </Link>
        </div>
      </section>

      {otherLives.length > 0 && (
        <section className="pt-8 border-t border-border-hairline space-y-6">
          <h2 className="text-2xl font-bold text-ink">{t.liveDetail.otherLivesTitle}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {otherLives.map((item) => (
              <LiveCard key={item.id} live={item} shop={shop} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
