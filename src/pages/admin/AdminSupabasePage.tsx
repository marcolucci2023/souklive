import { useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Plus } from 'lucide-react';
import { CATEGORIES, CITIES, PLATFORMS } from '../../config';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

export function AdminSupabasePage() {
  const { t } = useLanguage();
  const { session, requireAdminSession } = useAuth();

  const [boutique, setBoutique] = useState('');
  const [city, setCity] = useState<string>('Casablanca');
  const [category, setCategory] = useState<string>('Mode & Caftans');
  const [titleFr, setTitleFr] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [platform, setPlatform] = useState<string>('tiktok');
  const [liveUrl, setLiveUrl] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [startTime, setStartTime] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!session) {
    return null;
  }

  const handleAddLive = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const activeSession = await requireAdminSession();
    if (!activeSession || !supabase) {
      setErrorMsg(t.admin.authRequiredError);
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.from('lives').insert([
      {
        boutique_name: boutique.trim(),
        city,
        category,
        title_fr: titleFr.trim(),
        title_ar: titleAr.trim(),
        platform,
        live_url: liveUrl.trim(),
        whatsapp_number: whatsapp.trim(),
        start_time: startTime,
        is_live: true,
      },
    ]);
    setSubmitting(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setSuccessMsg(t.admin.supabaseLiveSuccess);
    setBoutique('');
    setTitleFr('');
    setTitleAr('');
    setLiveUrl('');
    setWhatsapp('');
    setStartTime('');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-surface border border-border-hairline rounded-xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1 pb-4 border-b border-border-hairline">
          <h1 className="text-2xl font-bold text-ink">{t.admin.supabaseAddLiveTitle}</h1>
          <p className="text-xs text-ink-muted" dir="ltr">
            {session.user.email}
          </p>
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

        {successMsg && (
          <div
            role="status"
            className="flex items-start gap-2.5 p-3.5 rounded-md bg-whatsapp-soft border border-whatsapp/25 text-sm text-whatsapp"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p>{successMsg}</p>
          </div>
        )}

        <form onSubmit={handleAddLive} className="space-y-4">
          <div>
            <label htmlFor="quick-boutique" className="block text-xs font-semibold text-ink-muted mb-1.5">
              {t.admin.shopName} *
            </label>
            <input
              id="quick-boutique"
              type="text"
              required
              value={boutique}
              onChange={(e) => setBoutique(e.target.value)}
              placeholder="Maison Dar Zellige"
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="quick-city" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveCity}
              </label>
              <select
                id="quick-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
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
              <label htmlFor="quick-category" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.liveCategory}
              </label>
              <select
                id="quick-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t.categories[c]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="quick-title-fr" className="block text-xs font-semibold text-ink-muted mb-1.5">
              {t.admin.liveTitleFr} *
            </label>
            <input
              id="quick-title-fr"
              type="text"
              required
              value={titleFr}
              onChange={(e) => setTitleFr(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="quick-title-ar" className="block text-xs font-semibold text-ink-muted mb-1.5">
              {t.admin.liveTitleAr} *
            </label>
            <input
              id="quick-title-ar"
              type="text"
              dir="rtl"
              required
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="quick-platform" className="block text-xs font-semibold text-ink-muted mb-1.5">
                {t.admin.livePlatform}
              </label>
              <select
                id="quick-platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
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
              <label htmlFor="quick-whatsapp" className="block text-xs font-semibold text-ink-muted mb-1.5">
                2126XXXXXXXX (WhatsApp) *
              </label>
              <input
                id="quick-whatsapp"
                type="tel"
                dir="ltr"
                required
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="2126XXXXXXXX"
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="quick-url" className="block text-xs font-semibold text-ink-muted mb-1.5">
              {t.admin.liveUrl} *
            </label>
            <input
              id="quick-url"
              type="url"
              dir="ltr"
              required
              value={liveUrl}
              onChange={(e) => setLiveUrl(e.target.value)}
              placeholder="https://www.tiktok.com/@boutique/live"
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="quick-start" className="block text-xs font-semibold text-ink-muted mb-1.5">
              {t.admin.liveStartsAt} *
            </label>
            <input
              id="quick-start"
              type="datetime-local"
              dir="ltr"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm bg-canvas border border-border-hairline rounded-md text-ink focus:border-ink/40 focus:outline-none tabular-nums"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-5 py-3 text-sm font-semibold text-white bg-live-red hover:bg-live-red-hover disabled:opacity-60 rounded-md transition-colors"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.admin.supabasePublishLive}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
