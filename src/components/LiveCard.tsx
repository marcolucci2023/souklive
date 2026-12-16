import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  CalendarPlus,
  ExternalLink,
  Flame,
  MessageCircle,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORIES, CITIES, LIVE_STATUSES, PLATFORMS } from '../config';
import type { Category, City, LiveEvent, LiveStatus, Platform, Shop } from '../types';
import { useAuth } from '../context/AuthContext';
import { useDataService } from '../context/DataContext';
import { useLanguage } from '../context/LanguageContext';
import { getLocalizedText } from '../utils/i18n';
import {
  formatCasablancaDateTime,
  fromCasablancaDateTimeInput,
  toCasablancaDateTimeInput,
} from '../utils/date';
import { buildLiveInquiryMessage, buildWhatsAppUrl } from '../utils/whatsapp';
import { triggerPlatformDeepLink } from '../utils/deeplink';
import {
  deleteSupabaseLive,
  isSupabaseConfigured,
  registerClick,
  updateSupabaseLive,
} from '../lib/supabase';
import { downloadLiveIcs } from '../utils/ics';
import { ArtworkPreview } from './ArtworkPreview';
import { StatusBadge } from './StatusBadge';
import { PlatformIcon } from './PlatformIcon';
import { ConfirmDialog } from './ConfirmDialog';

interface LiveCardProps {
  live: LiveEvent;
  shop?: Shop;
}

