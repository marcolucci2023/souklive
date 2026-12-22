import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bell,
  BellRing,
  CalendarPlus,
  ExternalLink,
  Flag,
  Heart,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Radio,
  Store,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import { isValidHttpUrl } from '../lib/validation';
import { buildWhatsAppUrl, downloadLiveCalendarIcs, trackClick, trackLiveView } from '../lib/whatsapp';
import type { LiveWithSeller, Product } from '../types/database';
import { ReportModal } from './ReportModal';

interface LiveDetailScreenProps {
  liveId: string;
  onBack: () => void;
  onOpenShop: (sellerId: string) => void;
  onRequireAuth: () => void;
}

const REMINDER_MINUTES = [5, 15, 30, 60] as const;

export function LiveDetailScreen({
  liveId,
  onBack,
  onOpenShop,
  onRequireAuth,
}: LiveDetailScreenProps) {
  const { t, dir, locale } = useI18n();
  const { user, profile } = useAuth();

  const [live, setLive] = useState<LiveWithSeller | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [coverError, setCoverError] = useState(false);

  const [isInterested, setIsInterested] = useState(false);
  const [hasReminder, setHasReminder] = useState(false);
  const [remindMinutes, setRemindMinutes] = useState<5 | 15 | 30 | 60>(15);
  const [busyAction, setBusyAction] = useState(false);
  const [authNotice, setAuthNotice] = useState(false);
  const [showReport, setShowReport] = useState(false);

  const fetchDetail = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setErrorMsg(null);

    const [{ data: liveData, error: liveErr }, { data: prodData, error: prodErr }] =
      await Promise.all([
        supabase
          .from('lives')
          .select(
            '*, seller:sellers(id, shop_name, slug, city, logo_url, whatsapp_number, verified)'
          )
          .eq('id', liveId)
          .maybeSingle(),
        supabase
          .from('products')
          .select('*')
          .eq('live_id', liveId)
          .neq('status', 'hidden')
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true }),
      ]);

    if (liveErr) {
      setErrorMsg(liveErr.message);
      setLoading(false);
      return;
    }
    if (prodErr) {
      setErrorMsg(prodErr.message);
      setLoading(false);
      return;
    }

    const loadedLive = (liveData as LiveWithSeller | null) ?? null;
    setLive(loadedLive);
    setProducts((prodData as Product[]) || []);

    if (loadedLive && loadedLive.status !== 'draft' && !loadedLive.is_hidden) {
      trackLiveView(loadedLive.id);
    }

    if (user && liveData) {
      const [{ data: interestRow }, { data: reminderRow }] = await Promise.all([
        supabase
          .from('interests')
          .select('id')
          .eq('live_id', liveId)
          .eq('buyer_id', user.id)
          .maybeSingle(),
        supabase
          .from('reminders')
          .select('id, remind_before_minutes')
          .eq('live_id', liveId)
          .eq('buyer_id', user.id)
          .maybeSingle(),
      ]);

      setIsInterested(Boolean(interestRow));
      setHasReminder(Boolean(reminderRow));
      if (reminderRow && typeof reminderRow.remind_before_minutes === 'number') {
        setRemindMinutes(reminderRow.remind_before_minutes as 5 | 15 | 30 | 60);
      }
    }

    setLoading(false);
  }, [liveId, user]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleToggleInterest = async () => {
    if (!user) {
      setAuthNotice(true);
      return;
    }
    if (profile?.is_blocked || !supabase || !live) return;

    setBusyAction(true);
    setAuthNotice(false);
    try {
      if (isInterested) {
        const { error } = await supabase
          .from('interests')
          .delete()
          .eq('live_id', live.id)
          .eq('buyer_id', user.id);
        if (!error) {
          setIsInterested(false);
          setLive((prev) =>
            prev
              ? { ...prev, interests_count: Math.max(0, prev.interests_count - 1) }
              : prev
          );
        }
      } else {
        const { error } = await supabase.from('interests').insert({
          buyer_id: user.id,
          live_id: live.id,
        });
        if (!error) {
          setIsInterested(true);
          setLive((prev) =>
            prev ? { ...prev, interests_count: prev.interests_count + 1 } : prev
          );
        }
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleToggleReminder = async () => {
    if (!user) {
      setAuthNotice(true);
      return;
    }
    if (profile?.is_blocked || !supabase || !live) return;

    setBusyAction(true);
    setAuthNotice(false);
    try {
      if (hasReminder) {
        const { error } = await supabase
          .from('reminders')
          .delete()
          .eq('live_id', live.id)
          .eq('buyer_id', user.id);
        if (!error) setHasReminder(false);
      } else {
        const { error } = await supabase.from('reminders').insert({
          buyer_id: user.id,
          live_id: live.id,
          remind_before_minutes: remindMinutes,
          channel: 'in_app',
        });
        if (!error) setHasReminder(true);
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleChangeReminderMinutes = async (minutes: 5 | 15 | 30 | 60) => {
    setRemindMinutes(minutes);
    if (!user || !hasReminder || profile?.is_blocked || !supabase || !live) return;
    await supabase
      .from('reminders')
      .update({ remind_before_minutes: minutes })
      .eq('live_id', live.id)
      .eq('buyer_id', user.id);
  };

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">{t.app.loading}</div>;
  }

  if (errorMsg || !live) {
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
          {errorMsg || t.home.emptyFeed}
        </div>
      </div>
    );
  }

  const shopName = live.seller?.shop_name || t.app.name;
  const orderPhone = live.whatsapp_order_phone || live.seller?.whatsapp_number || '';
  const hasValidExternalUrl = isValidHttpUrl(live.external_url);
  const categoryLabel = t.categories[live.category as keyof typeof t.categories] || live.category;
  const deliveryLabels = (live.delivery_cities || [])
    .map((key) => t.cities[key as keyof typeof t.cities] || key)
    .join(', ');

  const formattedDate = (() => {
    try {
      return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-MA' : 'fr-MA', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(live.scheduled_at));
    } catch {
      return live.scheduled_at;
    }
  })();

  const generalWaUrl = buildWhatsAppUrl(
    orderPhone,
    t.livesPublic.whatsappGeneralMessage
      .replace('{shop}', shopName)
      .replace('{live}', live.title)
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Barre retour + signalement */}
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
          onClick={() => setShowReport(true)}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:text-rose-700 hover:border-rose-200"
        >
          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.livesPublic.reportLive}</span>
        </button>
      </div>

      {/* Fiche principale du live */}
      <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
        <div className="relative aspect-video w-full bg-slate-900">
          {live.thumbnail_url && !coverError ? (
            <img
              src={live.thumbnail_url}
              alt={live.title}
              referrerPolicy="no-referrer"
              onError={() => setCoverError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#111315] to-[#0E3F3B] text-teal-300">
              <Radio className="h-12 w-12" aria-hidden="true" />
            </div>
          )}

          {live.status === 'live' && (
            <span className="absolute top-4 start-4 inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-xs font-extrabold text-white">
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.statuses.live.live}</span>
            </span>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
              <span className="font-bold text-teal-800">{t.platforms[live.platform]}</span>
              <span aria-hidden="true">·</span>
              <span>{categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {t.livesPublic.scheduledLabel} {formattedDate}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111315]">
              {live.title}
            </h1>

            {live.description && (
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {live.description}
              </p>
            )}

            {deliveryLabels && (
              <p className="text-xs text-slate-600">
                <span className="font-bold text-[#111315]">{t.livesPublic.deliveryLabel}:</span>{' '}
                {deliveryLabels}
              </p>
            )}
          </div>

          {/* Boutique organisatrice */}
          {live.seller && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <button
                type="button"
                onClick={() => onOpenShop(live.seller!.id)}
                className="flex items-center gap-3 text-start min-w-0"
              >
                <span className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-slate-200 bg-white flex items-center justify-center">
                  {live.seller.logo_url ? (
                    <img
                      src={live.seller.logo_url}
                      alt={live.seller.shop_name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Store className="h-5 w-5 text-slate-500" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-extrabold text-[#111315] truncate">
                      {live.seller.shop_name}
                    </span>
                    {live.seller.verified && (
                      <BadgeCheck className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                    )}
                  </div>
                  <span className="text-xs text-slate-600">
                    {t.cities[live.seller.city as keyof typeof t.cities] || live.seller.city}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenShop(live.seller!.id)}
                className="min-h-[40px] rounded-full border border-slate-300 bg-white px-4 py-1.5 text-xs font-bold text-[#111315] hover:bg-slate-100 whitespace-nowrap"
              >
                {t.home.openShop}
              </button>
            </div>
          )}

          {/* Actions principales : Rejoindre le live + WhatsApp + Intéressé + Rappel */}
          <div className="flex flex-wrap items-center gap-3">
            {hasValidExternalUrl && (
              <a
                href={live.external_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackClick(live.seller_id, live.id, null, 'live_link_click')}
                className={`min-h-[48px] flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white transition-colors whitespace-nowrap ${
                  live.status === 'live'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-teal-700 hover:bg-teal-800'
                }`}
              >
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {t.livesPublic.joinExternalLive.replace('{platform}', t.platforms[live.platform])}
                </span>
              </a>
            )}

            {generalWaUrl && (
              <a
                href={generalWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackClick(live.seller_id, live.id, null, 'whatsapp_click')}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-emerald-700 px-5 py-3 text-sm font-bold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.livesPublic.orderWhatsapp}</span>
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-slate-100">
            <button
              type="button"
              disabled={busyAction || Boolean(profile?.is_blocked)}
              onClick={handleToggleInterest}
              className={`min-h-[44px] inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                isInterested
                  ? 'border-teal-700 bg-teal-50 text-teal-900'
                  : 'border-slate-300 bg-white text-[#111315] hover:bg-slate-50'
              }`}
            >
              <Heart
                className={`h-4 w-4 ${isInterested ? 'fill-teal-700 text-teal-700' : ''}`}
                aria-hidden="true"
              />
              <span>
                {isInterested ? t.livesPublic.interestedActive : t.livesPublic.interestedButton}
              </span>
              <span className="tabular-nums">({live.interests_count})</span>
            </button>

            <button
              type="button"
              disabled={busyAction || Boolean(profile?.is_blocked)}
              onClick={handleToggleReminder}
              className={`min-h-[44px] inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                hasReminder
                  ? 'border-amber-600 bg-amber-50 text-amber-950'
                  : 'border-slate-300 bg-white text-[#111315] hover:bg-slate-50'
              }`}
            >
              {busyAction ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : hasReminder ? (
                <BellRing className="h-4 w-4 text-amber-700" aria-hidden="true" />
              ) : (
                <Bell className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{hasReminder ? t.livesPublic.remindActive : t.livesPublic.remindButton}</span>
            </button>

            <select
              aria-label={t.livesPublic.remindBeforeLabel}
              value={remindMinutes}
              onChange={(e) =>
                handleChangeReminderMinutes(Number(e.target.value) as 5 | 15 | 30 | 60)
              }
              className="min-h-[44px] rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-[#111315] focus:border-teal-700 focus:outline-none"
            >
              {REMINDER_MINUTES.map((min) => (
                <option key={min} value={min}>
                  {t.livesPublic.remindMinutes.replace('{min}', String(min))}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => downloadLiveCalendarIcs(live, shopName)}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#111315] hover:bg-slate-50 whitespace-nowrap"
            >
              <CalendarPlus className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <span>{t.livesPublic.addToCalendar}</span>
            </button>
          </div>

          {authNotice && !user && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium text-amber-950">{t.livesPublic.loginToInteract}</p>
              <button
                type="button"
                onClick={onRequireAuth}
                className="min-h-[40px] rounded-full bg-[#111315] px-4 py-1.5 text-xs font-bold text-white hover:bg-slate-800 whitespace-nowrap"
              >
                {t.auth.tabSignIn}
              </button>
            </div>
          )}
        </div>
      </article>

      {/* Produits présentés dans ce live */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold tracking-tight text-[#111315]">
          {t.livesPublic.productsSectionTitle} ({products.length})
        </h2>

        {products.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
            {t.livesPublic.noProducts}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {products.map((product) => {
              const isSold = product.status === 'sold_out';
              const sizePart = product.size ? ` · ${product.size}` : '';
              const waMessage = t.livesPublic.whatsappProductMessage
                .replace('{shop}', shopName)
                .replace('{product}', product.name)
                .replace('{price}', String(product.price_mad))
                .replace('{size}', sizePart)
                .replace('{live}', live.title);
              const productWaUrl = buildWhatsAppUrl(orderPhone, waMessage);

              return (
                <div
                  key={product.id}
                  className="rounded-3xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 flex items-center justify-center">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="h-6 w-6 text-slate-400" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <h3
                        className={`text-base font-extrabold line-clamp-2 ${
                          isSold ? 'line-through text-slate-400' : 'text-[#111315]'
                        }`}
                      >
                        {product.name}
                      </h3>

                      <p className="text-base font-extrabold text-teal-800 tabular-nums">
                        {product.price_mad} {t.app.currency}
                      </p>

                      <p className="text-xs text-slate-600">
                        {product.size && (
                          <>
                            <span>{product.size}</span>
                            <span aria-hidden="true"> · </span>
                          </>
                        )}
                        <span className="tabular-nums">
                          {t.products.stockLabel}: {product.quantity}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span
                          className={
                            isSold ? 'font-bold text-rose-700' : 'font-semibold text-teal-800'
                          }
                        >
                          {t.statuses.product[product.status]}
                        </span>
                      </p>
                    </div>
                  </div>

                  {!isSold && productWaUrl && (
                    <a
                      href={productWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackClick(live.seller_id, live.id, product.id, 'whatsapp_click')
                      }
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 transition-colors"
                    >
                      <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t.livesPublic.orderWhatsapp}</span>
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {showReport && (
        <ReportModal
          targetType="live"
          targetId={live.id}
          targetLabel={live.title}
          onClose={() => setShowReport(false)}
          onRequireAuth={onRequireAuth}
        />
      )}
    </div>
  );
}
