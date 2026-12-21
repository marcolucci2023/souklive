import { useCallback, useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Search, Star, Store, UserCheck, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import { CATEGORY_KEYS, CITY_KEYS } from '../lib/validation';
import type { Seller } from '../types/database';

interface ShopsDirectoryScreenProps {
  onOpenShopDetail: (sellerId: string) => void;
  onManageMyShop: () => void;
  onRequireAuth: () => void;
}

export function ShopsDirectoryScreen({
  onOpenShopDetail,
  onManageMyShop,
  onRequireAuth,
}: ShopsDirectoryScreenProps) {
  const { t } = useI18n();
  const { user, profile, seller } = useAuth();

  const [shops, setShops] = useState<Seller[]>([]);
  const [followedIds, setFollowedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyFollowId, setBusyFollowId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');

  const fetchShops = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);

    const { data, error } = await supabase
      .from('sellers')
      .select('*')
      .eq('verified', true)
      .eq('is_suspended', false)
      .order('followers_count', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      setErrorMsg(error.message);
      setLoading(false);
      return;
    }

    setShops((data as Seller[]) || []);

    if (user) {
      const { data: followRows } = await supabase
        .from('follows')
        .select('seller_id')
        .eq('buyer_id', user.id);
      setFollowedIds(new Set(((followRows as { seller_id: string }[]) || []).map((f) => f.seller_id)));
    } else {
      setFollowedIds(new Set());
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchShops();
  }, [fetchShops]);

  const handleToggleFollow = async (shopId: string) => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (profile?.is_blocked || !supabase) return;

    setBusyFollowId(shopId);
    const isFollowing = followedIds.has(shopId);

    try {
      if (isFollowing) {
        const { error } = await supabase
          .from('follows')
          .delete()
          .eq('buyer_id', user.id)
          .eq('seller_id', shopId);
        if (!error) {
          setFollowedIds((prev) => {
            const next = new Set(prev);
            next.delete(shopId);
            return next;
          });
          setShops((prev) =>
            prev.map((s) =>
              s.id === shopId ? { ...s, followers_count: Math.max(0, s.followers_count - 1) } : s
            )
          );
        }
      } else {
        const { error } = await supabase.from('follows').insert({
          buyer_id: user.id,
          seller_id: shopId,
        });
        if (!error) {
          setFollowedIds((prev) => {
            const next = new Set(prev);
            next.add(shopId);
            return next;
          });
          setShops((prev) =>
            prev.map((s) =>
              s.id === shopId ? { ...s, followers_count: s.followers_count + 1 } : s
            )
          );
        }
      }
    } finally {
      setBusyFollowId(null);
    }
  };

  const filteredShops = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shops.filter((shop) => {
      if (selectedCity && shop.city !== selectedCity) return false;
      if (selectedCategory && !shop.categories.includes(selectedCategory)) return false;
      if (q) {
        const haystack = [shop.shop_name, shop.description || '', shop.city]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [shops, searchQuery, selectedCity, selectedCategory]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111315]">
            {t.shopsPublic.title}
          </h1>
          <p className="text-sm text-slate-600">{t.shopsPublic.subtitle}</p>
        </div>

        {seller && (
          <button
            type="button"
            onClick={onManageMyShop}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[#111315] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 whitespace-nowrap transition-colors"
          >
            <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.shopsPublic.manageMyShop}</span>
          </button>
        )}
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
            placeholder={t.shopsPublic.searchPlaceholder}
            className="w-full min-h-[44px] rounded-2xl border border-slate-300 bg-slate-50/70 ps-10 pe-4 text-sm text-[#111315] placeholder:text-slate-400 focus:bg-white focus:border-teal-700 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">{t.app.loading}</div>
      ) : filteredShops.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          {t.shopsPublic.emptyShops}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredShops.map((shop) => {
            const isFollowing = followedIds.has(shop.id);
            const cityLabel = t.cities[shop.city as keyof typeof t.cities] || shop.city;
            const catLabels = shop.categories
              .slice(0, 3)
              .map((c) => t.categories[c as keyof typeof t.categories] || c)
              .join(' · ');

            return (
              <article
                key={shop.id}
                className="rounded-3xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenShopDetail(shop.id)}
                      className="flex items-center gap-3 text-start min-w-0 flex-1"
                    >
                      <span className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 flex items-center justify-center">
                        {shop.logo_url ? (
                          <img
                            src={shop.logo_url}
                            alt={shop.shop_name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Store className="h-6 w-6 text-slate-400" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h2 className="text-base font-extrabold text-[#111315] truncate">
                            {shop.shop_name}
                          </h2>
                          {shop.verified && (
                            <BadgeCheck className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                          )}
                        </div>
                        <p className="text-xs text-slate-600">{cityLabel}</p>
                      </div>
                    </button>
                  </div>

                  {shop.description && (
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {shop.description}
                    </p>
                  )}

                  {catLabels && (
                    <p className="text-xs font-medium text-slate-700 truncate">{catLabels}</p>
                  )}
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span className="tabular-nums font-semibold">
                      {shop.followers_count} {t.shopsPublic.followersLabel}
                    </span>

                    <span className="inline-flex items-center gap-1 font-semibold text-[#111315] tabular-nums">
                      <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" aria-hidden="true" />
                      {shop.reviews_count > 0 ? (
                        <span>
                          {Number(shop.rating_avg).toFixed(1)} ({shop.reviews_count}{' '}
                          {t.shopsPublic.reviewsLabel})
                        </span>
                      ) : (
                        <span className="text-slate-500">{t.shopsPublic.noRatingYet}</span>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenShopDetail(shop.id)}
                      className="min-h-[44px] flex-1 rounded-full bg-slate-100 px-4 py-2 text-xs font-bold text-[#111315] hover:bg-slate-200 transition-colors"
                    >
                      {t.home.openShop}
                    </button>

                    <button
                      type="button"
                      disabled={busyFollowId === shop.id || Boolean(profile?.is_blocked)}
                      onClick={() => handleToggleFollow(shop.id)}
                      className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                        isFollowing
                          ? 'border border-teal-700 bg-teal-50 text-teal-900'
                          : 'bg-[#111315] text-white hover:bg-slate-800'
                      }`}
                    >
                      {isFollowing ? (
                        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isFollowing ? t.shopsPublic.followingButton : t.shopsPublic.followButton}
                      </span>
                    </button>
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
