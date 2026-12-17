import { useEffect, useState, type FormEvent } from 'react';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  ARTWORK_THEMES,
  CATEGORIES,
  CITIES,
  LIVE_STATUSES,
  PLATFORMS,
} from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useDataService } from '../../context/DataContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  createSupabaseLive,
  deleteSupabaseLive,
  fetchSupabaseBoutiques,
  fetchSupabaseProductsByLiveId,
  fetchVerifiedSupabaseLives,
  isSupabaseConfigured,
  replaceSupabaseLiveProducts,
  updateSupabaseLive,
} from '../../lib/supabase';
import type {
  ArtworkTheme,
  Category,
  City,
  LiveEvent,
  LiveEventInput,
  LiveStatus,
  Platform,
  ProductInput,
  Shop,
} from '../../types';
import {
  formatCasablancaDateTime,
  fromCasablancaDateTimeInput,
  toCasablancaDateTimeInput,
} from '../../utils/date';
import { getLocalizedText } from '../../utils/i18n';
import {
  findSimilarBoutiques,
  normalizeBoutiqueKey,
  shopSlugFromName,
} from '../../utils/slug';
import { StatusBadge } from '../../components/StatusBadge';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { LivePreviewModal } from '../../components/LivePreviewModal';
import { PendingModerationSection } from '../../components/PendingModerationSection';
import { ImageUploadField } from '../../components/ImageUploadField';

