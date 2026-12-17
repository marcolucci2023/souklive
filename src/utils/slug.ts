import type { Shop } from '../types';

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function stableShortHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function shopSlugFromName(name: string, fallbackSuffix?: string): string {
  const clean = name.trim();
  const latin = slugify(clean);
  if (latin) return latin;
  if (fallbackSuffix) {
    const cleanSuffix = slugify(fallbackSuffix);
    if (cleanSuffix) return `boutique-${cleanSuffix}`;
  }
  return `boutique-${stableShortHash(clean.toLowerCase() || 'souklive')}`;
}

/**
 * Clé canonique insensible à la casse, aux accents, apostrophes, guillemets, tirets et espaces.
 * Ex: "L'Atelier Zéllige" === "LAtelier Zellige" === "l atelier zellige".
 */
export function normalizeBoutiqueKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064B-\u065F\u0670]/g, '')
    .toLowerCase()
    .replace(/['’"`«»\-_.,/\\|()[\]{}:;!?@#$%^&*+=~<>\s]+/g, '');
}

/**
 * Clé phonétique tolérante aux fautes fréquentes FR/Darija (lettres doublées, g/j, ph/f, k/q/c).
 * Ex: "Maison Dar Zellige" === "MAISON DAR ZELIJE" === "MAISON DAR ZEELIGE".
 */
export function phoneticBoutiqueKey(name: string): string {
  const base = normalizeBoutiqueKey(name);
  if (!base) return '';
  return base
    .replace(/(.)\1+/g, '$1')
    .replace(/ph/g, 'f')
    .replace(/qu/g, 'k')
    .replace(/q/g, 'k')
    .replace(/ou/g, 'u')
    .replace(/g(?=[eiy])/g, 'j')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1');
}

export function normalizePhoneTail(phone: string): string {
  const digits = phone.replace(/\D+/g, '');
  if (digits.length < 8) return '';
  return digits.length >= 9 ? digits.slice(-9) : digits;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

export interface BoutiqueSimilarityMatch {
  shop: Shop;
  matchType: 'exact_key' | 'phonetic' | 'whatsapp' | 'fuzzy';
  whatsappMatches: boolean;
  whatsappConflicts: boolean;
}

export function findSimilarBoutiques(
  name: string,
  whatsapp: string,
  shops: Shop[]
): BoutiqueSimilarityMatch[] {
  const targetKey = normalizeBoutiqueKey(name);
  const targetPhonetic = phoneticBoutiqueKey(name);
  const targetWa = normalizePhoneTail(whatsapp);
  const matches: Array<BoutiqueSimilarityMatch & { score: number }> = [];

  for (const shop of shops) {
    const shopKey = normalizeBoutiqueKey(shop.name);
    const shopPhonetic = phoneticBoutiqueKey(shop.name);
    const shopWa = normalizePhoneTail(shop.whatsappNumber || '');
    const whatsappMatches = Boolean(targetWa && shopWa && targetWa === shopWa);
    const whatsappConflicts = Boolean(targetWa && shopWa && targetWa !== shopWa);

    if (targetKey && shopKey && targetKey === shopKey) {
      matches.push({
        shop,
        matchType: 'exact_key',
        whatsappMatches,
        whatsappConflicts,
        score: whatsappMatches ? 100 : 92,
      });
      continue;
    }

    if (targetPhonetic && shopPhonetic && targetPhonetic === shopPhonetic) {
      matches.push({
        shop,
        matchType: 'phonetic',
        whatsappMatches,
        whatsappConflicts,
        score: whatsappMatches ? 96 : 88,
      });
      continue;
    }

    if (whatsappMatches) {
      matches.push({
        shop,
        matchType: 'whatsapp',
        whatsappMatches: true,
        whatsappConflicts: false,
        score: 85,
      });
      continue;
    }

    if (targetKey.length >= 4 && shopKey.length >= 4) {
      const isSubstring = shopKey.includes(targetKey) || targetKey.includes(shopKey);
      const maxLen = Math.max(targetKey.length, shopKey.length);
      const dist =
        Math.abs(targetKey.length - shopKey.length) <= 3
          ? levenshteinDistance(targetKey, shopKey)
          : 99;
      const distPhonetic =
        targetPhonetic.length >= 4 && shopPhonetic.length >= 4
          ? levenshteinDistance(targetPhonetic, shopPhonetic)
          : 99;
      const isCloseTypo =
        (maxLen >= 5 && dist <= 2) ||
        (Math.max(targetPhonetic.length, shopPhonetic.length) >= 6 && distPhonetic <= 2);

      if (isSubstring || isCloseTypo) {
        matches.push({
          shop,
          matchType: 'fuzzy',
          whatsappMatches,
          whatsappConflicts,
          score: isCloseTypo ? 78 - Math.min(dist, distPhonetic) * 5 : 65,
        });
      }
    }
  }

  return matches
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ shop, matchType, whatsappMatches, whatsappConflicts }) => ({
      shop,
      matchType,
      whatsappMatches,
      whatsappConflicts,
    }));
}

