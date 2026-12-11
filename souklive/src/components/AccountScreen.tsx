import { useEffect, useState, type FormEvent } from 'react';
import { LayoutDashboard, Loader2, LogOut, PlusCircle, Store } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import { CITY_KEYS, normalizeMoroccanPhone } from '../lib/validation';

interface AccountScreenProps {
  onOpenSellerProfile: () => void;
  onOpenDashboard: () => void;
  onOpenCreateLive: () => void;
}

export function AccountScreen({
  onOpenSellerProfile,
  onOpenDashboard,
  onOpenCreateLive,
}: AccountScreenProps) {
  const { t } = useI18n();
  const { user, profile, seller, signOut, refreshAccount } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [city, setCity] = useState(profile?.city || '');
  const [whatsappPhone, setWhatsappPhone] = useState(profile?.whatsapp_phone || '');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setFullName(profile?.full_name || '');
    setCity(profile?.city || '');
    setWhatsappPhone(profile?.whatsapp_phone || '');
  }, [profile]);

  if (!user) return null;

  const roleLabel =
    profile?.role === 'admin'
      ? t.auth.roleBadgeAdmin
      : profile?.role === 'seller' || seller
        ? t.auth.roleBadgeSeller
        : t.auth.roleBadgeBuyer;

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      setErrorMsg(t.validation.fullNameLength);
      return;
    }

    let normalizedPhone: string | null = null;
    if (whatsappPhone.trim()) {
      normalizedPhone = normalizeMoroccanPhone(whatsappPhone);
      if (!normalizedPhone) {
        setErrorMsg(t.validation.whatsappMorocco);
        return;
      }
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: trimmedName,
          city: city.trim() || null,
          whatsapp_phone: normalizedPhone,
        })
        .eq('id', user.id);

      if (error) {
        setErrorMsg(error.message);
      } else {
        await refreshAccount();
        setSuccessMsg(t.auth.profileSaved);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.auth.accountTitle}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span>{user.email}</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-teal-800">{roleLabel}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => signOut()}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 transition-colors"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{t.auth.signOutButton}</span>
        </button>
      </div>

      {/* Espace Vendeur ou Invitation à ouvrir une boutique */}
      {seller ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-slate-900">{t.auth.sellerStudioTitle}</h2>
              <p className="text-sm text-slate-600">
                {seller.shop_name} ·{' '}
                {seller.verified ? t.sellerProfile.verifiedTitle : t.sellerProfile.pendingTitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={onOpenDashboard}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition-colors whitespace-nowrap"
            >
              <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.openDashboard}</span>
            </button>

            <button
              type="button"
              onClick={onOpenCreateLive}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-teal-700 bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-900 hover:bg-teal-100 transition-colors whitespace-nowrap"
            >
              <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.createNewLive}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSellerProfile}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.openShopProfile}</span>
            </button>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-lg font-bold text-slate-900">{t.auth.becomeSellerTitle}</h2>
          <p className="text-sm text-slate-600 leading-relaxed">{t.auth.becomeSellerDesc}</p>
          <button
            type="button"
            onClick={onOpenSellerProfile}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
          >
            <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.auth.becomeSellerButton}</span>
          </button>
        </section>
      )}

      {/* Informations personnelles (WhatsApp privé protégé par RLS) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-lg font-bold text-slate-900">{t.auth.profileSectionTitle}</h2>

        <form onSubmit={handleSaveProfile} className="space-y-4" noValidate>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-900">{t.auth.fullNameLabel}</span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t.auth.fullNamePlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-900">{t.auth.cityLabel}</span>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              <option value="">{t.auth.cityPlaceholder}</option>
              {CITY_KEYS.map((key) => (
                <option key={key} value={key}>
                  {t.cities[key]}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-slate-900">
              {t.auth.buyerWhatsappLabel}
            </span>
            <input
              type="tel"
              dir="ltr"
              value={whatsappPhone}
              onChange={(e) => setWhatsappPhone(e.target.value)}
              placeholder="+2126XXXXXXXX"
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-teal-700 focus:outline-none"
            />
            <span className="block text-xs text-slate-500">{t.auth.buyerWhatsappHint}</span>
          </label>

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
            disabled={saving}
            className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{saving ? t.app.saving : t.app.save}</span>
          </button>
        </form>
      </section>
    </div>
  );
}
