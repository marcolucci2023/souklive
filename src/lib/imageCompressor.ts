import { STORAGE_BUCKET, supabase } from './supabase';

const MAX_DIMENSION_PX = 800;
const MAX_COMPRESSED_BYTES = 200 * 1024; // 200 Ko
const MAX_RAW_BYTES = 10 * 1024 * 1024; // 10 Mo
const ALLOWED_INPUT_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);

export type ImageValidationErrorKey =
  | 'imageNotImage'
  | 'imageTooHeavyOriginal'
  | 'imageTooHeavyCompressed'
  | 'imageCompressionFailed';

export class ImageCompressionError extends Error {
  readonly code: ImageValidationErrorKey;
  constructor(code: ImageValidationErrorKey) {
    super(code);
    this.code = code;
  }
}

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/webp', quality);
  });
}

async function loadImageSource(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new ImageCompressionError('imageCompressionFailed'));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth,
      height: img.naturalHeight,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Compresse une image côté navigateur en WebP <= 800 px et <= 200 Ko.
 */
export async function compressImageToWebp(file: File): Promise<File> {
  if (!file.type || !ALLOWED_INPUT_MIME.has(file.type.toLowerCase())) {
    throw new ImageCompressionError('imageNotImage');
  }

  if (file.size > MAX_RAW_BYTES) {
    throw new ImageCompressionError('imageTooHeavyOriginal');
  }

  let source: Awaited<ReturnType<typeof loadImageSource>>;
  try {
    source = await loadImageSource(file);
  } catch {
    throw new ImageCompressionError('imageCompressionFailed');
  }

  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new ImageCompressionError('imageCompressionFailed');
    }

    const scalePasses = [MAX_DIMENSION_PX, 640, 480];
    const qualityPasses = [0.82, 0.70, 0.58, 0.45];

    for (const maxDim of scalePasses) {
      const ratio = Math.min(1, maxDim / Math.max(source.width, source.height));
      const targetW = Math.max(1, Math.round(source.width * ratio));
      const targetH = Math.max(1, Math.round(source.height * ratio));

      canvas.width = targetW;
      canvas.height = targetH;
      ctx.clearRect(0, 0, targetW, targetH);
      source.draw(ctx, targetW, targetH);

      for (const quality of qualityPasses) {
        const blob = await canvasToWebpBlob(canvas, quality);
        if (!blob || blob.type !== 'image/webp') {
          throw new ImageCompressionError('imageCompressionFailed');
        }
        if (blob.size <= MAX_COMPRESSED_BYTES) {
          const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '') || 'img';
          return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
        }
      }
    }

    throw new ImageCompressionError('imageTooHeavyCompressed');
  } finally {
    source.cleanup();
  }
}

export async function uploadCompressedImage(
  file: File,
  userId: string,
  folder: 'logos' | 'lives' | 'products'
): Promise<{ publicUrl: string; sizeKb: number }> {
  if (!supabase) {
    throw new Error('Supabase non configuré');
  }

  const webpFile = await compressImageToWebp(file);
  const randomPart = Math.random().toString(36).slice(2, 8);
  const path = `${userId}/${folder}/${Date.now()}-${randomPart}.webp`;

  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(path, webpFile, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    });

  if (error) {
    throw error;
  }

  const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return {
    publicUrl: data.publicUrl,
    sizeKb: Math.max(1, Math.round(webpFile.size / 1024)),
  };
}
