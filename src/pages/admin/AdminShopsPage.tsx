import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Pencil, Plus, Trash2 } from 'lucide-react';
import { ARTWORK_THEMES, CATEGORIES, CITIES } from '../../config';
import { useAuth } from '../../context/AuthContext';
import { useDataService } from '../../context/DataContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  deleteSupabaseLivesByIds,
  fetchSupabaseBoutiques,
  isSupabaseConfigured,
  updateSupabaseLivesByIds,
  type SupabaseBoutiqueSummary,
} from '../../lib/supabase';
import type { ArtworkTheme, Category, City, Shop, ShopInput } from '../../types';
import { cleanWhatsAppNumber, isValidWhatsAppNumber } from '../../utils/whatsapp';
import { ConfirmDialog } from '../../components/ConfirmDialog';

const EMPTY_SHOP_FORM: ShopInput = {
  name: '',
  descriptionFr: '',
  descriptionAr: '',
  city: 'Casablanca',
  primaryCategory: 'Mode & Caftans',
  whatsappNumber: '+212',
  facebookUrl: '',
  instagramUrl: '',
  tiktokUrl: '',
  youtubeUrl: '',
  visual: 'caftan-atelier',
  isVerified: false,
  writtenAuthorizationConfirmed: false,
  isActive: false,
};

export function AdminShopsPage() {
  const { service, revision, notifyChange } = useDataService();
  const { requireAdminSession } = useAuth();
  const { t } = useLanguage();

  const [shops, setShops] = useState<Shop[]>([]);
  const [sbMetaByShopId, setSbMetaByShopId] = useState<Map<string, SupabaseBoutiqueSummary>>(
    () => new Map()
  );
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<ShopInput>(EMPTY_SHOP_FORM);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Shop | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);

    if (isSupabaseConfigured) {
      fetchSupabaseBoutiques().then(({ boutiques, error }) => {
        if (!active) return;
        if (error) {
          setErrorMsg(error);
        }
        const metaMap = new Map<string, SupabaseBoutiqueSummary>();
        const list = boutiques.map((item) => {
          metaMap.set(item.shop.id, item);
          return item.shop;
        });
        setSbMetaByShopId(metaMap);
        setShops(list);
        setLoading(false);
      });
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
    setForm(EMPTY_SHOP_FORM);
    setErrorMsg(null);
    setFeedback(null);
    setShowForm(true);
  };

  const startEdit = (shop: Shop) => {
    setEditingId(shop.id);
    setForm({
      name: shop.name,
      descriptionFr: shop.descriptionFr,
      descriptionAr: shop.descriptionAr,
      city: shop.city,
      primaryCategory: shop.primaryCategory,
      whatsappNumber: shop.whatsappNumber,
      facebookUrl: shop.facebookUrl ?? '',
      instagramUrl: shop.instagramUrl ?? '',
      tiktokUrl: shop.tiktokUrl ?? '',
      youtubeUrl: shop.youtubeUrl ?? '',
      visual: shop.visual ?? 'caftan-atelier',
      isVerified: shop.isVerified,
      writtenAuthorizationConfirmed: shop.writtenAuthorizationConfirmed,
      isActive: shop.isActive,
    });
    setErrorMsg(null);
    setFeedback(null);
    setShowForm(true);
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

    if (isSupabaseConfigured) {
      if (!editingId) return;
      const meta = sbMetaByShopId.get(editingId);
      if (!meta) return;

      const { error } = await updateSupabaseLivesByIds(meta.liveIds, {
        boutique_name: form.name.trim(),
        city: form.city,
        category: form.primaryCategory,
        whatsapp_number: cleanWhatsAppNumber(form.whatsappNumber),
        is_verified: form.isVerified,
      });

      if (error) {
        setErrorMsg(error);
        return;
      }

      notifyChange();
      setShowForm(false);
      setEditingId(null);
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
      descriptionFr: form.descriptionFr.trim(),
      descriptionAr: form.descriptionAr.trim(),
      whatsappNumber: form.whatsappNumber.trim(),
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
      const ids = meta?.liveIds ?? [];
      const { error } = await deleteSupabaseLivesByIds(ids);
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

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-ink">{t.admin.shopsTitle}</h1>
        {!showForm &&
          (isSupabaseConfigured ? (
            <Link
              to="/admin/lives"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.admin.addShopViaLive}</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t.admin.newShop}</span>
            </button>
          ))}
      </div>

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
                {t.admin.shopWhatsapp} *
              </label>
              <input
                id="shop-whatsapp"
                type="tel"
                dir="ltr"
                required
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                placeholder="+212661248910"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none tabular-nums"
              />
              <p className="text-xs text-ink-muted mt-1">{t.admin.shopWhatsappHint}</p>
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

            {!isSupabaseConfigured && (
              <>
                <div>
                  <label htmlFor="shop-desc-fr" className="block text-xs font-semibold text-ink-muted mb-1.5">
                    {t.admin.shopDescFr} *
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
              </>
            )}
          </div>

          <div className="space-y-3 pt-4 border-t border-border-hairline">
            {!isSupabaseConfigured && (
              <>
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

                <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-ink">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="w-4 h-4 accent-whatsapp"
                  />
                  <span>{t.admin.shopActive}</span>
                </label>
              </>
            )}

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
              className="min-h-[44px] px-5 py-2 text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 rounded-md transition-colors"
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
                return (
                  <tr key={shop.id} className="hover:bg-surface-elevated/50">
                    <td className="py-3.5 px-4 font-medium text-ink">
                      <div className="flex items-center gap-1.5">
                        <span>{shop.name}</span>
                        {shop.isVerified && (
                          <BadgeCheck
                            className="w-4 h-4 text-whatsapp shrink-0"
                            aria-label={t.liveDetail.verifiedShop}
                          />
                        )}
                      </div>
                      <span className="text-xs text-ink-muted tabular-nums" dir="ltr">
                        {shop.whatsappNumber}
                      </span>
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
                            {t.admin.livesCountLabel}: {sbMeta.liveIds.length}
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
                        <button
                          type="button"
                          onClick={() => startEdit(shop)}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-ink bg-canvas border border-border-hairline rounded-md hover:bg-surface-muted transition-colors whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{t.admin.edit}</span>
                        </button>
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
