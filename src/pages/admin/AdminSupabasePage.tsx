import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Clock, Plus } from 'lucide-react';
import { CATEGORIES, CITIES, PLATFORMS } from '../../config';
import {
  createSupabaseLive,
  fetchSupabaseBoutiques,
  isSupabaseConfigured,
} from '../../lib/supabase';
import type { Shop } from '../../types';
import {
  findSimilarBoutiques,
  normalizeBoutiqueKey,
  shopSlugFromName,
} from '../../utils/slug';
import { useAuth } from '../../context/AuthContext';
import { useDataService } from '../../context/DataContext';
import { useLanguage } from '../../context/LanguageContext';
import { PendingModerationSection } from '../../components/PendingModerationSection';
import { ImageUploadField } from '../../components/ImageUploadField';

export function AdminSupabasePage() {
  const { t } = useLanguage();
  const { session, requireAdminSession } = useAuth();
  const { revision, notifyChange } = useDataService();

  const [activeTab, setActiveTab] = useState<'pending' | 'create'>('pending');

  const [boutique, setBoutique] = useState('');
  const [city, setCity] = useState<string>('Casablanca');
  const [category, setCategory] = useState<string>('Mode & Caftans');
  const [titleFr, setTitleFr] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [platform, setPlatform] = useState<string>('tiktok');
  const [liveUrl, setLiveUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [startTime, setStartTime] = useState('');

  const [knownBoutiques, setKnownBoutiques] = useState<Shop[]>([]);
  const [confirmDistinctShop, setConfirmDistinctShop] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!session || !isSupabaseConfigured) return;
    let active = true;
    fetchSupabaseBoutiques().then(({ boutiques }) => {
      if (active) {
        setKnownBoutiques(boutiques.map((b) => b.shop));
      }
    });
    return () => {
      active = false;
    };
  }, [session, revision]);

  if (!session) {
    return null;
  }

  const similarBoutiqueHit = (() => {
    const raw = boutique.trim();
    if (raw.length < 2 || knownBoutiques.length === 0) return null;
    const hits = findSimilarBoutiques(raw, whatsapp, knownBoutiques);
    const top = hits[0];
    if (!top) return null;
    if (normalizeBoutiqueKey(top.shop.name) === normalizeBoutiqueKey(raw)) return null;
    return top;
  })();

  const handleAddLive = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const activeSession = await requireAdminSession();
    if (!activeSession || !isSupabaseConfigured) {
      setErrorMsg(t.admin.authRequiredError);
      return;
    }

    if (similarBoutiqueHit && !confirmDistinctShop) {
      setErrorMsg(
        t.admin.similarityConfirmRequired.replace('{name}', similarBoutiqueHit.shop.name)
      );
      return;
    }

    const rawName = boutique.trim();
    const matchedKnown = knownBoutiques.find(
      (b) => normalizeBoutiqueKey(b.name) === normalizeBoutiqueKey(rawName)
    );
    const canonicalName = matchedKnown ? matchedKnown.name : rawName;
    const targetShopSlug = matchedKnown?.slug || shopSlugFromName(canonicalName);

    setSubmitting(true);
    const { error } = await createSupabaseLive({
      shop_id: targetShopSlug,
      boutique_name: canonicalName,
      city,
      category,
      title_fr: titleFr.trim(),
      title_ar: titleAr.trim() || titleFr.trim(),
      platform,
      live_url: liveUrl.trim(),
      image_url: imageUrl.trim(),
      whatsapp_number: whatsapp.trim(),
      start_time: startTime,
      is_live: true,
    });
    setSubmitting(false);

    if (error) {
      setErrorMsg(error);
      return;
    }

    setSuccessMsg(t.admin.supabaseLiveSuccess);
    setBoutique('');
    setConfirmDistinctShop(false);
    setTitleFr('');
    setTitleAr('');
    setLiveUrl('');
    setImageUrl('');
    setWhatsapp('');
    setStartTime('');
    notifyChange();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div
        role="tablist"
        aria-label={t.admin.navSupabase}
        className="flex flex-wrap items-center gap-2 border-b border-border-hairline pb-4"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'pending'}
          onClick={() => setActiveTab('pending')}
          className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md text-sm font-semibold border transition-colors ${
            activeTab === 'pending'
              ? 'bg-ink text-canvas border-ink'
              : 'bg-surface text-ink-muted border-border-hairline hover:text-ink'
          }`}
        >
          <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.admin.tabPendingModeration}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'create'}
          onClick={() => setActiveTab('create')}
          className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md text-sm font-semibold border transition-colors ${
            activeTab === 'create'
              ? 'bg-ink text-canvas border-ink'
              : 'bg-surface text-ink-muted border-border-hairline hover:text-ink'
          }`}
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{t.admin.tabDirectPublish}</span>
        </button>
      </div>

      {activeTab === 'pending' ? (
        <PendingModerationSection />
      ) : (
        <div className="max-w-2xl bg-surface border border-border-hairline rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1 pb-4 border-b border-border-hairline">
            <h1 className="text-2xl font-bold text-ink">{t.admin.supabaseAddLiveTitle}</h1>
            <p className="text-xs text-ink-muted" dir="ltr">
              {session.user.email}
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-md bg-live-red-soft border border-live-red/30 text-sm text-live-red"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>{errorMsg}</p>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-start gap-2.5 p-3.5 rounded-md bg-whatsapp-soft border border-whatsapp/25 text-sm text-whatsapp"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>{successMsg}</p>
            </div>
          )}

          <form onSubmit={handleAddLive} className="space-y-4">
          <div>
            <label htmlFor="quick-boutique" className="block text-xs font-semibold text-ink-muted mb-1.5">
              {t.admin.shopName} *
            </label>
            <input
              id="quick-boutique"
              type="text"
              list="quick-sb-boutiques-datalist"
              required
              value={boutique}
              onChange={(e) => {
                const nextName = e.target.value;
                setBoutique(nextName);
                setConfirmDistinctShop(false);
                const matched = knownBoutiques.find(
                  (b) => normalizeBoutiqueKey(b.name) === normalizeBoutiqueKey(nextName)
                );
                if (matched) {
                  setCity(matched.city);
                  setCategory(matched.primaryCategory);
                  if (matched.whatsappNumber) setWhatsapp(matched.whatsappNumber);
                }
              }}
              placeholder="Maison Dar Zellige"
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
            />
            <datalist id="quick-sb-boutiques-datalist">
              {knownBoutiques.map((b) => (
                <option key={b.id} value={b.name} />
              ))}
            </datalist>
            {similarBoutiqueHit && (
              <div
                className={`mt-2 p-2.5 rounded-md border text-xs space-y-2 ${
                  similarBoutiqueHit.whatsappConflicts
                    ? 'bg-live-red-soft border-live-red/30 text-live-red'
                    : 'bg-accent-amber-soft border-accent-amber/30 text-accent-amber'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {similarBoutiqueHit.whatsappConflicts
                      ? t.admin.moderationWhatsappConflict
                          .replace('{name}', similarBoutiqueHit.shop.name)
                          .replace('{phone}', similarBoutiqueHit.shop.whatsappNumber || '—')
                      : t.admin.moderationMatchFuzzy.replace('{name}', similarBoutiqueHit.shop.name)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const target = similarBoutiqueHit.shop;
                      setBoutique(target.name);
                      setCity(target.city);
                      setCategory(target.primaryCategory);
                      if (target.whatsappNumber) setWhatsapp(target.whatsappNumber);
                      setConfirmDistinctShop(false);
                      setErrorMsg(null);
                    }}
                    className="px-2.5 py-1 rounded bg-surface border border-border-hairline text-ink font-semibold hover:bg-surface-muted transition-colors"
                  >
                    {t.admin.useExistingBtn.replace('{name}', similarBoutiqueHit.shop.name)}
                  </button>
                </div>
                <label className="flex items-start gap-2 pt-1.5 border-t border-current/20 cursor-pointer text-ink">
                  <input
                    type="checkbox"
                    checked={confirmDistinctShop}
                    onChange={(e) => setConfirmDistinctShop(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-accent-amber shrink-0"
                  />
                  <span>
                    {t.admin.confirmNewDespiteSimilarity.replace(
                      '{name}',
                      similarBoutiqueHit.shop.name
                    )}
                  </span>
                </label>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="quick-city" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveCity}
              </label>
              <select
                id="quick-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {t.cities[c]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="quick-category" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveCategory}
              </label>
              <select
                id="quick-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t.categories[c]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="quick-title-fr" className="block text-xs font-semibold text-ink-muted mb-1.5">
              {t.admin.liveTitleFr} *
            </label>
            <input
              id="quick-title-fr"
              type="text"
              required
              value={titleFr}
              onChange={(e) => setTitleFr(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="quick-title-ar" className="block text-xs font-semibold text-ink-muted mb-1.5">
              {t.admin.liveTitleAr} *
            </label>
            <input
              id="quick-title-ar"
              type="text"
              dir="rtl"
              required
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="quick-platform" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.livePlatform}
              </label>
              <select
                id="quick-platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {t.platforms[p]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="quick-whatsapp" className="block text-xs font-semibold text-ink-muted mb-1.5">
                2126XXXXXXXX (WhatsApp) *
              </label>
              <input
                id="quick-whatsapp"
                type="tel"
                dir="ltr"
                required
                value={whatsapp}
                onChange={(e) => {
                  setWhatsapp(e.target.value);
                  setConfirmDistinctShop(false);
                }}
                placeholder="2126XXXXXXXX"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="quick-url" className="block text-xs font-semibold text-ink-muted mb-1.5">
              {t.admin.liveUrl} *
            </label>
            <input
              id="quick-url"
              type="url"
              dir="ltr"
              required
              value={liveUrl}
              onChange={(e) => setLiveUrl(e.target.value)}
              placeholder="https://www.tiktok.com/@boutique/live"
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
            />
          </div>

          <ImageUploadField
            id="quick-image-url"
            label={t.admin.liveImageUrl}
            hint={t.admin.liveImageHint}
            value={imageUrl}
            onChange={setImageUrl}
            folder="lives"
            placeholder="https://.../photo-live.jpg"
            showAdminSqlHelper
          />

          <div>
            <label htmlFor="quick-start" className="block text-xs font-semibold text-ink-muted mb-1.5">
              {t.admin.liveStartsAt} *
            </label>
            <input
              id="quick-start"
              type="datetime-local"
              dir="ltr"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none tabular-nums"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-5 py-3 text-sm font-semibold text-white bg-live-red hover:bg-live-red-hover disabled:opacity-60 rounded-md transition-colors"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.admin.supabasePublishLive}</span>
          </button>
        </form>
        </div>
      )}
    </div>
  );
}
