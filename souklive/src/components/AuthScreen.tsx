import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Calendar,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Radio,
  ShoppingBag,
  Store,
  Tag,
  Tv,
  User,
  UserPlus,
  Video,
} from 'lucide-react';
import { useAuth, type SignupRoleChoice } from '../context/AuthContext';
import { useI18n } from '../i18n';
import {
  CATEGORY_KEYS,
  CITY_KEYS,
  isValidEmail,
  normalizeMoroccanPhone,
} from '../lib/validation';

export function AuthScreen() {
  const { t, dir } = useI18n();
  const { signInWithEmail, signUpWithEmail, signInWithGoogle } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signup');
  const [roleChoice, setRoleChoice] = useState<SignupRoleChoice>('buyer');

  // Champs communs
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Champs Acheteur
  const [buyerCity, setBuyerCity] = useState('casablanca');
  const [buyerWhatsapp, setBuyerWhatsapp] = useState('');

  // Champs Vendeur
  const [shopName, setShopName] = useState('');
  const [sellerCity, setSellerCity] = useState('casablanca');
  const [sellerCategory, setSellerCategory] = useState<string>(CATEGORY_KEYS[0]);
  const [sellerWhatsapp, setSellerWhatsapp] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const formatAuthError = (raw: string) => {
    const lower = raw.toLowerCase();
    if (lower.includes('rate limit')) return t.validation.emailRateLimit;
    if (lower.includes('not confirmed')) return t.validation.emailNotConfirmed;
    if (lower.includes('not enabled') || lower.includes('unsupported provider')) {
      return t.validation.providerNotEnabled;
    }
    return `${t.validation.authError} (${raw})`;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!isValidEmail(email)) {
      setErrorMsg(t.validation.emailInvalid);
      return;
    }
    if (password.length < 6) {
      setErrorMsg(t.validation.passwordShort);
      return;
    }

    if (mode === 'signup') {
      const trimmedName = fullName.trim();
      if (trimmedName.length < 2 || trimmedName.length > 100) {
        setErrorMsg(t.validation.fullNameLength);
        return;
      }

      if (roleChoice === 'buyer') {
        let normalizedBuyerWa: string | null = null;
        if (buyerWhatsapp.trim()) {
          normalizedBuyerWa = normalizeMoroccanPhone(buyerWhatsapp);
          if (!normalizedBuyerWa) {
            setErrorMsg(t.validation.whatsappMorocco);
            return;
          }
        }

        setSubmitting(true);
        try {
          const { error, needsEmailConfirmation } = await signUpWithEmail(
            email,
            password,
            fullName,
            'buyer',
            {
              city: buyerCity || undefined,
              whatsappPhone: normalizedBuyerWa,
            }
          );
          if (error) {
            setErrorMsg(formatAuthError(error));
          } else if (needsEmailConfirmation) {
            setInfoMsg(t.auth.checkEmailNotice);
          }
        } finally {
          setSubmitting(false);
        }
        return;
      }

      // Inscription Vendeur
      const trimmedShop = shopName.trim();
      if (trimmedShop.length < 2 || trimmedShop.length > 80) {
        setErrorMsg(t.validation.shopNameLength);
        return;
      }

      const normalizedSellerWa = normalizeMoroccanPhone(sellerWhatsapp);
      if (!normalizedSellerWa) {
        setErrorMsg(t.validation.whatsappMorocco);
        return;
      }

      setSubmitting(true);
      try {
        const { error, needsEmailConfirmation } = await signUpWithEmail(
          email,
          password,
          fullName,
          'seller',
          {
            city: sellerCity,
            shopName: trimmedShop,
            shopCategory: sellerCategory,
            shopWhatsapp: normalizedSellerWa,
          }
        );
        if (error) {
          setErrorMsg(formatAuthError(error));
        } else if (needsEmailConfirmation) {
          setInfoMsg(t.auth.checkEmailNotice);
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Connexion
    setSubmitting(true);
    try {
      const { error } = await signInWithEmail(email, password);
      if (error) {
        setErrorMsg(formatAuthError(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setGoogleLoading(true);
    try {
      const { error } = await signInWithGoogle(roleChoice);
      if (error) {
        setErrorMsg(formatAuthError(error));
        setGoogleLoading(false);
      }
    } catch {
      setErrorMsg(t.validation.genericError);
      setGoogleLoading(false);
    }
  };

  const ForwardIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Panneau visuel style Whatnot avec nuances sobres cèdre, obsidienne et touche safran */}
      <aside className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-[#111315] via-[#142024] to-[#0E3F3B] text-white p-6 sm:p-8 flex flex-col justify-between gap-6">
        <div className="space-y-5">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-amber-300">
            <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.auth.heroKicker}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-balance">
            {t.auth.heroTitle}
          </h1>

          <p className="text-sm text-slate-200 leading-relaxed">
            {t.auth.heroSubtitle}
          </p>

          <ul className="space-y-3 pt-2">
            <li className="flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3.5">
              <span className="h-9 w-9 shrink-0 rounded-xl bg-teal-500/20 text-teal-300 flex items-center justify-center">
                <Calendar className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-xs sm:text-sm font-medium text-slate-100">
                {t.auth.heroPoint1}
              </span>
            </li>

            <li className="flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3.5">
              <span className="h-9 w-9 shrink-0 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center">
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-xs sm:text-sm font-medium text-slate-100">
                {t.auth.heroPoint2}
              </span>
            </li>

            <li className="flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3.5">
              <span className="h-9 w-9 shrink-0 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center">
                <Banknote className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-xs sm:text-sm font-medium text-slate-100">
                {t.auth.heroPoint3}
              </span>
            </li>
          </ul>
        </div>

        <div className="pt-4 border-t border-white/10 space-y-2.5">
          <span className="block text-xs font-semibold text-slate-400">
            {t.auth.heroPlatformsLabel}
          </span>
          <div className="grid grid-cols-4 gap-2 text-center">
            {(['facebook', 'instagram', 'tiktok', 'youtube'] as const).map((plat) => (
              <div
                key={plat}
                className="rounded-xl bg-white/5 border border-white/10 py-2 px-1 flex flex-col items-center gap-1"
              >
                {plat === 'youtube' ? (
                  <Tv className="h-4 w-4 text-teal-300" aria-hidden="true" />
                ) : (
                  <Video className="h-4 w-4 text-teal-300" aria-hidden="true" />
                )}
                <span className="text-[11px] font-semibold text-slate-200 truncate max-w-full">
                  {t.platforms[plat]}
                </span>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Carte d'authentification & inscription Acheteur / Vendeur */}
      <section className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-5 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-extrabold tracking-tight text-[#111315]">
              {mode === 'signin' ? t.auth.signInTitle : t.auth.signUpTitle}
            </h2>
            <p className="text-sm text-slate-600">{t.auth.subtitle}</p>
          </div>

          {/* Onglets Connexion / Inscription style Whatnot */}
          <div className="grid grid-cols-2 gap-1 rounded-full bg-slate-100 p-1 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition-colors whitespace-nowrap ${
                mode === 'signin'
                  ? 'bg-[#111315] text-white'
                  : 'text-slate-700 hover:text-[#111315]'
              }`}
            >
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.tabSignIn}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition-colors whitespace-nowrap ${
                mode === 'signup'
                  ? 'bg-[#111315] text-white'
                  : 'text-slate-700 hover:text-[#111315]'
              }`}
            >
              <UserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.tabSignUp}</span>
            </button>
          </div>
        </div>

        {/* Sélecteur de profil Acheteur / Vendeur (visible en inscription) */}
        {mode === 'signup' && (
          <div className="space-y-2.5">
            <span className="block text-sm font-bold text-[#111315]">
              {t.auth.roleLabel}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setRoleChoice('buyer');
                  setErrorMsg(null);
                }}
                className={`min-h-[78px] flex items-center gap-3.5 rounded-2xl border-2 p-3.5 text-start transition-colors ${
                  roleChoice === 'buyer'
                    ? 'border-teal-700 bg-teal-50/70'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <span
                  className={`h-11 w-11 shrink-0 rounded-2xl flex items-center justify-center ${
                    roleChoice === 'buyer'
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <ShoppingBag className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[#111315]">
                      {t.auth.roleBuyer}
                    </span>
                    {roleChoice === 'buyer' && (
                      <Check className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <p className="text-xs text-slate-600 leading-snug mt-0.5">
                    {t.auth.roleBuyerDesc}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRoleChoice('seller');
                  setErrorMsg(null);
                }}
                className={`min-h-[78px] flex items-center gap-3.5 rounded-2xl border-2 p-3.5 text-start transition-colors ${
                  roleChoice === 'seller'
                    ? 'border-teal-700 bg-teal-50/70'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <span
                  className={`h-11 w-11 shrink-0 rounded-2xl flex items-center justify-center ${
                    roleChoice === 'seller'
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <Store className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[#111315]">
                      {t.auth.roleSeller}
                    </span>
                    {roleChoice === 'seller' && (
                      <Check className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <p className="text-xs text-slate-600 leading-snug mt-0.5">
                    {t.auth.roleSellerDesc}
                  </p>
                </div>
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {mode === 'signup' && (
            <>
              {/* Nom complet */}
              <label className="block space-y-1.5">
                <span className="text-sm font-bold text-[#111315]">
                  {t.auth.fullNameLabel} {t.app.requiredMark}
                </span>
                <div className="relative flex items-center">
                  <User
                    className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t.auth.fullNamePlaceholder}
                    className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-slate-50/60 ps-10 pe-3.5 text-base text-[#111315] placeholder:text-slate-400 focus:bg-white focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </label>

              {/* Formulaire spécifique ACHETEUR */}
              {roleChoice === 'buyer' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-sm font-bold text-[#111315]">
                      {t.auth.buyerCityLabel}
                    </span>
                    <div className="relative flex items-center">
                      <MapPin
                        className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400"
                        aria-hidden="true"
                      />
                      <select
                        value={buyerCity}
                        onChange={(e) => setBuyerCity(e.target.value)}
                        className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-slate-50/60 ps-10 pe-3.5 text-base text-[#111315] focus:bg-white focus:border-teal-700 focus:outline-none"
                      >
                        {CITY_KEYS.map((key) => (
                          <option key={key} value={key}>
                            {t.cities[key]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-bold text-[#111315]">
                      {t.auth.buyerWhatsappSignupLabel}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        ({t.app.optional})
                      </span>
                    </span>
                    <div className="relative flex items-center">
                      <Phone
                        className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="tel"
                        dir="ltr"
                        value={buyerWhatsapp}
                        onChange={(e) => setBuyerWhatsapp(e.target.value)}
                        placeholder="+2126XXXXXXXX"
                        className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-slate-50/60 ps-10 pe-3.5 text-base text-[#111315] placeholder:text-slate-400 focus:bg-white focus:border-teal-700 focus:outline-none"
                      />
                    </div>
                  </label>
                </div>
              ) : (
                /* Formulaire spécifique VENDEUR */
                <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <label className="block space-y-1.5">
                    <span className="text-sm font-bold text-[#111315]">
                      {t.auth.sellerShopNameLabel} {t.app.requiredMark}
                    </span>
                    <div className="relative flex items-center">
                      <Store
                        className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        placeholder={t.auth.sellerShopNamePlaceholder}
                        className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-white ps-10 pe-3.5 text-base text-[#111315] placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                      />
                    </div>
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1.5">
                      <span className="text-sm font-bold text-[#111315]">
                        {t.auth.sellerCityLabel} {t.app.requiredMark}
                      </span>
                      <div className="relative flex items-center">
                        <MapPin
                          className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400"
                          aria-hidden="true"
                        />
                        <select
                          value={sellerCity}
                          onChange={(e) => setSellerCity(e.target.value)}
                          className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-white ps-10 pe-3.5 text-base text-[#111315] focus:border-teal-700 focus:outline-none"
                        >
                          {CITY_KEYS.map((key) => (
                            <option key={key} value={key}>
                              {t.cities[key]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </label>

                    <label className="block space-y-1.5">
                      <span className="text-sm font-bold text-[#111315]">
                        {t.auth.sellerCategoryLabel} {t.app.requiredMark}
                      </span>
                      <div className="relative flex items-center">
                        <Tag
                          className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400"
                          aria-hidden="true"
                        />
                        <select
                          value={sellerCategory}
                          onChange={(e) => setSellerCategory(e.target.value)}
                          className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-white ps-10 pe-3.5 text-base text-[#111315] focus:border-teal-700 focus:outline-none"
                        >
                          {CATEGORY_KEYS.map((key) => (
                            <option key={key} value={key}>
                              {t.categories[key]}
                            </option>
                          ))}
                        </select>
                      </div>
                    </label>
                  </div>

                  <label className="block space-y-1.5">
                    <span className="text-sm font-bold text-[#111315]">
                      {t.auth.sellerWhatsappLabel} {t.app.requiredMark}
                    </span>
                    <div className="relative flex items-center">
                      <MessageCircle
                        className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="tel"
                        required
                        dir="ltr"
                        value={sellerWhatsapp}
                        onChange={(e) => setSellerWhatsapp(e.target.value)}
                        placeholder="+212 6XX XX XX XX"
                        className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-white ps-10 pe-3.5 text-base text-[#111315] placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                      />
                    </div>
                  </label>
                </div>
              )}
            </>
          )}

          {/* E-mail */}
          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-[#111315]">
              {t.auth.emailLabel} {t.app.requiredMark}
            </span>
            <div className="relative flex items-center">
              <Mail
                className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="email"
                required
                dir="ltr"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-slate-50/60 ps-10 pe-3.5 text-base text-[#111315] placeholder:text-slate-400 focus:bg-white focus:border-teal-700 focus:outline-none"
              />
            </div>
          </label>

          {/* Mot de passe avec bouton afficher/masquer */}
          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-[#111315]">
              {t.auth.passwordLabel} {t.app.requiredMark}
            </span>
            <div className="relative flex items-center">
              <Lock
                className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                dir="ltr"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-slate-50/60 ps-10 pe-12 text-base text-[#111315] placeholder:text-slate-400 focus:bg-white focus:border-teal-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                className="absolute end-1 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-[#111315]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </label>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-full bg-teal-700 px-6 py-3 text-base font-bold text-white hover:bg-teal-800 active:scale-[0.99] disabled:opacity-60 transition-all"
          >
            {submitting ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : mode === 'signin' ? (
              <LogIn className="h-5 w-5" aria-hidden="true" />
            ) : roleChoice === 'seller' ? (
              <Store className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            )}
            <span>
              {mode === 'signin'
                ? t.auth.signInButton
                : roleChoice === 'seller'
                  ? t.auth.signUpSellerButton
                  : t.auth.signUpBuyerButton}
            </span>
            {!submitting && <ForwardIcon className="h-4 w-4" aria-hidden="true" />}
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-slate-200" />
          <span className="mx-3 shrink-0 text-xs font-semibold text-slate-500">
            {t.auth.orSeparator}
          </span>
          <div className="flex-grow border-t border-slate-200" />
        </div>

        <div className="space-y-2">
          <button
            type="button"
            disabled={googleLoading}
            onClick={handleGoogle}
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-3 rounded-full border-2 border-slate-200 bg-white px-5 py-3 text-sm font-bold text-[#111315] hover:border-slate-300 hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60 transition-all"
          >
            {googleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            <span>{t.auth.googleButton}</span>
          </button>

          {mode === 'signup' && (
            <p className="text-center text-xs text-slate-500">{t.auth.googleRoleNote}</p>
          )}
        </div>
      </section>
    </div>
  );
}
