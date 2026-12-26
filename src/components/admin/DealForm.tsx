import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Film, ImagePlus, Star, Trash2, Upload, X } from 'lucide-react';
import type { AdminDealStatus, DealRow, PriceMove } from '../../types/deal';
import {
  generateLockToken,
  sanitizeMediaList,
  sanitizeMediaUrl,
} from '../../utils/dealMapper';
import { sanitizeWhatsappTarget } from '../../utils/format';
import { uploadDealMediaFile } from '../../utils/storage';

export interface DealPayload {
  deal_id: string;
  date: string;
  status: AdminDealStatus;
  expires_at: string;
  title: string;
  vendor_alias: string;
  image_url: string;
  media_urls: string[];
  video_url: string | null;
  whatsapp_target: string;
  start_price: number;
  floor_price: number;
  current_price: number;
  step_down_max: number;
  step_up_max: number;
  last_move: PriceMove;
  initial_stock: number;
  remaining_stock: number;
  price_epoch: number;
  lock_token: string;
}

interface DealFormProps {
  editingDeal: DealRow | null;
  saving: boolean;
  onSubmit: (payload: DealPayload, editingId: string | null) => Promise<boolean>;
  onCancelEdit: () => void;
}

function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function defaultExpiryLocal(): string {
  return toDatetimeLocalValue(new Date(Date.now() + 24 * 3600 * 1000).toISOString());
}

