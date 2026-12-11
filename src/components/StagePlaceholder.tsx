import { Radio, Store, UserCheck } from 'lucide-react';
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
  const { t } = useI18n();
  const { user, seller } = useAuth();

  if (variant === 'home') {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance">
              {t.placeholders.homeTitle}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed">
              {t.placeholders.homeSubtitle}
            </p>
          </div>

          <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
            {user && !seller ? t.placeholders.homeBuyerSignedIn : t.placeholders.homePublicNote}
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            {seller ? (
              <button
                type="button"
                onClick={onGoToSellerDashboard}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
              >
                <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.placeholders.homeGoSeller}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoToAccount}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
              >
                <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{user ? t.placeholders.goToAccount : t.placeholders.homeGoAuth}</span>
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  const isLives = variant === 'lives';

  return (
    <div className="mx-auto max-w-2xl">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700">
            {isLives ? (
              <Radio className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Store className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <h1 className="text-xl font-bold text-slate-900">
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
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
            >
              <span>{isLives ? t.placeholders.goToSellerLives : t.placeholders.goToSellerShop}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onGoToAccount}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800 transition-colors"
            >
              <span>{t.placeholders.goToAccount}</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
