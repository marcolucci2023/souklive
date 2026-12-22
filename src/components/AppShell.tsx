import type { ReactNode } from 'react';
import { Globe, Home, Radio, Store, User } from 'lucide-react';
import { useI18n } from '../i18n';
import { LegalFooter } from './LegalFooter';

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
    <div className="min-h-dvh flex flex-col bg-[#F4F5F7] text-[#111315]">
      {/* Barre supérieure inspirée de Whatnot : Marque — Liens desktop avec icônes — Bascule FR/AR */}
      <header className="sticky top-0 z-30 h-[56px] border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-6 px-4">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="min-h-[44px] inline-flex items-center gap-2 whitespace-nowrap shrink-0 group"
          >
            <span className="relative h-10 w-10 rounded-xl bg-white border border-slate-200/80 overflow-hidden shrink-0">
              <img
                src="/assets/aistudio/souklive-logo_48f23bfe_48f23bfe.jpeg"
                alt=""
                className="pointer-events-none absolute max-w-none w-[165%] h-[165%] left-1/2 -translate-x-1/2 -top-[14%] object-cover"
              />
            </span>
            <span className="text-lg font-extrabold tracking-tight text-[#111315]">
              {t.app.name}
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-2" aria-label={t.app.name}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`min-h-[40px] inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'bg-[#111315] text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-[#111315]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={toggleLocale}
            aria-label={t.app.switchLangLabel}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-bold text-[#111315] hover:bg-slate-100 whitespace-nowrap shrink-0 transition-colors"
          >
            <Globe className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
            <span>{locale === 'fr' ? t.app.langAr : t.app.langFr}</span>
          </button>
        </div>
      </header>

      {/* Contenu principal */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-24 md:pb-12 flex flex-col gap-6">
        <div className="flex-1">{children}</div>
        <LegalFooter />
      </main>

      {/* Navigation mobile en bas style Whatnot (62px) */}
      <nav
        aria-label={t.app.name}
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-[62px] border-t border-slate-200 bg-white/95 backdrop-blur-md"
      >
        <div className="grid h-full grid-cols-4 items-center px-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  isActive ? 'text-teal-800' : 'text-slate-500 hover:text-[#111315]'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    isActive ? 'bg-teal-50 text-teal-700' : 'bg-transparent'
                  }`}
                >
                  <Icon
                    className="h-5 w-5"
                    strokeWidth={isActive ? 2.4 : 1.8}
                    aria-hidden="true"
                  />
                </span>
                <span className="text-[11px] font-bold leading-none whitespace-nowrap truncate max-w-full">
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
