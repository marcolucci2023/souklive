import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { RotateCcw, Search } from 'lucide-react';
import { CATEGORIES, CITIES, PLATFORMS } from '../config';
import { useDataService } from '../context/DataContext';
import { useLanguage } from '../context/LanguageContext';
import type { Category, City, DateFilter, LiveEvent, Platform, Shop, StatusTab } from '../types';
import { LiveCard } from '../components/LiveCard';

export function LivesPage() {
  const { service, revision } = useDataService();
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCat = searchParams.get('categorie') as Category | null;
  const validInitialCat: Category | 'all' =
    initialCat && CATEGORIES.includes(initialCat) ? initialCat : 'all';

  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<Category | 'all'>(validInitialCat);
  const [city, setCity] = useState<City | 'all'>('all');
  const [platform, setPlatform] = useState<Platform | 'all'>('all');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');

  const [lives, setLives] = useState<LiveEvent[]>([]);
  const [shopsMap, setShopsMap] = useState<Map<string, Shop>>(new Map());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      service.getLives({
        query,
        statusTab,
        category,
        city,
        platform,
        dateFilter,
      }),
      service.getShops(),
    ]).then(([fetchedLives, fetchedShops]) => {
      if (!active) return;
      setLives(fetchedLives);
      setShopsMap(new Map(fetchedShops.map((s) => [s.id, s])));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [service, revision, query, statusTab, category, city, platform, dateFilter]);

  const hasActiveFilters =
    statusTab !== 'all' ||
    query.trim() !== '' ||
    category !== 'all' ||
    city !== 'all' ||
    platform !== 'all' ||
    dateFilter !== 'all';

  const handleReset = () => {
    setStatusTab('all');
    setQuery('');
    setCategory('all');
    setCity('all');
    setPlatform('all');
    setDateFilter('all');
    if (searchParams.has('categorie')) {
      setSearchParams({});
    }
  };

  const resultsLabel =
    lives.length === 1
      ? t.programme.resultsCountSingular
      : t.programme.resultsCountPlural.replace('{count}', String(lives.length));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2 border-b border-border-hairline pb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-ink">{t.programme.title}</h1>
        <p className="text-sm sm:text-base text-ink-muted max-w-2xl">{t.programme.subtitle}</p>
      </div>

      {/* Filters Panel */}
      <section
        aria-label={t.programme.title}
        className="bg-surface border border-border-hairline rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {(['all', 'live', 'scheduled', 'ended'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusTab(tab)}
              className={`min-h-[44px] px-4 py-2 text-xs sm:text-sm font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                statusTab === tab
                  ? tab === 'live'
                    ? 'bg-live-red text-white border-live-red'
                    : 'bg-ink text-canvas border-ink'
                  : 'bg-canvas text-ink-muted border-border-hairline hover:text-ink'
              }`}
            >
              {t.home.tabs[tab]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-4">
            <label htmlFor="programme-search" className="block text-xs font-medium text-ink-muted mb-1.5">
              {t.programme.searchLabel}
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="programme-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.programme.searchPlaceholder}
                className="w-full min-h-[44px] ps-9 pe-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink placeholder:text-ink-muted/65 focus:border-ink/40 focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="programme-category" className="block text-xs font-medium text-ink-muted mb-1.5">
              {t.programme.categoryLabel}
            </label>
            <select
              id="programme-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as Category | 'all')}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
            >
              <option value="all">{t.programme.allOption}</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t.categories[c]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="programme-city" className="block text-xs font-medium text-ink-muted mb-1.5">
              {t.programme.cityLabel}
            </label>
            <select
              id="programme-city"
              value={city}
              onChange={(e) => setCity(e.target.value as City | 'all')}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
            >
              <option value="all">{t.programme.allOption}</option>
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {t.cities[c]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="programme-platform" className="block text-xs font-medium text-ink-muted mb-1.5">
              {t.programme.platformLabel}
            </label>
            <select
              id="programme-platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as Platform | 'all')}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
            >
              <option value="all">{t.programme.allPlatforms}</option>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {t.platforms[p]}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="programme-date" className="block text-xs font-medium text-ink-muted mb-1.5">
              {t.programme.dateLabel}
            </label>
            <select
              id="programme-date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as DateFilter)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
            >
              <option value="all">{t.programme.dateAll}</option>
              <option value="today">{t.programme.dateToday}</option>
              <option value="tomorrow">{t.programme.dateTomorrow}</option>
              <option value="week">{t.programme.dateWeek}</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border-hairline">
          <p className="text-sm font-medium text-ink-muted tabular-nums">{resultsLabel}</p>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 text-sm font-medium text-ink bg-surface-elevated border border-border-hairline hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.programme.resetFilters}</span>
            </button>
          )}
        </div>
      </section>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-96 rounded-xl bg-surface border border-border-hairline animate-pulse"
            />
          ))}
        </div>
      ) : lives.length === 0 ? (
        <div className="bg-surface border border-border-hairline rounded-xl p-12 text-center space-y-4">
          <h2 className="text-xl font-bold text-ink">{t.programme.emptyTitle}</h2>
          <p className="text-sm text-ink-muted max-w-md mx-auto">{t.programme.emptyDesc}</p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 rounded-md transition-colors"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.programme.resetFilters}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {lives.map((live) => (
            <LiveCard key={live.id} live={live} shop={shopsMap.get(live.shopId)} />
          ))}
        </div>
      )}
    </div>
  );
}
