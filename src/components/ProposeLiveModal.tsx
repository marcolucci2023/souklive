import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Plus, ShieldCheck, X } from 'lucide-react';
import { CATEGORIES, CITIES, PLATFORMS } from '../config';
import { useDataService } from '../context/DataContext';
import { useLanguage } from '../context/LanguageContext';
import { isSupabaseConfigured, submitSupabaseLiveProposal } from '../lib/supabase';
import type { Category, City, Platform } from '../types';
import { fromCasablancaDateTimeInput, toCasablancaDateTimeInput } from '../utils/date';
import { isValidWhatsAppNumber } from '../utils/whatsapp';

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

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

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

    const startsAtIso = fromCasablancaDateTimeInput(dateTimeInput);
    const payload = {
      boutiqueName: boutiqueName.trim(),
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

            <div>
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
                value={boutiqueName}
                onChange={(e) => setBoutiqueName(e.target.value)}
                placeholder={t.proposeLive.boutiquePlaceholder}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink placeholder:text-ink-muted/60 focus:border-ink/40 focus:outline-none"
              />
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

            <div>
              <label
                htmlFor="propose-image-url"
                className="block text-xs font-semibold text-ink-muted mb-1.5"
              >
                {t.proposeLive.imageUrlLabel}
              </label>
              <input
                id="propose-image-url"
                type="url"
                dir="ltr"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder={t.proposeLive.imageUrlPlaceholder}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink placeholder:text-ink-muted/60 focus:border-ink/40 focus:outline-none"
              />
            </div>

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
