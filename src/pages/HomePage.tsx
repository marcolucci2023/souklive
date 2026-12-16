import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Play, Plus, RotateCcw, Search, Store } from 'lucide-react';
import { CATEGORIES, CITIES, PLATFORMS } from '../config';
import { useAuth } from '../context/AuthContext';
import { useDataService } from '../context/DataContext';
import { useLanguage } from '../context/LanguageContext';
import type { Category, City, LiveEvent, Platform, Shop, StatusTab } from '../types';
import { loadVerifiedPublicFeed } from '../utils/publicFeed';
import { LiveCard } from '../components/LiveCard';

export function HomePage() {
  const { service, revision } = useDataService();
  const { isAdmin } = useAuth();
  const { t } = useLanguage();

  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [query, setQuery] = useState('');
  const [city, setCity] = useState<City | 'all'>('all');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [platform, setPlatform] = useState<Platform | 'all'>('all');

  const [allLives, setAllLives] = useState<LiveEvent[]>([]);
  const [filteredLives, setFilteredLives] = useState<LiveEvent[]>([]);
  const [shopsMap, setShopsMap] = useState<Map<string, Shop>>(new Map());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadVerifiedPublicFeed(service, {
      query,
      statusTab,
      city,
      category,
      platform,
    }).then(({ allVerifiedLives, filteredLives: nextFiltered, shopsMap: nextShops }) => {
      if (!active) return;
      setAllLives(allVerifiedLives);
      setFilteredLives(nextFiltered);
      setShopsMap(nextShops);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [service, revision, query, statusTab, city, category, platform]);

  const counts = {
    all: allLives.length,
    live: allLives.filter((l) => l.status === 'live').length,
    scheduled: allLives.filter((l) => l.status === 'scheduled').length,
    ended: allLives.filter((l) => l.status === 'ended').length,
  };

  const hasActiveFilters =
    statusTab !== 'all' ||
    query.trim() !== '' ||
    city !== 'all' ||
    category !== 'all' ||
    platform !== 'all';

  const handleReset = () => {
    setStatusTab('all');
    setQuery('');
    setCity('all');
    setCategory('all');
    setPlatform('all');
  };

  const resultsLabel =
    filteredLives.length === 1
      ? t.home.resultsCountSingular
      : t.home.resultsCountPlural.replace('{count}', String(filteredLives.length));

  return (
    <div>
      {/* Compact Sober Intro Band */}
      <section className="border-b border-border-hairline bg-surface/60">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-ink-muted">
              {t.home.eyebrow}
            </p>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-ink leading-tight">
              {t.home.heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
              {t.home.heroSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-end">
            {isAdmin && (
              <Link
                to="/admin/lives"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-live-red hover:bg-live-red-hover rounded-md transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.admin.quickCreateLive}</span>
              </Link>
            )}
            <Link
              to="/boutiques"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 rounded-md transition-colors whitespace-nowrap"
            >
              <Store className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.nav.shops}</span>
            </Link>
            <a
              href="#fonctionnement"
              className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 text-sm font-medium text-ink-muted hover:text-ink bg-surface border border-border-hairline rounded-md transition-colors whitespace-nowrap"
            >
              {t.home.heroSecondaryCta}
            </a>
          </div>
        </div>
      </section>

      {/* Main Discovery Feed: Status Tabs + Filters + Cards */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Status Tabs */}
        <div
          role="tablist"
          aria-label={t.home.heroPrimaryCta}
          className="flex items-center gap-2 overflow-x-auto pb-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={statusTab === 'all'}
            onClick={() => setStatusTab('all')}
            className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              statusTab === 'all'
                ? 'bg-ink text-canvas border-ink'
                : 'bg-surface text-ink-muted border-border-hairline hover:text-ink'
            }`}
          >
            <span>{t.home.tabs.all}</span>
            <span className="text-xs opacity-75 tabular-nums">{counts.all}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={statusTab === 'live'}
            onClick={() => setStatusTab('live')}
            className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              statusTab === 'live'
                ? 'bg-live-red text-white border-live-red'
                : 'bg-surface text-ink-muted border-border-hairline hover:text-ink'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                statusTab === 'live' ? 'bg-white live-dot-pulse' : 'bg-live-red live-dot-pulse'
              }`}
              aria-hidden="true"
            />
            <span>{t.home.tabs.live}</span>
            <span className="text-xs opacity-85 tabular-nums">{counts.live}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={statusTab === 'scheduled'}
            onClick={() => setStatusTab('scheduled')}
            className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              statusTab === 'scheduled'
                ? 'bg-surface-elevated text-accent-amber border-accent-amber/40'
                : 'bg-surface text-ink-muted border-border-hairline hover:text-ink'
            }`}
          >
            <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.home.tabs.scheduled}</span>
            <span className="text-xs opacity-75 tabular-nums">{counts.scheduled}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={statusTab === 'ended'}
            onClick={() => setStatusTab('ended')}
            className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              statusTab === 'ended'
                ? 'bg-surface-elevated text-ink border-white/25'
                : 'bg-surface text-ink-muted border-border-hairline hover:text-ink'
            }`}
          >
            <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.home.tabs.ended}</span>
            <span className="text-xs opacity-75 tabular-nums">{counts.ended}</span>
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div className="bg-surface border border-border-hairline rounded-xl p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5">
              <label htmlFor="home-search" className="block text-xs font-medium text-ink-muted mb-1.5">
                {t.home.searchLabel}
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="home-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.home.searchPlaceholder}
                  className="w-full min-h-[44px] ps-9 pe-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink placeholder:text-ink-muted/65 focus:border-ink/40 focus:outline-none"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="home-city" className="block text-xs font-medium text-ink-muted mb-1.5">
                {t.home.cityLabel}
              </label>
              <select
                id="home-city"
                value={city}
                onChange={(e) => setCity(e.target.value as City | 'all')}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              >
                <option value="all">{t.home.allCities}</option>
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {t.cities[c]}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="home-category" className="block text-xs font-medium text-ink-muted mb-1.5">
                {t.home.categoryLabel}
              </label>
              <select
                id="home-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Category | 'all')}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              >
                <option value="all">{t.home.allCategories}</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t.categories[c]}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="home-platform" className="block text-xs font-medium text-ink-muted mb-1.5">
                {t.home.platformLabel}
              </label>
              <select
                id="home-platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value as Platform | 'all')}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              >
                <option value="all">{t.home.allPlatforms}</option>
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {t.platforms[p]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border-hairline">
            <p className="text-xs sm:text-sm font-medium text-ink-muted tabular-nums">
              {resultsLabel}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 text-xs sm:text-sm font-medium text-ink bg-surface-elevated border border-border-hairline hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.home.resetFilters}</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-96 rounded-xl bg-surface border border-border-hairline animate-pulse"
              />
            ))}
          </div>
        ) : filteredLives.length === 0 ? (
          <div className="bg-surface border border-border-hairline rounded-xl p-12 text-center space-y-4">
            <h2 className="text-lg font-semibold text-ink">{t.home.emptyTitle}</h2>
            <p className="text-sm text-ink-muted max-w-md mx-auto">{t.home.emptyDesc}</p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 rounded-md transition-colors"
              >
                <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.home.resetFilters}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredLives.map((live) => (
              <LiveCard key={live.id} live={live} shop={shopsMap.get(live.shopId)} />
            ))}
          </div>
        )}
      </section>

      {/* Transparent 3-step explanation */}
      <section
        id="fonctionnement"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-10 border-t border-border-hairline"
      >
        <h2 className="text-xl font-bold text-ink mb-6">{t.home.howItWorksTitle}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-surface border border-border-hairline rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-semibold text-ink">{t.home.step1Title}</h3>
            <p className="text-sm text-ink-muted leading-relaxed">{t.home.step1Desc}</p>
          </div>
          <div className="bg-surface border border-border-hairline rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-semibold text-ink">{t.home.step2Title}</h3>
            <p className="text-sm text-ink-muted leading-relaxed">{t.home.step2Desc}</p>
          </div>
          <div className="bg-surface border border-border-hairline rounded-xl p-5 space-y-2">
            <h3 className="text-sm font-semibold text-ink">{t.home.step3Title}</h3>
            <p className="text-sm text-ink-muted leading-relaxed">{t.home.step3Desc}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