function createEmptyLiveForm(defaultShopId: string): LiveEventInput {
  return {
    shopId: defaultShopId,
    titleFr: '',
    titleAr: '',
    descriptionFr: '',
    descriptionAr: '',
    category: 'Mode & Caftans',
    city: 'Casablanca',
    platform: 'tiktok',
    liveUrl: 'https://www.tiktok.com/',
    startsAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
    durationMinutes: 60,
    status: 'scheduled',
    interestCount: 0,
    imageUrl: '',
    visual: 'caftan-atelier',
    featured: false,
  };
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function AdminLivesPage() {
  const { service, revision, notifyChange } = useDataService();
  const { requireAdminSession } = useAuth();
  const { lang, t } = useLanguage();

  const [lives, setLives] = useState<LiveEvent[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const [form, setForm] = useState<LiveEventInput>(() => createEmptyLiveForm(''));
  const [dateTimeInput, setDateTimeInput] = useState(() =>
    toCasablancaDateTimeInput(new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString())
  );
  const [products, setProducts] = useState<ProductInput[]>([]);

  const [sbBoutiqueName, setSbBoutiqueName] = useState('');
  const [sbWhatsapp, setSbWhatsapp] = useState('2126');

  const [sbKnownBoutiques, setSbKnownBoutiques] = useState<Shop[]>([]);
  const [confirmDistinctShop, setConfirmDistinctShop] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LiveEvent | null>(null);

  useEffect(() => {
    let active = true;
    if (isSupabaseConfigured) {
      Promise.all([fetchVerifiedSupabaseLives(), fetchSupabaseBoutiques()]).then(
        ([sbFeed, sbBoutiques]) => {
          if (!active) return;
          setLives(sbFeed.lives);
          setShops(sbFeed.shops);
          setSbKnownBoutiques(sbBoutiques.boutiques.map((b) => b.shop));
        }
      );
    } else {
      Promise.all([
        service.getLives({ includeInactiveShops: true }),
        service.getShops({ includeInactive: true }),
      ]).then(([fetchedLives, fetchedShops]) => {
        if (!active) return;
        setLives(fetchedLives);
        setShops(fetchedShops);
      });
    }
    return () => {
      active = false;
    };
  }, [service, revision]);

  const shopsMap = new Map(shops.map((s) => [s.id, s]));

  const startCreate = () => {
    const firstShop = shops[0];
    const empty = createEmptyLiveForm(firstShop?.id ?? '');
    if (firstShop) {
      empty.city = firstShop.city;
      empty.category = firstShop.primaryCategory;
      empty.visual = firstShop.visual;
    }
    setEditingId(null);
    setForm(empty);
    setSbBoutiqueName(firstShop?.name ?? '');
    setSbWhatsapp(firstShop?.whatsappNumber ?? '2126');
    setConfirmDistinctShop(false);
    setDateTimeInput(toCasablancaDateTimeInput(empty.startsAt));
    setProducts([]);
    setErrorMsg(null);
    setFeedback(null);
    setShowForm(true);
  };

  const startEdit = async (live: LiveEvent) => {
    const liveProducts = isSupabaseConfigured
      ? (await fetchSupabaseProductsByLiveId(live.id)).products
      : await service.getProductsByLiveId(live.id);
    const liveShop = shopsMap.get(live.shopId);
    setEditingId(live.id);
    setSbBoutiqueName(liveShop?.name ?? '');
    setSbWhatsapp(liveShop?.whatsappNumber ?? '');
    setConfirmDistinctShop(false);
    setForm({
      shopId: live.shopId,
      titleFr: live.titleFr,
      titleAr: live.titleAr,
      descriptionFr: live.descriptionFr,
      descriptionAr: live.descriptionAr,
      category: live.category,
      city: live.city,
      platform: live.platform,
      liveUrl: live.liveUrl,
      startsAt: live.startsAt,
      durationMinutes: live.durationMinutes,
      status: live.status,
      interestCount: live.interestCount,
      imageUrl: live.imageUrl ?? '',
      visual: live.visual ?? 'caftan-atelier',
      featured: live.featured,
    });
    setDateTimeInput(toCasablancaDateTimeInput(live.startsAt));
    setProducts(
      liveProducts.map((p) => ({
        id: p.id,
        liveId: p.liveId,
        shopId: p.shopId,
        boutiqueName: p.boutiqueName,
        nameFr: p.nameFr,
        nameAr: p.nameAr,
        descriptionFr: p.descriptionFr ?? '',
        descriptionAr: p.descriptionAr ?? '',
        priceMad: p.priceMad,
        imageUrl: p.imageUrl ?? '',
        visual: p.visual,
        displayOrder: p.displayOrder,
      }))
    );
    setErrorMsg(null);
    setFeedback(null);
    setShowForm(true);
  };

  const handleAddProduct = () => {
    setProducts((prev) => [
      ...prev,
      {
        liveId: editingId ?? '',
        nameFr: '',
        nameAr: '',
        descriptionFr: '',
        descriptionAr: '',
        priceMad: undefined,
        visual: form.visual,
        displayOrder: prev.length + 1,
      },
    ]);
  };

  const handleUpdateProduct = (index: number, patch: Partial<ProductInput>) => {
    setProducts((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveProduct = (index: number) => {
    setProducts((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((item, idx) => ({ ...item, displayOrder: idx + 1 }))
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);

    const activeSession = await requireAdminSession();
    if (!activeSession) {
      setErrorMsg(t.admin.authRequiredError);
      return;
    }

    if (
      (!isSupabaseConfigured && !form.shopId) ||
      (isSupabaseConfigured && !sbBoutiqueName.trim()) ||
      !form.titleFr.trim() ||
      !isValidHttpUrl(form.liveUrl.trim()) ||
      !dateTimeInput
    ) {
      setErrorMsg(t.admin.liveRequiredError);
      return;
    }

    if (isSupabaseConfigured && similarBoutiqueHit && !confirmDistinctShop) {
      setErrorMsg(
        t.admin.similarityConfirmRequired.replace('{name}', similarBoutiqueHit.shop.name)
      );
      return;
    }

    const startsAtIso = fromCasablancaDateTimeInput(dateTimeInput);
    const payload: LiveEventInput = {
      ...form,
      titleFr: form.titleFr.trim(),
      titleAr: form.titleAr.trim(),
      descriptionFr: form.descriptionFr.trim(),
      descriptionAr: form.descriptionAr.trim(),
      liveUrl: form.liveUrl.trim(),
      imageUrl: form.imageUrl?.trim() || undefined,
      startsAt: startsAtIso,
      durationMinutes: Math.max(15, Number(form.durationMinutes) || 45),
    };

    const validProducts = products
      .filter((p) => p.nameFr.trim().length > 0)
      .map((p, idx) => ({
        ...p,
        nameFr: p.nameFr.trim(),
        nameAr: p.nameAr.trim(),
        descriptionFr: p.descriptionFr?.trim() || undefined,
        descriptionAr: p.descriptionAr?.trim() || undefined,
        priceMad:
          p.priceMad !== undefined && !Number.isNaN(Number(p.priceMad)) && Number(p.priceMad) > 0
            ? Number(p.priceMad)
            : undefined,
        imageUrl: p.imageUrl?.trim() || undefined,
        displayOrder: idx + 1,
      }));

    if (isSupabaseConfigured) {
      const rawBoutiqueName = sbBoutiqueName.trim();
      const matchedKnown = sbKnownBoutiques.find(
        (b) => normalizeBoutiqueKey(b.name) === normalizeBoutiqueKey(rawBoutiqueName)
      );
      const boutiqueName = matchedKnown ? matchedKnown.name : rawBoutiqueName;
      const targetShopSlug = matchedKnown?.slug || shopSlugFromName(boutiqueName);
      let savedLiveId = editingId ?? '';

      if (editingId) {
        const { error } = await updateSupabaseLive(editingId, {
          shop_id: targetShopSlug,
          boutique_name: boutiqueName,
          title_fr: payload.titleFr,
          title_ar: payload.titleAr || payload.titleFr,
          city: payload.city,
          category: payload.category,
          platform: payload.platform,
          live_url: payload.liveUrl,
          image_url: payload.imageUrl || '',
          whatsapp_number: sbWhatsapp.trim(),
          start_time: payload.startsAt,
          is_live: payload.status === 'live',
        });
        if (error) {
          setErrorMsg(error);
          return;
        }
      } else {
        const { live: createdLive, error } = await createSupabaseLive({
          shop_id: targetShopSlug,
          boutique_name: boutiqueName,
          city: payload.city,
          category: payload.category,
          title_fr: payload.titleFr,
          title_ar: payload.titleAr || payload.titleFr,
          platform: payload.platform,
          live_url: payload.liveUrl,
          image_url: payload.imageUrl || '',
          whatsapp_number: sbWhatsapp.trim(),
          start_time: payload.startsAt,
          is_live: payload.status === 'live',
        });
        if (error) {
          setErrorMsg(error);
          return;
        }
        savedLiveId = createdLive?.id ?? '';
      }

      if (savedLiveId && (validProducts.length > 0 || Boolean(editingId))) {
        const prodRes = await replaceSupabaseLiveProducts(
          savedLiveId,
          targetShopSlug,
          boutiqueName,
          validProducts
        );
        if (prodRes.error) {
          setErrorMsg(prodRes.error);
          return;
        }
        if (prodRes.tableMissing && validProducts.length > 0) {
          setErrorMsg(t.admin.sqlSetupDesc);
          return;
        }
      }

      notifyChange();
      setShowForm(false);
      setEditingId(null);
      setFeedback(t.admin.savedFeedback);
      return;
    }

    let savedLive: LiveEvent;
    if (editingId) {
      savedLive = await service.updateLive(editingId, payload);
    } else {
      savedLive = await service.createLive(payload);
    }

    await service.replaceProductsForLive(
      savedLive.id,
      validProducts.map((p) => ({ ...p, liveId: savedLive.id }))
    );

    notifyChange();
    setShowForm(false);
    setEditingId(null);
    setFeedback(t.admin.savedFeedback);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setErrorMsg(null);
    setFeedback(null);

    const activeSession = await requireAdminSession();
    if (!activeSession) {
      setDeleteTarget(null);
      setErrorMsg(t.admin.authRequiredError);
      return;
    }

    if (isSupabaseConfigured) {
      const { error } = await deleteSupabaseLive(deleteTarget.id);
      if (error) {
        setDeleteTarget(null);
        setErrorMsg(error);
        return;
      }
      setLives((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    } else {
      await service.deleteLive(deleteTarget.id);
    }

    setDeleteTarget(null);
    setFeedback(t.admin.rejectedFeedback);
    notifyChange();
  };

  const similarBoutiqueHit = (() => {
    if (!isSupabaseConfigured) return null;
    const raw = sbBoutiqueName.trim();
    if (raw.length < 2 || sbKnownBoutiques.length === 0) return null;
    const hits = findSimilarBoutiques(raw, sbWhatsapp, sbKnownBoutiques);
    const top = hits[0];
    if (!top) return null;
    if (normalizeBoutiqueKey(top.shop.name) === normalizeBoutiqueKey(raw)) return null;
    return top;
  })();

  const previewLiveData: LiveEventInput = {
    ...form,
    startsAt: dateTimeInput ? fromCasablancaDateTimeInput(dateTimeInput) : form.startsAt,
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-ink">{t.admin.livesTitle}</h1>
        {!showForm && (
          <button
            type="button"
            onClick={startCreate}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.admin.newLive}</span>
          </button>
        )}
      </div>

      {feedback && (
        <div
          role="status"
          className="p-3.5 rounded-md bg-whatsapp-soft border border-whatsapp/25 text-sm font-medium text-whatsapp"
        >
          {feedback}
        </div>
      )}

      <PendingModerationSection />

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-border-hairline rounded-xl p-6 space-y-6"
          noValidate
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-border-hairline">
            <h2 className="text-xl font-semibold text-ink">
              {editingId ? t.admin.editLive : t.admin.newLive}
            </h2>
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-ink bg-surface-elevated border border-border-hairline rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap"
            >
              <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.admin.previewPublic}</span>
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-md bg-live-red-soft border border-live-red/30 text-sm font-medium text-live-red"
            >
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {isSupabaseConfigured ? (
              <>
                <div>
                  <label htmlFor="live-sb-boutique" className="block text-xs font-semibold text-ink-muted mb-1.5">
                    {t.admin.shopName} *
                  </label>
                  <input
                    id="live-sb-boutique"
                    type="text"
                    list="sb-boutiques-datalist"
                    required
                    value={sbBoutiqueName}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setSbBoutiqueName(nextName);
                      setConfirmDistinctShop(false);
                      const matched = sbKnownBoutiques.find(
                        (b) => normalizeBoutiqueKey(b.name) === normalizeBoutiqueKey(nextName)
                      );
                      if (matched) {
                        if (matched.whatsappNumber) setSbWhatsapp(matched.whatsappNumber);
                        setForm((prev) => ({
                          ...prev,
                          city: matched.city,
                          category: matched.primaryCategory,
                        }));
                      }
                    }}
                    placeholder="Maison Dar Zellige"
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                  />
                  <datalist id="sb-boutiques-datalist">
                    {sbKnownBoutiques.map((b) => (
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
                            : t.admin.moderationMatchFuzzy.replace(
                                '{name}',
                                similarBoutiqueHit.shop.name
                              )}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const target = similarBoutiqueHit.shop;
                            setSbBoutiqueName(target.name);
                            if (target.whatsappNumber) setSbWhatsapp(target.whatsappNumber);
                            setForm((prev) => ({
                              ...prev,
                              city: target.city,
                              category: target.primaryCategory,
                            }));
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
                <div>
                  <label htmlFor="live-sb-whatsapp" className="block text-xs font-semibold text-ink-muted mb-1.5">
                    WhatsApp (2126XXXXXXXX)
                  </label>
                  <input
                    id="live-sb-whatsapp"
                    type="tel"
                    dir="ltr"
                    value={sbWhatsapp}
                    onChange={(e) => {
                      setSbWhatsapp(e.target.value);
                      setConfirmDistinctShop(false);
                    }}
                    placeholder="2126XXXXXXXX"
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none tabular-nums"
                  />
                </div>
              </>
            ) : (
              <div>
                <label htmlFor="live-shop" className="block text-xs font-semibold text-ink-muted mb-1.5">
                  {t.admin.liveShop} *
                </label>
                <select
                  id="live-shop"
                  value={form.shopId}
                  onChange={(e) => {
                    const chosen = shopsMap.get(e.target.value);
                    setForm({
                      ...form,
                      shopId: e.target.value,
                      city: chosen?.city ?? form.city,
                      category: chosen?.primaryCategory ?? form.category,
                    });
                  }}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                >
                  {shops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="live-status" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveStatus}
              </label>
              <select
                id="live-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as LiveStatus })}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              >
                {LIVE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {t.status[st]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="live-title-fr" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveTitleFr} *
              </label>
              <input
                id="live-title-fr"
                type="text"
                required
                value={form.titleFr}
                onChange={(e) => setForm({ ...form, titleFr: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="live-title-ar" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveTitleAr}
              </label>
              <input
                id="live-title-ar"
                type="text"
                dir="rtl"
                value={form.titleAr}
                onChange={(e) => setForm({ ...form, titleAr: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="live-desc-fr" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveDescFr}
              </label>
              <textarea
                id="live-desc-fr"
                rows={3}
                value={form.descriptionFr}
                onChange={(e) => setForm({ ...form, descriptionFr: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="live-desc-ar" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveDescAr}
              </label>
              <textarea
                id="live-desc-ar"
                rows={3}
                dir="rtl"
                value={form.descriptionAr}
                onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="live-category" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveCategory}
              </label>
              <select
                id="live-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as Category })}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t.categories[c]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="live-city" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveCity}
              </label>
              <select
                id="live-city"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value as City })}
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
              <label htmlFor="live-platform" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.livePlatform}
              </label>
              <select
                id="live-platform"
                value={form.platform}
                onChange={(e) => setForm({ ...form, platform: e.target.value as Platform })}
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
              <label htmlFor="live-url" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveUrl} *
              </label>
              <input
                id="live-url"
                type="url"
                dir="ltr"
                required
                value={form.liveUrl}
                onChange={(e) => setForm({ ...form, liveUrl: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="live-starts-at" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveStartsAt} *
              </label>
              <input
                id="live-starts-at"
                type="datetime-local"
                dir="ltr"
                required
                value={dateTimeInput}
                onChange={(e) => setDateTimeInput(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="live-duration" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveDuration}
              </label>
              <input
                id="live-duration"
                type="number"
                min={15}
                max={300}
                value={form.durationMinutes}
                onChange={(e) =>
                  setForm({ ...form, durationMinutes: Number(e.target.value) || 45 })
                }
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="live-visual" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveVisual}
              </label>
              <select
                id="live-visual"
                value={form.visual ?? 'caftan-atelier'}
                onChange={(e) => setForm({ ...form, visual: e.target.value as ArtworkTheme })}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              >
                {ARTWORK_THEMES.map((theme) => (
                  <option key={theme} value={theme}>
                    {theme}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <ImageUploadField
                id="live-image-url"
                label={t.admin.liveImageUrl}
                hint={t.admin.liveImageHint}
                value={form.imageUrl ?? ''}
                onChange={(nextUrl) => setForm({ ...form, imageUrl: nextUrl })}
                folder="lives"
                placeholder="https://.../photo-live.jpg"
                showAdminSqlHelper
              />
            </div>

            <div className="flex items-end">
              <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-ink">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                  className="w-4 h-4 accent-whatsapp"
                />
                <span>{t.admin.liveFeatured}</span>
              </label>
            </div>
          </div>

          <div className="pt-6 border-t border-border-hairline space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-ink">
                {t.admin.liveProductsSection}
              </h3>
              <button
                type="button"
                onClick={handleAddProduct}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 text-sm font-medium text-ink bg-surface-elevated border border-border-hairline rounded-md hover:bg-surface-muted transition-colors"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.admin.addProduct}</span>
              </button>
            </div>

            {products.map((product, index) => (
              <div
                key={product.id ?? `new-${index}`}
                className="p-4 rounded-md bg-canvas border border-border-hairline space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-muted mb-1">
                      {t.admin.productNameFr}
                    </label>
                    <input
                      type="text"
                      value={product.nameFr}
                      onChange={(e) => handleUpdateProduct(index, { nameFr: e.target.value })}
                      className="w-full min-h-[44px] px-3 py-2 text-sm bg-surface border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-muted mb-1">
                      {t.admin.productNameAr}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      value={product.nameAr}
                      onChange={(e) => handleUpdateProduct(index, { nameAr: e.target.value })}
                      className="w-full min-h-[44px] px-3 py-2 text-sm bg-surface border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-muted mb-1">
                      {t.admin.productPriceMad}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={product.priceMad ?? ''}
                      onChange={(e) =>
                        handleUpdateProduct(index, {
                          priceMad: e.target.value === '' ? undefined : Number(e.target.value),
                        })
                      }
                      className="w-full min-h-[44px] px-3 py-2 text-sm bg-surface border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-muted mb-1">
                      {t.admin.productDescFr}
                    </label>
                    <input
                      type="text"
                      value={product.descriptionFr ?? ''}
                      onChange={(e) =>
                        handleUpdateProduct(index, { descriptionFr: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 py-2 text-sm bg-surface border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-muted mb-1">
                      {t.admin.productDescAr}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      value={product.descriptionAr ?? ''}
                      onChange={(e) =>
                        handleUpdateProduct(index, { descriptionAr: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 py-2 text-sm bg-surface border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <ImageUploadField
                      label={t.admin.productImageUrl}
                      labelClassName="block text-xs font-medium text-ink-muted mb-1"
                      value={product.imageUrl ?? ''}
                      onChange={(nextUrl) => handleUpdateProduct(index, { imageUrl: nextUrl })}
                      folder="products"
                      placeholder="https://..."
                      previewAspect="square"
                      inputBgClass="bg-surface"
                      showAdminSqlHelper
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleRemoveProduct(index)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 text-xs font-medium text-live-red hover:bg-live-red-soft rounded-md transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t.admin.removeProduct}</span>
                  </button>
                </div>
              </div>
            ))}

            {products.length > 0 && (
              <button
                type="button"
                onClick={handleAddProduct}
                className="inline-flex items-center justify-center gap-1.5 w-full min-h-[42px] px-3 py-2 text-xs font-semibold text-ink bg-surface-elevated border border-dashed border-border-hairline rounded-md hover:bg-surface-muted transition-colors"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.admin.addProduct}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-border-hairline">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setErrorMsg(null);
              }}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-ink bg-surface-elevated border border-border-hairline rounded-md hover:bg-surface-muted transition-colors"
            >
              {t.admin.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 rounded-md transition-colors"
            >
              {t.admin.save}
            </button>
          </div>
        </form>
      )}

      {!showForm && errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-md bg-live-red-soft border border-live-red/30 text-sm font-medium text-live-red"
        >
          {errorMsg}
        </div>
      )}

      {/* Lives Table */}
      <div className="bg-surface border border-border-hairline rounded-xl overflow-x-auto">
        {lives.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-muted">
            {t.admin.supabaseLivesEmpty}
          </div>
        ) : (
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-border-hairline text-xs font-semibold text-ink-muted bg-surface-elevated">
                <th className="py-3.5 px-4 text-start">{t.admin.liveTitleFr}</th>
                <th className="py-3.5 px-4 text-start">{t.admin.liveShop}</th>
                <th className="py-3.5 px-4 text-start">{t.programme.dateLabel}</th>
                <th className="py-3.5 px-4 text-start">{t.admin.statusCol}</th>
                <th className="py-3.5 px-4 text-end">{t.admin.actionsCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline text-sm">
              {lives.map((live) => {
                const shop = shopsMap.get(live.shopId);
                const title = getLocalizedText(live.titleFr, live.titleAr, lang);
                return (
                  <tr key={live.id} className="hover:bg-surface-elevated/50">
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-ink">{title}</div>
                      <div className="text-xs text-ink-muted">
                        {t.platforms[live.platform]} · {t.cities[live.city]} ·{' '}
                        {t.categories[live.category]}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-ink-muted">{shop?.name ?? '—'}</td>
                    <td className="py-3.5 px-4 text-ink-muted tabular-nums whitespace-nowrap">
                      {formatCasablancaDateTime(live.startsAt, lang)}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={live.status} startsAt={live.startsAt} />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(live)}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-ink bg-canvas border border-border-hairline rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.admin.edit}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(live)}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-live-red bg-live-red-soft border border-live-red/25 rounded-md hover:bg-live-red/20 transition-colors whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.admin.delete}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <LivePreviewModal
        open={showPreview}
        onClose={() => setShowPreview(false)}
        liveData={previewLiveData}
        shop={shopsMap.get(form.shopId)}
        products={products}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.admin.confirmDeleteLiveTitle}
        body={t.admin.confirmDeleteLiveBody}
        confirmLabel={t.admin.confirmAction}
        cancelLabel={t.admin.cancel}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
