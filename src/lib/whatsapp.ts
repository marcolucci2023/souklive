import { supabase } from './supabase';
import { isValidHttpUrl } from './validation';
import type { Live } from '../types/database';

export type ClickEventType = 'live_link_click' | 'whatsapp_click' | 'share_click';

const CLICK_COOLDOWN_MS = 60 * 1000; // 60 secondes
const CLICK_STORAGE_PREFIX = 'souklive_click_ts_';

function shouldSkipDuplicateClick(
  sellerId: string,
  liveId: string | null | undefined,
  eventType: ClickEventType
): boolean {
  try {
    const scopeId = liveId || sellerId;
    const key = `${CLICK_STORAGE_PREFIX}${eventType}_${scopeId}`;
    const lastRaw = window.sessionStorage.getItem(key);
    const now = Date.now();

    if (lastRaw) {
      const lastTs = Number(lastRaw);
      if (Number.isFinite(lastTs) && now - lastTs < CLICK_COOLDOWN_MS) {
        return true;
      }
    }

    window.sessionStorage.setItem(key, String(now));
    return false;
  } catch {
    // Si sessionStorage est bloqué (mode privé strict), ne jamais empêcher le clic
    return false;
  }
}

/**
 * Incrémente un compteur agrégé strictement anonyme côté serveur
 * (aucun user_id, aucune IP, aucun horodatage individuel enregistré)
 * via la fonction RPC SECURITY DEFINER `public.track_click`.
 * Inclut un garde-fou temporaire de session (60s) pour limiter les doubles clics.
 */
export function trackClick(
  sellerId: string,
  liveId?: string | null,
  productId?: string | null,
  eventType: ClickEventType = 'whatsapp_click'
): void {
  if (!supabase || !sellerId) return;

  if (shouldSkipDuplicateClick(sellerId, liveId, eventType)) {
    return;
  }

  void Promise.resolve(
    supabase.rpc('track_click', {
      p_seller_id: sellerId,
      p_live_id: liveId ?? null,
      p_product_id: productId ?? null,
      p_event_type: eventType,
    })
  ).catch(() => {
    // Le comptage est non-bloquant pour ne jamais ralentir l’ouverture de WhatsApp ou du live.
  });
}

/**
 * Incrémente anonymement le compteur de vues d’une fiche live (`live_views_count`)
 * sans enregistrer de donnée personnelle ni d’identifiant utilisateur.
 */
export function trackLiveView(liveId: string): void {
  if (!supabase || !liveId) return;

  try {
    const key = `souklive_view_ts_${liveId}`;
    const lastRaw = window.sessionStorage.getItem(key);
    const now = Date.now();
    if (lastRaw) {
      const lastTs = Number(lastRaw);
      if (Number.isFinite(lastTs) && now - lastTs < CLICK_COOLDOWN_MS) {
        return;
      }
    }
    window.sessionStorage.setItem(key, String(now));
  } catch {
    // Ignorer si sessionStorage est bloqué en navigation privée
  }

  void Promise.resolve(
    supabase.rpc('increment_live_view', {
      p_live_id: liveId,
    })
  ).catch(() => {
    // Comptage anonyme non-bloquant
  });
}

/**
 * Construit un lien officiel https://wa.me/... avec message pré-rempli.
 */
export function buildWhatsAppUrl(phone: string, message: string): string | null {
  const digitsOnly = phone.replace(/\D/g, '');
  let internationalDigits = digitsOnly;

  if (/^00212[67]\d{8}$/.test(digitsOnly)) {
    internationalDigits = digitsOnly.slice(2);
  } else if (/^0[67]\d{8}$/.test(digitsOnly)) {
    internationalDigits = `212${digitsOnly.slice(1)}`;
  }

  if (!/^212[67]\d{8}$/.test(internationalDigits)) {
    return null;
  }

  return `https://wa.me/${internationalDigits}?text=${encodeURIComponent(message)}`;
}

function formatIcsUtc(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

/**
 * Génère et télécharge un fichier calendrier (.ics) pour rappeler le live sur mobile/desktop.
 */
export function downloadLiveCalendarIcs(
  live: Pick<Live, 'id' | 'title' | 'description' | 'scheduled_at' | 'external_url'>,
  shopName: string
): void {
  const start = new Date(live.scheduled_at);
  if (Number.isNaN(start.getTime())) return;

  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const safeUrl = isValidHttpUrl(live.external_url) ? live.external_url.trim() : '';

  const descParts = [shopName];
  if (live.description) descParts.push(live.description);
  if (safeUrl) descParts.push(safeUrl);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SOUKLIVE.ma//Live Shopping Morocco//FR',
    'BEGIN:VEVENT',
    `UID:souklive-${live.id}@souklive.ma`,
    `DTSTAMP:${formatIcsUtc(new Date())}`,
    `DTSTART:${formatIcsUtc(start)}`,
    `DTEND:${formatIcsUtc(end)}`,
    `SUMMARY:${escapeIcsText(`${live.title} — ${shopName}`)}`,
    `DESCRIPTION:${escapeIcsText(descParts.join(' — '))}`,
    ...(safeUrl ? [`URL:${safeUrl}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = `souklive-${live.id.slice(0, 8)}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}
