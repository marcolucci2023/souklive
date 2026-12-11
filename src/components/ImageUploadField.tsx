import { useRef, useState, type ChangeEvent } from 'react';
import { Image as ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { useI18n } from '../i18n';
import { ImageCompressionError, uploadCompressedImage } from '../lib/imageCompressor';

interface ImageUploadFieldProps {
  label: string;
  hint?: string;
  uploadLabel: string;
  changeLabel: string;
  value: string;
  onChange: (url: string) => void;
  userId: string;
  folder: 'logos' | 'lives' | 'products';
  aspectClass?: string;
}

export function ImageUploadField({
  label,
  hint,
  uploadLabel,
  changeLabel,
  value,
  onChange,
  userId,
  folder,
  aspectClass = 'aspect-square w-24',
}: ImageUploadFieldProps) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setUploading(true);
    try {
      const { publicUrl } = await uploadCompressedImage(file, userId, folder);
      setImgFailed(false);
      onChange(publicUrl);
    } catch (err) {
      if (err instanceof ImageCompressionError) {
        setErrorMsg(t.validation[err.code]);
      } else {
        setErrorMsg(t.validation.genericError);
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-0.5">
        <span className="text-sm font-semibold text-slate-900">{label}</span>
        {hint && <span className="text-xs text-slate-500">{hint}</span>}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div
          className={`${aspectClass} shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center`}
        >
          {value && !imgFailed ? (
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <ImageIcon className="h-6 w-6 text-slate-400" aria-hidden="true" />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {uploading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{t.app.uploading}</span>
              </>
            ) : (
              <>
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{value ? changeLabel : uploadLabel}</span>
              </>
            )}
          </button>

          {value && !uploading && (
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                onChange('');
              }}
              aria-label={t.app.delete}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-red-700 hover:border-red-200 transition-colors"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <p role="alert" className="text-xs font-medium text-red-700">
          {errorMsg}
        </p>
      )}
    </div>
  );
}
