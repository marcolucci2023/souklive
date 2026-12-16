import { BadgeCheck, X } from 'lucide-react';
import type { LiveEventInput, ProductInput, Shop } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { getLocalizedText } from '../utils/i18n';
import { formatCasablancaFullDate, formatCasablancaTime, formatPriceMad } from '../utils/date';
import { ArtworkPreview } from './ArtworkPreview';
import { StatusBadge } from './StatusBadge';
import { PlatformIcon } from './PlatformIcon';

interface LivePreviewModalProps {
  open: boolean;
  onClose: () => void;
  liveData: LiveEventInput;
  shop?: Shop;
  products: ProductInput[];
}

export function LivePreviewModal({
  open,
  onClose,
  liveData,
  shop,
  products,
}: LivePreviewModalProps) {
  const { lang, t } = useLanguage();

  if (!open) return null;

  const title = getLocalizedText(liveData.titleFr, liveData.titleAr, lang);
  const description = getLocalizedText(liveData.descriptionFr, liveData.descriptionAr, lang);
  const fullDate = formatCasablancaFullDate(liveData.startsAt, lang);
  const startTime = formatCasablancaTime(liveData.startsAt, lang);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
    >
      <div className="w-full max-w-3xl bg-canvas border border-border-hairline rounded-xl shadow-2xl overflow-hidden my-8 max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 bg-surface border-b border-border-hairline flex items-center justify-between gap-4">
          <h2 id="preview-modal-title" className="text-base font-semibold text-ink">
            {t.admin.previewPublic}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.admin.closePreview}
            className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] p-2 text-ink-muted hover:text-ink rounded-md hover:bg-surface-muted transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-5 rounded-lg overflow-hidden border border-border-hairline">
              <ArtworkPreview
                imageUrl={liveData.imageUrl}
                theme={liveData.visual ?? shop?.visual}
                category={liveData.category}
                title={title}
              />
            </div>

            <div className="md:col-span-7 space-y-3">
              <div className="flex items-center flex-wrap gap-3">
                <StatusBadge status={liveData.status} startsAt={liveData.startsAt} />
                <PlatformIcon platform={liveData.platform} />
              </div>

              <h3 className="text-2xl font-bold text-ink leading-snug">{title || '—'}</h3>

              {shop && (
                <div className="flex items-center gap-1.5 text-sm font-medium text-ink">
                  <span>{shop.name}</span>
                  {shop.isVerified && (
                    <BadgeCheck className="w-4 h-4 text-whatsapp shrink-0" aria-hidden="true" />
                  )}
                </div>
              )}

              <p className="text-sm text-ink-muted leading-relaxed">{description || '—'}</p>

              <p className="text-xs text-ink-muted tabular-nums pt-2 border-t border-border-hairline">
                {fullDate} · {startTime} · {t.cities[liveData.city]} ·{' '}
                {t.categories[liveData.category]} · {liveData.durationMinutes}{' '}
                {t.liveDetail.durationUnit}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-border-hairline space-y-3">
            <h4 className="text-lg font-bold text-ink">{t.liveDetail.productsTitle}</h4>
            {products.length === 0 ? (
              <p className="text-sm text-ink-muted">{t.liveDetail.noProducts}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {products.map((product, index) => {
                  const pName = getLocalizedText(product.nameFr, product.nameAr, lang);
                  const pDesc = getLocalizedText(product.descriptionFr, product.descriptionAr, lang);
                  return (
                    <div
                      key={product.id || index}
                      className="bg-surface border border-border-hairline rounded-md p-4 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-ink">{pName || '—'}</span>
                        <span className="text-xs font-semibold text-whatsapp tabular-nums whitespace-nowrap">
                          {product.priceMad !== undefined
                            ? formatPriceMad(product.priceMad, lang)
                            : t.liveDetail.priceOnRequest}
                        </span>
                      </div>
                      {pDesc && <p className="text-xs text-ink-muted">{pDesc}</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3 bg-surface border-t border-border-hairline flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-ink bg-surface-elevated border border-border-hairline rounded-md hover:bg-surface-muted transition-colors"
          >
            {t.admin.closePreview}
          </button>
        </div>
      </div>
    </div>
  );
}
