import { ArrowLeft, ArrowRight, Banknote, MessageCircle, Radio, Store, UserCheck, Video } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';

interface StagePlaceholderProps {
  variant: 'home' | 'lives' | 'shops';
  onGoToAccount: () => void;
  onGoToSellerDashboard: () => void;
  onGoToSellerShop: () => void;
}

export function StagePlaceholder({
  variant,
  onGoToAccount,
  onGoToSellerDashboard,
  onGoToSellerShop,
}: StagePlaceholderProps) {
  const { t, dir } = useI18n();
  const { user, seller } = useAuth();
  const ForwardIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  if (variant === 'home') {
    return (
      <div className="space-y-6">
        {/* Hero inspiré de Whatnot avec nuances sobres cèdre, obsidienne et touche safran */}
        <section className="rounded-3xl bg-gradient-to-br from-[#111315] via-[#142024] to-[#0E3F3B] text-white p-6 sm:p-10 space-y-6 shadow-sm">
          <div className="max-w-2xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.auth.heroKicker}</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight text-balance">
              {t.placeholders.homeTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              {t.placeholders.homeSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {seller ? (
              <button
                type="button"
                onClick={onGoToSellerDashboard}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-teal-600 px-6 py-3 text-sm font-bold text-white hover:bg-teal-500 transition-colors"
              >
                <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.placeholders.homeGoSeller}</span>
                <ForwardIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoToAccount}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-amber-500 px-6 py-3 text-sm font-extrabold text-[#111315] hover:bg-amber-400 transition-colors"
              >
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{user ? t.placeholders.goToAccount : t.placeholders.homeGoAuth}</span>
                <ForwardIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            )}
          </div>

          <p className="text-xs text-slate-300/90 border-t border-white/10 pt-4">
            {user && !seller ? t.placeholders.homeBuyerSignedIn : t.placeholders.homePublicNote}
          </p>
        </section>

        {/* 3 piliers avec touches de couleurs sobres distinctes */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
            <span className="h-10 w-10 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center">
              <Video className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-base font-bold text-[#111315]">
              {t.placeholders.featureDirectTitle}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {t.placeholders.featureDirectDesc}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
            <span className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-base font-bold text-[#111315]">
              {t.placeholders.featureWhatsappTitle}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {t.placeholders.featureWhatsappDesc}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2.5">
            <span className="h-10 w-10 rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Banknote className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="text-base font-bold text-[#111315]">
              {t.placeholders.featureCodTitle}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {t.placeholders.featureCodDesc}
            </p>
          </div>
        </section>
      </div>
    );
  }

  const isLives = variant === 'lives';

  return (
    <div className="mx-auto max-w-2xl">
      <section className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#111315] to-[#0E3F3B] flex items-center justify-center text-white shrink-0">
            {isLives ? (
              <Radio className="h-5 w-5 text-amber-300" aria-hidden="true" />
            ) : (
              <Store className="h-5 w-5 text-teal-300" aria-hidden="true" />
            )}
          </div>
          <h1 className="text-xl font-extrabold text-[#111315]">
            {isLives ? t.placeholders.livesPublicTitle : t.placeholders.shopsPublicTitle}
          </h1>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          {isLives ? t.placeholders.livesPublicNote : t.placeholders.shopsPublicNote}
        </p>

        <div className="flex flex-wrap gap-3">
          {seller ? (
            <button
              type="button"
              onClick={isLives ? onGoToSellerDashboard : onGoToSellerShop}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-teal-700 px-6 py-3 text-sm font-bold text-white hover:bg-teal-800 transition-colors"
            >
              <span>{isLives ? t.placeholders.goToSellerLives : t.placeholders.goToSellerShop}</span>
              <ForwardIcon className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToAccount}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full bg-[#111315] px-6 py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors"
            >
              <span>{t.placeholders.goToAccount}</span>
              <ForwardIcon className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
