import type { ReactNode } from 'react';
import { Home, Radio, Store, User } from 'lucide-react';
import { useI18n } from '../i18n';

export type MainTab = 'home' | 'lives' | 'shops' | 'account';

interface AppShellProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  children: ReactNode;
}

export function AppShell({ activeTab, onSelectTab, children }: AppShellProps) {
  const { locale, toggleLocale, t } = useI18n();

  const navItems: { id: MainTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: t.nav.home, icon: Home },
    { id: 'lives', label: t.nav.lives, icon: Radio },
    { id: 'shops', label: t.nav.shops, icon: Store },
    { id: 'account', label: t.nav.account, icon: User },
  ];

  return (
    <div className="min-h-dvh flex flex-col bg-slate-50 text-slate-900">
      {/* Barre supérieure compacte (52px) : Logo — Liens desktop — Bascule FR/AR */}
      <header className="sticky top-0 z-30 h-[52px] border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-8 px-4">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="text-lg font-bold tracking-tight text-teal-800 whitespace-nowrap shrink-0 min-h-[44px] flex items-center"
          >
            {t.app.name}
          </button>

          <nav className="hidden md:flex items-center gap-6" aria-label={t.app.name}>
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`min-h-[44px] text-sm font-medium whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    isActive
                      ? 'border-teal-700 text-teal-800 font-semibold'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={toggleLocale}
            aria-label={t.app.switchLangLabel}
            className="min-h-[40px] px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0 transition-colors"
          >
            {locale === 'fr' ? t.app.langAr : t.app.langFr}
          </button>
        </div>
      </header>

      {/* Contenu principal avec marge basse suffisante pour la barre de navigation mobile */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-24 md:pb-10">
        {children}
      </main>

      {/* Navigation mobile en bas (60px) : respecte le plafond <= 15% combiné avec le header */}
      <nav
        aria-label={t.app.name}
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-[60px] border-t border-slate-200 bg-white/95 backdrop-blur-md"
      >
        <div className="grid h-full grid-cols-4 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors ${
                  isActive ? 'text-teal-800' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon
                  className="h-5 w-5"
                  strokeWidth={isActive ? 2.4 : 1.8}
                  aria-hidden="true"
                />
                <span className="text-[11px] font-semibold leading-tight whitespace-nowrap truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
