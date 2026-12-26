import type { DealData, DealRow, DealStatus } from '../types/deal';
import { formatMad, sanitizeWhatsappTarget } from './format';

const DEFAULT_LOCK_SECONDS = 900;

/**
 * Only allow relative paths starting with "/" or http(s) URLs.
 * Blocks javascript:, data:, vbscript:, and protocol-relative schemes.
 */
export function sanitizeMediaUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeMediaList(rawList: unknown, fallbackImage?: string): string[] {
  const unique = new Set<string>();
  if (Array.isArray(rawList)) {
    for (const item of rawList) {
      if (typeof item !== 'string') continue;
      const safe = sanitizeMediaUrl(item);
      if (safe) unique.add(safe);
    }
  }
  if (unique.size === 0 && typeof fallbackImage === 'string') {
    const safeFallback = sanitizeMediaUrl(fallbackImage);
    if (safeFallback) unique.add(safeFallback);
  }
  return Array.from(unique);
}

export function generateLockToken(currentPrice: number, priceEpoch: number): string {
  const priceTag = Math.round(currentPrice);
  const epochTail = String(Math.abs(Math.floor(priceEpoch))).slice(-5);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(3);
    crypto.getRandomValues(bytes);
    suffix = Array.from(bytes, (b) => chars[b % chars.length]).join('');
  } else {
    for (let i = 0; i < 3; i += 1) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return `SL-${priceTag}-E${epochTail}-${suffix}`;
}

export function mapDealRowToDealData(row: DealRow): DealData {
  const startPrice = Number(row.start_price);
  const floorPrice = Number(row.floor_price);
  const currentPrice = Number(row.current_price);
  const stepDownMax = Number(row.step_down_max);
  const stepUpMax = Number(row.step_up_max);
  const initialStock = Number(row.initial_stock);
  const remainingStock = Number(row.remaining_stock);
  const priceEpoch = Number(row.price_epoch);

  const publicStatus: DealStatus =
    row.status === 'planned' ? 'closed' : row.status;

  const validMinutes = Math.round(DEFAULT_LOCK_SECONDS / 60);
  const whatsappTemplate = `Salam, je souhaite bloquer le deal SOUKLIVE ${row.deal_id} (${row.title}) au prix actuel de ${formatMad(currentPrice)} MAD en paiement à la livraison (COD). Référence : ${row.lock_token} (valable ${validMinutes} min).`;

  const sanitizedMediaUrls = sanitizeMediaList(row.media_urls, row.image_url);
  const primaryImage = sanitizedMediaUrls[0] ?? sanitizeMediaUrl(row.image_url);
  const sanitizedVideoUrl =
    typeof row.video_url === 'string' ? sanitizeMediaUrl(row.video_url) || null : null;

  return {
    deal_id: row.deal_id,
    date: row.date,
    status: publicStatus,
    expires_at: row.expires_at,
    product: {
      title: row.title,
      image_url: primaryImage,
      media_urls: sanitizedMediaUrls,
      video_url: sanitizedVideoUrl,
      vendor_alias: row.vendor_alias,
      whatsapp_target: sanitizeWhatsappTarget(row.whatsapp_target),
    },
    pricing: {
      currency: 'MAD',
      start_price: startPrice,
      floor_price: floorPrice,
      current_price: currentPrice,
      step_down_max: stepDownMax,
      step_up_max: stepUpMax,
      last_move: row.last_move,
      updated_at: row.updated_at,
    },
    inventory: {
      initial_stock: initialStock,
      remaining_stock: remainingStock,
      anonymous_clicks_1h: 0,
      anonymous_clicks_total: 0,
    },
    anti_cheat: {
      price_epoch: priceEpoch,
      lock_token: row.lock_token,
      valid_for_seconds: DEFAULT_LOCK_SECONDS,
      whatsapp_template: whatsappTemplate,
    },
  };
}
