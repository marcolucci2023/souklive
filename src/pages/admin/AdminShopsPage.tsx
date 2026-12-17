import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  Copy,
  Database,
  ExternalLink,
  GitMerge,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ARTWORK_THEMES, CATEGORIES, CITIES } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useDataService } from '../../context/DataContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  deleteSupabaseShopFull,
  fetchSupabaseBoutiques,
  isSupabaseConfigured,
  mergeSupabaseBoutiques,
  replaceSupabaseShopProducts,
  SUPABASE_ENRICHED_SHOPS_SQL,
  updateSupabaseLivesByIds,
  upsertSupabaseShop,
  type SupabaseBoutiqueSummary,
} from '../../lib/supabase';
import type {
  ArtworkTheme,
  Category,
  City,
  ProductInput,
  Shop,
  ShopInput,
} from '../../types';
import {
  findSimilarBoutiques,
  normalizeBoutiqueKey,
  phoneticBoutiqueKey,
  shopSlugFromName,
} from '../../utils/slug';
import { cleanWhatsAppNumber, isValidWhatsAppNumber } from '../../utils/whatsapp';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ImageUploadField } from '../../components/ImageUploadField';

const EMPTY_SHOP_FORM: ShopInput = {
  name: '',
  headlineFr: '',
  headlineAr: '',
  descriptionFr: '',
  descriptionAr: '',
  city: 'Casablanca',
  primaryCategory: 'Mode & Caftans',
  whatsappNumber: '+212',
  bannerUrl: '',
  logoUrl: '',
  facebookUrl: '',
  instagramUrl: '',
  tiktokUrl: '',
  youtubeUrl: '',
  visual: 'caftan-atelier',
  isVerified: true,
  writtenAuthorizationConfirmed: true,
  isActive: true,
};

