import { useEffect, useState } from 'react';
import { Loader2, Settings } from 'lucide-react';
import { AccountScreen } from './components/AccountScreen';
import { AppShell, type MainTab } from './components/AppShell';
import { AuthScreen } from './components/AuthScreen';
import { LiveFormScreen } from './components/LiveFormScreen';
import { LiveProductsScreen } from './components/LiveProductsScreen';
import { SellerDashboard } from './components/SellerDashboard';
import { SellerProfileForm } from './components/SellerProfileForm';
import { StagePlaceholder } from './components/StagePlaceholder';
import { AuthProvider, useAuth } from './context/AuthContext';
import { I18nProvider, useI18n } from './i18n';
import { isSupabaseConfigured } from './lib/supabase';
import type { Live } from './types/database';

type SellerRoute =
  | { view: 'account' }
  | { view: 'dashboard' }
  | { view: 'shop' }
  | { view: 'live_form'; live: Live | null }
  | { view: 'live_products'; live: Live };

function AppContent() {
  const { t } = useI18n();
  const { user, seller, loading, pendingSellerOnboarding } = useAuth();

  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [sellerRoute, setSellerRoute] = useState<SellerRoute>({ view: 'account' });

  useEffect(() => {
    if (user && pendingSellerOnboarding && !seller) {
      setActiveTab('account');
      setSellerRoute({ view: 'shop' });
    }
  }, [user, pendingSellerOnboarding, seller]);

  const handleSelectTab = (tab: MainTab) => {
    setActiveTab(tab);
    if (tab === 'lives' && seller) {
      setSellerRoute({ view: 'dashboard' });
    } else if (tab === 'shops' && seller) {
      setSellerRoute({ view: 'shop' });
    } else if (tab === 'account') {
      setSellerRoute(
        user && pendingSellerOnboarding && !seller ? { view: 'shop' } : { view: 'account' }
      );
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <AppShell activeTab={activeTab} onSelectTab={handleSelectTab}>
        <div className="mx-auto max-w-lg rounded-2xl border border-amber-200 bg-white p-6 space-y-3">
          <div className="flex items-center gap-3 text-amber-800">
            <Settings className="h-5 w-5 shrink-0" aria-hidden="true" />
            <h1 className="text-lg font-bold text-slate-900">{t.configError.title}</h1>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">{t.configError.subtitle}</p>
          <p dir="ltr" className="rounded-xl bg-slate-100 px-3 py-2 font-mono text-xs text-slate-800">
            {t.configError.varsLabel}
          </p>
          <p className="text-xs text-slate-500">{t.configError.hint}</p>
        </div>
      </AppShell>
    );
  }

  if (loading) {
    return (
      <AppShell activeTab={activeTab} onSelectTab={handleSelectTab}>
        <div className="flex min-h-[40dvh] items-center justify-center gap-2 text-sm text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-teal-700" aria-hidden="true" />
          <span>{t.app.loading}</span>
        </div>
      </AppShell>
    );
  }

  const renderSellerFlow = () => {
    if (!user) return <AuthScreen />;

    if (sellerRoute.view === 'shop') {
      return (
        <SellerProfileForm
          onBack={() => {
            setActiveTab('account');
            setSellerRoute({ view: 'account' });
          }}
          onSaved={() => {
            setSellerRoute({ view: 'dashboard' });
          }}
        />
      );
    }

    if (!seller) {
      return (
        <AccountScreen
          onOpenSellerProfile={() => setSellerRoute({ view: 'shop' })}
          onOpenDashboard={() => setSellerRoute({ view: 'shop' })}
          onOpenCreateLive={() => setSellerRoute({ view: 'shop' })}
        />
      );
    }

    if (sellerRoute.view === 'live_form') {
      return (
        <LiveFormScreen
          initialLive={sellerRoute.live}
          onBack={() => setSellerRoute({ view: 'dashboard' })}
          onSaved={(saved) => setSellerRoute({ view: 'live_products', live: saved })}
          onOpenProducts={(live) => setSellerRoute({ view: 'live_products', live })}
        />
      );
    }

    if (sellerRoute.view === 'live_products') {
      return (
        <LiveProductsScreen
          live={sellerRoute.live}
          onBack={() => setSellerRoute({ view: 'dashboard' })}
        />
      );
    }

    if (sellerRoute.view === 'dashboard') {
      return (
        <SellerDashboard
          onCreateLive={() => setSellerRoute({ view: 'live_form', live: null })}
          onEditLive={(live) => setSellerRoute({ view: 'live_form', live })}
          onManageProducts={(live) => setSellerRoute({ view: 'live_products', live })}
          onEditShop={() => setSellerRoute({ view: 'shop' })}
        />
      );
    }

    return (
      <AccountScreen
        onOpenSellerProfile={() => setSellerRoute({ view: 'shop' })}
        onOpenDashboard={() => setSellerRoute({ view: 'dashboard' })}
        onOpenCreateLive={() => setSellerRoute({ view: 'live_form', live: null })}
      />
    );
  };

  const renderMainContent = () => {
    if (activeTab === 'home') {
      return (
        <StagePlaceholder
          variant="home"
          onGoToAccount={() => handleSelectTab('account')}
          onGoToSellerDashboard={() => {
            setActiveTab('lives');
            setSellerRoute({ view: 'dashboard' });
          }}
          onGoToSellerShop={() => {
            setActiveTab('shops');
            setSellerRoute({ view: 'shop' });
          }}
        />
      );
    }

    if (activeTab === 'lives') {
      if (user && seller) {
        return renderSellerFlow();
      }
      return (
        <StagePlaceholder
          variant="lives"
          onGoToAccount={() => handleSelectTab('account')}
          onGoToSellerDashboard={() => {
            setActiveTab('lives');
            setSellerRoute({ view: 'dashboard' });
          }}
          onGoToSellerShop={() => {
            setActiveTab('shops');
            setSellerRoute({ view: 'shop' });
          }}
        />
      );
    }

    if (activeTab === 'shops') {
      if (user && (seller || pendingSellerOnboarding)) {
        return renderSellerFlow();
      }
      return (
        <StagePlaceholder
          variant="shops"
          onGoToAccount={() => handleSelectTab('account')}
          onGoToSellerDashboard={() => {
            setActiveTab('lives');
            setSellerRoute({ view: 'dashboard' });
          }}
          onGoToSellerShop={() => {
            setActiveTab('shops');
            setSellerRoute({ view: 'shop' });
          }}
        />
      );
    }

    return renderSellerFlow();
  };

  return (
    <AppShell activeTab={activeTab} onSelectTab={handleSelectTab}>
      {renderMainContent()}
    </AppShell>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </I18nProvider>
  );
}
