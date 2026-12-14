import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BadgeCheck, ExternalLink, MessageCircle } from 'lucide-react';
import { useDataService } from '../context/DataContext';
import { useLanguage } from '../context/LanguageContext';
import type { LiveEvent, Platform, Shop } from '../types';
import { getLocalizedText } from '../utils/i18n';
import { buildShopInquiryMessage, buildWhatsAppUrl } from '../utils/whatsapp';
import { triggerPlatformDeepLink } from '../utils/deeplink';
import { ArtworkPreview } from '../components/ArtworkPreview';
import { LiveCard } from '../components/LiveCard';

export function ShopDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { service, revision } = useDataService();
  const { lang, t } = useLanguage();

  const [shop, setShop] = useState<Shop | null>(null);
  const [lives, setLives] = useState<LiveEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    service.getShopBySlug(slug).then(async (foundShop) => {
      if (!active) return;
      if (!foundShop) {
        setShop(null);
        setLives([]);
        setLoading(false);
        return;
      }
      const shopLives = await service.getLivesByShopId(foundShop.id);
      if (!active) return;
      setShop(foundShop);
      setLives(shopLives);
      setLoading(false);
    });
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
        <Link
          to="/lives"
          className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 text-sm font-semibold text-canvas bg-ink rounded-md hover:bg-ink/90 transition-colors"
        >
          {t.notFound.browseProgramme}
        </Link>
      </div>
    );
  }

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
      <nav aria-label="Fil d'Ariane" className="text-xs sm:text-sm text-ink-muted flex items-center gap-2">
        <Link to="/" className="hover:text-ink transition-colors">
          {t.shopDetail.breadcrumbHome}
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

      <section className="bg-surface border border-border-hairline rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <ArtworkPreview
            theme={shop.visual}
            category={shop.primaryCategory}
            title={shop.name}
            className="h-full"
          />
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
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
            <p className="text-base text-ink-muted leading-relaxed">{description}</p>
          </div>

          <div className="space-y-4 pt-4 border-t border-border-hairline">
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-canvas bg-whatsapp hover:bg-whatsapp-hover rounded-md transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.shopDetail.contactWhatsApp}</span>
              </a>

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

      <section className="space-y-6">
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
