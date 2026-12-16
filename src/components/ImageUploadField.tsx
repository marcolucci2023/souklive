import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { Check, Copy, Loader2, Upload, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { SUPABASE_STORAGE_SQL, uploadImageToSupabase } from '../lib/supabase';

interface ImageUploadFieldProps {
  id?: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (nextUrl: string) => void;
  folder: 'lives' | 'shops' | 'products';
  placeholder?: string;
  showPreview?: boolean;
  previewAspect?: 'card' | 'square';
  showAdminSqlHelper?: boolean;
  inputBgClass?: string;
  labelClassName?: string;
}

function isPreviewableUrl(raw: string): boolean {
  const clean = raw.trim();
  if (!clean) return false;
  return (
    clean.startsWith('https://') ||
    clean.startsWith('http://') ||
    clean.startsWith('data:image/')
  );
}

export function ImageUploadField({
  id,
  label,
  hint,
  value,
  onChange,
  folder,
  placeholder = 'https://.../photo.jpg',
  showPreview = true,
  previewAspect = 'card',
  showAdminSqlHelper = false,
  inputBgClass = 'bg-canvas',
  labelClassName = 'block text-xs font-semibold text-ink-muted mb-1.5',
}: ImageUploadFieldProps) {
  const { t } = useLanguage();
  const autoId = useId();
  const inputId = id ?? autoId;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [storageMissing, setStorageMissing] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);

  useEffect(() => {
    setPreviewFailed(false);
  }, [value]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadError(null);
    setStorageMissing(false);
    setUploading(true);

    const res = await uploadImageToSupabase(file, folder);
    setUploading(false);

    if (res.error || !res.url) {
      if (res.error === 'INVALID_IMAGE_TYPE') {
        setUploadError(t.admin.uploadTypeError);
      } else if (res.error === 'IMAGE_TOO_LARGE') {
        setUploadError(t.admin.uploadSizeError);
      } else if (res.storageMissing) {
        setStorageMissing(true);
        setUploadError(t.admin.storageMissingError);
      } else {
        setUploadError(res.error || t.admin.uploadTypeError);
      }
      return;
    }

    onChange(res.url);
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_STORAGE_SQL);
      setSqlCopied(true);
      setTimeout(() => setSqlCopied(false), 2500);
    } catch {
      // Clipboard fallback not needed
    }
  };

  const canPreview = showPreview && isPreviewableUrl(value) && !previewFailed;

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className={labelClassName}>
        {label}
      </label>

      <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
        <div className="relative flex-1 min-w-0">
          <input
            id={inputId}
            type="url"
            dir="ltr"
            value={value}
            onChange={(e) => {
              setUploadError(null);
              setStorageMissing(false);
              onChange(e.target.value);
            }}
            placeholder={placeholder}
            className={`w-full min-h-[44px] px-3 py-2 text-sm ${inputBgClass} border border-border-hairline rounded-md text-ink placeholder:text-ink-muted/60 focus:border-ink/40 focus:outline-none ${
              value.trim() ? 'pe-10' : ''
            }`}
          />
          {value.trim() && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setUploadError(null);
                setStorageMissing(false);
              }}
              aria-label={t.admin.clearPhoto}
              title={t.admin.clearPhoto}
              className="absolute inset-y-0 end-1 my-auto h-8 w-8 inline-flex items-center justify-center rounded text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="sr-only"
          tabIndex={-1}
        />

        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-semibold text-ink bg-surface-elevated border border-border-hairline hover:bg-surface-muted disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          {uploading ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
          ) : (
            <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{uploading ? t.admin.uploadingBtn : t.admin.uploadBtn}</span>
        </button>

        {canPreview && (
          <div
            className={`${
              previewAspect === 'square' ? 'w-12 aspect-square' : 'w-20 aspect-[16/9]'
            } rounded-md overflow-hidden border border-border-hairline bg-canvas shrink-0`}
          >
            <img
              src={value.trim()}
              alt=""
              onError={() => setPreviewFailed(true)}
              className="w-full h-full object-cover"
            />
          </div>
        )}
      </div>

      {hint && <p className="text-xs text-ink-muted">{hint}</p>}

      {uploadError && (
        <div
          role="alert"
          className="p-2.5 rounded-md bg-live-red-soft border border-live-red/30 text-xs text-live-red space-y-2"
        >
          <p>{uploadError}</p>
          {storageMissing && showAdminSqlHelper && (
            <button
              type="button"
              onClick={() => void handleCopySql()}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 text-xs font-semibold text-ink bg-surface border border-border-hairline hover:bg-surface-muted rounded transition-colors"
            >
              {sqlCopied ? (
                <Check className="w-3.5 h-3.5 text-whatsapp shrink-0" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{sqlCopied ? t.admin.sqlCopied : t.admin.copyStorageSql}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
