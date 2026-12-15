import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Calendar, Clock, Radio, Store, XCircle } from 'lucide-react';
import { useDataService } from '../../context/DataContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  fetchPendingSupabaseLives,
  fetchVerifiedSupabaseLives,
  isSupabaseConfigured,
} from '../../lib/supabase';
import type { DashboardStats } from '../../types';
import { isTodayInCasablanca } from '../../utils/date';
import { PendingModerationSection } from '../../components/PendingModerationSection';

export function AdminDashboardPage() {
  const { service, revision } = useDataService();
  const { t, dir } = useLanguage();
  const [stats, setStats] = useState<DashboardStats>({
    activeShopsCount: 0,
    livesTodayCount: 0,
    upcomingLivesCount: 0,
    cancelledLivesCount: 0,
    pendingLivesCount: 0,
  });

  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

  useEffect(() => {
    let active = true;
    if (isSupabaseConfigured) {
      Promise.all([fetchVerifiedSupabaseLives(), fetchPendingSupabaseLives()]).then(
        ([verifiedFeed, pendingFeed]) => {
          if (!active) return;
          const uniqueShops = new Set(verifiedFeed.shops.map((s) => s.name.toLowerCase()));
          setStats({
            activeShopsCount: uniqueShops.size,
            livesTodayCount: verifiedFeed.lives.filter(
              (l) => l.status !== 'cancelled' && isTodayInCasablanca(l.startsAt)
            ).length,
            upcomingLivesCount: verifiedFeed.lives.filter(
              (l) => l.status === 'scheduled'
            ).length,
            cancelledLivesCount: verifiedFeed.lives.filter(
              (l) => l.status === 'cancelled'
            ).length,
            pendingLivesCount: pendingFeed.items.length,
          });
        }
      );
    } else {
      service.getDashboardStats().then((data) => {
        if (active) setStats(data);
      });
    }
    return () => {
      active = false;
    };
  }, [service, revision]);

  const cards = [
    {
      label: t.admin.statPendingLives,
      value: stats.pendingLivesCount,
      icon: Clock,
      tone: 'text-accent-amber bg-accent-amber-soft',
    },
    {
      label: t.admin.statActiveShops,
      value: stats.activeShopsCount,
      icon: Store,
      tone: 'text-whatsapp bg-whatsapp-soft',
    },
    {
      label: t.admin.statLivesToday,
      value: stats.livesTodayCount,
      icon: Radio,
      tone: 'text-live-red bg-live-red-soft',
    },
    {
      label: t.admin.statUpcomingLives,
      value: stats.upcomingLivesCount,
      icon: Calendar,
      tone: 'text-accent-blue bg-accent-blue-soft',
    },
    {
      label: t.admin.statCancelledLives,
      value: stats.cancelledLivesCount,
      icon: XCircle,
      tone: 'text-ink-muted bg-surface-elevated',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold text-ink">{t.admin.dashboardTitle}</h1>
        <p className="text-sm text-ink-muted">{t.admin.dashboardSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-surface border border-border-hairline rounded-xl p-5 flex items-start justify-between gap-4"
            >
              <div className="space-y-2">
                <p className="text-xs font-medium text-ink-muted">{card.label}</p>
                <p className="text-3xl font-bold text-ink tabular-nums">{card.value}</p>
              </div>
              <div className={`p-2.5 rounded-md ${card.tone}`}>
                <Icon className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-4 border-t border-border-hairline">
        <PendingModerationSection />
      </div>

      <section className="space-y-4 pt-4 border-t border-border-hairline">
        <h2 className="text-lg font-semibold text-ink">{t.admin.quickActionsTitle}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Link
            to="/admin/boutiques"
            className="bg-surface border border-border-hairline rounded-xl p-6 flex items-center justify-between gap-4 hover:border-white/25 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-md bg-surface-elevated text-ink">
                <Store className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="text-base font-semibold text-ink">{t.admin.manageShopsCta}</span>
            </div>
            <ArrowIcon className="w-5 h-5 text-ink-muted shrink-0" aria-hidden="true" />
          </Link>

          <Link
            to="/admin/lives"
            className="bg-surface border border-border-hairline rounded-xl p-6 flex items-center justify-between gap-4 hover:border-white/25 transition-colors"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-md bg-live-red-soft text-live-red">
                <Radio className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="text-base font-semibold text-ink">{t.admin.manageLivesCta}</span>
            </div>
            <ArrowIcon className="w-5 h-5 text-ink-muted shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
