import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarClock, LayoutDashboard, Search } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import { CATEGORY_KEYS, CITY_KEYS } from '../lib/validation';
import type { LivePlatform, LiveWithSeller } from '../types/database';
import { LiveCard } from './LiveCard';

interface LivesDirectoryScreenProps {
  onOpenLiveDetail: (liveId: string) => void;
  onOpenShopDetail: (sellerId: string) => void;
  onOpenSellerStudio: () => void;
}

type StatusFilter = 'all' | 'live' | 'scheduled' | 'ended';
const PLATFORMS: LivePlatform[] = ['facebook', 'instagram', 'tiktok', 'youtube'];

export function LivesDirectoryScreen({
  onOpenLiveDetail,
  onOpenShopDetail,
  onOpenSellerStudio,
}: LivesDirectoryScreenProps) {
  const { t, dir } = useI18n();
  const { seller } = useAuth();

  const [lives, setLives] = useState<LiveWithSeller[]>([]);
  const [productCounts, setProductCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState('');

  const fetchLives = useCallback(async () => {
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
      .order('scheduled_at', { ascending: false })
      .limit(100);

    if (error) {
      setErrorMsg(error.message);
      setLoading(false);
      return;
    }

    type JoinedLive = LiveWithSeller & {
      seller?: (LiveWithSeller['seller'] & { is_suspended?: boolean }) | null;
    };

    const rows = ((data as JoinedLive[]) || []).filter(
      (row) => row.seller?.verified && !row.seller?.is_suspended
    );
    setLives(rows);

    if (rows.length > 0) {
      const { data: prodRows } = await supabase
        .from('products')
        .select('live_id')
        .in(
          'live_id',
          rows.map((r) => r.id)
        )
        .neq('status', 'hidden');

      const counts: Record<string, number> = {};
      for (const p of (prodRows as { live_id: string }[]) || []) {
        counts[p.live_id] = (counts[p.live_id] || 0) + 1;
      }
      setProductCounts(counts);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    fetchLives();
  }, [fetchLives]);

  const baseFilteredLives = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lives.filter((live) => {
      if (selectedCategory && live.category !== selectedCategory) return false;
      if (selectedPlatform && live.platform !== selectedPlatform) return false;
      if (selectedCity) {
        const matchesMain = live.city === selectedCity || live.seller?.city === selectedCity;
        const matchesDelivery =
          live.delivery_cities?.includes('all_morocco') ||
          live.delivery_cities?.includes(selectedCity);
        if (!matchesMain && !matchesDelivery) return false;
      }
      if (q) {
        const haystack = [live.title, live.description || '', live.seller?.shop_name || '']
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [lives, selectedCategory, selectedCity, selectedPlatform, searchQuery]);

  const filteredLives = useMemo(() => {
    if (statusFilter === 'all') return baseFilteredLives;
    return baseFilteredLives.filter((live) => live.status === statusFilter);
  }, [baseFilteredLives, statusFilter]);

  const upcomingFallback = useMemo(
    () =>
      baseFilteredLives
        .filter((l) => l.status === 'scheduled')
        .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
        .slice(0, 3),
    [baseFilteredLives]
  );

  const statusTabs: { key: StatusFilter; label: string }[] = [
    { key: 'all', label: t.livesPublic.tabAll },
    { key: 'live', label: t.livesPublic.tabLive },
    { key: 'scheduled', label: t.livesPublic.tabUpcoming },
    { key: 'ended', label: t.livesPublic.tabEnded },
  ];

  const ForwardIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111315]">
            {t.livesPublic.title}
          </h1>
          <p className="text-sm text-slate-600">{t.livesPublic.subtitle}</p>
        </div>

        {seller && (
          <button
            type="button"
            onClick={onOpenSellerStudio}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[#111315] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 whitespace-nowrap transition-colors"
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.livesPublic.openSellerStudio}</span>
          </button>
        )}
      </div>

      {/* Onglets statut */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-3xl sm:rounded-full bg-slate-200/80 p-1">
        {statusTabs.map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`min-h-[44px] rounded-full px-2.5 py-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap truncate ${
                active ? 'bg-[#111315] text-white' : 'text-slate-700 hover:text-[#111315]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Recherche + filtres */}
      <div className="rounded-3xl border border-slate-200 bg-white p-4 space-y-3">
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
            className="w-full min-h-[44px] rounded-2xl border border-slate-300 bg-slate-50/70 ps-10 pe-4 text-sm text-[#111315] placeholder:text-slate-400 focus:bg-white focus:border-teal-700 focus:outline-none"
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
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">{t.app.loading}</div>
      ) : filteredLives.length === 0 ? (
        statusFilter === 'live' ? (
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

              {upcomingFallback.length > 0 && (
                <button
                  type="button"
                  onClick={() => setStatusFilter('scheduled')}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800 transition-colors whitespace-nowrap"
                >
                  <span>{t.home.emptyLiveNowCta}</span>
                  <ForwardIcon className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {upcomingFallback.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <h3 className="text-sm font-extrabold text-[#111315]">
                  {t.home.sectionUpcoming}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {upcomingFallback.map((live) => (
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
        ) : (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            {t.home.emptyFeed}
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredLives.map((live) => (
            <LiveCard
              key={live.id}
              live={live}
              productsCount={productCounts[live.id] || 0}
              showReminderButton={live.status === 'scheduled'}
              onOpenLive={onOpenLiveDetail}
              onOpenShop={onOpenShopDetail}
            />
          ))}
        </div>
      )}
    </div>
  );
}