export function AdminShopsPage() {
  const { service, revision, notifyChange } = useDataService();
  const { requireAdminSession } = useAuth();
  const { t } = useLanguage();

  const [shops, setShops] = useState<Shop[]>([]);
  const [sbMetaByShopId, setSbMetaByShopId] = useState<Map<string, SupabaseBoutiqueSummary>>(
    () => new Map()
  );
  const [shopsTableExists, setShopsTableExists] = useState(true);
  const [productsTableExists, setProductsTableExists] = useState(true);
  const [sqlCopied, setSqlCopied] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingOriginalSlug, setEditingOriginalSlug] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<ShopInput>(EMPTY_SHOP_FORM);
  const [shopProducts, setShopProducts] = useState<ProductInput[]>([]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Shop | null>(null);
  const [mergeSource, setMergeSource] = useState<Shop | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState<string>('');
  const [merging, setMerging] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);

    if (isSupabaseConfigured) {
      fetchSupabaseBoutiques().then(
        ({ boutiques, shopsTableExists: hasShops, productsTableExists: hasProds, error }) => {
          if (!active) return;
          if (error) {
            setErrorMsg(error);
          }
          setShopsTableExists(hasShops);
          setProductsTableExists(hasProds);
          const metaMap = new Map<string, SupabaseBoutiqueSummary>();
          const list = boutiques.map((item) => {
            metaMap.set(item.shop.id, item);
            return item.shop;
          });
          setSbMetaByShopId(metaMap);
          setShops(list);
          setLoading(false);
        }
      );
    } else {
      service.getShops({ includeInactive: true }).then((list) => {
        if (!active) return;
        setShops(list);
        setLoading(false);
      });
    }

    return () => {
      active = false;
    };
  }, [service, revision]);

  const startCreate = () => {
    setEditingId(null);
    setEditingOriginalSlug(null);
    setForm(EMPTY_SHOP_FORM);
    setShopProducts([]);
    setErrorMsg(null);
    setFeedback(null);
    setShowForm(true);
  };

  const startEdit = (shop: Shop) => {
    const sbMeta = sbMetaByShopId.get(shop.id);
    setEditingId(shop.id);
    setEditingOriginalSlug(shop.slug);
    setForm({
      name: shop.name,
      headlineFr: shop.headlineFr ?? '',
      headlineAr: shop.headlineAr ?? '',
      descriptionFr: shop.descriptionFr,
      descriptionAr: shop.descriptionAr,
      city: shop.city,
      primaryCategory: shop.primaryCategory,
      whatsappNumber: shop.whatsappNumber || '+212',
      bannerUrl: shop.bannerUrl ?? '',
      logoUrl: shop.logoUrl ?? '',
      facebookUrl: shop.facebookUrl ?? '',
      instagramUrl: shop.instagramUrl ?? '',
      tiktokUrl: shop.tiktokUrl ?? '',
      youtubeUrl: shop.youtubeUrl ?? '',
      visual: shop.visual ?? 'caftan-atelier',
      isVerified: shop.isVerified,
      writtenAuthorizationConfirmed: shop.writtenAuthorizationConfirmed,
      isActive: shop.isActive,
    });
    setShopProducts(
      (sbMeta?.products ?? []).map((p) => ({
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
        displayOrder: p.displayOrder,
      }))
    );
    setErrorMsg(null);
    setFeedback(null);
    setShowForm(true);
  };

  const handleAddProduct = () => {
    setShopProducts((prev) => [
      ...prev,
      {
        liveId: '',
        nameFr: '',
        nameAr: '',
        descriptionFr: '',
        descriptionAr: '',
        priceMad: undefined,
        imageUrl: '',
        displayOrder: prev.length + 1,
      },
    ]);
  };

  const handleUpdateProduct = (index: number, patch: Partial<ProductInput>) => {
    setShopProducts((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveProduct = (index: number) => {
    setShopProducts((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((item, idx) => ({ ...item, displayOrder: idx + 1 }))
    );
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_ENRICHED_SHOPS_SQL);
      setSqlCopied(true);
      setTimeout(() => setSqlCopied(false), 2500);
    } catch {
      // Clipboard API fallback not needed
    }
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

    if (!form.name.trim() || (!isSupabaseConfigured && !form.descriptionFr.trim())) {
      setErrorMsg(t.admin.shopRequiredError);
      return;
    }

    if (form.whatsappNumber.trim() && !isValidWhatsAppNumber(form.whatsappNumber)) {
      setErrorMsg(t.admin.shopWhatsappError);
      return;
    }

    const candidateKey = normalizeBoutiqueKey(form.name);
    const candidatePhonetic = phoneticBoutiqueKey(form.name);
    const conflictingShop = shops.find(
      (s) =>
        s.id !== editingId &&
        ((candidateKey && normalizeBoutiqueKey(s.name) === candidateKey) ||
          (candidatePhonetic &&
            candidatePhonetic.length >= 4 &&
            phoneticBoutiqueKey(s.name) === candidatePhonetic))
    );
    if (conflictingShop) {
      setErrorMsg(t.admin.duplicateShopError.replace('{name}', conflictingShop.name));
      return;
    }

    if (isSupabaseConfigured) {
      setSaving(true);
      const targetName = form.name.trim();
      const targetSlug = editingOriginalSlug || shopSlugFromName(targetName);
      const cleanedWa = form.whatsappNumber.trim()
        ? cleanWhatsAppNumber(form.whatsappNumber)
        : '';

      if (editingId) {
        const meta = sbMetaByShopId.get(editingId);
        if (meta && meta.liveIds.length > 0) {
          const { error: livesErr } = await updateSupabaseLivesByIds(meta.liveIds, {
            shop_id: targetSlug,
            boutique_name: targetName,
            city: form.city,
            category: form.primaryCategory,
            whatsapp_number: cleanedWa,
            is_verified: form.isVerified,
          });
          if (livesErr) {
            setSaving(false);
            setErrorMsg(livesErr);
            return;
          }
        }
      }

      const shopUpsertRes = await upsertSupabaseShop({
        name: targetName,
        slug: targetSlug,
        headline_fr: form.headlineFr?.trim() || '',
        headline_ar: form.headlineAr?.trim() || '',
        description_fr: form.descriptionFr.trim(),
        description_ar: form.descriptionAr.trim(),
        city: form.city,
        primary_category: form.primaryCategory,
        whatsapp_number: cleanedWa,
        banner_url: form.bannerUrl?.trim() || '',
        logo_url: form.logoUrl?.trim() || '',
        tiktok_url: form.tiktokUrl?.trim() || '',
        instagram_url: form.instagramUrl?.trim() || '',
        facebook_url: form.facebookUrl?.trim() || '',
        youtube_url: form.youtubeUrl?.trim() || '',
        is_verified: form.isVerified,
        is_active: form.isActive,
      });

      if (shopUpsertRes.error) {
        setSaving(false);
        setErrorMsg(shopUpsertRes.error);
        return;
      }
      if (shopUpsertRes.tableMissing) {
        setShopsTableExists(false);
        if (!editingId) {
          setSaving(false);
          setErrorMsg(t.admin.sqlSetupDesc);
          return;
        }
      }

      const validProducts = shopProducts
        .filter((p) => p.nameFr.trim().length > 0)
        .map((p, idx) => ({
          ...p,
          priceMad:
            p.priceMad !== undefined &&
            !Number.isNaN(Number(p.priceMad)) &&
            Number(p.priceMad) > 0
              ? Number(p.priceMad)
              : undefined,
          displayOrder: idx + 1,
        }));

      if (validProducts.length > 0 || productsTableExists) {
        const prodRes = await replaceSupabaseShopProducts(
          targetSlug,
          targetName,
          validProducts
        );
        if (prodRes.error) {
          setSaving(false);
          setErrorMsg(prodRes.error);
          return;
        }
        if (prodRes.tableMissing) {
          setProductsTableExists(false);
        }
      }

      setSaving(false);
      notifyChange();
      setShowForm(false);
      setEditingId(null);
      setEditingOriginalSlug(null);
      setFeedback(t.admin.savedFeedback);
      return;
    }

    if (form.isActive && !form.writtenAuthorizationConfirmed) {
      setErrorMsg(t.admin.shopAuthError);
      return;
    }

    const payload: ShopInput = {
      ...form,
      name: form.name.trim(),
      headlineFr: form.headlineFr?.trim() || undefined,
      headlineAr: form.headlineAr?.trim() || undefined,
      descriptionFr: form.descriptionFr.trim(),
      descriptionAr: form.descriptionAr.trim(),
      whatsappNumber: form.whatsappNumber.trim(),
      bannerUrl: form.bannerUrl?.trim() || undefined,
      logoUrl: form.logoUrl?.trim() || undefined,
      facebookUrl: form.facebookUrl?.trim() || undefined,
      instagramUrl: form.instagramUrl?.trim() || undefined,
      tiktokUrl: form.tiktokUrl?.trim() || undefined,
      youtubeUrl: form.youtubeUrl?.trim() || undefined,
    };

    try {
      if (editingId) {
        await service.updateShop(editingId, payload);
      } else {
        await service.createShop(payload);
      }
      notifyChange();
      setShowForm(false);
      setEditingId(null);
      setFeedback(t.admin.savedFeedback);
    } catch {
      setErrorMsg(t.admin.shopAuthError);
    }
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
      const meta = sbMetaByShopId.get(deleteTarget.id);
      const { error } = await deleteSupabaseShopFull({
        shopSlug: deleteTarget.slug,
        boutiqueName: deleteTarget.name,
        liveIds: meta?.liveIds ?? [],
      });
      if (error) {
        setDeleteTarget(null);
        setErrorMsg(error);
        return;
      }
      setShops((prev) => prev.filter((item) => item.id !== deleteTarget.id));
    } else {
      await service.deleteShop(deleteTarget.id);
    }

    setDeleteTarget(null);
    setFeedback(t.admin.rejectedFeedback);
    notifyChange();
  };

  const getDuplicateMatchForShop = (shop: Shop) => {
    const others = shops.filter((s) => s.id !== shop.id);
    if (others.length === 0) return null;
    const hits = findSimilarBoutiques(shop.name, shop.whatsappNumber, others);
    if (hits.length === 0) return null;
    const scoreTarget = (candidate: Shop): number => {
      const meta = sbMetaByShopId.get(candidate.id);
      let s = 0;
      if (candidate.id.startsWith('sb-shop-rec-')) s += 20;
      if (candidate.headlineFr || candidate.logoUrl || candidate.bannerUrl) s += 10;
      if ((meta?.products.length ?? 0) > 0) s += 6;
      if ((meta?.verifiedLivesCount ?? 0) > 0) s += 2;
      return s;
    };
    const ranked = [...hits].sort((a, b) => scoreTarget(b.shop) - scoreTarget(a.shop));
    return ranked[0] ?? null;
  };

  const openMergeModal = (sourceShop: Shop, preferredTargetId?: string) => {
    const firstCandidate = shops.find((s) => s.id !== sourceShop.id);
    setMergeSource(sourceShop);
    setMergeTargetId(preferredTargetId || firstCandidate?.id || '');
    setErrorMsg(null);
  };

  const handleMergeConfirm = async () => {
    if (!mergeSource || !mergeTargetId) return;
    const targetShop = shops.find((s) => s.id === mergeTargetId);
    if (!targetShop) return;

    const activeSession = await requireAdminSession();
    if (!activeSession) {
      setMergeSource(null);
      setErrorMsg(t.admin.authRequiredError);
      return;
    }

    setMerging(true);
    setErrorMsg(null);

    if (isSupabaseConfigured) {
      const sourceMeta = sbMetaByShopId.get(mergeSource.id);
      const { error } = await mergeSupabaseBoutiques({
        sourceShopSlug: mergeSource.slug,
        sourceLiveIds: sourceMeta?.liveIds ?? [],
        targetShop,
      });
      setMerging(false);
      if (error) {
        setMergeSource(null);
        setErrorMsg(error);
        return;
      }
    } else {
      const sourceLives = await service.getLivesByShopId(mergeSource.id);
      for (const l of sourceLives) {
        await service.updateLive(l.id, { shopId: targetShop.id });
      }
      await service.deleteShop(mergeSource.id);
      setMerging(false);
    }

    setMergeSource(null);
    setFeedback(t.admin.mergedFeedback);
    notifyChange();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-ink">{t.admin.shopsTitle}</h1>
        {!showForm && (
          <button
            type="button"
            onClick={startCreate}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.admin.newShop}</span>
          </button>
        )}
      </div>

      {isSupabaseConfigured && (!shopsTableExists || !productsTableExists) && (
        <div className="bg-surface border border-accent-amber/35 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Database className="w-5 h-5 text-accent-amber shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-ink">{t.admin.sqlSetupTitle}</h2>
                <p className="text-xs text-ink-muted max-w-3xl">{t.admin.sqlSetupDesc}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-semibold text-ink bg-surface-elevated border border-border-hairline hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
            >
              {sqlCopied ? (
                <Check className="w-3.5 h-3.5 text-whatsapp shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{sqlCopied ? t.admin.sqlCopied : t.admin.copySql}</span>
            </button>
          </div>
          <pre
            dir="ltr"
            className="p-3 rounded-md bg-canvas border border-border-hairline text-[11px] text-ink-muted overflow-x-auto max-h-48"
          >
            {SUPABASE_ENRICHED_SHOPS_SQL}
          </pre>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="p-3.5 rounded-md bg-whatsapp-soft border border-whatsapp/25 text-sm font-medium text-whatsapp"
        >
          {feedback}
        </div>
      )}

      {!showForm && errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded-md bg-live-red-soft border border-live-red/30 text-sm font-medium text-live-red"
        >
          {errorMsg}
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-border-hairline rounded-xl p-6 space-y-6"
          noValidate
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-border-hairline">
            <h2 className="text-xl font-semibold text-ink">
              {editingId ? t.admin.editShop : t.admin.newShop}
            </h2>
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
            <div>
              <label htmlFor="shop-name" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.shopName} *
              </label>
              <input
                id="shop-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="shop-whatsapp" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.shopWhatsapp}
              </label>
              <input
                id="shop-whatsapp"
                type="tel"
                dir="ltr"
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                placeholder="+212661248910"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none tabular-nums"
              />
              <p className="text-xs text-ink-muted mt-1">{t.admin.shopWhatsappHint}</p>
            </div>

            <div>
              <label htmlFor="shop-headline-fr" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.shopHeadlineFr}
              </label>
              <input
                id="shop-headline-fr"
                type="text"
                value={form.headlineFr ?? ''}
                onChange={(e) => setForm({ ...form, headlineFr: e.target.value })}
                placeholder="Caftans haute couture & créations sur mesure"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="shop-headline-ar" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.shopHeadlineAr}
              </label>
              <input
                id="shop-headline-ar"
                type="text"
                dir="rtl"
                value={form.headlineAr ?? ''}
                onChange={(e) => setForm({ ...form, headlineAr: e.target.value })}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div>
              <ImageUploadField
                id="shop-banner-url"
                label={t.admin.shopBannerUrl}
                hint={t.admin.shopMediaHint}
                value={form.bannerUrl ?? ''}
                onChange={(nextUrl) => setForm({ ...form, bannerUrl: nextUrl })}
                folder="shops"
                placeholder="https://..."
                showAdminSqlHelper
              />
            </div>

            <div>
              <ImageUploadField
                id="shop-logo-url"
                label={t.admin.shopLogoUrl}
                hint={t.admin.shopMediaHint}
                value={form.logoUrl ?? ''}
                onChange={(nextUrl) => setForm({ ...form, logoUrl: nextUrl })}
                folder="shops"
                placeholder="https://..."
                previewAspect="square"
                showAdminSqlHelper
              />
            </div>

            <div>
              <label htmlFor="shop-city" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.shopCity}
              </label>
              <select
                id="shop-city"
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
              <label htmlFor="shop-category" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.shopCategory}
              </label>
              <select
                id="shop-category"
                value={form.primaryCategory}
                onChange={(e) => setForm({ ...form, primaryCategory: e.target.value as Category })}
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
              <label htmlFor="shop-desc-fr" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.shopDescFr}
              </label>
              <textarea
                id="shop-desc-fr"
                rows={3}
                value={form.descriptionFr}
                onChange={(e) => setForm({ ...form, descriptionFr: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="shop-desc-ar" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.shopDescAr}
              </label>
              <textarea
                id="shop-desc-ar"
                rows={3}
                dir="rtl"
                value={form.descriptionAr}
                onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="shop-tt" className="block text-xs font-semibold text-ink-muted mb-1.5">
                TikTok URL
              </label>
              <input
                id="shop-tt"
                type="url"
                dir="ltr"
                value={form.tiktokUrl ?? ''}
                onChange={(e) => setForm({ ...form, tiktokUrl: e.target.value })}
                placeholder="https://www.tiktok.com/@..."
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="shop-ig" className="block text-xs font-semibold text-ink-muted mb-1.5">
                Instagram URL
              </label>
              <input
                id="shop-ig"
                type="url"
                dir="ltr"
                value={form.instagramUrl ?? ''}
                onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                placeholder="https://www.instagram.com/..."
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="shop-fb" className="block text-xs font-semibold text-ink-muted mb-1.5">
                Facebook URL
              </label>
              <input
                id="shop-fb"
                type="url"
                dir="ltr"
                value={form.facebookUrl ?? ''}
                onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
                placeholder="https://www.facebook.com/..."
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="shop-yt" className="block text-xs font-semibold text-ink-muted mb-1.5">
                YouTube URL
              </label>
              <input
                id="shop-yt"
                type="url"
                dir="ltr"
                value={form.youtubeUrl ?? ''}
                onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })}
                placeholder="https://www.youtube.com/..."
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              />
            </div>

            {!isSupabaseConfigured && (
              <div>
                <label htmlFor="shop-visual" className="block text-xs font-semibold text-ink-muted mb-1.5">
                  {t.admin.shopVisual}
                </label>
                <select
                  id="shop-visual"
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
            )}
          </div>

          {/* Shop Products Editor (Supabase) */}
          {isSupabaseConfigured && (
            <div className="space-y-4 pt-4 border-t border-border-hairline">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-sm font-semibold text-ink">{t.admin.shopProductsSection}</h3>
                <button
                  type="button"
                  onClick={handleAddProduct}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-semibold text-ink bg-surface-elevated border border-border-hairline rounded-md hover:bg-surface-muted transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.admin.addProduct}</span>
                </button>
              </div>

              {shopProducts.map((product, index) => (
                <div
                  key={product.id ?? `shop-prod-${index}`}
                  className="p-4 rounded-lg bg-canvas border border-border-hairline space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-ink-muted mb-1">
                        {t.admin.productNameFr}
                      </label>
                      <input
                        type="text"
                        value={product.nameFr}
                        onChange={(e) =>
                          handleUpdateProduct(index, { nameFr: e.target.value })
                        }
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
                        onChange={(e) =>
                          handleUpdateProduct(index, { nameAr: e.target.value })
                        }
                        className="w-full min-h-[44px] px-3 py-2 text-sm bg-surface border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-ink-muted mb-1">
                        {t.admin.productPriceMad}
                      </label>
                      <input
                        type="number"
                        dir="ltr"
                        min={0}
                        value={product.priceMad ?? ''}
                        onChange={(e) =>
                          handleUpdateProduct(index, {
                            priceMad: e.target.value ? Number(e.target.value) : undefined,
                          })
                        }
                        className="w-full min-h-[44px] px-3 py-2 text-sm bg-surface border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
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
                    <div className="md:col-span-3">
                      <ImageUploadField
                        label={t.admin.productImageUrl}
                        labelClassName="block text-xs font-medium text-ink-muted mb-1"
                        value={product.imageUrl ?? ''}
                        onChange={(nextUrl) =>
                          handleUpdateProduct(index, { imageUrl: nextUrl })
                        }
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
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium text-live-red hover:bg-live-red-soft rounded-md transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{t.admin.removeProduct}</span>
                    </button>
                  </div>
                </div>
              ))}

              {shopProducts.length > 0 && (
                <button
                  type="button"
                  onClick={handleAddProduct}
                  className="inline-flex items-center justify-center gap-1.5 w-full min-h-[42px] px-3 py-2 text-xs font-semibold text-ink bg-surface-elevated border border-dashed border-border-hairline rounded-md hover:bg-surface-muted transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.admin.addProduct}</span>
                </button>
              )}
            </div>
          )}

          <div className="space-y-3 pt-4 border-t border-border-hairline">
            {!isSupabaseConfigured && (
              <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-ink">
                <input
                  type="checkbox"
                  checked={form.writtenAuthorizationConfirmed}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      writtenAuthorizationConfirmed: e.target.checked,
                      isActive: e.target.checked ? form.isActive : false,
                    })
                  }
                  className="w-4 h-4 accent-whatsapp"
                />
                <span>{t.admin.shopAuthorization}</span>
              </label>
            )}

            <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-ink">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                className="w-4 h-4 accent-whatsapp"
              />
              <span>{t.admin.shopActive}</span>
            </label>

            <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-ink">
              <input
                type="checkbox"
                checked={form.isVerified}
                onChange={(e) => setForm({ ...form, isVerified: e.target.checked })}
                className="w-4 h-4 accent-whatsapp"
              />
              <span>{t.admin.shopVerified}</span>
            </label>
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
              disabled={saving}
              className="min-h-[44px] px-5 py-2 text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 disabled:opacity-60 rounded-md transition-colors"
            >
              {t.admin.save}
            </button>
          </div>
        </form>
      )}

      {/* Shops List Table */}
      <div className="bg-surface border border-border-hairline rounded-xl overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-ink-muted">...</div>
        ) : shops.length === 0 ? (
          <div className="p-8 text-center text-sm text-ink-muted">
            {t.admin.supabaseShopsEmpty}
          </div>
        ) : (
          <table className="w-full text-start border-collapse">
            <thead>
              <tr className="border-b border-border-hairline text-xs font-semibold text-ink-muted bg-surface-elevated">
                <th className="py-3.5 px-4 text-start">{t.admin.shopName}</th>
                <th className="py-3.5 px-4 text-start">{t.admin.shopCity}</th>
                <th className="py-3.5 px-4 text-start">{t.admin.shopCategory}</th>
                <th className="py-3.5 px-4 text-start">{t.admin.statusCol}</th>
                <th className="py-3.5 px-4 text-end">{t.admin.actionsCol}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline text-sm">
              {shops.map((shop) => {
                const sbMeta = sbMetaByShopId.get(shop.id);
                const topDuplicate = getDuplicateMatchForShop(shop);
                return (
                  <tr key={shop.id} className="hover:bg-surface-elevated/50">
                    <td className="py-3.5 px-4 font-medium text-ink">
                      <div className="flex items-center gap-2.5">
                        {shop.logoUrl && (
                          <img
                            src={shop.logoUrl}
                            alt=""
                            className="w-8 h-8 rounded object-cover border border-border-hairline shrink-0"
                          />
                        )}
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span>{shop.name}</span>
                            {shop.isVerified && (
                              <BadgeCheck
                                className="w-4 h-4 text-whatsapp shrink-0"
                                aria-label={t.liveDetail.verifiedShop}
                              />
                            )}
                          </div>
                          <div className="text-xs text-ink-muted tabular-nums" dir="ltr">
                            {shop.whatsappNumber}
                          </div>
                          {topDuplicate && (
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-accent-amber-soft border border-accent-amber/30 text-[11px] font-semibold text-accent-amber">
                              <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>
                                {t.admin.potentialDuplicateBadge.replace(
                                  '{name}',
                                  topDuplicate.shop.name
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-ink-muted">{t.cities[shop.city]}</td>
                    <td className="py-3.5 px-4 text-ink-muted">
                      {t.categories[shop.primaryCategory]}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-xs space-y-0.5">
                        <div className={shop.isActive ? 'text-whatsapp font-semibold' : 'text-ink-muted'}>
                          {shop.isActive ? t.admin.statusActive : t.admin.statusInactive}
                        </div>
                        {isSupabaseConfigured && sbMeta ? (
                          <div className="text-ink-muted tabular-nums">
                            {t.admin.livesCountLabel}: {sbMeta.liveIds.length} ·{' '}
                            {t.shopsPage.productsCount.replace(
                              '{count}',
                              String(sbMeta.products.length)
                            )}
                          </div>
                        ) : (
                          <div className="text-ink-muted">
                            {shop.writtenAuthorizationConfirmed
                              ? t.admin.statusAuthorized
                              : t.admin.statusUnauthorized}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/boutiques/${shop.slug}`}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-ink-muted bg-canvas border border-border-hairline rounded-md hover:text-ink hover:bg-surface-muted transition-colors whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.shopsPage.viewShop}</span>
                        </Link>
                        <button
                          type="button"
                          onClick={() => startEdit(shop)}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-ink bg-canvas border border-border-hairline rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.admin.edit}</span>
                        </button>
                        {shops.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => openMergeModal(shop, topDuplicate?.shop.id)}
                            className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                              topDuplicate
                                ? 'text-accent-amber bg-accent-amber-soft border border-accent-amber/35 hover:bg-accent-amber/20'
                                : 'text-accent-blue bg-accent-blue-soft border border-accent-blue/25 hover:bg-accent-blue/20'
                            }`}
                          >
                            <GitMerge className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{t.admin.mergeBtn}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(shop)}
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

      {mergeSource && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          role="dialog"
          aria-modal="true"
          aria-labelledby="merge-shop-title"
        >
          <div className="w-full max-w-md bg-surface border border-border-hairline rounded-xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-border-hairline">
              <div className="flex items-center gap-2">
                <GitMerge className="w-5 h-5 text-accent-blue shrink-0" aria-hidden="true" />
                <h2 id="merge-shop-title" className="text-base font-bold text-ink">
                  {t.admin.mergeTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setMergeSource(null)}
                aria-label={t.admin.closePreview}
                className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] text-ink-muted hover:text-ink rounded-md hover:bg-surface-muted transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
              {t.admin.mergeDesc.replace('{source}', mergeSource.name)}
            </p>

            <div>
              <label
                htmlFor="merge-target-select"
                className="block text-xs font-semibold text-ink-muted mb-1.5"
              >
                {t.admin.mergeTargetLabel}
              </label>
              <select
                id="merge-target-select"
                value={mergeTargetId}
                onChange={(e) => setMergeTargetId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              >
                {shops
                  .filter((s) => s.id !== mergeSource.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({t.cities[s.city]})
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border-hairline">
              <button
                type="button"
                onClick={() => setMergeSource(null)}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-ink bg-surface-elevated border border-border-hairline rounded-md hover:bg-surface-muted transition-colors"
              >
                {t.admin.cancel}
              </button>
              <button
                type="button"
                disabled={merging || !mergeTargetId}
                onClick={() => void handleMergeConfirm()}
                className="min-h-[44px] px-4 py-2 text-sm font-semibold text-canvas bg-accent-blue hover:opacity-90 disabled:opacity-60 rounded-md transition-colors"
              >
                {t.admin.mergeConfirmBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.admin.confirmDeleteShopTitle}
        body={t.admin.confirmDeleteShopBody}
        confirmLabel={t.admin.confirmAction}
        cancelLabel={t.admin.cancel}
        onConfirm={() => void handleDeleteConfirm()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
