import type { DealData } from '../types/deal';

const STORAGE_PREFIX = 'souklive_anon_clicks_';

function storageKey(dealId: string): string {
  return `${STORAGE_PREFIX}${dealId}`;
}

export function readLocalAnonymousClicks(dealId: string): number {
  try {
    const raw = window.sessionStorage.getItem(storageKey(dealId));
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function incrementLocalAnonymousClicks(dealId: string): number {
  const next = readLocalAnonymousClicks(dealId) + 1;
  try {
    window.sessionStorage.setItem(storageKey(dealId), String(next));
  } catch {
    // Storage unavailable (private browsing / restricted iframe)
  }
  return next;
}

function getSafeWebhookUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? parsed.toString()
      : null;
  } catch {
    return null;
  }
}

/**
 * Fires an optional, strictly anonymous click ping if VITE_CLICK_WEBHOOK_URL is configured.
 * Sends no IP-linked identifier, no cookies, no user agent payload, and never blocks navigation.
 */
export function sendAnonymousClickWebhook(dealId: string, priceEpoch: number): void {
  const trimmed = getSafeWebhookUrl(import.meta.env.VITE_CLICK_WEBHOOK_URL);
  if (!trimmed) return;

  const payload = JSON.stringify({
    deal_id: dealId,
    price_epoch: priceEpoch,
    event: 'whatsapp_click',
  });

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      const sent = navigator.sendBeacon(trimmed, blob);
      if (sent) return;
    }
    void fetch(trimmed, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      credentials: 'omit',
      keepalive: true,
      mode: 'no-cors',
    }).catch(() => {});
  } catch {
    // Silently ignore webhook failures so the WhatsApp handoff stays instant
  }
}

/**
 * Non-blocking n8n webhook notification (e.g. Telegram alert) triggered on WhatsApp click.
 * Sends only public deal metadata and click timestamp — zero personal buyer data.
 */
export function sendN8nWhatsappWebhook(deal: DealData): void {
  const url = getSafeWebhookUrl(import.meta.env.VITE_N8N_WEBHOOK_URL);
  if (!url) return;

  try {
    void fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      body: JSON.stringify({
        deal_id: deal.deal_id,
        title: deal.product.title,
        current_price: deal.pricing.current_price,
        stock: deal.inventory.remaining_stock,
        clicked_at: new Date().toISOString(),
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Never block or delay opening wa.me
  }
}
