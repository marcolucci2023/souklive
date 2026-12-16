import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  MapPin,
  MessageCircle,
  RefreshCw,
  Tag,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDataService } from '../context/DataContext';
import { useLanguage } from '../context/LanguageContext';
import {
  approveSupabaseLive,
  deleteSupabaseLive,
  fetchPendingSupabaseLives,
  isSupabaseConfigured,
} from '../lib/supabase';
import type { PendingLiveItem } from '../types';
import { formatCasablancaDateTime } from '../utils/date';
import { PlatformIcon } from './PlatformIcon';

export function PendingModerationSection() {
  const { isAdmin, session, requireAdminSession } = useAuth();
  const { service, revision, notifyChange } = useDataService();
  const { lang, t } = useLanguage();

  const [items, setItems] = useState<PendingLiveItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadPending = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErrorMsg(null);

    if (isSupabaseConfigured) {
      const supabaseResult = await fetchPendingSupabaseLives();
      if (supabaseResult.error) {
        setErrorMsg(supabaseResult.error);
      }
      setItems(supabaseResult.items);
      setLoading(false);
      return;
    }

    const localItems = await service.getPendingLiveProposals();
    setItems(localItems);
    setLoading(false);
  }, [isAdmin, session?.access_token, service]);

  useEffect(() => {
    void loadPending();
  }, [loadPending, revision]);

  if (!isAdmin) return null;

  const handleApprove = async (item: PendingLiveItem) => {
    setErrorMsg(null);
    setFeedback(null);
    const activeSession = await requireAdminSession();
    if (!activeSession) {
      setErrorMsg(t.admin.authRequiredError);
      return;
    }

    setBusyId(item.id);
    if (item.source === 'supabase') {
      const { error } = await approveSupabaseLive(item.id);
      if (error) {
        setBusyId(null);
        setErrorMsg(error);
        return;
      }
    } else {
      await service.approveLiveProposal(item.id);
    }

    setBusyId(null);
    setItems((prev) => prev.filter((x) => x.id !== item.id));
    setFeedback(t.admin.approvedFeedback);
    notifyChange();
  };

  const handleReject = async (item: PendingLiveItem) => {
    setErrorMsg(null);
    setFeedback(null);
    const activeSession = await requireAdminSession();
    if (!activeSession) {
      setErrorMsg(t.admin.authRequiredError);
      return;
    }

    setBusyId(item.id);
    if (item.source === 'supabase') {
      const { error } = await deleteSupabaseLive(item.id);
      if (error) {
        setBusyId(null);
        setErrorMsg(error);
        return;
      }
    } else {
      await service.rejectLiveProposal(item.id);
    }

    setBusyId(null);
    setItems((prev) => prev.filter((x) => x.id !== item.id));
    setFeedback(t.admin.rejectedFeedback);
    notifyChange();
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-ink">{t.admin.moderationTitle}</h2>
            <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-2 text-xs font-bold rounded-md bg-accent-amber-soft text-accent-amber border border-accent-amber/30 tabular-nums">
              {items.length}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted">{t.admin.moderationSubtitle}</p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadPending()}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-medium text-ink bg-surface border border-border-hairline hover:bg-surface-muted disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
        >
          <RefreshCw
            className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{t.admin.refreshBtn}</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3.5 rounded-md bg-live-red-soft border border-live-red/30 text-sm text-live-red"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{errorMsg}</p>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3.5 rounded-md bg-whatsapp-soft border border-whatsapp/25 text-sm text-whatsapp"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{feedback}</p>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-48 rounded-xl bg-surface border border-border-hairline animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-surface border border-border-hairline rounded-xl p-8 text-center space-y-2">
          <p className="text-sm font-medium text-ink-muted">{t.admin.moderationEmpty}</p>
          {isSupabaseConfigured && !errorMsg && (
            <p className="text-xs text-ink-muted/80 max-w-xl mx-auto">
              {t.admin.moderationRlsHint}
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => {
            const isBusy = busyId === item.id;
            return (
              <article
                key={`${item.source}-${item.id}`}
                className="bg-surface border border-border-hairline rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold bg-accent-amber-soft text-accent-amber border border-accent-amber/30">
                      {t.admin.pendingBadge}
                    </span>
                    <div className="px-2 py-1 rounded bg-canvas border border-border-hairline">
                      <PlatformIcon platform={item.platform} />
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-ink">{item.titleFr}</h3>
                    <p className="text-sm font-semibold text-ink-muted mt-0.5">
                      {item.boutiqueName}
                    </p>
                  </div>

                  {item.imageUrl && (
                    <div className="rounded-md overflow-hidden border border-border-hairline bg-canvas aspect-[16/9] max-h-36 w-full">
                      <img
                        src={item.imageUrl}
                        alt={item.titleFr}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-ink-muted pt-1">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{item.city}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{item.category}</span>
                    </div>
                    <div className="flex items-center gap-1.5 sm:col-span-2 tabular-nums">
                      <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{formatCasablancaDateTime(item.startsAt, lang)}</span>
                    </div>
                    <div className="flex items-center gap-1.5 sm:col-span-2 tabular-nums" dir="ltr">
                      <MessageCircle className="w-3.5 h-3.5 text-whatsapp shrink-0" aria-hidden="true" />
                      <span>{item.whatsappNumber || '—'}</span>
                    </div>
                  </dl>

                  {item.liveUrl && (
                    <a
                      href={item.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-blue hover:underline break-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{item.liveUrl}</span>
                    </a>
                  )}
                </div>

                <div className="pt-3 border-t border-border-hairline grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleApprove(item)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs sm:text-sm font-semibold text-canvas bg-whatsapp hover:bg-whatsapp-hover disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.admin.approveBtn}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleReject(item)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs sm:text-sm font-semibold text-live-red bg-live-red-soft border border-live-red/30 hover:bg-live-red hover:text-white disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{t.admin.rejectBtn}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
