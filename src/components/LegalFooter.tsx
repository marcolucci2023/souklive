import { useState } from 'react';
import { Shield, X } from 'lucide-react';
import { useI18n } from '../i18n';

export function LegalFooter() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <>
      <footer className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs text-slate-500">
        <span>{t.app.name}</span>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-3 font-semibold text-slate-700 underline underline-offset-2 hover:text-teal-800 transition-colors"
        >
          <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{t.legal.linkLabel}</span>
        </button>
      </footer>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
        >
          <div className="max-h-[85dvh] w-full sm:max-w-lg overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 shrink-0 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                  <Shield className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="legal-modal-title" className="text-lg font-extrabold text-[#111315]">
                    {t.legal.title}
                  </h2>
                  <p className="text-xs text-slate-600">{t.legal.subtitle}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.app.close}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-[#111315]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
              <section className="space-y-1.5">
                <h3 className="text-sm font-extrabold text-[#111315]">
                  {t.legal.sectionDataTitle}
                </h3>
                <p className="text-xs">{t.legal.sectionDataBody}</p>
                <ul className="list-disc ps-5 space-y-1 text-xs">
                  <li>{t.legal.sectionDataItem1}</li>
                  <li>{t.legal.sectionDataItem2}</li>
                  <li>{t.legal.sectionDataItem3}</li>
                </ul>
              </section>

              <section className="space-y-1">
                <h3 className="text-sm font-extrabold text-[#111315]">
                  {t.legal.sectionHostingTitle}
                </h3>
                <p className="text-xs">{t.legal.sectionHostingBody}</p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-extrabold text-[#111315]">
                  {t.legal.sectionRightsTitle}
                </h3>
                <p className="text-xs">{t.legal.sectionRightsBody}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`mailto:${t.legal.contactEmail}`}
                    dir="ltr"
                    className="inline-flex min-h-[36px] items-center rounded-full border border-teal-200 bg-teal-50 px-3.5 text-xs font-bold text-teal-900 hover:bg-teal-100 transition-colors"
                  >
                    {t.legal.contactEmail}
                  </a>
                  <a
                    href={`tel:${t.legal.contactPhone}`}
                    dir="ltr"
                    className="inline-flex min-h-[36px] items-center rounded-full border border-slate-200 bg-slate-50 px-3.5 text-xs font-bold text-[#111315] hover:bg-slate-100 transition-colors tabular-nums"
                  >
                    {t.legal.contactPhone}
                  </a>
                </div>
                <p className="text-[11px] text-slate-500">{t.legal.contactEmailHint}</p>
              </section>

              <section className="space-y-1">
                <h3 className="text-sm font-extrabold text-[#111315]">
                  {t.legal.sectionLinksTitle}
                </h3>
                <p className="text-xs">{t.legal.sectionLinksBody}</p>
              </section>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full min-h-[48px] rounded-full bg-[#111315] px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 transition-colors"
            >
              {t.app.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
