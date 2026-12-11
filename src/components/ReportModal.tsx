import { useState, type FormEvent } from 'react';
import { Flag, Loader2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { supabase } from '../lib/supabase';
import type { ReportReason, ReportTargetType } from '../types/database';

interface ReportModalProps {
  targetType: ReportTargetType;
  targetId: string;
  targetLabel?: string;
  onClose: () => void;
  onRequireAuth?: () => void;
}

const REPORT_REASONS: ReportReason[] = [
  'scam',
  'fake_products',
  'broken_link',
  'inappropriate',
  'wrong_info',
  'other',
];

export function ReportModal({
  targetType,
  targetId,
  targetLabel,
  onClose,
  onRequireAuth,
}: ReportModalProps) {
  const { t } = useI18n();
  const { user, profile } = useAuth();

  const [reason, setReason] = useState<ReportReason>('broken_link');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!user) {
      onRequireAuth?.();
      return;
    }

    if (profile?.is_blocked) {
      setErrorMsg(t.app.blockedBanner);
      return;
    }

    if (!supabase) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.from('reports').insert({
        reporter_id: user.id,
        target_type: targetType,
        target_id: targetId,
        reason,
        details: details.trim() || null,
        status: 'pending',
      });

      if (error) {
        setErrorMsg(error.message);
      } else {
        setSent(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 sm:p-6 space-y-4 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 shrink-0 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center">
              <Flag className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="report-modal-title" className="text-lg font-extrabold text-[#111315]">
                {t.reports.title}
              </h2>
              {targetLabel && (
                <p className="text-xs text-slate-600 line-clamp-1">{targetLabel}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.app.close}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-[#111315]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {!user ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">{t.livesPublic.loginToInteract}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-full border border-slate-300 px-4 py-2 text-sm font-bold text-[#111315]"
              >
                {t.app.close}
              </button>
              {onRequireAuth && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequireAuth();
                  }}
                  className="min-h-[44px] rounded-full bg-teal-700 px-5 py-2 text-sm font-bold text-white hover:bg-teal-800"
                >
                  {t.auth.tabSignIn}
                </button>
              )}
            </div>
          </div>
        ) : sent ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm font-medium text-teal-900">
              {t.reports.sentSuccess}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[48px] rounded-full bg-[#111315] px-5 py-3 text-sm font-bold text-white hover:bg-slate-800"
            >
              {t.app.close}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <p className="text-xs text-slate-600">{t.reports.subtitle}</p>

            <label className="block space-y-1.5">
              <span className="text-sm font-bold text-[#111315]">{t.reports.reasonLabel}</span>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value as ReportReason)}
                className="w-full min-h-[48px] rounded-2xl border border-slate-300 bg-white px-3.5 text-sm text-[#111315] focus:border-teal-700 focus:outline-none"
              >
                {REPORT_REASONS.map((key) => (
                  <option key={key} value={key}>
                    {t.reports.reasons[key]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-bold text-[#111315]">{t.reports.detailsLabel}</span>
              <textarea
                rows={3}
                maxLength={500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={t.reports.detailsPlaceholder}
                className="w-full rounded-2xl border border-slate-300 bg-white p-3.5 text-sm text-[#111315] focus:border-teal-700 focus:outline-none"
              />
            </label>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {errorMsg}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] flex-1 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-[#111315] hover:bg-slate-50"
              >
                {t.app.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting || Boolean(profile?.is_blocked)}
                className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-rose-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-800 disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{t.reports.submitButton}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
