import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Loader2, Package } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import {
  CATEGORY_KEYS,
  DELIVERY_CITY_KEYS,
  isAllowedLiveUrl,
  isValidHttpUrl,
  normalizeMoroccanPhone,
} from '../lib/validation';
import type { Live, LivePlatform, LiveStatus } from '../types/database';
import { ImageUploadField } from './ImageUploadField';

interface LiveFormScreenProps {
  initialLive: Live | null;
  onBack: () => void;
  onSaved: (live: Live) => void;
  onOpenProducts: (live: Live) => void;
}

function toDatetimeLocalValue(iso: string | null | undefined): string {
  const date = iso ? new Date(iso) : new Date(Date.now() + 3600 * 1000);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

const PLATFORMS: LivePlatform[] = ['facebook', 'instagram', 'tiktok', 'youtube'];
const STATUSES: LiveStatus[] = ['draft', 'scheduled', 'live', 'ended'];

export function LiveFormScreen({
  initialLive,
  onBack,
  onSaved,
  onOpenProducts,
}: LiveFormScreenProps) {
  const { t, dir } = useI18n();
  const { user, profile, seller } = useAuth();

  const [title, setTitle] = useState(initialLive?.title || '');
  const [category, setCategory] = useState(
    initialLive?.category || seller?.categories?.[0] || CATEGORY_KEYS[0]
  );
  const [scheduledAtLocal, setScheduledAtLocal] = useState(
    toDatetimeLocalValue(initialLive?.scheduled_at)
  );
  const [platform, setPlatform] = useState<LivePlatform>(initialLive?.platform || 'instagram');
  const [externalUrl, setExternalUrl] = useState(initialLive?.external_url || '');
  const [thumbnailUrl, setThumbnailUrl] = useState(initialLive?.thumbnail_url || '');
  const [description, setDescription] = useState(initialLive?.description || '');
  const [deliveryCities, setDeliveryCities] = useState<string[]>(
    initialLive?.delivery_cities?.length ? initialLive.delivery_cities : ['all_morocco']
  );
  const [whatsappOrderPhone, setWhatsappOrderPhone] = useState(
    initialLive?.whatsapp_order_phone || seller?.whatsapp_number || ''
  );
  const [status, setStatus] = useState<LiveStatus>(
    seller?.verified ? initialLive?.status || 'scheduled' : 'draft'
  );

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedLive, setSavedLive] = useState<Live | null>(initialLive);

  if (!user || !seller) return null;

  const isVerified = seller.verified && !seller.is_suspended;

  const toggleDeliveryCity = (key: string) => {
    setDeliveryCities((prev) => {
      if (key === 'all_morocco') {
        return prev.includes('all_morocco') ? [] : ['all_morocco'];
      }
      const withoutAll = prev.filter((item) => item !== 'all_morocco');
      if (withoutAll.includes(key)) {
        return withoutAll.filter((item) => item !== key);
      }
      return [...withoutAll, key];
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    setErrorMsg(null);

    if (profile?.is_blocked) {
      setErrorMsg(t.app.blockedBanner);
      return;
    }

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
      setErrorMsg(t.validation.liveTitleLength);
      return;
    }

    const parsedDate = new Date(scheduledAtLocal);
    if (!scheduledAtLocal || Number.isNaN(parsedDate.getTime())) {
      setErrorMsg(t.validation.scheduledAtRequired);
      return;
    }

    if (!isValidHttpUrl(externalUrl)) {
      setErrorMsg(t.validation.urlInvalid);
      return;
    }

    if (!isAllowedLiveUrl(externalUrl)) {
      setErrorMsg(t.validation.liveUrlDomainInvalid);
      return;
    }

    if (description.length > 1000) {
      setErrorMsg(t.validation.descriptionMax);
      return;
    }

    if (deliveryCities.length === 0) {
      setErrorMsg(t.validation.deliveryCitiesMin);
      return;
    }

    const normalizedWa = normalizeMoroccanPhone(whatsappOrderPhone);
    if (!normalizedWa) {
      setErrorMsg(t.validation.whatsappMorocco);
      return;
    }

    const effectiveStatus: LiveStatus = isVerified ? status : 'draft';

    setSaving(true);
    try {
      const payload = {
        seller_id: seller.id,
        title: trimmedTitle,
        category,
        city: seller.city,
        status: effectiveStatus,
        platform,
        external_url: externalUrl.trim(),
        stream_provider: 'external' as const,
        thumbnail_url: thumbnailUrl || null,
        scheduled_at: parsedDate.toISOString(),
        started_at:
          effectiveStatus === 'live'
            ? savedLive?.started_at || new Date().toISOString()
            : savedLive?.started_at || null,
        ended_at:
          effectiveStatus === 'ended'
            ? savedLive?.ended_at || new Date().toISOString()
            : null,
        delivery_cities: deliveryCities,
        whatsapp_order_phone: normalizedWa,
        description: description.trim() || null,
      };

      if (savedLive) {
        const { data, error } = await supabase
          .from('lives')
          .update(payload)
          .eq('id', savedLive.id)
          .eq('seller_id', seller.id)
          .select('*')
          .single();

        if (error) {
          setErrorMsg(error.message);
          return;
        }
        const updated = data as Live;
        setSavedLive(updated);
        onSaved(updated);
      } else {
        const { data, error } = await supabase
          .from('lives')
          .insert(payload)
          .select('*')
          .single();

        if (error) {
          setErrorMsg(error.message);
          return;
        }
        const created = data as Live;
        setSavedLive(created);
        onSaved(created);
      }
    } finally {
      setSaving(false);
    }
  };

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.app.back}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <BackIcon className="h-5 w-5" aria-hidden="true" />
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {savedLive ? t.liveForm.editTitle : t.liveForm.createTitle}
          </h1>
        </div>

        {savedLive && (
          <button
            type="button"
            onClick={() => onOpenProducts(savedLive)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-teal-700 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100 whitespace-nowrap shrink-0"
          >
            <Package className="h-4 w-4" aria-hidden="true" />
            <span>{t.liveForm.goToProducts}</span>
          </button>
        )}
      </div>

      {!isVerified && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950">
          {t.liveForm.unverifiedDraftOnly}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5"
        noValidate
      >
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-900">
            {t.liveForm.titleLabel} {t.app.requiredMark}
          </span>
          <input
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t.liveForm.titlePlaceholder}
            className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-900">
              {t.liveForm.categoryLabel} {t.app.requiredMark}
            </span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              {CATEGORY_KEYS.map((key) => (
                <option key={key} value={key}>
                  {t.categories[key]}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-900">
              {t.liveForm.scheduledAtLabel} {t.app.requiredMark}
            </span>
            <input
              type="datetime-local"
              required
              dir="ltr"
              value={scheduledAtLocal}
              onChange={(e) => setScheduledAtLocal(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </label>
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-semibold text-slate-900">
            {t.liveForm.platformLabel} {t.app.requiredMark}
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PLATFORMS.map((plat) => {
              const selected = platform === plat;
              return (
                <button
                  key={plat}
                  type="button"
                  onClick={() => setPlatform(plat)}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                    selected
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {t.platforms[plat]}
                </button>
              );
            })}
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-900">
            {t.liveForm.externalUrlLabel} {t.app.requiredMark}
          </span>
          <input
            type="url"
            required
            dir="ltr"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            placeholder={t.liveForm.externalUrlPlaceholder}
            className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
          />
          <span className="block text-xs text-slate-500">{t.liveForm.externalUrlHint}</span>
        </label>

        <ImageUploadField
          label={t.liveForm.coverLabel}
          hint={t.liveForm.coverHint}
          uploadLabel={t.liveForm.uploadCover}
          changeLabel={t.liveForm.changeCover}
          value={thumbnailUrl}
          onChange={setThumbnailUrl}
          userId={user.id}
          folder="lives"
          aspectClass="aspect-video w-36"
        />

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-900">
            {t.liveForm.whatsappOrderLabel} {t.app.requiredMark}
          </span>
          <input
            type="tel"
            required
            dir="ltr"
            value={whatsappOrderPhone}
            onChange={(e) => setWhatsappOrderPhone(e.target.value)}
            placeholder={t.liveForm.whatsappOrderPlaceholder}
            className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </label>

        <div className="space-y-2">
          <span className="block text-sm font-semibold text-slate-900">
            {t.liveForm.deliveryCitiesLabel} {t.app.requiredMark}
          </span>
          <div className="flex flex-wrap gap-2">
            {DELIVERY_CITY_KEYS.map((key) => {
              const selected = deliveryCities.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleDeliveryCity(key)}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selected
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {t.cities[key]}
                </button>
              );
            })}
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-900">
            {t.liveForm.descriptionLabel}
          </span>
          <textarea
            rows={3}
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.liveForm.descriptionPlaceholder}
            className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </label>

        {isVerified && (
          <div className="space-y-2">
            <span className="block text-sm font-semibold text-slate-900">
              {t.liveForm.statusLabel}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STATUSES.map((st) => {
                const selected = status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      selected
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {t.statuses.live[st]}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={saving || Boolean(profile?.is_blocked)}
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-base font-semibold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>
            {saving
              ? t.app.saving
              : isVerified
                ? t.liveForm.saveLiveButton
                : t.liveForm.saveDraftButton}
          </span>
        </button>
      </form>
    </div>
  );
}
