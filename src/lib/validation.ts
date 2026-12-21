export const CATEGORY_KEYS = [
  'fashion_women',
  'caftan',
  'fashion_men',
  'shoes_bags',
  'beauty',
  'home',
  'electronics',
  'kids',
  'food',
  'other',
] as const;

export type CategoryKey = (typeof CATEGORY_KEYS)[number];

export const CITY_KEYS = [
  'casablanca',
  'rabat',
  'marrakech',
  'tanger',
  'fes',
  'agadir',
  'meknes',
  'oujda',
  'kenitra',
  'tetouan',
  'sale',
  'mohammedia',
] as const;

export const DELIVERY_CITY_KEYS = ['all_morocco', ...CITY_KEYS] as const;

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Normalise et valide un numéro mobile marocain (+212 6XXXXXXXX ou +212 7XXXXXXXX).
 * Accepte 06..., 07..., +2126..., +2127..., 002126..., avec espaces ou tirets.
 */
export function normalizeMoroccanPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, '');
  let normalized = cleaned;

  if (/^00212[67]\d{8}$/.test(cleaned)) {
    normalized = `+212${cleaned.slice(5)}`;
  } else if (/^212[67]\d{8}$/.test(cleaned)) {
    normalized = `+${cleaned}`;
  } else if (/^0[67]\d{8}$/.test(cleaned)) {
    normalized = `+212${cleaned.slice(1)}`;
  }

  if (/^\+212[67]\d{8}$/.test(normalized)) {
    return normalized;
  }
  return null;
}

export function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const ALLOWED_LIVE_DOMAINS = [
  'facebook.com',
  'fb.watch',
  'instagram.com',
  'youtube.com',
  'youtu.be',
  'tiktok.com',
] as const;

/**
 * Valide qu'une URL de live utilise http(s) et appartient strictement
 * à l'un des domaines officiels autorisés (ou l'un de leurs sous-domaines).
 */
export function isAllowedLiveUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
    if (!hostname) return false;

    return ALLOWED_LIVE_DOMAINS.some(
      (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
    );
  } catch {
    return false;
  }
}

export function slugifyShopName(shopName: string): string {
  const ascii = shopName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);

  const suffix = Math.random().toString(36).slice(2, 6);
  const base = ascii.length >= 2 ? ascii : 'boutique';
  return `${base}-${suffix}`;
}

