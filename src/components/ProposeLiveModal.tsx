import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Plus, ShieldCheck, Store, X } from 'lucide-react';
import { CATEGORIES, CITIES, PLATFORMS } from '../config';
import { useDataService } from '../context/DataContext';
import { useLanguage } from '../context/LanguageContext';
import {
  fetchPublicBoutiqueSuggestions,
  isSupabaseConfigured,
  submitSupabaseLiveProposal,
  type PublicBoutiqueSuggestion,
} from '../lib/supabase';
import type { Category, City, Platform } from '../types';
import { fromCasablancaDateTimeInput, toCasablancaDateTimeInput } from '../utils/date';
import {
  findSimilarBoutiques,
  normalizeBoutiqueKey,
  phoneticBoutiqueKey,
} from '../utils/slug';
import { isValidWhatsAppNumber } from '../utils/whatsapp';
import { ImageUploadField } from './ImageUploadField';

interface ProposeLiveModalProps {
  open: boolean;
  onClose: () => void;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function ProposeLiveModal({ open, onClose }: ProposeLiveModalProps) {
  const { service, notifyChange } = useDataService();
  const { t, lang } = useLanguage();

  const [boutiqueName, setBoutiqueName] = useState('');
  const [city, setCity] = useState<City>('Casablanca');
  const [category, setCategory] = useState<Category>('Mode & Caftans');
  const [platform, setPlatform] = useState<Platform>('tiktok');
  const [liveUrl, setLiveUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [dateTimeInput, setDateTimeInput] = useState(() =>
    toCasablancaDateTimeInput(new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString())
  );
  const [titleFr, setTitleFr] = useState('');
  const [cndpConfirmed, setCndpConfirmed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [knownBoutiques, setKnownBoutiques] = useState<PublicBoutiqueSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [confirmedDifferentShop, setConfirmedDifferentShop] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    if (isSupabaseConfigured) {
      fetchPublicBoutiqueSuggestions().then((list) => {
        if (active) setKnownBoutiques(list);
      });
    } else {
      service.getShops().then((shopsList) => {
        if (!active) return;
        setKnownBoutiques(
          shopsList.map((s) => ({
            name: s.name,
            slug: s.slug,
            city: s.city,
            primaryCategory: s.primaryCategory,
          }))
        );
      });
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose, service]);

  const matchingSuggestions = useMemo(() => {
    const raw = boutiqueName.trim();
    if (raw.length < 2) return [];
    const key = normalizeBoutiqueKey(raw);
    const pKey = phoneticBoutiqueKey(raw);
    const lower = raw.toLowerCase();
    return knownBoutiques
      .filter((b) => {
        const bKey = normalizeBoutiqueKey(b.name);
        const bPhonetic = phoneticBoutiqueKey(b.name);
        return (
          (key && bKey.includes(key)) ||
          (pKey.length >= 3 && bPhonetic.includes(pKey)) ||
          b.name.toLowerCase().includes(lower)
        );
      })
      .slice(0, 5);
  }, [boutiqueName, knownBoutiques]);

  const closeBoutiqueMatch = useMemo(() => {
    const raw = boutiqueName.trim();
    if (raw.length < 3 || knownBoutiques.length === 0) return null;
    const pseudoShops = knownBoutiques.map((b) => ({
      id: b.slug,
      name: b.name,
      slug: b.slug,
      descriptionFr: '',
      descriptionAr: '',
      city: b.city,
      primaryCategory: b.primaryCategory,
      whatsappNumber: '',
      isVerified: true,
      writtenAuthorizationConfirmed: true,
      isActive: true,
      createdAt: '',
      updatedAt: '',
    }));
    const hits = findSimilarBoutiques(raw, '', pseudoShops);
    const top = hits[0];
    if (!top) return null;
    if (top.shop.name.trim() === raw) return null;
    return top;
  }, [boutiqueName, knownBoutiques]);

  const selectSuggestedBoutique = (b: {
    name: string;
    city: City;
    primaryCategory: Category;
  }) => {
    setBoutiqueName(b.name);
    setCity(b.city);
    setCategory(b.primaryCategory);
    setShowSuggestions(false);
    setConfirmedDifferentShop(false);
    setErrorMsg(null);
  };

  if (!open) return null;

  const resetForm = () => {
    setBoutiqueName('');
    setCity('Casablanca');
    setCategory('Mode & Caftans');
    setPlatform('tiktok');
    setLiveUrl('');
    setImageUrl('');
    setWhatsappNumber('');
    setDateTimeInput(
      toCasablancaDateTimeInput(new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString())
    );
    setTitleFr('');
    setCndpConfirmed(false);
    setConfirmedDifferentShop(false);
    setErrorMsg(null);
    setSubmitted(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const getCategoryOptionLabel = (cat: Category): string => {
    if (lang === 'ar') return t.categories[cat];
    if (cat === 'Beauté & Cosmétiques') return 'Beauté';
    if (cat === 'Maison & Déco') return 'Maison';
    return cat;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (
      !boutiqueName.trim() ||
      !isValidHttpUrl(liveUrl.trim()) ||
      !dateTimeInput ||
      !titleFr.trim()
    ) {
      setErrorMsg(t.proposeLive.requiredError);
      return;
    }

    if (!isValidWhatsAppNumber(whatsappNumber)) {
      setErrorMsg(t.proposeLive.whatsappError);
      return;
    }

    if (!cndpConfirmed) {
      setErrorMsg(t.proposeLive.cndpError);
      return;
    }

    if (
      closeBoutiqueMatch &&
      closeBoutiqueMatch.matchType !== 'exact_key' &&
      !confirmedDifferentShop
    ) {
      setErrorMsg(
        t.proposeLive.duplicateGuardError.replace('{name}', closeBoutiqueMatch.shop.name)
      );
      return;
    }

    const resolvedBoutiqueName =
      closeBoutiqueMatch?.matchType === 'exact_key'
        ? closeBoutiqueMatch.shop.name
        : boutiqueName.trim();

    const startsAtIso = fromCasablancaDateTimeInput(dateTimeInput);
    const payload = {
      boutiqueName: resolvedBoutiqueName,
      city,
      category,
      platform,
      liveUrl: liveUrl.trim(),
      imageUrl: imageUrl.trim() || undefined,
      whatsappNumber: whatsappNumber.trim(),
      startsAt: startsAtIso,
      titleFr: titleFr.trim(),
      cndpConfirmed: true,
    };

    setSubmitting(true);
    if (isSupabaseConfigured) {
      const { error } = await submitSupabaseLiveProposal(payload);
      if (error) {
        setSubmitting(false);
        setErrorMsg(error);
        return;
      }
    } else {
      await service.submitLiveProposal(payload);
    }

    setSubmitting(false);
    setSubmitted(true);
    notifyChange();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="propose-live-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full max-w-xl my-auto bg-surface border border-border-hairline rounded-xl p-5 sm:p-7 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-border-hairline">
          <div className="space-y-1">
            <h2 id="propose-live-modal-title" className="text-lg sm:text-xl font-bold text-ink">
              {t.proposeLive.modalTitle}
            </h2>
            <p className="text-xs sm:text-sm text-ink-muted">{t.proposeLive.modalSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={t.proposeLive.closeModal}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-ink-muted hover:text-ink rounded-md hover:bg-surface-muted transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {submitted ? (
          <div className="py-6 space-y-5 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-whatsapp-soft border border-whatsapp/30 flex items-center justify-center text-whatsapp">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <p
              role="status"
              className="text-sm sm:text-base font-medium text-ink max-w-md mx-auto leading-relaxed"
            >
              {t.proposeLive.successMessage}
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 rounded-md transition-colors"
            >
              {t.proposeLive.closeModal}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-md bg-live-red-soft border border-live-red/30 text-xs sm:text-sm font-medium text-live-red"
              >
                {errorMsg}
              </div>
            )}

            <div className="relative">
              <label
                htmlFor="propose-boutique"
                className="block text-xs font-semibold text-ink-muted mb-1.5"
              >
                {t.proposeLive.boutiqueLabel} *
              </label>
              <input
                id="propose-boutique"
                type="text"
                required
                autoComplete="off"
                value={boutiqueName}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                onChange={(e) => {
                  setBoutiqueName(e.target.value);
                  setShowSuggestions(true);
                  setConfirmedDifferentShop(false);
                }}
                placeholder={t.proposeLive.boutiquePlaceholder}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink placeholder:text-ink-muted/60 focus:border-ink/40 focus:outline-none"
              />

              {showSuggestions && matchingSuggestions.length > 0 && (
                <div className="mt-1.5 rounded-lg bg-canvas border border-border-hairline p-1.5 space-y-1 shadow-lg">
                  <p className="px-2 py-1 text-[11px] font-semibold text-ink-muted">
                    {t.proposeLive.suggestionsLabel}
                  </p>
                  {matchingSuggestions.map((item) => (
                    <button
                      key={item.slug}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectSuggestedBoutique(item);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 text-start text-xs rounded-md hover:bg-surface-muted transition-colors"
                    >
                      <span className="inline-flex items-center gap-1.5 font-semibold text-ink truncate">
                        <Store className="w-3.5 h-3.5 text-whatsapp shrink-0" aria-hidden="true" />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="text-[11px] text-ink-muted shrink-0">
                        {t.cities[item.city]}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {closeBoutiqueMatch && (
                <div className="mt-2 p-3 rounded-md bg-accent-amber-soft border border-accent-amber/35 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-ink">
                      {t.proposeLive.existingBoutiquePrompt}{' '}
                      <strong className="font-semibold">{closeBoutiqueMatch.shop.name}</strong> (
                      {t.cities[closeBoutiqueMatch.shop.city]})
                    </span>
                    <button
                      type="button"
                      onClick={() => selectSuggestedBoutique(closeBoutiqueMatch.shop)}
                      className="px-2.5 py-1.5 rounded bg-surface border border-border-hairline font-semibold text-ink hover:bg-surface-muted transition-colors"
                    >
                      {t.proposeLive.useExistingBoutique}
                    </button>
                  </div>
                  {closeBoutiqueMatch.matchType !== 'exact_key' && (
                    <label className="flex items-start gap-2 pt-1.5 border-t border-accent-amber/20 cursor-pointer text-ink">
                      <input
                        type="checkbox"
                        checked={confirmedDifferentShop}
                        onChange={(e) => setConfirmedDifferentShop(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-accent-amber shrink-0"
                      />
                      <span>
                        {t.proposeLive.confirmDifferentBoutique.replace(
                          '{name}',
                          closeBoutiqueMatch.shop.name
                        )}
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="propose-city"
                  className="block text-xs font-semibold text-ink-muted mb-1.5"
                >
                  {t.proposeLive.cityLabel}
                </label>
                <select
                  id="propose-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value as City)}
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
                <label
                  htmlFor="propose-category"
                  className="block text-xs font-semibold text-ink-muted mb-1.5"
                >
                  {t.proposeLive.categoryLabel}
                </label>
                <select
                  id="propose-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Category)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {getCategoryOptionLabel(cat)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="propose-platform"
                  className="block text-xs font-semibold text-ink-muted mb-1.5"
                >
                  {t.proposeLive.platformLabel}
                </label>
                <select
                  id="propose-platform"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as Platform)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {t.platforms[p]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="propose-url"
                className="block text-xs font-semibold text-ink-muted mb-1.5"
              >
                {t.proposeLive.liveUrlLabel} *
              </label>
              <input
                id="propose-url"
                type="url"
                dir="ltr"
                required
                value={liveUrl}
                onChange={(e) => setLiveUrl(e.target.value)}
                placeholder={t.proposeLive.liveUrlPlaceholder}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink placeholder:text-ink-muted/60 focus:border-ink/40 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="propose-whatsapp"
                  className="block text-xs font-semibold text-ink-muted mb-1.5"
                >
                  {t.proposeLive.whatsappLabel} *
                </label>
                <input
                  id="propose-whatsapp"
                  type="tel"
                  dir="ltr"
                  required
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder={t.proposeLive.whatsappPlaceholder}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink placeholder:text-ink-muted/60 focus:border-ink/40 focus:outline-none tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="propose-starts-at"
                  className="block text-xs font-semibold text-ink-muted mb-1.5"
                >
                  {t.proposeLive.startsAtLabel} *
                </label>
                <input
                  id="propose-starts-at"
                  type="datetime-local"
                  dir="ltr"
                  required
                  value={dateTimeInput}
                  onChange={(e) => setDateTimeInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none tabular-nums"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="propose-title"
                className="block text-xs font-semibold text-ink-muted mb-1.5"
              >
                {t.proposeLive.titleLabel} *
              </label>
              <input
                id="propose-title"
                type="text"
                required
                value={titleFr}
                onChange={(e) => setTitleFr(e.target.value)}
                placeholder={t.proposeLive.titlePlaceholder}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink placeholder:text-ink-muted/60 focus:border-ink/40 focus:outline-none"
              />
            </div>

            <ImageUploadField
              id="propose-image-url"
              label={t.proposeLive.imageUrlLabel}
              hint={t.proposeLive.uploadHint}
              value={imageUrl}
              onChange={setImageUrl}
              folder="lives"
              placeholder={t.proposeLive.imageUrlPlaceholder}
            />

            <div className="p-3.5 rounded-lg bg-canvas border border-border-hairline">
              <label className="flex items-start gap-3 cursor-pointer text-xs sm:text-sm text-ink leading-snug">
                <input
                  type="checkbox"
                  checked={cndpConfirmed}
                  onChange={(e) => setCndpConfirmed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-whatsapp shrink-0"
                  required
                />
                <span className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-whatsapp shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{t.proposeLive.cndpLabel}</span>
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-border-hairline">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-ink bg-surface-elevated border border-border-hairline rounded-md hover:bg-surface-muted transition-colors"
              >
                {t.proposeLive.closeModal}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 text-sm font-semibold text-white bg-live-red hover:bg-live-red-hover disabled:opacity-60 rounded-md transition-colors"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {submitting ? t.proposeLive.submittingCta : t.proposeLive.submitCta}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
