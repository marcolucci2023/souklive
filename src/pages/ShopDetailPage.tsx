import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BadgeCheck, ExternalLink, MessageCircle } from 'lucide-react';
import { useDataService } from '../context/DataContext';
import { useLanguage } from '../context/LanguageContext';
import { fetchSupabaseShopBySlug, isSupabaseConfigured } from '../lib/supabase';
import type { LiveEvent, Platform, Product, Shop } from '../types';
import { getLocalizedText } from '../utils/i18n';
import { formatPriceMad } from '../utils/date';
import {
  buildProductInquiryMessage,
  buildShopInquiryMessage,
  buildWhatsAppUrl,
} from '../utils/whatsapp';
import { triggerPlatformDeepLink } from '../utils/deeplink';
import { ArtworkPreview } from '../components/ArtworkPreview';
import { LiveCard } from '../components/LiveCard';

export function ShopDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { service, revision } = useDataService();
  const { lang, t } = useLanguage();

  const [shop, setShop] = useState<Shop | null>(null);
  const [lives, setLives] = useState<LiveEvent[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);

    const loadShop = async () => {
      if (isSupabaseConfigured) {
        const result = await fetchSupabaseShopBySlug(slug);
        if (!active) return;
        setShop(result.shop);
        setLives(result.lives);
        setProducts(result.products);
        setLoading(false);
        return;
      }

      const foundShop = await service.getShopBySlug(slug);
      if (!active) return;
      if (!foundShop) {
        setShop(null);
        setLives([]);
        setProducts([]);
        setLoading(false);
        return;
      }
      const shopLives = await service.getLivesByShopId(foundShop.id);
      const productsNested = await Promise.all(
        shopLives.map((live) => service.getProductsByLiveId(live.id))
      );
      if (!active) return;
      setShop(foundShop);
      setLives(shopLives);
      setProducts(productsNested.flat());
      setLoading(false);
    };

    void loadShop();

    return () => {
      active = false;
    };
  }, [slug, service, revision]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="h-8 w-64 bg-surface-muted rounded animate-pulse" />
        <div className="h-72 bg-surface rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!shop) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="text-3xl font-bold text-ink">{t.shopDetail.notFoundTitle}</h1>
        <p className="text-sm text-ink-muted">{t.shopDetail.notFoundDesc}</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/boutiques"
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-canvas bg-ink rounded-md hover:bg-ink/90 transition-colors"
          >
            {t.nav.shops}
          </Link>
          <Link
            to="/lives"
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-medium text-ink bg-surface border border-border-hairline rounded-md hover:bg-surface-muted transition-colors"
          >
            {t.notFound.browseProgramme}
          </Link>
        </div>
      </div>
    );
  }

  const headline = getLocalizedText(shop.headlineFr, shop.headlineAr, lang);
  const description = getLocalizedText(shop.descriptionFr, shop.descriptionAr, lang);
  const whatsappUrl = buildWhatsAppUrl(
    shop.whatsappNumber,
    buildShopInquiryMessage(shop.name, lang)
  );

  const socialLinks: Array<{ platform: Platform; label: string; url: string }> = (
    [
      { platform: 'tiktok' as const, label: t.platforms.tiktok, url: shop.tiktokUrl },
      { platform: 'instagram' as const, label: t.platforms.instagram, url: shop.instagramUrl },
      { platform: 'facebook' as const, label: t.platforms.facebook, url: shop.facebookUrl },
      { platform: 'youtube' as const, label: t.platforms.youtube, url: shop.youtubeUrl },
    ] as const
  ).filter((item): item is { platform: Platform; label: string; url: string } =>
    Boolean(item.url)
  );

  const upcomingLives = lives.filter((l) => l.status === 'live' || l.status === 'scheduled');
  const pastLives = lives.filter((l) => l.status === 'ended' || l.status === 'cancelled');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-12">
      <nav aria-label="Fil d'Ariane" className="text-xs sm:text-sm text-ink-muted flex items-center gap-2 flex-wrap">
        <Link to="/" className="hover:text-ink transition-colors">
          {t.shopDetail.breadcrumbHome}
        </Link>
        <span aria-hidden="true">/</span>
        <Link to="/boutiques" className="hover:text-ink transition-colors">
          {t.shopDetail.breadcrumbShops}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-ink font-medium">{shop.name}</span>
      </nav>

      {!shop.isActive && (
        <div
          role="status"
          className="p-4 rounded-md bg-surface-elevated border border-border-hairline text-sm text-ink-muted"
        >
          {t.shopDetail.inactiveNotice}
        </div>
      )}

      {/* Enriched Shop Banner + Profile Header */}
      <section className="bg-surface border border-border-hairline rounded-xl overflow-hidden">
        <div className="relative h-44 sm:h-64 w-full bg-surface-elevated overflow-hidden">
          {shop.bannerUrl ? (
            <img
              src={shop.bannerUrl}
              alt={shop.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <ArtworkPreview
              theme={shop.visual}
              category={shop.primaryCategory}
              title={shop.name}
              aspect="hero"
              className="w-full h-full"
            />
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-surface via-surface/20 to-black/25 pointer-events-none"
            aria-hidden="true"
          />
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start gap-5">
            {shop.logoUrl && (
              <img
                src={shop.logoUrl}
                alt={shop.name}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl object-cover border-2 border-border-hairline bg-canvas shrink-0 -mt-12 sm:-mt-14 relative z-10 shadow-lg"
              />
            )}

            <div className="flex-1 space-y-3 min-w-0">
              <div className="flex items-center flex-wrap gap-2 text-xs text-ink-muted">
                <span>{t.cities[shop.city]}</span>
                <span aria-hidden="true">·</span>
                <span>{t.categories[shop.primaryCategory]}</span>
                {shop.isVerified && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-whatsapp font-semibold">
                      <BadgeCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{t.shopDetail.verifiedBadge}</span>
                    </span>
                  </>
                )}
              </div>

              <h1 className="text-3xl sm:text-4xl font-bold text-ink">{shop.name}</h1>

              {headline && (
                <p className="text-lg sm:text-xl font-semibold text-ink/90 leading-snug">
                  {headline}
                </p>
              )}

              {description && (
                <p className="text-sm sm:text-base text-ink-muted leading-relaxed max-w-3xl">
                  {description}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t border-border-hairline">
            <div className="flex flex-wrap items-center gap-3">
              {shop.whatsappNumber && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-canvas bg-whatsapp hover:bg-whatsapp-hover rounded-md transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.shopDetail.contactWhatsApp}</span>
                </a>
              )}

              {socialLinks.map((social) => (
                <a
                  key={social.label}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => triggerPlatformDeepLink(e, social.platform, social.url)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 text-sm font-medium text-ink bg-canvas border border-border-hairline hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
                >
                  <span>{social.label}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-ink-muted shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
            {socialLinks.length === 0 && (
              <p className="text-xs text-ink-muted">{t.shopDetail.noSocialLinks}</p>
            )}
          </div>
        </div>
      </section>

      {/* Shop Products Grid */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold text-ink">{t.shopDetail.productsTitle}</h2>
            <p className="text-xs text-ink-muted mt-1">{t.liveDetail.availabilityDisclaimer}</p>
          </div>
          {products.length > 0 && (
            <span className="text-sm font-medium text-ink-muted tabular-nums">
              {t.liveDetail.productsCount.replace('{count}', String(products.length))}
            </span>
          )}
        </div>

        {products.length === 0 ? (
          <div className="bg-surface border border-border-hairline rounded-xl p-8 text-center">
            <p className="text-sm text-ink-muted">{t.shopDetail.noProducts}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => {
              const pName = getLocalizedText(product.nameFr, product.nameAr, lang);
              const pDesc = getLocalizedText(product.descriptionFr, product.descriptionAr, lang);
              const pWaUrl = buildWhatsAppUrl(
                shop.whatsappNumber,
                buildProductInquiryMessage(pName, shop.name, lang)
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
                      theme={product.visual ?? shop.visual}
                      category={shop.primaryCategory}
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
                    {shop.whatsappNumber && (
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
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-6 pt-8 border-t border-border-hairline">
        <h2 className="text-2xl font-bold text-ink">{t.shopDetail.upcomingLivesTitle}</h2>
        {upcomingLives.length === 0 ? (
          <div className="bg-surface border border-border-hairline rounded-xl p-8 text-center">
            <p className="text-sm text-ink-muted">{t.shopDetail.noUpcomingLives}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {upcomingLives.map((live) => (
              <LiveCard key={live.id} live={live} shop={shop} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-6 pt-8 border-t border-border-hairline">
        <h2 className="text-2xl font-bold text-ink">{t.shopDetail.pastLivesTitle}</h2>
        {pastLives.length === 0 ? (
          <div className="bg-surface border border-border-hairline rounded-xl p-8 text-center">
            <p className="text-sm text-ink-muted">{t.shopDetail.noPastLives}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pastLives.map((live) => (
              <LiveCard key={live.id} live={live} shop={shop} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
