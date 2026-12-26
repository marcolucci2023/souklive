import { supabase } from '../lib/supabase';

export const DEAL_MEDIA_BUCKET = 'deal-media';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_BYTES = 60 * 1024 * 1024; // 60 MB

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm']);

function sanitizePathSegment(raw: string, fallback: string): string {
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/\.{2,}/g, '.')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return cleaned.slice(0, 80) || fallback;
}

export async function uploadDealMediaFile(
  file: File,
  dealId: string,
  kind: 'image' | 'video'
): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase n’est pas configuré.');
  }

  if (kind === 'image') {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      throw new Error(`Format d’image non pris en charge (${file.name}). Utilisez JPG, PNG, WebP, GIF ou AVIF.`);
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error(`Image trop volumineuse (${file.name}). Maximum 10 Mo par image.`);
    }
  } else {
    if (!ALLOWED_VIDEO_TYPES.has(file.type)) {
      throw new Error(`Format vidéo non pris en charge (${file.name}). Utilisez MP4 ou WebM.`);
    }
    if (file.size > MAX_VIDEO_BYTES) {
      throw new Error(`Vidéo trop volumineuse (${file.name}). Maximum 60 Mo.`);
    }
  }

  const safeDealId = sanitizePathSegment(dealId, 'deal');
  const safeName = sanitizePathSegment(file.name, kind === 'image' ? 'photo.jpg' : 'video.mp4');
  const storagePath = `deals/${safeDealId}/${Date.now()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(DEAL_MEDIA_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    throw new Error(`Échec de l’upload (${file.name}) : ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(DEAL_MEDIA_BUCKET).getPublicUrl(storagePath);
  if (!data?.publicUrl) {
    throw new Error('Impossible de récupérer l’URL publique du fichier uploadé.');
  }

  return data.publicUrl;
}
