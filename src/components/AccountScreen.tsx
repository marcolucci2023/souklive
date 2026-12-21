import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BellRing,
  LayoutDashboard,
  Loader2,
  LogOut,
  PlusCircle,
  ShieldCheck,
  Store,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import { CITY_KEYS, normalizeMoroccanPhone } from '../lib/validation';
import type { LivePlatform, LiveStatus } from '../types/database';
import { LegalFooter } from './LegalFooter';

interface AccountScreenProps {
  onOpenSellerProfile: () => void;
  onOpenDashboard: () => void;
  onOpenCreateLive: () => void;
  onOpenAdmin: () => void;
  onOpenLiveDetail: (liveId: string) => void;
  onOpenShopDetail: (sellerId: string) => void;
}

interface ReminderItem {
  id: string;
  live_id: string;
  remind_before_minutes: number;
  live: {
    id: string;
    title: string;
    scheduled_at: string;
    platform: LivePlatform;
    status: LiveStatus;
  } | null;
}

interface FollowedShopItem {
  id: string;
  seller_id: string;
  shop: {
    id: string;
    shop_name: string;
    city: string;
  } | null;
}

export function AccountScreen({
  onOpenSellerProfile,
  onOpenDashboard,
  onOpenCreateLive,
  onOpenAdmin,
  onOpenLiveDetail,
  onOpenShopDetail,
}: AccountScreenProps) {
  const { t, locale } = useI18n();
  const { user, profile, seller, signOut, refreshAccount } = useAuth();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [city, setCity] = useState(profile?.city || '');
  const [whatsappPhone, setWhatsappPhone] = useState(profile?.whatsapp_phone || '');

  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [follows, setFollows] = useState<FollowedShopItem[]>([]);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setFullName(profile?.full_name || '');
    setCity(profile?.city || '');
    setWhatsappPhone(profile?.whatsapp_phone || '');
  }, [profile]);

  const fetchBuyerLists = useCallback(async () => {
    if (!supabase || !user) return;
    const [{ data: remData }, { data: folData }] = await Promise.all([
      supabase
        .from('reminders')
        .select('id, live_id, remind_before_minutes, live:lives(id, title, scheduled_at, platform, status)')
        .eq('buyer_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('follows')
        .select('id, seller_id, shop:sellers(id, shop_name, city)')
        .eq('buyer_id', user.id)
        .order('created_at', { ascending: false })
        .limit(30),
    ]);

    setReminders((remData as unknown as ReminderItem[]) || []);
    setFollows((folData as unknown as FollowedShopItem[]) || []);
  }, [user]);

  useEffect(() => {
    fetchBuyerLists();
  }, [fetchBuyerLists]);

  if (!user) return null;

  const isBlocked = Boolean(profile?.is_blocked);
  const roleLabel =
    profile?.role === 'admin'
      ? t.auth.roleBadgeAdmin
      : profile?.role === 'seller' || seller
        ? t.auth.roleBadgeSeller
        : t.auth.roleBadgeBuyer;

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || isBlocked) return;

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

  const handleRemoveReminder = async (reminderId: string) => {
    if (!supabase || isBlocked) return;
    await supabase.from('reminders').delete().eq('id', reminderId).eq('buyer_id', user.id);
    setReminders((prev) => prev.filter((r) => r.id !== reminderId));
  };

  const handleUnfollow = async (followId: string) => {
    if (!supabase || isBlocked) return;
    await supabase.from('follows').delete().eq('id', followId).eq('buyer_id', user.id);
    setFollows((prev) => prev.filter((f) => f.id !== followId));
  };

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-MA' : 'fr-MA', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(iso));
    } catch {
      return iso;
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
          className="min-h-[44px] inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-[#111315] hover:bg-slate-100 whitespace-nowrap shrink-0 transition-colors"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{t.auth.signOutButton}</span>
        </button>
      </div>

      {/* Bouton Panneau Admin si rôle admin */}
      {profile?.role === 'admin' && (
        <section className="rounded-3xl border border-teal-200 bg-teal-50 p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 shrink-0 rounded-2xl bg-teal-700 text-white flex items-center justify-center">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-teal-950">{t.admin.title}</h2>
              <p className="text-xs text-teal-800">{t.admin.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAdmin}
            className="min-h-[44px] rounded-full bg-[#111315] px-5 py-2 text-xs font-bold text-white hover:bg-slate-800 whitespace-nowrap"
          >
            {t.auth.openAdminPanel}
          </button>
        </section>
      )}

      {/* Espace Vendeur ou bouton Devenir vendeur (façon Whatnot) */}
      {seller ? (
        <section className="rounded-3xl bg-[#111315] text-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold">{t.auth.sellerStudioTitle}</h2>
              <p className="text-sm text-slate-300">
                {seller.shop_name} ·{' '}
                <span
                  className={
                    seller.verified ? 'text-teal-400 font-semibold' : 'text-amber-300 font-semibold'
                  }
                >
                  {seller.verified ? t.sellerProfile.verifiedTitle : t.sellerProfile.pendingTitle}
                </span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={onOpenDashboard}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-teal-600 px-4 py-3 text-sm font-bold text-white hover:bg-teal-700 transition-colors whitespace-nowrap"
            >
              <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.openDashboard}</span>
            </button>

            <button
              type="button"
              disabled={isBlocked}
              onClick={onOpenCreateLive}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-white text-[#111315] px-4 py-3 text-sm font-bold hover:bg-slate-100 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <PlusCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.createNewLive}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSellerProfile}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-3 text-sm font-bold text-white hover:bg-white/20 transition-colors whitespace-nowrap"
            >
              <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.openShopProfile}</span>
            </button>
          </div>
        </section>
      ) : (
        <section className="rounded-3xl bg-[#111315] text-white p-6 space-y-3">
          <h2 className="text-lg font-extrabold">{t.auth.becomeSellerTitle}</h2>
          <p className="text-sm text-slate-300 leading-relaxed">{t.auth.becomeSellerDesc}</p>
          <button
            type="button"
            disabled={isBlocked}
            onClick={onOpenSellerProfile}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-teal-600 px-6 py-3 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60 transition-colors"
          >
            <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.auth.becomeSellerButton}</span>
          </button>
        </section>
      )}

      {/* Mes rappels */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-base font-extrabold text-[#111315] flex items-center gap-2">
          <BellRing className="h-4 w-4 text-amber-600" aria-hidden="true" />
          <span>{t.auth.myRemindersTitle}</span>
        </h2>

        {reminders.length === 0 ? (
          <p className="text-xs text-slate-500">{t.auth.noReminders}</p>
        ) : (
          <div className="space-y-2">
            {reminders.map((rem) => (
              <div
                key={rem.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 px-3.5 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => rem.live && onOpenLiveDetail(rem.live.id)}
                  className="min-w-0 text-start flex-1"
                >
                  <p className="text-xs font-extrabold text-[#111315] truncate">
                    {rem.live?.title || rem.live_id}
                  </p>
                  {rem.live && (
                    <p className="text-[11px] text-slate-600 tabular-nums">
                      {t.platforms[rem.live.platform]} · {formatDate(rem.live.scheduled_at)}
                    </p>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isBlocked}
                  onClick={() => handleRemoveReminder(rem.id)}
                  aria-label={t.app.delete}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full text-slate-500 hover:text-rose-700"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Boutiques suivies */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-base font-extrabold text-[#111315] flex items-center gap-2">
          <Store className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <span>{t.auth.myFollowsTitle}</span>
        </h2>

        {follows.length === 0 ? (
          <p className="text-xs text-slate-500">{t.auth.noFollows}</p>
        ) : (
          <div className="space-y-2">
            {follows.map((fol) => (
              <div
                key={fol.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 px-3.5 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => fol.shop && onOpenShopDetail(fol.shop.id)}
                  className="min-w-0 text-start flex-1"
                >
                  <p className="text-xs font-extrabold text-[#111315] truncate">
                    {fol.shop?.shop_name || fol.seller_id}
                  </p>
                  {fol.shop && (
                    <p className="text-[11px] text-slate-600">
                      {t.cities[fol.shop.city as keyof typeof t.cities] || fol.shop.city}
                    </p>
                  )}
                </button>

                <button
                  type="button"
                  disabled={isBlocked}
                  onClick={() => handleUnfollow(fol.id)}
                  aria-label={t.app.delete}
                  className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full text-slate-500 hover:text-rose-700"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Informations personnelles (WhatsApp privé protégé par RLS) */}
      <section className="rounded-3xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="text-lg font-extrabold text-[#111315]">{t.auth.profileSectionTitle}</h2>

        <form onSubmit={handleSaveProfile} className="space-y-4" noValidate>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-[#111315]">{t.auth.fullNameLabel}</span>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t.auth.fullNamePlaceholder}
              className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-slate-50/60 px-3.5 text-base text-[#111315] focus:bg-white focus:border-teal-700 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-[#111315]">{t.auth.cityLabel}</span>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-slate-50/60 px-3.5 text-base text-[#111315] focus:bg-white focus:border-teal-700 focus:outline-none"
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
            <span className="text-sm font-bold text-[#111315]">
              {t.auth.buyerWhatsappLabel}
            </span>
            <input
              type="tel"
              dir="ltr"
              value={whatsappPhone}
              onChange={(e) => setWhatsappPhone(e.target.value)}
              placeholder="+2126XXXXXXXX"
              className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-slate-50/60 px-3.5 text-base text-[#111315] focus:bg-white focus:border-teal-700 focus:outline-none"
            />
            <span className="block text-xs text-slate-500">{t.auth.buyerWhatsappHint}</span>
          </label>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            >
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="rounded-2xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-sm text-teal-900">
              {successMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || isBlocked}
            className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#111315] px-7 py-3 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>{saving ? t.app.saving : t.app.save}</span>
          </button>
        </form>
      </section>

      <LegalFooter />
    </div>
  );
}
