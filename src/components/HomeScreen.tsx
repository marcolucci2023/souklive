import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  CalendarClock,
  MessageCircle,
  Radio,
  Search,
  Store,
  Video,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import { CATEGORY_KEYS, CITY_KEYS } from '../lib/validation';
import type { LivePlatform, LiveWithSeller } from '../types/database';
import { LiveCard } from './LiveCard';

interface HomeScreenProps {
  onOpenLives: () => void;
  onOpenLiveDetail: (liveId: string) => void;
  onOpenShopDetail: (sellerId: string) => void;
  onOpenBecomeSeller: () => void;
  onOpenSellerStudio: () => void;
}

type QuickTab = 'live' | 'upcoming' | 'replays';
const PLATFORMS: LivePlatform[] = ['facebook', 'instagram', 'tiktok', 'youtube'];

export function HomeScreen({
  onOpenLives,
  onOpenLiveDetail,
  onOpenShopDetail,
  onOpenBecomeSeller,
  onOpenSellerStudio,
}: HomeScreenProps) {
  const { t, dir } = useI18n();
  const { seller } = useAuth();

  const [lives, setLives] = useState<LiveWithSeller[]>([]);
  const [productCounts, setProductCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [quickTab, setQuickTab] = useState<QuickTab>('live');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState('');

  const fetchPublicLives = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);

    const { data, error } = await supabase
      .from('lives')
      .select(
        '*, seller:sellers(id, shop_name, slug, city, logo_url, whatsapp_number, verified, is_suspended)'
      )
      .in('status', ['live', 'scheduled', 'ended'])
      .eq('is_hidden', false)
      .order('scheduled_at', { ascending: true })
      .limit(60);

    if (error) {
      setErrorMsg(error.message);
      setLoading(false);
      return;
    }

    type JoinedLive = LiveWithSeller & {
      seller?: (LiveWithSeller['seller'] & { is_suspended?: boolean }) | null;
    };

    const rows = ((data as JoinedLive[]) || [])
      .filter((row) => row.seller?.verified && !row.seller?.is_suspended)
      .map((row) => ({
        ...row,
        seller: row.seller ?? null,
      }));
    setLives(rows);

    if (rows.length > 0) {
      const liveIds = rows.map((r) => r.id);
      const { data: prodRows } = await supabase
        .from('products')
        .select('live_id')
        .in('live_id', liveIds)
        .neq('status', 'hidden');

      const counts: Record<string, number> = {};
      for (const p of (prodRows as { live_id: string }[]) || []) {
        counts[p.live_id] = (counts[p.live_id] || 0) + 1;
      }
      setProductCounts(counts);
    } else {
      setProductCounts({});
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    fetchPublicLives();
  }, [fetchPublicLives]);

  const filteredLives = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lives.filter((live) => {
      if (selectedCategory && live.category !== selectedCategory) return false;
      if (selectedPlatform && live.platform !== selectedPlatform) return false;
      if (selectedCity) {
        const matchesMainCity = live.city === selectedCity || live.seller?.city === selectedCity;
        const matchesDelivery =
          live.delivery_cities?.includes('all_morocco') ||
          live.delivery_cities?.includes(selectedCity);
        if (!matchesMainCity && !matchesDelivery) return false;
      }
      if (q) {
        const haystack = [
          live.title,
          live.description || '',
          live.seller?.shop_name || '',
          live.city || '',
          live.seller?.city || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [lives, searchQuery, selectedCategory, selectedCity, selectedPlatform]);

  const liveNow = useMemo(
    () => filteredLives.filter((l) => l.status === 'live'),
    [filteredLives]
  );

  const upcomingLives = useMemo(
    () =>
      filteredLives
        .filter((l) => l.status === 'scheduled')
        .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime()),
    [filteredLives]
  );

  const endedLives = useMemo(
    () =>
      filteredLives
        .filter((l) => l.status === 'ended')
        .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime())
        .slice(0, 9),
    [filteredLives]
  );

  const hasFilters = Boolean(searchQuery || selectedCategory || selectedCity || selectedPlatform);
  const ForwardIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  const quickTabs: { key: QuickTab; label: string; count: number }[] = [
    { key: 'live', label: t.home.quickTabLive, count: liveNow.length },
    { key: 'upcoming', label: t.home.quickTabUpcoming, count: upcomingLives.length },
    { key: 'replays', label: t.home.quickTabReplays, count: endedLives.length },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Whatnot aux couleurs cèdre & obsidienne SOUKLIVE */}
      <section className="rounded-3xl bg-gradient-to-br from-[#111315] via-[#142024] to-[#0E3F3B] p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
        <div className="max-w-2xl space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-amber-300">
            <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.home.heroKicker}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight text-balance">
            {t.home.heroTitle}
          </h1>

          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
            {t.home.heroSubtitle}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenLives}
              className="min-h-[48px] inline-flex items-center gap-2 rounded-full bg-teal-600 px-6 py-3 text-sm font-bold text-white hover:bg-teal-700 transition-colors"
            >
              <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.home.heroActionLives}</span>
              <ForwardIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={seller ? onOpenSellerStudio : onOpenBecomeSeller}
              className="min-h-[48px] inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white hover:bg-white/20 transition-colors"
            >
              <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{seller ? t.home.heroActionSellerStudio : t.home.heroActionBecomeSeller}</span>
            </button>
          </div>
        </div>

        <div className="hidden sm:flex h-28 w-28 md:h-36 md:w-36 shrink-0 rounded-3xl bg-white p-2 shadow-lg overflow-hidden items-center justify-center">
          <img
            src="/assets/aistudio/souklive-logo_48f23bfe_48f23bfe.jpeg"
            alt={t.app.name}
            className="h-full w-full object-contain"
          />
        </div>
      </section>

      {/* Filtres rapides : En direct / À venir / Replays */}
      <div className="grid grid-cols-3 gap-1.5 rounded-full bg-slate-200/80 p-1">
        {quickTabs.map((item) => {
          const active = quickTab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setQuickTab(item.key)}
              className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full px-2.5 py-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                active ? 'bg-[#111315] text-white' : 'text-slate-700 hover:text-[#111315]'
              }`}
            >
              <span className="truncate">{item.label}</span>
              <span
                className={`tabular-nums text-[11px] ${
                  active ? 'text-teal-300' : 'text-slate-500'
                }`}
              >
                ({item.count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Barre de recherche & filtres sobres */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="relative flex items-center">
          <Search
            className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.home.searchPlaceholder}
            className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-slate-50/70 ps-10 pe-4 text-sm text-[#111315] placeholder:text-slate-400 focus:bg-white focus:border-teal-700 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            aria-label={t.home.filterAllCategories}
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="min-h-[44px] rounded-2xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#111315] focus:border-teal-700 focus:outline-none"
          >
            <option value="">{t.home.filterAllCategories}</option>
            {CATEGORY_KEYS.map((key) => (
              <option key={key} value={key}>
                {t.categories[key]}
              </option>
            ))}
          </select>

          <select
            aria-label={t.home.filterAllCities}
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="min-h-[44px] rounded-2xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#111315] focus:border-teal-700 focus:outline-none"
          >
            <option value="">{t.home.filterAllCities}</option>
            {CITY_KEYS.map((key) => (
              <option key={key} value={key}>
                {t.cities[key]}
              </option>
            ))}
          </select>

          <select
            aria-label={t.home.filterAllPlatforms}
            value={selectedPlatform}
            onChange={(e) => setSelectedPlatform(e.target.value)}
            className="min-h-[44px] rounded-2xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#111315] focus:border-teal-700 focus:outline-none"
          >
            <option value="">{t.home.filterAllPlatforms}</option>
            {PLATFORMS.map((plat) => (
              <option key={plat} value={plat}>
                {t.platforms[plat]}
              </option>
            ))}
          </select>
        </div>

        {hasFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('');
                setSelectedCity('');
                setSelectedPlatform('');
              }}
              className="min-h-[40px] rounded-full px-3.5 text-xs font-bold text-teal-800 hover:bg-teal-50"
            >
              {t.home.resetFilters}
            </button>
          </div>
        )}
      </section>

      {errorMsg && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">{t.app.loading}</div>
      ) : filteredLives.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          {t.home.emptyFeed}
        </div>
      ) : quickTab === 'live' ? (
        <div className="space-y-6">
          {liveNow.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-xl font-extrabold tracking-tight text-[#111315] flex items-center gap-2">
                <Radio className="h-5 w-5 text-rose-600" aria-hidden="true" />
                <span>{t.home.sectionLiveNow}</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {liveNow.map((live) => (
                  <LiveCard
                    key={live.id}
                    live={live}
                    productsCount={productCounts[live.id] || 0}
                    onOpenLive={onOpenLiveDetail}
                    onOpenShop={onOpenShopDetail}
                  />
                ))}
              </div>
            </section>
          ) : (
            /* Prévention du syndrome de la salle vide : redirection vers les prochains créneaux + bouton .ics */
            <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="h-11 w-11 shrink-0 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center">
                    <CalendarClock className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <h2 className="text-lg font-extrabold text-[#111315]">
                      {t.home.emptyLiveNowTitle}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-xl">
                      {t.home.emptyLiveNowSubtitle}
                    </p>
                  </div>
                </div>

                {upcomingLives.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setQuickTab('upcoming')}
                    className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800 transition-colors whitespace-nowrap"
                  >
                    <span>{t.home.emptyLiveNowCta}</span>
                    <ForwardIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {upcomingLives.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <h3 className="text-sm font-extrabold text-[#111315]">
                    {t.home.sectionUpcoming}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {upcomingLives.slice(0, 3).map((live) => (
                      <LiveCard
                        key={live.id}
                        live={live}
                        productsCount={productCounts[live.id] || 0}
                        showReminderButton
                        onOpenLive={onOpenLiveDetail}
                        onOpenShop={onOpenShopDetail}
                      />
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      ) : quickTab === 'upcoming' ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold tracking-tight text-[#111315]">
              {t.home.sectionUpcoming}
            </h2>
            <button
              type="button"
              onClick={onOpenLives}
              className="min-h-[40px] inline-flex items-center gap-1 text-xs font-bold text-teal-800 hover:underline"
            >
              <span>{t.home.heroActionLives}</span>
              <ForwardIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {upcomingLives.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
              {t.home.emptySectionUpcoming}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {upcomingLives.map((live) => (
                <LiveCard
                  key={live.id}
                  live={live}
                  productsCount={productCounts[live.id] || 0}
                  showReminderButton
                  onOpenLive={onOpenLiveDetail}
                  onOpenShop={onOpenShopDetail}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold tracking-tight text-[#111315]">
            {t.home.sectionReplays}
          </h2>
          {endedLives.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
              {t.home.emptySectionReplays}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {endedLives.map((live) => (
                <LiveCard
                  key={live.id}
                  live={live}
                  productsCount={productCounts[live.id] || 0}
                  onOpenLive={onOpenLiveDetail}
                  onOpenShop={onOpenShopDetail}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Rappel promesse SOUKLIVE : Direct + WhatsApp + COD */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 flex items-start gap-3">
          <span className="h-10 w-10 shrink-0 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
            <Video className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-[#111315]">{t.home.featureDirectTitle}</h3>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              {t.home.featureDirectDesc}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 flex items-start gap-3">
          <span className="h-10 w-10 shrink-0 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-[#111315]">{t.home.featureWhatsappTitle}</h3>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              {t.home.featureWhatsappDesc}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 flex items-start gap-3">
          <span className="h-10 w-10 shrink-0 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Banknote className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-[#111315]">{t.home.featureCodTitle}</h3>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              {t.home.featureCodDesc}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