export function LiveCard({ live, shop }: LiveCardProps) {
  const { service, notifyChange } = useDataService();
  const { isAdmin, requireAdminSession } = useAuth();
  const { lang, t } = useLanguage();

  const [interestCount, setInterestCount] = useState(live.interestCount);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Edit form states (mounted only when admin opens modal)
  const [editTitleFr, setEditTitleFr] = useState(live.titleFr);
  const [editTitleAr, setEditTitleAr] = useState(live.titleAr);
  const [editCity, setEditCity] = useState<City>(live.city);
  const [editCategory, setEditCategory] = useState<Category>(live.category);
  const [editPlatform, setEditPlatform] = useState<Platform>(live.platform);
  const [editStatus, setEditStatus] = useState<LiveStatus>(live.status);
  const [editUrl, setEditUrl] = useState(live.liveUrl);
  const [editImageUrl, setEditImageUrl] = useState(live.imageUrl ?? '');
  const [editStartsAt, setEditStartsAt] = useState(() =>
    toCasablancaDateTimeInput(live.startsAt)
  );

  const title = getLocalizedText(live.titleFr, live.titleAr, lang);
  const description = getLocalizedText(live.descriptionFr, live.descriptionAr, lang);
  const dateLabel = formatCasablancaDateTime(live.startsAt, lang);

  const isLive = live.status === 'live';
  const isScheduled = live.status === 'scheduled';
  const isEnded = live.status === 'ended';
  const isCancelled = live.status === 'cancelled';

  const canWatch = !isCancelled;
  const canAddCalendar = isLive || isScheduled;

  const handleInterestBump = () => {
    setInterestCount((c) => c + 1);
    void service.incrementInterest(live.id);
    void registerClick(live.id);
  };

  const whatsappUrl = shop
    ? buildWhatsAppUrl(shop.whatsappNumber, buildLiveInquiryMessage(title, lang))
    : '#';

  const handleDownloadIcs = () => {
    if (!shop || !canAddCalendar) return;
    downloadLiveIcs({ live, shop, title, description });
  };

  const openEditModal = () => {
    setEditTitleFr(live.titleFr);
    setEditTitleAr(live.titleAr);
    setEditCity(live.city);
    setEditCategory(live.category);
    setEditPlatform(live.platform);
    setEditStatus(live.status);
    setEditUrl(live.liveUrl);
    setEditImageUrl(live.imageUrl ?? '');
    setEditStartsAt(toCasablancaDateTimeInput(live.startsAt));
    setAdminError(null);
    setEditModalOpen(true);
  };

  const handleUpdate = async (liveId: string) => {
    setAdminError(null);
    const activeSession = await requireAdminSession();
    if (!activeSession) {
      setAdminError(t.admin.authRequiredError);
      return;
    }

    setSaving(true);
    const nextStartsAt = editStartsAt
      ? fromCasablancaDateTimeInput(editStartsAt)
      : live.startsAt;

    if (isSupabaseConfigured) {
      const { error } = await updateSupabaseLive(liveId, {
        title_fr: editTitleFr.trim(),
        title_ar: editTitleAr.trim(),
        city: editCity,
        category: editCategory,
        platform: editPlatform,
        live_url: editUrl.trim(),
        image_url: editImageUrl.trim(),
        start_time: nextStartsAt,
        is_live: editStatus === 'live',
      });

      if (error) {
        setAdminError(error);
        setSaving(false);
        return;
      }
    } else {
      await service.updateLive(liveId, {
        titleFr: editTitleFr.trim(),
        titleAr: editTitleAr.trim(),
        city: editCity,
        category: editCategory,
        platform: editPlatform,
        status: editStatus,
        liveUrl: editUrl.trim(),
        imageUrl: editImageUrl.trim() || undefined,
        startsAt: nextStartsAt,
      });
    }

    setSaving(false);
    setEditModalOpen(false);
    notifyChange();
  };

  const handleDelete = async (liveId: string) => {
    setAdminError(null);
    const activeSession = await requireAdminSession();
    if (!activeSession) {
      setAdminError(t.admin.authRequiredError);
      setConfirmDeleteOpen(false);
      return;
    }

    if (isSupabaseConfigured) {
      const { error } = await deleteSupabaseLive(liveId);
      if (error) {
        setAdminError(error);
        setConfirmDeleteOpen(false);
        return;
      }
    } else {
      await service.deleteLive(liveId);
    }

    setConfirmDeleteOpen(false);
    notifyChange();
  };

  const handleEditSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleUpdate(live.id);
  };

  return (
    <>
      <article
        className={`group flex flex-col bg-surface border rounded-xl overflow-hidden transition-colors duration-200 ${
          isLive
            ? 'border-live-red/40 hover:border-live-red/70'
            : 'border-border-hairline hover:border-white/20'
        } ${isCancelled ? 'opacity-70' : ''}`}
      >
        <Link
          to={`/lives/${live.slug}`}
          className="relative block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
          aria-label={title}
        >
          <ArtworkPreview
            imageUrl={live.imageUrl}
            theme={live.visual ?? shop?.visual}
            category={live.category}
            title={title}
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-surface/90 via-transparent to-black/35 pointer-events-none"
            aria-hidden="true"
          />
          <div className="absolute top-3 start-3 end-3 flex items-center justify-between gap-2">
            <StatusBadge status={live.status} startsAt={live.startsAt} />
            <div className="px-2 py-1 rounded bg-canvas/85 backdrop-blur-xs border border-border-hairline">
              <PlatformIcon platform={live.platform} />
            </div>
          </div>
        </Link>

        <div className="flex flex-col flex-1 p-5 gap-3.5">
          <div className="flex items-center justify-between gap-2">
            {shop ? (
              <Link
                to={`/boutiques/${shop.slug}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink hover:underline min-w-0"
              >
                <span className="truncate">{shop.name}</span>
                {shop.isVerified && (
                  <BadgeCheck
                    className="w-4 h-4 text-whatsapp shrink-0"
                    aria-label={t.liveDetail.verifiedShop}
                  />
                )}
              </Link>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={handleInterestBump}
              className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink transition-colors tabular-nums shrink-0"
              title={t.home.interestedCount.replace('{count}', String(interestCount))}
            >
              <Flame className="w-3.5 h-3.5 text-accent-amber shrink-0" aria-hidden="true" />
              <span>{t.home.interestedCount.replace('{count}', String(interestCount))}</span>
            </button>
          </div>

          <h3 className="text-base sm:text-lg font-semibold leading-snug text-ink line-clamp-2">
            <Link to={`/lives/${live.slug}`} className="hover:underline">
              {title}
            </Link>
          </h3>

          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-ink-muted">
            <span>{t.cities[live.city]}</span>
            <span aria-hidden="true">·</span>
            <span>{t.categories[live.category]}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={live.startsAt} className="tabular-nums">
              {dateLabel}
            </time>
          </div>

          <div className="mt-auto pt-3 border-t border-border-hairline space-y-2">
            {canWatch ? (
              <a
                href={live.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) =>
                  triggerPlatformDeepLink(e, live.platform, live.liveUrl, handleInterestBump)
                }
                className={`inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  isLive
                    ? 'bg-live-red hover:bg-live-red-hover text-white'
                    : 'bg-ink hover:bg-ink/90 text-canvas'
                }`}
              >
                <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isEnded ? t.home.watchReplay : t.home.watchLive}</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-ink-muted bg-surface-muted border border-border-hairline rounded-md cursor-not-allowed opacity-60 whitespace-nowrap"
              >
                <span>{t.status.cancelled}</span>
              </button>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {shop && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-semibold text-whatsapp bg-whatsapp-soft border border-whatsapp/25 hover:bg-whatsapp/20 rounded-md transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{t.home.whatsappOrder}</span>
                </a>
              )}

              {canAddCalendar ? (
                <button
                  type="button"
                  onClick={handleDownloadIcs}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-ink bg-surface-elevated border border-border-hairline hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
                >
                  <CalendarPlus className="w-4 h-4 text-ink-muted shrink-0" aria-hidden="true" />
                  <span className="truncate">{t.home.addCalendar}</span>
                </button>
              ) : (
                <Link
                  to={`/lives/${live.slug}`}
                  className="inline-flex items-center justify-center min-h-[44px] px-3 py-2 text-xs font-medium text-ink-muted bg-surface-elevated border border-border-hairline hover:text-ink hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
                >
                  <span>{t.home.viewDetails}</span>
                </Link>
              )}
            </div>

            {isAdmin && adminError && !editModalOpen && (
              <div
                role="alert"
                className="p-2.5 rounded-md bg-live-red-soft border border-live-red/30 text-xs font-medium text-live-red"
              >
                {adminError}
              </div>
            )}

            {isAdmin && (
              <div className="admin-actions pt-2 border-t border-border-hairline grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={openEditModal}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-ink bg-canvas border border-border-hairline hover:bg-surface-muted rounded-md transition-colors whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.admin.edit}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-medium text-live-red bg-live-red-soft border border-live-red/25 hover:bg-live-red/20 rounded-md transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{t.admin.delete}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </article>

      {isAdmin && editModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`edit-live-title-${live.id}`}
        >
          <div className="w-full max-w-lg bg-surface border border-border-hairline rounded-xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-border-hairline">
              <h2 id={`edit-live-title-${live.id}`} className="text-lg font-bold text-ink">
                {t.admin.cardEditTitle}
              </h2>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                aria-label={t.admin.closePreview}
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] text-ink-muted hover:text-ink rounded-md hover:bg-surface-muted transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {adminError && (
              <div
                role="alert"
                className="p-3 rounded-md bg-live-red-soft border border-live-red/30 text-xs font-medium text-live-red"
              >
                {adminError}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  {t.admin.liveTitleFr}
                </label>
                <input
                  type="text"
                  required
                  value={editTitleFr}
                  onChange={(e) => setEditTitleFr(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  {t.admin.liveTitleAr}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={editTitleAr}
                  onChange={(e) => setEditTitleAr(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-ink-muted mb-1">
                    {t.admin.liveCity}
                  </label>
                  <select
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value as City)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                  >
                    {CITIES.map((c) => (
                      <option key={c} value={c}>
                        {t.cities[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted mb-1">
                    {t.admin.liveCategory}
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as Category)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {t.categories[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted mb-1">
                    {t.admin.livePlatform}
                  </label>
                  <select
                    value={editPlatform}
                    onChange={(e) => setEditPlatform(e.target.value as Platform)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {t.platforms[p]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink-muted mb-1">
                    {t.admin.liveStatus}
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as LiveStatus)}
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                  >
                    {LIVE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {t.status[st]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  {t.admin.liveUrl}
                </label>
                <input
                  type="url"
                  dir="ltr"
                  required
                  value={editUrl}
                  onChange={(e) => setEditUrl(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  {t.admin.liveImageUrl}
                </label>
                <input
                  type="url"
                  dir="ltr"
                  value={editImageUrl}
                  onChange={(e) => setEditImageUrl(e.target.value)}
                  placeholder="https://.../photo-live.jpg"
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink placeholder:text-ink-muted/60 focus:border-ink/40 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink-muted mb-1">
                  {t.admin.liveStartsAt}
                </label>
                <input
                  type="datetime-local"
                  dir="ltr"
                  required
                  value={editStartsAt}
                  onChange={(e) => setEditStartsAt(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none tabular-nums"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-border-hairline">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 text-sm font-medium text-ink bg-surface-elevated border border-border-hairline rounded-md hover:bg-surface-muted transition-colors"
                >
                  {t.admin.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 py-2 text-sm font-semibold text-canvas bg-ink hover:bg-ink/90 disabled:opacity-60 rounded-md transition-colors"
                >
                  {t.admin.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isAdmin && (
        <ConfirmDialog
          open={confirmDeleteOpen}
          title={t.admin.confirmDeleteLiveTitle}
          body={t.admin.confirmDeleteLiveBody}
          confirmLabel={t.admin.confirmAction}
          cancelLabel={t.admin.cancel}
          onConfirm={() => void handleDelete(live.id)}
          onCancel={() => setConfirmDeleteOpen(false)}
        />
      )}
    </>
  );
}
