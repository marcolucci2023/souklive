import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  Image as ImageIcon,
  Loader2,
  Package,
  PlusCircle,
  Radio,
  RotateCcw,
  Square,
  Store,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import type { Live, Product } from '../types/database';

interface SellerDashboardProps {
  onCreateLive: () => void;
  onEditLive: (live: Live) => void;
  onManageProducts: (live: Live) => void;
  onEditShop: () => void;
}

type LiveFilter = 'upcoming' | 'live' | 'past';
type DashboardTab = 'lives' | 'products';

export function SellerDashboard({
  onCreateLive,
  onEditLive,
  onManageProducts,
  onEditShop,
}: SellerDashboardProps) {
  const { t, locale } = useI18n();
  const { profile, seller } = useAuth();

  const [activeTab, setActiveTab] = useState<DashboardTab>('lives');
  const [liveFilter, setLiveFilter] = useState<LiveFilter>('upcoming');

  const [lives, setLives] = useState<Live[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteLiveId, setConfirmDeleteLiveId] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  const fetchSellerItems = useCallback(async () => {
    if (!supabase || !seller) return;
    setLoading(true);
    setErrorMsg(null);

    const [{ data: livesData, error: livesErr }, { data: productsData, error: prodErr }] =
      await Promise.all([
        supabase
          .from('lives')
          .select('*')
          .eq('seller_id', seller.id)
          .order('scheduled_at', { ascending: false }),
        supabase
          .from('products')
          .select('*')
          .eq('seller_id', seller.id)
          .order('created_at', { ascending: false }),
      ]);

    if (livesErr) {
      setErrorMsg(livesErr.message);
    } else if (prodErr) {
      setErrorMsg(prodErr.message);
    } else {
      setLives((livesData as Live[]) || []);
      setProducts((productsData as Product[]) || []);
    }
    setLoading(false);
  }, [seller]);

  useEffect(() => {
    fetchSellerItems();
  }, [fetchSellerItems]);

  const productCountByLive = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of products) {
      map[p.live_id] = (map[p.live_id] || 0) + 1;
    }
    return map;
  }, [products]);

  const liveById = useMemo(() => {
    const map: Record<string, Live> = {};
    for (const l of lives) {
      map[l.id] = l;
    }
    return map;
  }, [lives]);

  const filteredLives = useMemo(() => {
    return lives.filter((l) => {
      if (liveFilter === 'upcoming') return l.status === 'draft' || l.status === 'scheduled';
      if (liveFilter === 'live') return l.status === 'live';
      return l.status === 'ended';
    });
  }, [lives, liveFilter]);

  const stats = useMemo(() => {
    const interests = lives.reduce((acc, l) => acc + (l.interests_count || 0), 0);
    const liveViews = lives.reduce((acc, l) => acc + (l.live_views_count || 0), 0);
    const liveClicks = lives.reduce((acc, l) => acc + (l.clicks_count || 0), 0);
    const whatsappClicks = seller?.whatsapp_clicks_count || 0;
    const soldProducts = products.filter((p) => p.status === 'sold_out').length;
    const conversionRate =
      liveClicks > 0 ? `${((whatsappClicks / liveClicks) * 100).toFixed(1)}%` : '0%';

    return {
      followers: seller?.followers_count || 0,
      interests,
      liveViews,
      liveClicks,
      whatsappClicks,
      conversionRate,
      soldProducts,
      reviewsCount: seller?.reviews_count || 0,
      ratingAvg: Number(seller?.rating_avg || 0).toFixed(1),
    };
  }, [lives, products, seller]);

  if (!seller) return null;

  const isVerified = seller.verified && !seller.is_suspended;
  const isBlocked = Boolean(profile?.is_blocked);

  const handleCopySummary = async () => {
    const summaryText = t.dashboard.summaryTemplate
      .replace('{shop}', seller.shop_name)
      .replace('{liveClicks}', String(stats.liveClicks))
      .replace('{waClicks}', String(stats.whatsappClicks))
      .replace('{rate}', stats.conversionRate)
      .replace('{sold}', String(stats.soldProducts))
      .replace('{followers}', String(stats.followers));

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(summaryText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = summaryText;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand('copy');
        document.body.removeChild(textarea);
        if (!copied) throw new Error('copy_failed');
      }
      setCopyStatus('copied');
      window.setTimeout(() => setCopyStatus('idle'), 2500);
    } catch {
      setCopyStatus('error');
      window.setTimeout(() => setCopyStatus('idle'), 3000);
    }
  };

  const handleGoLive = async (live: Live) => {
    if (!supabase || !isVerified || isBlocked) return;
    setBusyId(live.id);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('lives')
      .update({
        status: 'live',
        started_at: live.started_at || new Date().toISOString(),
      })
      .eq('id', live.id)
      .eq('seller_id', seller.id)
      .select('*')
      .single();

    if (error) {
      setErrorMsg(error.message);
    } else if (data) {
      setLives((prev) => prev.map((item) => (item.id === live.id ? (data as Live) : item)));
      setLiveFilter('live');
    }
    setBusyId(null);
  };

  const handleEndLive = async (live: Live) => {
    if (!supabase || isBlocked) return;
    setBusyId(live.id);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('lives')
      .update({
        status: 'ended',
        ended_at: new Date().toISOString(),
      })
      .eq('id', live.id)
      .eq('seller_id', seller.id)
      .select('*')
      .single();

    if (error) {
      setErrorMsg(error.message);
    } else if (data) {
      setLives((prev) => prev.map((item) => (item.id === live.id ? (data as Live) : item)));
      setLiveFilter('past');
    }
    setBusyId(null);
  };

  const handleDeleteLive = async (liveId: string) => {
    if (!supabase || isBlocked) return;
    setBusyId(liveId);
    setErrorMsg(null);
    const { error } = await supabase
      .from('lives')
      .delete()
      .eq('id', liveId)
      .eq('seller_id', seller.id);

    if (error) {
      setErrorMsg(error.message);
    } else {
      setLives((prev) => prev.filter((item) => item.id !== liveId));
      setProducts((prev) => prev.filter((p) => p.live_id !== liveId));
      setConfirmDeleteLiveId(null);
    }
    setBusyId(null);
  };

  const handleToggleProductSold = async (product: Product) => {
    if (!supabase || isBlocked) return;
    setBusyId(product.id);
    setErrorMsg(null);
    const nextStatus = product.status === 'sold_out' ? 'available' : 'sold_out';
    const { error } = await supabase
      .from('products')
      .update({ status: nextStatus })
      .eq('id', product.id)
      .eq('seller_id', seller.id);

    if (error) {
      setErrorMsg(error.message);
    } else {
      setProducts((prev) =>
        prev.map((item) => (item.id === product.id ? { ...item, status: nextStatus } : item))
      );
    }
    setBusyId(null);
  };

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-MA' : 'fr-MA', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.dashboard.title}
          </h1>
          <p className="text-sm text-slate-600">{seller.shop_name}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onEditShop}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-[#111315] hover:bg-slate-100 whitespace-nowrap transition-colors"
          >
            <Store className="h-4 w-4" aria-hidden="true" />
            <span>{t.dashboard.editShopButton}</span>
          </button>

          <button
            type="button"
            onClick={onCreateLive}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-teal-700 px-5 py-2 text-sm font-bold text-white hover:bg-teal-800 whitespace-nowrap transition-colors"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            <span>{t.dashboard.newLiveButton}</span>
          </button>
        </div>
      </div>

      {!seller.verified && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950">
          {t.dashboard.unverifiedBanner}
        </div>
      )}

      {/* Statistiques en nombres uniquement (sans graphiques) */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
            {t.dashboard.statsTitle}
          </h2>

          <button
            type="button"
            onClick={handleCopySummary}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            {copyStatus === 'copied' ? (
              <Check className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {copyStatus === 'copied'
                ? t.dashboard.copySummarySuccess
                : copyStatus === 'error'
                  ? t.dashboard.copySummaryError
                  : t.dashboard.copySummaryButton}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: t.dashboard.statFollowers, value: stats.followers },
            { label: t.dashboard.statLiveViews, value: stats.liveViews },
            { label: t.dashboard.statInterests, value: stats.interests },
            { label: t.dashboard.statLiveClicks, value: stats.liveClicks },
            { label: t.dashboard.statWhatsappClicks, value: stats.whatsappClicks },
            { label: t.dashboard.statConversionRate, value: stats.conversionRate },
            { label: t.dashboard.statSoldProducts, value: stats.soldProducts },
            {
              label: t.dashboard.statReviews.replace('{avg}', stats.ratingAvg),
              value: stats.reviewsCount,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-1"
            >
              <p className="text-xl sm:text-2xl font-extrabold text-[#111315] tabular-nums">
                {item.value}
              </p>
              <p className="text-[11px] font-semibold text-slate-600 truncate">{item.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Onglets principaux : Mes lives | Mes produits */}
      <div className="grid grid-cols-2 gap-1 rounded-full bg-slate-200/80 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('lives')}
          className={`min-h-[44px] rounded-full px-3 py-2 text-sm font-bold transition-colors whitespace-nowrap ${
            activeTab === 'lives'
              ? 'bg-[#111315] text-white'
              : 'text-slate-700 hover:text-[#111315]'
          }`}
        >
          {t.dashboard.tabLives} ({lives.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`min-h-[44px] rounded-full px-3 py-2 text-sm font-bold transition-colors whitespace-nowrap ${
            activeTab === 'products'
              ? 'bg-[#111315] text-white'
              : 'text-slate-700 hover:text-[#111315]'
          }`}
        >
          {t.dashboard.tabProducts} ({products.length})
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">{t.app.loading}</div>
      ) : activeTab === 'lives' ? (
        <div className="space-y-4">
          {/* Sous-filtres À venir / En cours / Passés */}
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-white p-1">
            {(['upcoming', 'live', 'past'] as LiveFilter[]).map((filterKey) => {
              const label =
                filterKey === 'upcoming'
                  ? t.dashboard.filterUpcoming
                  : filterKey === 'live'
                    ? t.dashboard.filterLive
                    : t.dashboard.filterPast;
              const selected = liveFilter === filterKey;
              return (
                <button
                  key={filterKey}
                  type="button"
                  onClick={() => setLiveFilter(filterKey)}
                  className={`min-h-[44px] rounded-lg px-2 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {filteredLives.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
              {t.dashboard.emptyLives}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLives.map((live) => {
                const count = productCountByLive[live.id] || 0;
                const isBusy = busyId === live.id;
                const categoryLabel =
                  t.categories[live.category as keyof typeof t.categories] || live.category;

                return (
                  <article
                    key={live.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center">
                        {live.thumbnail_url ? (
                          <img
                            src={live.thumbnail_url}
                            alt={live.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Radio className="h-5 w-5 text-slate-400" aria-hidden="true" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <h2 className="text-base font-bold text-slate-900 truncate">
                          {live.title}
                        </h2>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                          <span
                            className={`font-bold ${
                              live.status === 'live'
                                ? 'text-red-700'
                                : live.status === 'scheduled'
                                  ? 'text-teal-800'
                                  : 'text-slate-700'
                            }`}
                          >
                            {t.statuses.live[live.status]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{t.platforms[live.platform]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{categoryLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {count} {t.dashboard.productsCountLabel}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {formatDate(live.scheduled_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {isVerified && (live.status === 'draft' || live.status === 'scheduled') && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleGoLive(live)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>{t.dashboard.goLiveButton}</span>
                        </button>
                      )}

                      {live.status === 'live' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleEndLive(live)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                        >
                          <Square className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.dashboard.endLiveButton}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onManageProducts(live)}
                        className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-teal-700 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100 whitespace-nowrap"
                      >
                        <Package className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.dashboard.manageProductsButton}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onEditLive(live)}
                        aria-label={t.app.edit}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-4 w-4" aria-hidden="true" />
                      </button>

                      {confirmDeleteLiveId === live.id ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteLive(live.id)}
                          className="min-h-[44px] rounded-xl bg-red-700 px-3 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
                        >
                          {t.app.confirmDelete}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteLiveId(live.id)}
                          aria-label={t.app.delete}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-red-700 hover:border-red-200"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          {t.dashboard.emptyProducts}
        </div>
      ) : (
        <div className="space-y-3">
          {products.map((product) => {
            const parentLive = liveById[product.live_id];
            const isSold = product.status === 'sold_out';
            const isBusy = busyId === product.id;

            return (
              <div
                key={product.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-4 w-4 text-slate-400" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-bold truncate ${
                        isSold ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {product.name}
                    </p>
                    <p className="text-xs text-slate-600 truncate">
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {product.price_mad} {t.app.currency}
                      </span>
                      {parentLive && (
                        <>
                          {' '}
                          · <span>{parentLive.title}</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleToggleProductSold(product)}
                  className={`min-h-[44px] inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    isSold
                      ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {isBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : isSold ? (
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {isSold ? t.products.markAvailableButton : t.products.markSoldButton}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
