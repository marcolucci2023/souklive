import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import {
  CATEGORY_KEYS,
  CITY_KEYS,
  isValidHttpUrl,
  normalizeMoroccanPhone,
  slugifyShopName,
} from '../lib/validation';
import type { SocialLinks } from '../types/database';
import { ImageUploadField } from './ImageUploadField';

interface SellerProfileFormProps {
  onSaved?: () => void;
  onBack?: () => void;
}

export function SellerProfileForm({ onSaved, onBack }: SellerProfileFormProps) {
  const { t, dir } = useI18n();
  const { user, profile, seller, refreshAccount } = useAuth();

  const [shopName, setShopName] = useState(seller?.shop_name || '');
  const [logoUrl, setLogoUrl] = useState(seller?.logo_url || '');
  const [city, setCity] = useState(seller?.city || 'casablanca');
  const [categories, setCategories] = useState<string[]>(seller?.categories || []);
  const [description, setDescription] = useState(seller?.description || '');
  const [whatsappNumber, setWhatsappNumber] = useState(seller?.whatsapp_number || '');
  const [facebook, setFacebook] = useState(seller?.social_links?.facebook || '');
  const [instagram, setInstagram] = useState(seller?.social_links?.instagram || '');
  const [tiktok, setTiktok] = useState(seller?.social_links?.tiktok || '');
  const [youtube, setYoutube] = useState(seller?.social_links?.youtube || '');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!seller) return;
    setShopName(seller.shop_name);
    setLogoUrl(seller.logo_url || '');
    setCity(seller.city);
    setCategories(seller.categories || []);
    setDescription(seller.description || '');
    setWhatsappNumber(seller.whatsapp_number);
    setFacebook(seller.social_links?.facebook || '');
    setInstagram(seller.social_links?.instagram || '');
    setTiktok(seller.social_links?.tiktok || '');
    setYoutube(seller.social_links?.youtube || '');
  }, [seller]);

  if (!user) return null;

  const toggleCategory = (key: string) => {
    setCategories((prev) => {
      if (prev.includes(key)) {
        return prev.filter((item) => item !== key);
      }
      if (prev.length >= 10) return prev;
      return [...prev, key];
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    if (profile?.is_blocked) {
      setErrorMsg(t.app.blockedBanner);
      return;
    }

    const trimmedName = shopName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setErrorMsg(t.validation.shopNameLength);
      return;
    }

    if (!city.trim()) {
      setErrorMsg(t.validation.cityRequired);
      return;
    }

    if (categories.length === 0) {
      setErrorMsg(t.validation.categoriesMin);
      return;
    }
    if (categories.length > 10) {
      setErrorMsg(t.validation.categoriesMax);
      return;
    }

    if (description.length > 600) {
      setErrorMsg(t.validation.descriptionMax);
      return;
    }

    const normalizedWa = normalizeMoroccanPhone(whatsappNumber);
    if (!normalizedWa) {
      setErrorMsg(t.validation.whatsappMorocco);
      return;
    }

    const socialEntries: [keyof SocialLinks, string][] = [
      ['facebook', facebook.trim()],
      ['instagram', instagram.trim()],
      ['tiktok', tiktok.trim()],
      ['youtube', youtube.trim()],
    ];

    const socialLinks: SocialLinks = {};
    for (const [key, val] of socialEntries) {
      if (val) {
        if (!isValidHttpUrl(val)) {
          setErrorMsg(t.validation.urlInvalid);
          return;
        }
        socialLinks[key] = val;
      }
    }

    setSaving(true);
    try {
      if (seller) {
        const { error } = await supabase
          .from('sellers')
          .update({
            shop_name: trimmedName,
            logo_url: logoUrl || null,
            city: city.trim(),
            categories,
            description: description.trim() || null,
            whatsapp_number: normalizedWa,
            social_links: socialLinks,
          })
          .eq('id', seller.id)
          .eq('user_id', user.id);

        if (error) {
          setErrorMsg(error.message);
          return;
        }
      } else {
        const { error } = await supabase.from('sellers').insert({
          user_id: user.id,
          shop_name: trimmedName,
          slug: slugifyShopName(trimmedName),
          logo_url: logoUrl || null,
          city: city.trim(),
          categories,
          description: description.trim() || null,
          whatsapp_number: normalizedWa,
          social_links: socialLinks,
          verified: false,
          is_suspended: false,
        });

        if (error) {
          setErrorMsg(error.message);
          return;
        }
      }

      await refreshAccount();
      setSuccessMsg(t.sellerProfile.savedSuccess);
      onSaved?.();
    } finally {
      setSaving(false);
    }
  };

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={t.app.back}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <BackIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {seller ? t.sellerProfile.editTitle : t.sellerProfile.createTitle}
        </h1>
      </div>

      {/* Statut de vérification admin */}
      {seller && (
        <div
          className={`rounded-2xl border p-4 flex items-start gap-3 ${
            seller.is_suspended
              ? 'border-red-200 bg-red-50 text-red-900'
              : seller.verified
                ? 'border-teal-200 bg-teal-50 text-teal-950'
                : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          {seller.is_suspended ? (
            <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
          ) : seller.verified ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5 text-teal-700" aria-hidden="true" />
          ) : (
            <Clock className="h-5 w-5 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
          )}
          <div className="space-y-0.5">
            <p className="text-sm font-bold">
              {seller.is_suspended
                ? t.sellerProfile.suspendedTitle
                : seller.verified
                  ? t.sellerProfile.verifiedTitle
                  : t.sellerProfile.pendingTitle}
            </p>
            <p className="text-xs leading-relaxed opacity-90">
              {seller.is_suspended
                ? t.sellerProfile.suspendedDesc
                : seller.verified
                  ? t.sellerProfile.verifiedDesc
                  : t.sellerProfile.pendingDesc}
            </p>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5"
        noValidate
      >
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-900">
            {t.sellerProfile.shopNameLabel} {t.app.requiredMark}
          </span>
          <input
            type="text"
            required
            maxLength={80}
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder={t.sellerProfile.shopNamePlaceholder}
            className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </label>

        <ImageUploadField
          label={t.sellerProfile.logoLabel}
          hint={t.sellerProfile.logoHint}
          uploadLabel={t.sellerProfile.uploadLogo}
          changeLabel={t.sellerProfile.changeLogo}
          value={logoUrl}
          onChange={setLogoUrl}
          userId={user.id}
          folder="logos"
        />

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-900">
            {t.sellerProfile.cityLabel} {t.app.requiredMark}
          </span>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
          >
            {CITY_KEYS.map((key) => (
              <option key={key} value={key}>
                {t.cities[key]}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-2">
          <span className="block text-sm font-semibold text-slate-900">
            {t.sellerProfile.categoriesLabel} {t.app.requiredMark}
          </span>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_KEYS.map((key) => {
              const selected = categories.includes(key);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleCategory(key)}
                  className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selected
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {t.categories[key]}
                </button>
              );
            })}
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-900">
            {t.sellerProfile.whatsappLabel} {t.app.requiredMark}
          </span>
          <input
            type="tel"
            required
            dir="ltr"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            placeholder={t.sellerProfile.whatsappPlaceholder}
            className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
          />
          <span className="block text-xs text-slate-500">{t.sellerProfile.whatsappHint}</span>
        </label>

        <label className="block space-y-1.5">
          <span className="text-sm font-semibold text-slate-900">
            {t.sellerProfile.descriptionLabel}
          </span>
          <textarea
            rows={3}
            maxLength={600}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.sellerProfile.descriptionPlaceholder}
            className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </label>

        <div className="space-y-3 pt-2 border-t border-slate-100">
          <h2 className="text-sm font-bold text-slate-900">{t.sellerProfile.socialsTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                {t.sellerProfile.facebookLabel}
              </span>
              <input
                type="url"
                dir="ltr"
                value={facebook}
                onChange={(e) => setFacebook(e.target.value)}
                placeholder={t.sellerProfile.socialPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                {t.sellerProfile.instagramLabel}
              </span>
              <input
                type="url"
                dir="ltr"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder={t.sellerProfile.socialPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                {t.sellerProfile.tiktokLabel}
              </span>
              <input
                type="url"
                dir="ltr"
                value={tiktok}
                onChange={(e) => setTiktok(e.target.value)}
                placeholder={t.sellerProfile.socialPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">
                {t.sellerProfile.youtubeLabel}
              </span>
              <input
                type="url"
                dir="ltr"
                value={youtube}
                onChange={(e) => setYoutube(e.target.value)}
                placeholder={t.sellerProfile.socialPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </label>
          </div>
        </div>

        {errorMsg && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-sm text-teal-900">
            {successMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={saving || Boolean(profile?.is_blocked)}
          className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-full bg-teal-700 px-6 py-3 text-base font-bold text-white hover:bg-teal-800 disabled:opacity-60 transition-colors"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          <span>{saving ? t.app.saving : t.sellerProfile.saveButton}</span>
        </button>
      </form>
    </div>
  );
}