function todayDateString(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function defaultDealId(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `SL-${d.getFullYear()}-${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
}

const INPUT_CLASS =
  'w-full rounded-lg border border-[#DCDCD5] bg-white px-3 py-2.5 text-sm text-[#141413] placeholder:text-[#9A9A92] focus:border-[#0E6F4E] focus:outline-none focus:ring-2 focus:ring-[#0E6F4E]/15';

export function DealForm({ editingDeal, saving, onSubmit, onCancelEdit }: DealFormProps) {
  const [dealId, setDealId] = useState(defaultDealId());
  const [title, setTitle] = useState('');
  const [vendorAlias, setVendorAlias] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [mediaUrls, setMediaUrls] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState('');
  const [whatsappTarget, setWhatsappTarget] = useState('212694835695');
  const [startPrice, setStartPrice] = useState('');
  const [floorPrice, setFloorPrice] = useState('');
  const [currentPrice, setCurrentPrice] = useState('');
  const [stepDownMax, setStepDownMax] = useState('30');
  const [stepUpMax, setStepUpMax] = useState('20');
  const [lastMove, setLastMove] = useState<PriceMove>('hold');
  const [initialStock, setInitialStock] = useState('20');
  const [remainingStock, setRemainingStock] = useState('20');
  const [expiresAt, setExpiresAt] = useState(defaultExpiryLocal());
  const [status, setStatus] = useState<AdminDealStatus>('planned');
  const [formError, setFormError] = useState<string | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [mediaMessage, setMediaMessage] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setFormError(null);
    setMediaMessage(null);
    if (editingDeal) {
      const normalizedMedia = sanitizeMediaList(editingDeal.media_urls, editingDeal.image_url);
      setDealId(editingDeal.deal_id);
      setTitle(editingDeal.title);
      setVendorAlias(editingDeal.vendor_alias);
      setMediaUrls(normalizedMedia);
      setImageUrl(normalizedMedia[0] ?? editingDeal.image_url);
      setVideoUrl(editingDeal.video_url ?? '');
      setWhatsappTarget(editingDeal.whatsapp_target);
      setStartPrice(String(editingDeal.start_price));
      setFloorPrice(String(editingDeal.floor_price));
      setCurrentPrice(String(editingDeal.current_price));
      setStepDownMax(String(editingDeal.step_down_max));
      setStepUpMax(String(editingDeal.step_up_max));
      setLastMove(editingDeal.last_move);
      setInitialStock(String(editingDeal.initial_stock));
      setRemainingStock(String(editingDeal.remaining_stock));
      setExpiresAt(toDatetimeLocalValue(editingDeal.expires_at));
      setStatus(editingDeal.status);
    } else {
      setDealId(defaultDealId());
      setTitle('');
      setVendorAlias('');
      setMediaUrls([]);
      setImageUrl('');
      setVideoUrl('');
      setWhatsappTarget('212694835695');
      setStartPrice('');
      setFloorPrice('');
      setCurrentPrice('');
      setStepDownMax('30');
      setStepUpMax('20');
      setLastMove('hold');
      setInitialStock('20');
      setRemainingStock('20');
      setExpiresAt(defaultExpiryLocal());
      setStatus('planned');
    }
  }, [editingDeal]);

  const handleImageFilesChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;

    setFormError(null);
    setMediaMessage(null);
    setUploadingImages(true);
    try {
      const targetDealId = dealId.trim() || defaultDealId();
      const uploaded: string[] = [];
      for (const file of files) {
        const publicUrl = await uploadDealMediaFile(file, targetDealId, 'image');
        uploaded.push(publicUrl);
      }
      setMediaUrls((prev) => {
        const next = sanitizeMediaList([...prev, ...uploaded]);
        setImageUrl(next[0] ?? '');
        return next;
      });
      setMediaMessage(
        `${uploaded.length} ${uploaded.length > 1 ? 'photos uploadées' : 'photo uploadée'} dans deal-media.`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erreur lors de l’upload des images.');
    } finally {
      setUploadingImages(false);
    }
  };

  const handleVideoFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setFormError(null);
    setMediaMessage(null);
    setUploadingVideo(true);
    try {
      const targetDealId = dealId.trim() || defaultDealId();
      const publicUrl = await uploadDealMediaFile(file, targetDealId, 'video');
      setVideoUrl(publicUrl);
      setMediaMessage('Vidéo uploadée dans deal-media.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erreur lors de l’upload de la vidéo.');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleSetPrimaryImage = (url: string) => {
    setMediaUrls((prev) => {
      const next = [url, ...prev.filter((item) => item !== url)];
      setImageUrl(next[0] ?? '');
      return next;
    });
  };

  const handleRemoveImage = (url: string) => {
    setMediaUrls((prev) => {
      const next = prev.filter((item) => item !== url);
      setImageUrl(next[0] ?? '');
      return next;
    });
  };

  const handleImageUrlInputChange = (nextValue: string) => {
    setImageUrl(nextValue);
    const safe = sanitizeMediaUrl(nextValue);
    if (safe) {
      setMediaUrls((prev) => {
        if (prev.length === 0) return [safe];
        if (prev.includes(safe)) return prev;
        return [safe, ...prev.slice(1)];
      });
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const trimmedDealId = dealId.trim();
    const trimmedTitle = title.trim();
    const trimmedVendor = vendorAlias.trim();

    const finalMediaUrls = sanitizeMediaList(mediaUrls, imageUrl);
    const safePrimaryImage = finalMediaUrls[0] ?? sanitizeMediaUrl(imageUrl);

    const trimmedVideo = videoUrl.trim();
    const safeVideo = trimmedVideo ? sanitizeMediaUrl(trimmedVideo) : null;
    if (trimmedVideo && !safeVideo) {
      setFormError('Indiquez une URL vidéo valide (https://... ou chemin /...).');
      return;
    }

    const cleanPhone = sanitizeWhatsappTarget(whatsappTarget);

    const start = Number(startPrice);
    const floor = Number(floorPrice);
    const current = currentPrice.trim() === '' ? start : Number(currentPrice);
    const stepDown = Number(stepDownMax);
    const stepUp = Number(stepUpMax);
    const stockInit = Math.floor(Number(initialStock));
    const stockRem = editingDeal ? Math.floor(Number(remainingStock)) : stockInit;
    const expiryDate = new Date(expiresAt);

    if (!trimmedDealId || !trimmedTitle || !trimmedVendor) {
      setFormError('Le code deal, le titre et le vendeur sont obligatoires.');
      return;
    }
    if (!safePrimaryImage) {
      setFormError('Uploadez au moins une photo ou indiquez une URL d’image valide.');
      return;
    }
    if (cleanPhone.length < 9 || cleanPhone.length > 15) {
      setFormError('Indiquez un numéro WhatsApp valide (ex. 212694835695).');
      return;
    }
    if (!Number.isFinite(start) || !Number.isFinite(floor) || start <= 0 || floor <= 0) {
      setFormError('Les prix de départ et plancher doivent être positifs.');
      return;
    }
    if (floor > start) {
      setFormError('Le prix plancher ne peut pas dépasser le prix de départ.');
      return;
    }
    if (!Number.isFinite(current) || current < floor || current > start) {
      setFormError('Le prix actuel doit être compris entre le plancher et le départ.');
      return;
    }
    if (!Number.isFinite(stepDown) || stepDown < 0 || !Number.isFinite(stepUp) || stepUp < 0) {
      setFormError('Les paliers max doivent être positifs ou nuls.');
      return;
    }
    if (!Number.isFinite(stockInit) || stockInit < 0 || !Number.isFinite(stockRem) || stockRem < 0) {
      setFormError('Le stock doit être un entier positif ou nul.');
      return;
    }
    if (stockRem > stockInit) {
      setFormError('Le stock restant ne peut pas dépasser le stock initial.');
      return;
    }
    if (Number.isNaN(expiryDate.getTime())) {
      setFormError('La date d’expiration est invalide.');
      return;
    }

    const nowEpoch = Math.floor(Date.now() / 1000);
    const priceChanged = !editingDeal || editingDeal.current_price !== current;
    const priceEpoch = priceChanged ? nowEpoch : editingDeal.price_epoch;
    const lockToken = priceChanged
      ? generateLockToken(current, priceEpoch)
      : editingDeal.lock_token;

    const effectiveStatus: AdminDealStatus =
      stockRem === 0 && status === 'active' ? 'sold_out' : status;

    const payload: DealPayload = {
      deal_id: trimmedDealId,
      date: editingDeal ? editingDeal.date : todayDateString(),
      status: effectiveStatus,
      expires_at: expiryDate.toISOString(),
      title: trimmedTitle,
      vendor_alias: trimmedVendor,
      image_url: safePrimaryImage,
      media_urls: finalMediaUrls,
      video_url: safeVideo,
      whatsapp_target: cleanPhone,
      start_price: start,
      floor_price: floor,
      current_price: current,
      step_down_max: stepDown,
      step_up_max: stepUp,
      last_move: lastMove,
      initial_stock: stockInit,
      remaining_stock: stockRem,
      price_epoch: priceEpoch,
      lock_token: lockToken,
    };

    const ok = await onSubmit(payload, editingDeal ? editingDeal.id : null);
    if (ok && !editingDeal) {
      setDealId(defaultDealId());
      setTitle('');
      setVendorAlias('');
      setMediaUrls([]);
      setImageUrl('');
      setVideoUrl('');
      setStartPrice('');
      setFloorPrice('');
      setCurrentPrice('');
      setInitialStock('20');
      setRemainingStock('20');
      setExpiresAt(defaultExpiryLocal());
      setStatus('planned');
      setLastMove('hold');
      setMediaMessage(null);
    }
  };

  const isBusy = saving || uploadingImages || uploadingVideo;

  return (
    <section className="rounded-xl border border-[#E5E5E0] bg-white p-5 sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-[#141413]">
            {editingDeal ? `Modifier · ${editingDeal.deal_id}` : 'Nouveau deal'}
          </h2>
          <p className="mt-0.5 text-xs text-[#5C5C57]">
            {editingDeal
              ? 'Les changements de prix régénèrent automatiquement le code lock_token.'
              : 'Créez une offre programmée ou activez-la immédiatement sur la page publique.'}
          </p>
        </div>

        {editingDeal && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DCDCD5] px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#F7F7F5] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Annuler</span>
          </button>
        )}
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="deal-id" className="mb-1.5 block text-xs font-medium text-[#141413]">
              Code deal (deal_id)
            </label>
            <input
              id="deal-id"
              type="text"
              required
              value={dealId}
              onChange={(e) => setDealId(e.target.value)}
              placeholder="SL-2026-1223"
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <label htmlFor="deal-title" className="mb-1.5 block text-xs font-medium text-[#141413]">
              Titre du produit
            </label>
            <input
              id="deal-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Machine à espresso compacte inox 20 bars"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="deal-vendor" className="mb-1.5 block text-xs font-medium text-[#141413]">
              Vendeur / ville
            </label>
            <input
              id="deal-vendor"
              type="text"
              required
              value={vendorAlias}
              onChange={(e) => setVendorAlias(e.target.value)}
              placeholder="Atelier Kafa · Casablanca"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="deal-whatsapp" className="mb-1.5 block text-xs font-medium text-[#141413]">
              Numéro WhatsApp
            </label>
            <input
              id="deal-whatsapp"
              type="tel"
              required
              value={whatsappTarget}
              onChange={(e) => setWhatsappTarget(e.target.value)}
              placeholder="212694835695"
              className={`${INPUT_CLASS} font-mono`}
            />
          </div>

          <div>
            <label htmlFor="deal-expires" className="mb-1.5 block text-xs font-medium text-[#141413]">
              Date d’expiration
            </label>
            <input
              id="deal-expires"
              type="datetime-local"
              required
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="deal-status" className="mb-1.5 block text-xs font-medium text-[#141413]">
              Statut
            </label>
            <select
              id="deal-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as AdminDealStatus)}
              className={INPUT_CLASS}
            >
              <option value="planned">Planifié (planned)</option>
              <option value="active">Actif (active)</option>
              <option value="sold_out">Épuisé (sold_out)</option>
              <option value="closed">Clôturé (closed)</option>
            </select>
          </div>
        </div>

        {/* Media upload section: multi-photos + video -> Supabase Storage bucket `deal-media` */}
        <div className="space-y-4 border-t border-[#ECECE7] pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-semibold text-[#141413]">
                Photos & vidéo du produit
              </h3>
              <p className="text-xs text-[#5C5C57]">
                Upload direct vers Supabase Storage (<span className="font-mono">deal-media</span>). La première photo reste synchronisée avec <span className="font-mono">image_url</span>.
              </p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Multi-images uploader */}
            <div className="space-y-3 rounded-xl border border-[#E5E5E0] bg-[#FAFAF8] p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
                  <ImagePlus className="h-4 w-4 text-[#0E6F4E]" aria-hidden="true" />
                  <span>Photos ({mediaUrls.length})</span>
                </span>

                <input
                  ref={imageInputRef}
                  id="deal-images-upload"
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => void handleImageFilesChange(e)}
                  className="sr-only"
                />
                <label
                  htmlFor="deal-images-upload"
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#0E6F4E]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#0E6F4E] transition-colors hover:bg-[#0E6F4E] hover:text-white cursor-pointer whitespace-nowrap ${
                    uploadingImages ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uploadingImages ? 'Upload en cours…' : 'Ajouter des photos'}</span>
                </label>
              </div>

              {mediaUrls.length > 0 && (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {mediaUrls.map((url, idx) => {
                    const isPrimary = idx === 0;
                    return (
                      <div
                        key={url}
                        className={`group relative overflow-hidden rounded-lg border bg-white ${
                          isPrimary ? 'border-[#0E6F4E] ring-2 ring-[#0E6F4E]/20' : 'border-[#DCDCD5]'
                        }`}
                      >
                        <div className="aspect-square bg-[#EFEFEB]">
                          <img
                            src={url}
                            alt={`Aperçu photo ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-1 border-t border-[#ECECE7] bg-white px-1.5 py-1">
                          {isPrimary ? (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#0E6F4E]">
                              <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                              <span>Principale</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSetPrimaryImage(url)}
                              className="text-[10px] font-medium text-[#5C5C57] hover:text-[#0E6F4E] cursor-pointer"
                            >
                              Principale
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRemoveImage(url)}
                            aria-label={`Supprimer la photo ${idx + 1}`}
                            className="flex h-5 w-5 items-center justify-center rounded text-[#5C5C57] hover:bg-[#B4432C]/10 hover:text-[#9A331F] cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div>
                <label htmlFor="deal-image" className="mb-1 block text-[11px] font-medium text-[#5C5C57]">
                  URL de l’image principale (option de secours)
                </label>
                <input
                  id="deal-image"
                  type="text"
                  value={imageUrl}
                  onChange={(e) => handleImageUrlInputChange(e.target.value)}
                  placeholder="https://... ou /src/assets/images/..."
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {/* Video uploader */}
            <div className="space-y-3 rounded-xl border border-[#E5E5E0] bg-[#FAFAF8] p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141413]">
                  <Film className="h-4 w-4 text-[#0E6F4E]" aria-hidden="true" />
                  <span>Vidéo (MP4 / WebM)</span>
                </span>

                <div className="flex items-center gap-2">
                  <input
                    ref={videoInputRef}
                    id="deal-video-upload"
                    type="file"
                    accept="video/mp4,video/webm"
                    onChange={(e) => void handleVideoFileChange(e)}
                    className="sr-only"
                  />
                  <label
                    htmlFor="deal-video-upload"
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#0E6F4E]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#0E6F4E] transition-colors hover:bg-[#0E6F4E] hover:text-white cursor-pointer whitespace-nowrap ${
                      uploadingVideo ? 'pointer-events-none opacity-60' : ''
                    }`}
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {uploadingVideo
                        ? 'Upload en cours…'
                        : videoUrl
                        ? 'Remplacer'
                        : 'Ajouter une vidéo'}
                    </span>
                  </label>

                  {videoUrl && (
                    <button
                      type="button"
                      onClick={() => setVideoUrl('')}
                      aria-label="Supprimer la vidéo"
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#DCDCD5] bg-white px-2.5 py-1.5 text-xs font-medium text-[#9A331F] hover:bg-[#B4432C]/8 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Supprimer</span>
                    </button>
                  )}
                </div>
              </div>

              {videoUrl && sanitizeMediaUrl(videoUrl) && (
                <div className="overflow-hidden rounded-lg border border-[#DCDCD5] bg-[#141413] aspect-video">
                  <video
                    src={sanitizeMediaUrl(videoUrl)}
                    controls
                    playsInline
                    muted
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div>
                <label htmlFor="deal-video-url" className="mb-1 block text-[11px] font-medium text-[#5C5C57]">
                  URL vidéo (option de secours)
                </label>
                <input
                  id="deal-video-url"
                  type="text"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://... (MP4 ou WebM)"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </div>

          {mediaMessage && (
            <p className="text-xs font-medium text-[#0E6F4E]" role="status">
              {mediaMessage}
            </p>
          )}
        </div>

        <div className="grid gap-4 border-t border-[#ECECE7] pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="deal-start" className="mb-1.5 block text-xs font-medium text-[#141413]">
              Prix de départ (MAD)
            </label>
            <input
              id="deal-start"
              type="number"
              step="0.01"
              min="1"
              required
              value={startPrice}
              onChange={(e) => setStartPrice(e.target.value)}
              placeholder="1290"
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor="deal-floor" className="mb-1.5 block text-xs font-medium text-[#141413]">
              Prix plancher (MAD)
            </label>
            <input
              id="deal-floor"
              type="number"
              step="0.01"
              min="1"
              required
              value={floorPrice}
              onChange={(e) => setFloorPrice(e.target.value)}
              placeholder="850"
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor="deal-current" className="mb-1.5 block text-xs font-medium text-[#141413]">
              Prix actuel (MAD)
            </label>
            <input
              id="deal-current"
              type="number"
              step="0.01"
              min="1"
              value={currentPrice}
              onChange={(e) => setCurrentPrice(e.target.value)}
              placeholder={startPrice || 'Défaut : départ'}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor="deal-move" className="mb-1.5 block text-xs font-medium text-[#141413]">
              Dernier mouvement
            </label>
            <select
              id="deal-move"
              value={lastMove}
              onChange={(e) => setLastMove(e.target.value as PriceMove)}
              className={INPUT_CLASS}
            >
              <option value="hold">Stable (hold)</option>
              <option value="drop">Baisse (drop)</option>
              <option value="rise">Hausse (rise)</option>
            </select>
          </div>

          <div>
            <label htmlFor="deal-stock-init" className="mb-1.5 block text-xs font-medium text-[#141413]">
              Stock initial
            </label>
            <input
              id="deal-stock-init"
              type="number"
              step="1"
              min="0"
              required
              value={initialStock}
              onChange={(e) => setInitialStock(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>

          {editingDeal && (
            <div>
              <label htmlFor="deal-stock-rem" className="mb-1.5 block text-xs font-medium text-[#141413]">
                Stock restant
              </label>
              <input
                id="deal-stock-rem"
                type="number"
                step="1"
                min="0"
                required
                value={remainingStock}
                onChange={(e) => setRemainingStock(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
          )}

          <div>
            <label htmlFor="deal-step-down" className="mb-1.5 block text-xs font-medium text-[#141413]">
              Pas baisse max (MAD)
            </label>
            <input
              id="deal-step-down"
              type="number"
              step="0.01"
              min="0"
              value={stepDownMax}
              onChange={(e) => setStepDownMax(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor="deal-step-up" className="mb-1.5 block text-xs font-medium text-[#141413]">
              Pas hausse max (MAD)
            </label>
            <input
              id="deal-step-up"
              type="number"
              step="0.01"
              min="0"
              value={stepUpMax}
              onChange={(e) => setStepUpMax(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>
        </div>

        {formError && (
          <p
            role="alert"
            className="rounded-lg border border-[#B4432C]/25 bg-[#B4432C]/8 px-3.5 py-2.5 text-xs font-medium text-[#9A331F]"
          >
            {formError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {editingDeal && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="min-h-[42px] rounded-lg border border-[#DCDCD5] bg-white px-4 py-2 text-sm font-medium text-[#141413] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
            >
              Annuler
            </button>
          )}
          <button
            type="submit"
            disabled={isBusy}
            className="min-h-[42px] rounded-lg bg-[#0E6F4E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0A5A3E] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            {saving
              ? 'Enregistrement…'
              : editingDeal
              ? 'Enregistrer les modifications'
              : 'Créer le deal'}
          </button>
        </div>
      </form>
    </section>
  );
}
