import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Edit3,
  Image as ImageIcon,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import type { Live, Product } from '../types/database';
import { ImageUploadField } from './ImageUploadField';

interface LiveProductsScreenProps {
  live: Live;
  onBack: () => void;
}

const MIN_PRODUCTS_RECOMMENDED = 3;
const MAX_PRODUCTS_LIMIT = 30;

export function LiveProductsScreen({ live, onBack }: LiveProductsScreenProps) {
  const { t, dir } = useI18n();
  const { user, profile, seller } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [priceMad, setPriceMad] = useState('');
  const [size, setSize] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [imageUrl, setImageUrl] = useState('');

  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    setErrorMsg(null);
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('live_id', live.id)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) {
      setErrorMsg(error.message);
    } else {
      setProducts((data as Product[]) || []);
    }
    setLoading(false);
  }, [live.id]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  if (!user || !seller) return null;

  const resetForm = () => {
    setEditingProduct(null);
    setName('');
    setPriceMad('');
    setSize('');
    setQuantity('1');
    setImageUrl('');
  };

  const startEdit = (product: Product) => {
    setEditingProduct(product);
    setName(product.name);
    setPriceMad(String(product.price_mad));
    setSize(product.size || '');
    setQuantity(String(product.quantity));
    setImageUrl(product.image_url || '');
    setErrorMsg(null);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setErrorMsg(null);

    if (profile?.is_blocked) {
      setErrorMsg(t.app.blockedBanner);
      return;
    }

    if (!editingProduct && products.length >= MAX_PRODUCTS_LIMIT) {
      setErrorMsg(t.products.maxReached);
      return;
    }

    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setErrorMsg(t.validation.productNameLength);
      return;
    }

    const parsedPrice = Number(priceMad);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setErrorMsg(t.validation.pricePositive);
      return;
    }

    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty) || parsedQty < 0) {
      setErrorMsg(t.validation.quantityInvalid);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        live_id: live.id,
        seller_id: seller.id,
        name: trimmedName,
        price_mad: Number(parsedPrice.toFixed(2)),
        size: size.trim() || null,
        quantity: parsedQty,
        image_url: imageUrl || null,
      };

      if (editingProduct) {
        const { error } = await supabase
          .from('products')
          .update(payload)
          .eq('id', editingProduct.id)
          .eq('seller_id', seller.id);
        if (error) {
          setErrorMsg(error.message);
          return;
        }
      } else {
        const { error } = await supabase.from('products').insert({
          ...payload,
          status: 'available',
          sort_order: products.length,
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
      }

      resetForm();
      await fetchProducts();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleSold = async (product: Product) => {
    if (!supabase || profile?.is_blocked) return;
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
        prev.map((p) => (p.id === product.id ? { ...p, status: nextStatus } : p))
      );
    }
    setBusyId(null);
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!supabase || profile?.is_blocked) return;
    setBusyId(productId);
    setErrorMsg(null);
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', productId)
      .eq('seller_id', seller.id);

    if (error) {
      setErrorMsg(error.message);
    } else {
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      setConfirmDeleteId(null);
      if (editingProduct?.id === productId) resetForm();
    }
    setBusyId(null);
  };

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
  const countLabel = t.products.countProgress.replace('{count}', String(products.length));

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label={t.app.back}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        >
          <BackIcon className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 truncate">
            {t.products.screenTitle}
          </h1>
          <p className="text-xs text-slate-600 truncate">
            {live.title} · <span className="tabular-nums font-semibold">{countLabel}</span>
          </p>
        </div>
      </div>

      {/* Indication 3 à 30 produits */}
      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
        <span>{t.products.rangeHint}</span>
        {products.length < MIN_PRODUCTS_RECOMMENDED && (
          <span className="font-semibold text-amber-800">{t.products.minWarning}</span>
        )}
      </div>

      {/* Formulaire d'ajout / édition */}
      <form
        onSubmit={handleSaveProduct}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
        noValidate
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            {editingProduct ? t.products.editTitle : t.products.addTitle}
          </h2>
          {editingProduct && (
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[40px] px-3 text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              {t.app.cancel}
            </button>
          )}
        </div>

        <ImageUploadField
          label={t.products.photoLabel}
          uploadLabel={t.products.uploadPhoto}
          changeLabel={t.products.changePhoto}
          value={imageUrl}
          onChange={setImageUrl}
          userId={user.id}
          folder="products"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5 sm:col-span-2">
            <span className="text-sm font-semibold text-slate-900">
              {t.products.nameLabel} {t.app.requiredMark}
            </span>
            <input
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.products.namePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-900">
              {t.products.priceLabel} {t.app.requiredMark}
            </span>
            <input
              type="number"
              required
              min="1"
              step="0.5"
              dir="ltr"
              value={priceMad}
              onChange={(e) => setPriceMad(e.target.value)}
              placeholder={t.products.pricePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-900">
              {t.products.quantityLabel} {t.app.requiredMark}
            </span>
            <input
              type="number"
              required
              min="0"
              step="1"
              dir="ltr"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5 sm:col-span-2">
            <span className="text-sm font-semibold text-slate-900">{t.products.sizeLabel}</span>
            <input
              type="text"
              maxLength={40}
              value={size}
              onChange={(e) => setSize(e.target.value)}
              placeholder={t.products.sizePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </label>
        </div>

        {errorMsg && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={
            saving ||
            Boolean(profile?.is_blocked) ||
            (!editingProduct && products.length >= MAX_PRODUCTS_LIMIT)
          }
          className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-base font-semibold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {saving
              ? t.app.saving
              : editingProduct
                ? t.products.updateButton
                : t.products.addButton}
          </span>
        </button>
      </form>

      {/* Liste des produits avec bouton "Vendu" en 1 clic */}
      {loading ? (
        <div className="py-8 text-center text-sm text-slate-500">{t.app.loading}</div>
      ) : products.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          {t.products.emptyList}
        </div>
      ) : (
        <div className="space-y-3">
          {products.map((product) => {
            const isSold = product.status === 'sold_out';
            const isBusy = busyId === product.id;

            return (
              <div
                key={product.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3"
              >
                <div className="flex items-start gap-3">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-slate-400" aria-hidden="true" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <h3
                      className={`text-base font-bold truncate ${
                        isSold ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {product.name}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                      <span className="font-bold text-slate-900 tabular-nums">
                        {product.price_mad} {t.app.currency}
                      </span>
                      {product.size && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{product.size}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {t.products.stockLabel}: {product.quantity}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={isSold ? 'font-bold text-red-700' : 'font-semibold text-teal-800'}>
                        {t.statuses.product[product.status]}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleSold(product)}
                    className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap ${
                      isSold
                        ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : isSold ? (
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Check className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {isSold ? t.products.markAvailableButton : t.products.markSoldButton}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => startEdit(product)}
                    aria-label={t.app.edit}
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-4 w-4" aria-hidden="true" />
                  </button>

                  {confirmDeleteId === product.id ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDeleteProduct(product.id)}
                      className="min-h-[44px] rounded-xl bg-red-700 px-3 py-2 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap"
                    >
                      {t.app.confirmDelete}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(product.id)}
                      aria-label={t.app.delete}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-red-700 hover:border-red-200"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
