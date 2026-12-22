import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  ExternalLink,
  Flag,
  Loader2,
  MessageCircle,
  Send,
  Star,
  Store,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import { isValidHttpUrl } from '../lib/validation';
import { buildWhatsAppUrl, trackClick } from '../lib/whatsapp';
import type {
  LiveWithSeller,
  PublicProfile,
  ReportTargetType,
  ReviewWithAuthor,
  Seller,
} from '../types/database';
import { LiveCard } from './LiveCard';
import { ReportModal } from './ReportModal';

interface ShopDetailScreenProps {
  shopId: string;
  onBack: () => void;
  onOpenLiveDetail: (liveId: string) => void;
  onRequireAuth: () => void;
}

export function ShopDetailScreen({
  shopId,
  onBack,
  onOpenLiveDetail,
  onRequireAuth,
}: ShopDetailScreenProps) {
  const { t, dir, locale } = useI18n();
  const { user, profile, seller: mySeller } = useAuth();

  const [shop, setShop] = useState<Seller | null>(null);
  const [lives, setLives] = useState<LiveWithSeller[]>([]);
  const [reviews, setReviews] = useState<ReviewWithAuthor[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<'lives' | 'reviews'>('lives');
  const [busyFollow, setBusyFollow] = useState(false);

  // Formulaire nouvel avis acheteur
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [orderedConfirmed, setOrderedConfirmed] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);

  // Réponse vendeur sur un avis
  const [replyingReviewId, setReplyingReviewId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [savingReply, setSavingReply] = useState(false);

  // Signalement
  const [reportTarget, setReportTarget] = useState<{
    type: ReportTargetType;
    id: string;
    label?: string;
  } | null>(null);

  const fetchShopData = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setErrorMsg(null);

    const [{ data: shopData, error: shopErr }, { data: livesData }, { data: reviewsData }] =
      await Promise.all([
        supabase.from('sellers').select('*').eq('id', shopId).maybeSingle(),
        supabase
          .from('lives')
          .select('*')
          .eq('seller_id', shopId)
          .in('status', ['live', 'scheduled', 'ended'])
          .eq('is_hidden', false)
          .order('scheduled_at', { ascending: false })
          .limit(30),
        supabase
          .from('reviews')
          .select('*')
          .eq('seller_id', shopId)
          .eq('is_hidden', false)
          .order('created_at', { ascending: false })
          .limit(50),
      ]);

    if (shopErr) {
      setErrorMsg(shopErr.message);
      setLoading(false);
      return;
    }

    const loadedShop = (shopData as Seller | null) ?? null;
    setShop(loadedShop);

    const loadedLives = ((livesData as LiveWithSeller[]) || []).map((l) => ({
      ...l,
      seller: loadedShop
        ? {
            id: loadedShop.id,
            shop_name: loadedShop.shop_name,
            slug: loadedShop.slug,
            city: loadedShop.city,
            logo_url: loadedShop.logo_url,
            whatsapp_number: loadedShop.whatsapp_number,
            verified: loadedShop.verified,
          }
        : null,
    }));
    setLives(loadedLives);

    const rawReviews = (reviewsData as ReviewWithAuthor[]) || [];
    if (rawReviews.length > 0) {
      const buyerIds = Array.from(new Set(rawReviews.map((r) => r.buyer_id)));
      const { data: authorsData } = await supabase
        .from('public_profiles')
        .select('id, display_name, created_at')
        .in('id', buyerIds);

      const authorMap = new Map<string, PublicProfile>();
      for (const a of (authorsData as PublicProfile[]) || []) {
        authorMap.set(a.id, a);
      }

      setReviews(
        rawReviews.map((r) => ({
          ...r,
          author: authorMap.get(r.buyer_id) || null,
        }))
      );
    } else {
      setReviews([]);
    }

    if (user && loadedShop) {
      const { data: followRow } = await supabase
        .from('follows')
        .select('id')
        .eq('buyer_id', user.id)
        .eq('seller_id', loadedShop.id)
        .maybeSingle();
      setIsFollowing(Boolean(followRow));
    } else {
      setIsFollowing(false);
    }

    setLoading(false);
  }, [shopId, user]);

  useEffect(() => {
    fetchShopData();
  }, [fetchShopData]);

  const handleToggleFollow = async () => {
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!shop || profile?.is_blocked || !supabase) return;

    setBusyFollow(true);
    try {
      if (isFollowing) {
        const { error } = await supabase
          .from('follows')
          .delete()
          .eq('buyer_id', user.id)
          .eq('seller_id', shop.id);
        if (!error) {
          setIsFollowing(false);
          setShop((prev) =>
            prev ? { ...prev, followers_count: Math.max(0, prev.followers_count - 1) } : prev
          );
        }
      } else {
        const { error } = await supabase.from('follows').insert({
          buyer_id: user.id,
          seller_id: shop.id,
        });
        if (!error) {
          setIsFollowing(true);
          setShop((prev) =>
            prev ? { ...prev, followers_count: prev.followers_count + 1 } : prev
          );
        }
      }
    } finally {
      setBusyFollow(false);
    }
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    if (!shop || !supabase || profile?.is_blocked) return;

    setReviewError(null);
    setReviewSuccess(null);

    if (!orderedConfirmed) {
      setReviewError(t.reviews.orderedConfirmRequired);
      return;
    }

    setSubmittingReview(true);
    try {
      const { error } = await supabase.from('reviews').insert({
        buyer_id: user.id,
        seller_id: shop.id,
        rating,
        comment: comment.trim() || null,
        ordered_confirmed: true,
      });

      if (error) {
        const msgLower = error.message.toLowerCase();
        if (msgLower.includes('30 jours') || msgLower.includes('30 days')) {
          setReviewError(t.reviews.cooldownNotice);
        } else {
          setReviewError(error.message);
        }
        return;
      }

      setComment('');
      setOrderedConfirmed(false);
      setRating(5);
      setReviewSuccess(t.reviews.savedNotice);
      await fetchShopData();
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSaveReply = async (reviewId: string) => {
    if (!supabase || !shop || mySeller?.id !== shop.id || profile?.is_blocked) return;
    setSavingReply(true);
    try {
      const trimmed = replyDraft.trim();
      const { error } = await supabase
        .from('reviews')
        .update({
          seller_reply: trimmed || null,
          seller_replied_at: trimmed ? new Date().toISOString() : null,
        })
        .eq('id', reviewId)
        .eq('seller_id', shop.id);

      if (!error) {
        setReplyingReviewId(null);
        setReplyDraft('');
        await fetchShopData();
      }
    } finally {
      setSavingReply(false);
    }
  };

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">{t.app.loading}</div>;
  }

  if (errorMsg || !shop) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 text-sm font-bold text-[#111315]"
        >
          <BackIcon className="h-4 w-4" aria-hidden="true" />
          <span>{t.app.back}</span>
        </button>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {errorMsg || t.shopsPublic.emptyShops}
        </div>
      </div>
    );
  }

  const isOwnShop = mySeller?.id === shop.id;
  const cityLabel = t.cities[shop.city as keyof typeof t.cities] || shop.city;
  const categoryLabels = shop.categories
    .map((c) => t.categories[c as keyof typeof t.categories] || c)
    .join(' · ');

  const shopWaUrl = buildWhatsAppUrl(
    shop.whatsapp_number,
    t.livesPublic.whatsappGeneralMessage.replace('{shop}', shop.shop_name).replace('{live}', shop.shop_name)
  );

  const socialEntries = (
    [
      ['facebook', shop.social_links?.facebook],
      ['instagram', shop.social_links?.instagram],
      ['tiktok', shop.social_links?.tiktok],
      ['youtube', shop.social_links?.youtube],
    ] as const
  ).filter(([, url]) => Boolean(url && isValidHttpUrl(url)));

  const hasRecentReview = Boolean(
    user &&
      reviews.some(
        (r) =>
          r.buyer_id === user.id &&
          Date.now() - new Date(r.created_at).getTime() < 30 * 24 * 60 * 60 * 1000
      )
  );

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-MA' : 'fr-MA', {
        dateStyle: 'medium',
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-[#111315] hover:bg-slate-50"
        >
          <BackIcon className="h-4 w-4" aria-hidden="true" />
          <span>{t.app.back}</span>
        </button>

        <button
          type="button"
          onClick={() => setReportTarget({ type: 'seller', id: shop.id, label: shop.shop_name })}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:text-rose-700 hover:border-rose-200"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.shopsPublic.reportShop}</span>
        </button>
      </div>

      {/* En-tête boutique */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <span className="h-20 w-20 shrink-0 overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 flex items-center justify-center">
              {shop.logo_url ? (
                <img
                  src={shop.logo_url}
                  alt={shop.shop_name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <Store className="h-8 w-8 text-slate-400" aria-hidden="true" />
              )}
            </span>

            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold tracking-tight text-[#111315] truncate">
                  {shop.shop_name}
                </h1>
                {shop.verified && (
                  <BadgeCheck className="h-5 w-5 shrink-0 text-teal-700" aria-hidden="true" />
                )}
              </div>

              <p className="text-xs text-slate-600">
                <span>{cityLabel}</span>
                {categoryLabels && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span>{categoryLabels}</span>
                  </>
                )}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-semibold text-[#111315]">
                <span className="tabular-nums">
                  {shop.followers_count} {t.shopsPublic.followersLabel}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 tabular-nums">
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
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            {!isOwnShop && (
              <button
                type="button"
                disabled={busyFollow || Boolean(profile?.is_blocked)}
                onClick={handleToggleFollow}
                className={`min-h-[44px] flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition-colors whitespace-nowrap ${
                  isFollowing
                    ? 'border border-teal-700 bg-teal-50 text-teal-900'
                    : 'bg-[#111315] text-white hover:bg-slate-800'
                }`}
              >
                {isFollowing ? (
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {isFollowing ? t.shopsPublic.followingButton : t.shopsPublic.followButton}
                </span>
              </button>
            )}

            {shopWaUrl && (
              <a
                href={shopWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackClick(shop.id, null, null, 'whatsapp_click')}
                className="min-h-[44px] flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-full bg-emerald-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>{t.shopsPublic.contactWhatsapp}</span>
              </a>
            )}
          </div>
        </div>

        {shop.description && (
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {shop.description}
          </p>
        )}

        {socialEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
            <span className="text-xs font-bold text-slate-500 me-1">
              {t.shopsPublic.socialsLabel}:
            </span>
            {socialEntries.map(([plat, url]) => (
              <a
                key={plat}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-[#111315] hover:bg-slate-100"
              >
                <span>{t.platforms[plat]}</span>
                <ExternalLink className="h-3 w-3 text-slate-500" aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
      </section>

      {/* Onglets Lives | Avis */}
      <div className="grid grid-cols-2 gap-1 rounded-full bg-slate-200/80 p-1">
        <button
          type="button"
          onClick={() => setTab('lives')}
          className={`min-h-[44px] rounded-full px-3 py-2 text-sm font-bold transition-colors whitespace-nowrap ${
            tab === 'lives' ? 'bg-[#111315] text-white' : 'text-slate-700 hover:text-[#111315]'
          }`}
        >
          {t.shopsPublic.tabLives} ({lives.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('reviews')}
          className={`min-h-[44px] rounded-full px-3 py-2 text-sm font-bold transition-colors whitespace-nowrap ${
            tab === 'reviews' ? 'bg-[#111315] text-white' : 'text-slate-700 hover:text-[#111315]'
          }`}
        >
          {t.shopsPublic.tabReviews} ({reviews.length})
        </button>
      </div>

      {tab === 'lives' ? (
        lives.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
            {t.shopsPublic.noShopLives}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {lives.map((live) => (
              <LiveCard
                key={live.id}
                live={live}
                onOpenLive={onOpenLiveDetail}
                onOpenShop={() => {}}
              />
            ))}
          </div>
        )
      ) : (
        <div className="space-y-5">
          {/* Formulaire avis acheteur (interdit au propriétaire de la boutique, bloqué, ou cooldown 30j) */}
          {!isOwnShop && (
            <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="space-y-1">
                <h2 className="text-base font-extrabold text-[#111315]">
                  {t.reviews.leaveTitle}
                </h2>
                <p className="text-xs text-slate-600">{t.reviews.cooldownNotice}</p>
                <p className="text-xs text-slate-500">{t.reviews.declaredPurchaseNote}</p>
              </div>

              {!user ? (
                <button
                  type="button"
                  onClick={onRequireAuth}
                  className="min-h-[44px] rounded-full bg-[#111315] px-5 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  {t.auth.tabSignIn}
                </button>
              ) : hasRecentReview ? (
                <div className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs font-medium text-teal-900">
                  {t.reviews.cooldownNotice}
                </div>
              ) : (
                <form onSubmit={handleSubmitReview} className="space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <span className="block text-sm font-bold text-[#111315]">
                      {t.reviews.ratingLabel}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setRating(value)}
                          aria-label={`${value} / 5`}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 hover:bg-amber-50"
                        >
                          <Star
                            className={`h-5 w-5 ${
                              value <= rating
                                ? 'text-amber-500 fill-amber-500'
                                : 'text-slate-300'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-bold text-[#111315]">
                      {t.reviews.commentLabel}
                    </span>
                    <textarea
                      rows={3}
                      maxLength={800}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder={t.reviews.commentPlaceholder}
                      className="w-full rounded-2xl border border-slate-300 bg-white p-3.5 text-sm text-[#111315] focus:border-teal-700 focus:outline-none"
                    />
                  </label>

                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={orderedConfirmed}
                      onChange={(e) => setOrderedConfirmed(e.target.checked)}
                      className="mt-0.5 h-5 w-5 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                    />
                    <span className="text-xs font-bold text-[#111315] leading-relaxed">
                      {t.reviews.orderedConfirmLabel}
                    </span>
                  </label>

                  {reviewError && (
                    <div
                      role="alert"
                      className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                    >
                      {reviewError}
                    </div>
                  )}

                  {reviewSuccess && (
                    <div className="rounded-2xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs font-medium text-teal-900">
                      {reviewSuccess}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submittingReview || Boolean(profile?.is_blocked)}
                    className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-teal-700 px-6 py-2.5 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    {submittingReview && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>{t.reviews.submitButton}</span>
                  </button>
                </form>
              )}
            </section>
          )}

          {/* Liste des avis */}
          {reviews.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
              {t.reviews.empty}
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-[#111315]">
                          {rev.author?.display_name || t.auth.roleBadgeBuyer}
                        </span>
                        {rev.ordered_confirmed && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="text-xs font-semibold text-teal-800">
                              {t.reviews.declaredPurchaseBadge}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-xs text-slate-500 tabular-nums">
                          {formatDate(rev.created_at)}
                        </span>
                      </div>

                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-3.5 w-3.5 ${
                              star <= rev.rating
                                ? 'text-amber-500 fill-amber-500'
                                : 'text-slate-200'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setReportTarget({
                          type: 'review',
                          id: rev.id,
                          label: rev.author?.display_name || undefined,
                        })
                      }
                      className="min-h-[36px] inline-flex items-center gap-1 rounded-full px-3 text-xs font-semibold text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                    >
                      <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.reviews.reportReview}</span>
                    </button>
                  </div>

                  {rev.comment && (
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {rev.comment}
                    </p>
                  )}

                  {rev.seller_reply && (
                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-1">
                      <p className="text-xs font-extrabold text-teal-800">
                        {t.reviews.replyLabel}
                      </p>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                        {rev.seller_reply}
                      </p>
                    </div>
                  )}

                  {/* Réponse vendeur */}
                  {isOwnShop && !profile?.is_blocked && (
                    <div className="pt-1">
                      {replyingReviewId === rev.id ? (
                        <div className="space-y-2">
                          <textarea
                            rows={2}
                            maxLength={500}
                            value={replyDraft}
                            onChange={(e) => setReplyDraft(e.target.value)}
                            placeholder={t.reviews.replyPlaceholder}
                            className="w-full rounded-2xl border border-slate-300 bg-white p-3 text-xs text-[#111315] focus:border-teal-700 focus:outline-none"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setReplyingReviewId(null);
                                setReplyDraft('');
                              }}
                              className="min-h-[40px] rounded-full border border-slate-300 px-4 text-xs font-bold text-[#111315]"
                            >
                              {t.app.cancel}
                            </button>
                            <button
                              type="button"
                              disabled={savingReply}
                              onClick={() => handleSaveReply(rev.id)}
                              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-4 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                            >
                              <Send className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t.reviews.saveReplyButton}</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setReplyingReviewId(rev.id);
                            setReplyDraft(rev.seller_reply || '');
                          }}
                          className="min-h-[40px] rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-[#111315] hover:bg-slate-50"
                        >
                          {rev.seller_reply ? t.reviews.editReplyButton : t.reviews.replyButton}
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {reportTarget && (
        <ReportModal
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          targetLabel={reportTarget.label}
          onClose={() => setReportTarget(null)}
          onRequireAuth={onRequireAuth}
        />
      )}
    </div>
  );
}
