import { useState } from 'react';
import { Ban, Loader2, Settings } from 'lucide-react';
import { AccountScreen } from './components/AccountScreen';
import { AdminScreen } from './components/AdminScreen';
import { AppShell, type MainTab } from './components/AppShell';
import { AuthScreen } from './components/AuthScreen';
import { HomeScreen } from './components/HomeScreen';
import { LiveDetailScreen } from './components/LiveDetailScreen';
import { LiveFormScreen } from './components/LiveFormScreen';
import { LiveProductsScreen } from './components/LiveProductsScreen';
import { LivesDirectoryScreen } from './components/LivesDirectoryScreen';
import { SellerDashboard } from './components/SellerDashboard';
import { SellerProfileForm } from './components/SellerProfileForm';
import { ShopDetailScreen } from './components/ShopDetailScreen';
import { ShopsDirectoryScreen } from './components/ShopsDirectoryScreen';
import { AuthProvider, useAuth } from './context/AuthContext';
import { I18nProvider, useI18n } from './i18n';
import { isSupabaseConfigured } from './lib/supabase';
import type { Live } from './types/database';

type AccountSubView =
  | { view: 'account' }
  | { view: 'dashboard' }
  | { view: 'shop' }
  | { view: 'admin' }
  | { view: 'live_form'; live: Live | null }
  | { view: 'live_products'; live: Live };

type PublicDetailView =
  | { type: 'live'; id: string }
  | { type: 'shop'; id: string }
  | null;

function AppContent() {
  const { t } = useI18n();
  const { user, profile, seller, loading } = useAuth();

  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [accountRoute, setAccountRoute] = useState<AccountSubView>({ view: 'account' });
  const [detailView, setDetailView] = useState<PublicDetailView>(null);

  const handleSelectTab = (tab: MainTab) => {
    setActiveTab(tab);
    setDetailView(null);
    if (tab === 'account') {
      setAccountRoute({ view: 'account' });
    }
  };

  const openLiveDetail = (liveId: string) => {
    setDetailView({ type: 'live', id: liveId });
  };

  const openShopDetail = (sellerId: string) => {
    setDetailView({ type: 'shop', id: sellerId });
  };

  const goToAccountAuth = () => {
    setDetailView(null);
    setActiveTab('account');
    setAccountRoute({ view: 'account' });
  };

  const goToBecomeSellerOrShop = () => {
    setDetailView(null);
    setActiveTab('account');
    setAccountRoute(user ? { view: 'shop' } : { view: 'account' });
  };

  const goToSellerDashboard = () => {
    setDetailView(null);
    setActiveTab('account');
    setAccountRoute({ view: 'dashboard' });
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

  const renderAccountFlow = () => {
    if (!user) return <AuthScreen />;

    if (accountRoute.view === 'admin' && profile?.role === 'admin') {
      return <AdminScreen onBack={() => setAccountRoute({ view: 'account' })} />;
    }

    if (accountRoute.view === 'shop') {
      return (
        <SellerProfileForm
          onBack={() => setAccountRoute({ view: 'account' })}
          onSaved={() => setAccountRoute({ view: 'dashboard' })}
        />
      );
    }

    if (accountRoute.view === 'live_form' && seller) {
      return (
        <LiveFormScreen
          initialLive={accountRoute.live}
          onBack={() => setAccountRoute({ view: 'dashboard' })}
          onSaved={(saved) => setAccountRoute({ view: 'live_products', live: saved })}
          onOpenProducts={(live) => setAccountRoute({ view: 'live_products', live })}
        />
      );
    }

    if (accountRoute.view === 'live_products' && seller) {
      return (
        <LiveProductsScreen
          live={accountRoute.live}
          onBack={() => setAccountRoute({ view: 'dashboard' })}
        />
      );
    }

    if (accountRoute.view === 'dashboard' && seller) {
      return (
        <SellerDashboard
          onCreateLive={() => setAccountRoute({ view: 'live_form', live: null })}
          onEditLive={(live) => setAccountRoute({ view: 'live_form', live })}
          onManageProducts={(live) => setAccountRoute({ view: 'live_products', live })}
          onEditShop={() => setAccountRoute({ view: 'shop' })}
        />
      );
    }

    return (
      <AccountScreen
        onOpenSellerProfile={() => setAccountRoute({ view: 'shop' })}
        onOpenDashboard={() => setAccountRoute(seller ? { view: 'dashboard' } : { view: 'shop' })}
        onOpenCreateLive={() =>
          setAccountRoute(seller ? { view: 'live_form', live: null } : { view: 'shop' })
        }
        onOpenAdmin={() => setAccountRoute({ view: 'admin' })}
        onOpenLiveDetail={openLiveDetail}
        onOpenShopDetail={openShopDetail}
      />
    );
  };

  const renderMainContent = () => {
    if (detailView?.type === 'live') {
      return (
        <LiveDetailScreen
          liveId={detailView.id}
          onBack={() => setDetailView(null)}
          onOpenShop={openShopDetail}
          onRequireAuth={goToAccountAuth}
        />
      );
    }

    if (detailView?.type === 'shop') {
      return (
        <ShopDetailScreen
          shopId={detailView.id}
          onBack={() => setDetailView(null)}
          onOpenLiveDetail={openLiveDetail}
          onRequireAuth={goToAccountAuth}
        />
      );
    }

    if (activeTab === 'home') {
      return (
        <HomeScreen
          onOpenLives={() => handleSelectTab('lives')}
          onOpenLiveDetail={openLiveDetail}
          onOpenShopDetail={openShopDetail}
          onOpenBecomeSeller={goToBecomeSellerOrShop}
          onOpenSellerStudio={goToSellerDashboard}
        />
      );
    }

    if (activeTab === 'lives') {
      return (
        <LivesDirectoryScreen
          onOpenLiveDetail={openLiveDetail}
          onOpenShopDetail={openShopDetail}
          onOpenSellerStudio={goToSellerDashboard}
        />
      );
    }

    if (activeTab === 'shops') {
      return (
        <ShopsDirectoryScreen
          onOpenShopDetail={openShopDetail}
          onManageMyShop={() => {
            setDetailView(null);
            setActiveTab('account');
            setAccountRoute({ view: 'shop' });
          }}
          onRequireAuth={goToAccountAuth}
        />
      );
    }

    return renderAccountFlow();
  };

  return (
    <AppShell activeTab={activeTab} onSelectTab={handleSelectTab}>
      {profile?.is_blocked && (
        <div
          role="alert"
          className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-center gap-3 text-sm font-semibold text-rose-900"
        >
          <Ban className="h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
          <span>{t.app.blockedBanner}</span>
        </div>
      )}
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
