import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  CheckCircle2,
  EyeOff,
  Flag,
  Search,
  ShieldAlert,
  ShieldCheck,
  Store,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import type { Profile, Report, Seller } from '../types/database';

interface AdminScreenProps {
  onBack: () => void;
}

type AdminTab = 'sellers' | 'reports' | 'users';
type SellerFilter = 'pending' | 'verified' | 'suspended';

interface PriorityBrokenLive {
  live_id: string;
  live_title: string;
  live_status: string;
  seller_id: string;
  shop_name: string;
  broken_reports_count: number;
  distinct_reporters_count: number;
  latest_reported_at: string;
}

export function AdminScreen({ onBack }: AdminScreenProps) {
  const { t, dir, locale } = useI18n();
  const { user, profile } = useAuth();

  const [tab, setTab] = useState<AdminTab>('sellers');
  const [sellerFilter, setSellerFilter] = useState<SellerFilter>('pending');
  const [userQuery, setUserQuery] = useState('');

  const [sellers, setSellers] = useState<Seller[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [priorityBrokenLives, setPriorityBrokenLives] = useState<PriorityBrokenLive[]>([]);
  const [usersList, setUsersList] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchAllAdminData = useCallback(async () => {
    if (!supabase || profile?.role !== 'admin') return;
    setLoading(true);
    setErrorMsg(null);

    const [
      { data: sellersData, error: sErr },
      { data: reportsData, error: rErr },
      { data: usersData, error: uErr },
      priorityRes,
    ] = await Promise.all([
      supabase.from('sellers').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('reports').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(100),
      supabase.rpc('get_priority_broken_link_lives'),
    ]);

    if (sErr || rErr || uErr) {
      setErrorMsg(sErr?.message || rErr?.message || uErr?.message || t.validation.genericError);
    } else {
      setSellers((sellersData as Seller[]) || []);
      setReports((reportsData as Report[]) || []);
      setUsersList((usersData as Profile[]) || []);
      // Tolère l'absence éventuelle de la RPC tant que 07_improvements.sql n'est pas exécuté
      if (!priorityRes.error && Array.isArray(priorityRes.data)) {
        setPriorityBrokenLives(priorityRes.data as PriorityBrokenLive[]);
      } else {
        setPriorityBrokenLives([]);
      }
    }
    setLoading(false);
  }, [profile?.role, t.validation.genericError]);

  useEffect(() => {
    fetchAllAdminData();
  }, [fetchAllAdminData]);

  const filteredSellers = useMemo(() => {
    return sellers.filter((s) => {
      if (sellerFilter === 'suspended') return s.is_suspended;
      if (sellerFilter === 'verified') return s.verified && !s.is_suspended;
      return !s.verified && !s.is_suspended;
    });
  }, [sellers, sellerFilter]);

  const sortedReports = useMemo(() => {
    const brokenPendingCountByTarget = new Map<string, number>();
    for (const r of reports) {
      if (r.status === 'pending' && r.target_type === 'live' && r.reason === 'broken_link') {
        brokenPendingCountByTarget.set(
          r.target_id,
          (brokenPendingCountByTarget.get(r.target_id) || 0) + 1
        );
      }
    }

    return [...reports].sort((a, b) => {
      const aPriority =
        a.status === 'pending' && a.target_type === 'live' && a.reason === 'broken_link'
          ? brokenPendingCountByTarget.get(a.target_id) || 0
          : -1;
      const bPriority =
        b.status === 'pending' && b.target_type === 'live' && b.reason === 'broken_link'
          ? brokenPendingCountByTarget.get(b.target_id) || 0
          : -1;

      if (bPriority !== aPriority) return bPriority - aPriority;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [reports]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return usersList;
    return usersList.filter((u) =>
      [u.full_name || '', u.city || '', u.role].join(' ').toLowerCase().includes(q)
    );
  }, [usersList, userQuery]);

  if (profile?.role !== 'admin' || !user) return null;

  const handleVerifySeller = async (shop: Seller) => {
    if (!supabase) return;
    setBusyId(shop.id);
    setErrorMsg(null);
    const { error } = await supabase
      .from('sellers')
      .update({
        verified: true,
        is_suspended: false,
        verified_at: new Date().toISOString(),
        verified_by: user.id,
      })
      .eq('id', shop.id);

    if (error) setErrorMsg(error.message);
    else await fetchAllAdminData();
    setBusyId(null);
  };

  const handleToggleSuspendSeller = async (shop: Seller) => {
    if (!supabase) return;
    setBusyId(shop.id);
    setErrorMsg(null);
    const { error } = await supabase
      .from('sellers')
      .update({ is_suspended: !shop.is_suspended })
      .eq('id', shop.id);

    if (error) setErrorMsg(error.message);
    else await fetchAllAdminData();
    setBusyId(null);
  };

  const handleUpdateReportStatus = async (report: Report, status: 'resolved' | 'dismissed') => {
    if (!supabase) return;
    setBusyId(report.id);
    setErrorMsg(null);
    const { error } = await supabase
      .from('reports')
      .update({
        status,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', report.id);

    if (error) setErrorMsg(error.message);
    else await fetchAllAdminData();
    setBusyId(null);
  };

  const handleHideReportTarget = async (report: Report) => {
    if (!supabase) return;
    setBusyId(report.id);
    setErrorMsg(null);

    let errMessage: string | null = null;
    if (report.target_type === 'live') {
      const { error } = await supabase
        .from('lives')
        .update({ is_hidden: true })
        .eq('id', report.target_id);
      errMessage = error?.message || null;
    } else if (report.target_type === 'review') {
      const { error } = await supabase
        .from('reviews')
        .update({ is_hidden: true })
        .eq('id', report.target_id);
      errMessage = error?.message || null;
    } else if (report.target_type === 'product') {
      const { error } = await supabase
        .from('products')
        .update({ status: 'hidden' })
        .eq('id', report.target_id);
      errMessage = error?.message || null;
    } else if (report.target_type === 'seller') {
      const { error } = await supabase
        .from('sellers')
        .update({ is_suspended: true })
        .eq('id', report.target_id);
      errMessage = error?.message || null;
    }

    if (errMessage) {
      setErrorMsg(errMessage);
    } else {
      await handleUpdateReportStatus(report, 'resolved');
    }
    setBusyId(null);
  };

  const handleToggleBlockUser = async (targetUser: Profile) => {
    if (!supabase || targetUser.id === user.id) return;
    setBusyId(targetUser.id);
    setErrorMsg(null);
    const nextBlocked = !targetUser.is_blocked;
    const { error } = await supabase
      .from('profiles')
      .update({
        is_blocked: nextBlocked,
        blocked_at: nextBlocked ? new Date().toISOString() : null,
      })
      .eq('id', targetUser.id);

    if (error) setErrorMsg(error.message);
    else await fetchAllAdminData();
    setBusyId(null);
  };

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;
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
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label={t.app.back}
          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full border border-slate-200 bg-white text-[#111315] hover:bg-slate-50"
        >
          <BackIcon className="h-5 w-5" aria-hidden="true" />
        </button>
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111315]">
            {t.admin.title}
          </h1>
          <p className="text-xs text-slate-600">{t.admin.subtitle}</p>
        </div>
      </div>

      {/* Onglets Admin */}
      <div className="grid grid-cols-3 gap-1 rounded-full bg-slate-200/80 p-1">
        <button
          type="button"
          onClick={() => setTab('sellers')}
          className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
            tab === 'sellers' ? 'bg-[#111315] text-white' : 'text-slate-700 hover:text-[#111315]'
          }`}
        >
          <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.admin.tabSellers} ({sellers.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('reports')}
          className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
            tab === 'reports' ? 'bg-[#111315] text-white' : 'text-slate-700 hover:text-[#111315]'
          }`}
        >
          <Flag className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {t.admin.tabReports} ({reports.filter((r) => r.status === 'pending').length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab('users')}
          className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
            tab === 'users' ? 'bg-[#111315] text-white' : 'text-slate-700 hover:text-[#111315]'
          }`}
        >
          <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.admin.tabUsers} ({usersList.length})</span>
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">{t.app.loading}</div>
      ) : tab === 'sellers' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-200 bg-white p-1">
            {(['pending', 'verified', 'suspended'] as SellerFilter[]).map((key) => {
              const label =
                key === 'pending'
                  ? t.admin.filterPending
                  : key === 'verified'
                    ? t.admin.filterVerified
                    : t.admin.filterSuspended;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSellerFilter(key)}
                  className={`min-h-[40px] rounded-xl px-2 text-xs font-bold transition-colors ${
                    sellerFilter === key ? 'bg-teal-700 text-white' : 'text-slate-600'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {filteredSellers.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
              {t.admin.noSellers}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSellers.map((shop) => (
                <div
                  key={shop.id}
                  className="rounded-3xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <h2 className="text-sm font-extrabold text-[#111315]">{shop.shop_name}</h2>
                    <p className="text-xs text-slate-600">
                      {t.cities[shop.city as keyof typeof t.cities] || shop.city} ·{' '}
                      <span dir="ltr">{shop.whatsapp_number}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!shop.verified && !shop.is_suspended && (
                      <button
                        type="button"
                        disabled={busyId === shop.id}
                        onClick={() => handleVerifySeller(shop)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-teal-700 px-4 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t.admin.verifyButton}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={busyId === shop.id}
                      onClick={() => handleToggleSuspendSeller(shop)}
                      className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-4 text-xs font-bold disabled:opacity-60 ${
                        shop.is_suspended
                          ? 'bg-[#111315] text-white hover:bg-slate-800'
                          : 'border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                      }`}
                    >
                      <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {shop.is_suspended ? t.admin.unsuspendButton : t.admin.suspendButton}
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : tab === 'reports' ? (
        <div className="space-y-4">
          {priorityBrokenLives.length > 0 && (
            <section className="rounded-3xl border border-amber-200 bg-amber-50/80 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="h-5 w-5 shrink-0 text-amber-700 mt-0.5"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <h2 className="text-sm font-extrabold text-amber-950">
                    {t.admin.priorityBrokenTitle}
                  </h2>
                  <p className="text-xs text-amber-900">{t.admin.priorityBrokenHint}</p>
                </div>
              </div>

              <div className="space-y-2">
                {priorityBrokenLives.map((item) => (
                  <div
                    key={item.live_id}
                    className="rounded-2xl border border-amber-200/80 bg-white px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-extrabold text-[#111315] truncate">
                        {item.live_title}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        {item.shop_name} ·{' '}
                        <span className="font-semibold text-amber-800 tabular-nums">
                          {t.admin.priorityBrokenCount.replace(
                            '{count}',
                            String(item.distinct_reporters_count)
                          )}
                        </span>
                      </p>
                    </div>

                    {item.distinct_reporters_count >= 3 && item.live_status === 'draft' && (
                      <span className="text-[11px] font-bold text-rose-700 whitespace-nowrap">
                        {t.admin.priorityAutoDraftBadge}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {sortedReports.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
              {t.admin.noReports}
            </div>
          ) : (
            <div className="space-y-3">
              {sortedReports.map((report) => (
                <article
                  key={report.id}
                  className="rounded-3xl border border-slate-200 bg-white p-4 space-y-3"
                >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-sm font-extrabold text-[#111315]">
                      {t.reports.reasons[report.reason]}
                    </p>
                    <p className="text-xs text-slate-600">
                      {t.admin.reportTargetLabel}: {report.target_type} ·{' '}
                      <span className="tabular-nums">{formatDate(report.created_at)}</span>
                    </p>
                  </div>
                  <span
                    className={`text-xs font-bold ${
                      report.status === 'pending'
                        ? 'text-amber-700'
                        : report.status === 'resolved'
                          ? 'text-teal-700'
                          : 'text-slate-500'
                    }`}
                  >
                    {report.status === 'pending'
                      ? t.admin.reportStatusPending
                      : report.status === 'resolved'
                        ? t.admin.reportStatusResolved
                        : t.admin.reportStatusDismissed}
                  </span>
                </div>

                {report.details && (
                  <p className="text-xs text-slate-700 rounded-2xl bg-slate-50 p-3">
                    {report.details}
                  </p>
                )}

                {report.status === 'pending' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === report.id}
                      onClick={() => handleHideReportTarget(report)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-rose-700 px-4 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-60"
                    >
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.admin.hideTarget}</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyId === report.id}
                      onClick={() => handleUpdateReportStatus(report, 'resolved')}
                      className="min-h-[40px] rounded-full bg-teal-700 px-4 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                    >
                      {t.admin.resolveReport}
                    </button>

                    <button
                      type="button"
                      disabled={busyId === report.id}
                      onClick={() => handleUpdateReportStatus(report, 'dismissed')}
                      className="min-h-[40px] rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-[#111315] hover:bg-slate-50 disabled:opacity-60"
                    >
                      {t.admin.dismissReport}
                    </button>
                  </div>
                )}
                </article>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute start-3.5 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder={t.admin.searchUsersPlaceholder}
              className="w-full min-h-[44px] rounded-2xl border border-slate-300 bg-white ps-10 pe-4 text-sm text-[#111315] focus:border-teal-700 focus:outline-none"
            />
          </div>

          {filteredUsers.length === 0 ? (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
              {t.admin.noUsers}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredUsers.map((target) => {
                const isSelf = target.id === user.id;
                const roleName =
                  target.role === 'admin'
                    ? t.auth.roleBadgeAdmin
                    : target.role === 'seller'
                      ? t.auth.roleBadgeSeller
                      : t.auth.roleBadgeBuyer;
                return (
                  <div
                    key={target.id}
                    className="rounded-3xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-[#111315] truncate">
                          {target.full_name || target.id.slice(0, 8)}
                        </span>
                        {target.is_blocked && (
                          <span className="text-xs font-bold text-rose-700">
                            {t.admin.userBlockedBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        {roleName}
                        {target.city && (
                          <>
                            {' · '}
                            {t.cities[target.city as keyof typeof t.cities] || target.city}
                          </>
                        )}
                      </p>
                    </div>

                    {!isSelf && (
                      <button
                        type="button"
                        disabled={busyId === target.id}
                        onClick={() => handleToggleBlockUser(target)}
                        className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-4 text-xs font-bold disabled:opacity-60 ${
                          target.is_blocked
                            ? 'bg-teal-700 text-white hover:bg-teal-800'
                            : 'border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100'
                        }`}
                      >
                        {target.is_blocked ? (
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {target.is_blocked
                            ? t.admin.unblockUserButton
                            : t.admin.blockUserButton}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
