import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, MessageCircle, RotateCcw, Search, Store } from 'lucide-react';
import { CATEGORIES, CITIES } from '../config';
import { useDataService } from '../context/DataContext';
import { useLanguage } from '../context/LanguageContext';
import {
  fetchPublicSupabaseBoutiques,
  isSupabaseConfigured,
  type PublicBoutiqueItem,
} from '../lib/supabase';
import type { Category, City } from '../types';
import { getLocalizedText } from '../utils/i18n';
import { buildShopInquiryMessage, buildWhatsAppUrl } from '../utils/whatsapp';
import { ArtworkPreview } from '../components/ArtworkPreview';

export function ShopsPage() {
  const { service, revision } = useDataService();
  const { lang, t } = useLanguage();

  const [items, setItems] = useState<PublicBoutiqueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [city, setCity] = useState<City | 'all'>('all');
  const [category, setCategory] = useState<Category | 'all'>('all');

  useEffect(() => {
    let active = true;
    setLoading(true);

    const loadBoutiques = async () => {
      if (isSupabaseConfigured) {
        const res = await fetchPublicSupabaseBoutiques();
        if (!active) return;
        setItems(res.boutiques);
        setLoading(false);
        return;
      }

      const [shops, lives] = await Promise.all([
        service.getShops(),
        service.getLives({}),
      ]);
      const productCounts = new Map<string, number>();
      await Promise.all(
        lives.map(async (live) => {
          const prods = await service.getProductsByLiveId(live.id);
          productCounts.set(
            live.shopId,
            (productCounts.get(live.shopId) ?? 0) + prods.length
          );
        })
      );

      if (!active) return;
      const mapped: PublicBoutiqueItem[] = shops.map((shop) => {
        const shopLives = lives.filter((l) => l.shopId === shop.id);
        const activeLiveCount = shopLives.filter(
          (l) => l.status === 'live' || l.status === 'scheduled'
        ).length;
        return {
          shop,
          liveCount: shopLives.length,
          activeLiveCount,
          productCount: productCounts.get(shop.id) ?? 0,
        };
      });
      setItems(mapped);
      setLoading(false);
    };

    void loadBoutiques();
    return () => {
      active = false;
    };
  }, [service, revision]);

  const filtered = items.filter(({ shop }) => {
    if (city !== 'all' && shop.city !== city) return false;
    if (category !== 'all' && shop.primaryCategory !== category) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const hay = `${shop.name} ${shop.headlineFr ?? ''} ${shop.headlineAr ?? ''} ${shop.descriptionFr}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const hasActiveFilters = query.trim() !== '' || city !== 'all' || category !== 'all';
  const resultsLabel =
    filtered.length === 1
      ? t.shopsPage.resultsSingular
      : t.shopsPage.resultsPlural.replace('{count}', String(filtered.length));

  const handleReset = () => {
    setQuery('');
    setCity('all');
    setCategory('all');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2 border-b border-border-hairline pb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-ink">{t.shopsPage.title}</h1>
        <p className="text-sm sm:text-base text-ink-muted max-w-2xl">{t.shopsPage.subtitle}</p>
      </div>

      {/* Filters */}
      <section
        aria-label={t.shopsPage.title}
        className="bg-surface border border-border-hairline rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-5">
          <label htmlFor="shops-search" className="block text-xs font-medium text-ink-muted mb-1.5">
            {t.home.searchLabel}
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="shops-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.shopsPage.searchPlaceholder}
              className="w-full min-h-[44px] ps-9 pe-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink placeholder:text-ink-muted/60 focus:border-ink/40 focus:outline-none"
            />
          </div>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="shops-city" className="block text-xs font-medium text-ink-muted mb-1.5">
            {t.home.cityLabel}
          </label>
          <select
            id="shops-city"
            value={city}
            onChange={(e) => setCity(e.target.value as City | 'all')}
            className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
          >
            <option value="all">{t.shopsPage.allCities}</option>
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {t.cities[c]}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label htmlFor="shops-cat" className="block text-xs font-medium text-ink-muted mb-1.5">
            {t.home.categoryLabel}
          </label>
          <select
            id="shops-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category | 'all')}
            className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
          >
            <option value="all">{t.shopsPage.allCategories}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t.categories[c]}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-1 flex justify-end">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              aria-label={t.shopsPage.resetFilters}
              title={t.shopsPage.resetFilters}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3 py-2 text-xs font-medium text-ink-muted bg-canvas border border-border-hairline hover:text-ink hover:bg-surface-muted rounded-md transition-colors"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      <div className="flex items-center justify-between gap-4">
        <p className="text-sm font-medium text-ink-muted tabular-nums" aria-live="polite">
          {resultsLabel}
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-80 rounded-xl bg-surface border border-border-hairline animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-surface border border-border-hairline rounded-xl p-10 text-center space-y-3">
          <Store className="w-8 h-8 text-ink-muted mx-auto" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-ink">{t.shopsPage.emptyTitle}</h2>
          <p className="text-sm text-ink-muted max-w-md mx-auto">{t.shopsPage.emptyDesc}</p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 text-sm font-medium text-ink bg-surface-elevated border border-border-hairline hover:bg-surface-muted rounded-md transition-colors"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.shopsPage.resetFilters}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map(({ shop, liveCount, activeLiveCount, productCount }) => {
            const headline = getLocalizedText(shop.headlineFr, shop.headlineAr, lang);
            const description = getLocalizedText(shop.descriptionFr, shop.descriptionAr, lang);
            const waUrl = buildWhatsAppUrl(
              shop.whatsappNumber,
              buildShopInquiryMessage(shop.name, lang)
            );

            return (
              <article
                key={shop.id}
                className="group flex flex-col bg-surface border border-border-hairline hover:border-white/20 rounded-xl overflow-hidden transition-colors"
              >
                <Link
                  to={`/boutiques/${shop.slug}`}
                  className="relative block aspect-[16/9] overflow-hidden bg-surface-elevated"
                >
                  {shop.bannerUrl ? (
                    <img
                      src={shop.bannerUrl}
                      alt={shop.name}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                      loading="lazy"
                    />
                  ) : (
                    <ArtworkPreview
                      theme={shop.visual}
                      category={shop.primaryCategory}
                      title={shop.name}
                      className="w-full h-full"
                    />
                  )}
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-surface/90 via-transparent to-black/25 pointer-events-none"
                    aria-hidden="true"
                  />
                  {activeLiveCount > 0 && (
                    <span className="absolute top-3 start-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold bg-live-red text-white">
                      <span className="w-1.5 h-1.5 rounded-full bg-white live-dot-pulse" aria-hidden="true" />
                      <span>{t.shopsPage.activeNow.replace('{count}', String(activeLiveCount))}</span>
                    </span>
                  )}
                </Link>

                <div className="flex flex-col flex-1 p-5 gap-3.5">
                  <div className="flex items-start gap-3">
                    {shop.logoUrl && (
                      <img
                        src={shop.logoUrl}
                        alt=""
                        className="w-12 h-12 rounded-lg object-cover border border-border-hairline shrink-0 bg-canvas"
                        loading="lazy"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h2 className="text-base sm:text-lg font-bold text-ink truncate">
                          <Link to={`/boutiques/${shop.slug}`} className="hover:underline">
                            {shop.name}
                          </Link>
                        </h2>
                        {shop.isVerified && (
                          <BadgeCheck
                            className="w-4 h-4 text-whatsapp shrink-0"
                            aria-label={t.shopDetail.verifiedBadge}
                          />
                        )}
                      </div>
                      <p className="text-xs text-ink-muted mt-0.5">
                        {t.cities[shop.city]} · {t.categories[shop.primaryCategory]}
                      </p>
                    </div>
                  </div>

                  {headline && (
                    <p className="text-sm font-semibold text-ink leading-snug line-clamp-2">
                      {headline}
                    </p>
                  )}

                  {description && (
                    <p className="text-xs sm:text-sm text-ink-muted leading-relaxed line-clamp-2">
                      {description}
                    </p>
                  )}

                  <div className="flex items-center gap-3 text-xs text-ink-muted tabular-nums">
                    <span>{t.shopsPage.livesCount.replace('{count}', String(liveCount))}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t.shopsPage.productsCount.replace('{count}', String(productCount))}</span>
                  </div>

                  <div className="mt-auto pt-3 border-t border-border-hairline grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Link
                      to={`/boutiques/${shop.slug}`}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs sm:text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.shopsPage.viewShop}</span>
                    </Link>

                    {shop.whatsappNumber && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs sm:text-sm font-semibold text-whatsapp bg-whatsapp-soft border border-whatsapp/25 hover:bg-whatsapp/20 rounded-md transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">{t.shopDetail.contactWhatsApp}</span>
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
