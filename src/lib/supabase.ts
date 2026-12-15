import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ArtworkTheme,
  Category,
  City,
  LiveEvent,
  LiveProposalInput,
  LiveStatus,
  PendingLiveItem,
  Platform,
  Shop,
  SupabaseLiveRow,
} from '../types';
import { cleanWhatsAppNumber } from '../utils/whatsapp';
import { slugify } from '../utils/slug';

const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: true,
      },
    })
  : null;

function normalizePlatform(raw: string | null | undefined): Platform {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === 'instagram' || value === 'facebook' || value === 'youtube') {
    return value;
  }
  return 'tiktok';
}

function normalizeCategory(raw: string | null | undefined): Category {
  const value = (raw ?? '').trim();
  if (
    value === 'Mode & Caftans' ||
    value === 'Beauté & Cosmétiques' ||
    value === 'Maison & Déco' ||
    value === 'Électronique' ||
    value === 'Fripe/Vintage'
  ) {
    return value;
  }
  if (value.toLowerCase().includes('beaut')) return 'Beauté & Cosmétiques';
  if (value.toLowerCase().includes('maison')) return 'Maison & Déco';
  if (value.toLowerCase().includes('fripe')) return 'Fripe/Vintage';
  if (value.toLowerCase().includes('elect') || value.toLowerCase().includes('élect')) {
    return 'Électronique';
  }
  return 'Mode & Caftans';
}

function normalizeCity(raw: string | null | undefined): City {
  const value = (raw ?? '').trim();
  if (
    value === 'Casablanca' ||
    value === 'Rabat' ||
    value === 'Marrakech' ||
    value === 'Fès' ||
    value === 'Tanger' ||
    value === 'Agadir' ||
    value === 'Autre'
  ) {
    return value;
  }
  return 'Autre';
}

function categoryDefaultVisual(category: Category): ArtworkTheme {
  switch (category) {
    case 'Beauté & Cosmétiques':
      return 'rose-skincare';
    case 'Maison & Déco':
      return 'home-ceramics';
    case 'Électronique':
      return 'tech-studio';
    case 'Fripe/Vintage':
      return 'vintage-archive';
    default:
      return 'caftan-atelier';
  }
}

function inferLiveStatus(startTimeIso: string, isLiveFlag: boolean | null): LiveStatus {
  if (isLiveFlag === true) return 'live';
  const startMs = new Date(startTimeIso).getTime();
  if (Number.isNaN(startMs)) return 'scheduled';
  const nowMs = Date.now();
  if (nowMs >= startMs && nowMs <= startMs + 90 * 60 * 1000) {
    return 'live';
  }
  if (nowMs > startMs + 90 * 60 * 1000) {
    return 'ended';
  }
  return 'scheduled';
}

export function mapSupabaseRowToLiveAndShop(row: SupabaseLiveRow): {
  live: LiveEvent;
  shop: Shop;
} {
  const rowId = String(row.id);
  const category = normalizeCategory(row.category);
  const city = normalizeCity(row.city);
  const platform = normalizePlatform(row.platform);
  const startsAt = row.start_time || new Date().toISOString();
  const createdAt = row.created_at || startsAt;
  const shopName = row.boutique_name?.trim() || 'Boutique SoukLive';
  const shopId = `sb-shop-${rowId}`;
  const titleFr = row.title_fr?.trim() || shopName;
  const titleAr = row.title_ar?.trim() || titleFr;
  const visual = categoryDefaultVisual(category);

  const shop: Shop = {
    id: shopId,
    name: shopName,
    slug: slugify(`${shopName}-${rowId.slice(0, 6)}`),
    descriptionFr: `${shopName} — ${category} (${city})`,
    descriptionAr: `${shopName} — ${city}`,
    city,
    primaryCategory: category,
    whatsappNumber: row.whatsapp_number?.trim() || '',
    visual,
    isVerified: Boolean(row.is_verified),
    writtenAuthorizationConfirmed: Boolean(row.is_verified),
    isActive: Boolean(row.is_verified),
    createdAt,
    updatedAt: createdAt,
  };

  const live: LiveEvent = {
    id: rowId,
    shopId,
    slug: slugify(`${titleFr}-${rowId.slice(0, 6)}`),
    titleFr,
    titleAr,
    descriptionFr: '',
    descriptionAr: '',
    category,
    city,
    platform,
    liveUrl: row.live_url?.trim() || 'https://www.tiktok.com/',
    startsAt,
    durationMinutes: 60,
    status: inferLiveStatus(startsAt, row.is_live),
    interestCount: Number(row.clicks_count ?? 0),
    visual,
    featured: false,
    isVerified: Boolean(row.is_verified),
    createdAt,
    updatedAt: createdAt,
  };

  return { live, shop };
}

/**
 * Lecture publique strictement filtrée sur is_verified = true (aucun cookie, aucune IP).
 */
export async function fetchVerifiedSupabaseLives(): Promise<{
  lives: LiveEvent[];
  shops: Shop[];
}> {
  if (!supabase) return { lives: [], shops: [] };
  const { data, error } = await supabase
    .from('lives')
    .select('*')
    .eq('is_verified', true)
    .order('start_time', { ascending: true });

  if (error || !data) {
    return { lives: [], shops: [] };
  }

  const lives: LiveEvent[] = [];
  const shops: Shop[] = [];
  for (const row of data as SupabaseLiveRow[]) {
    const mapped = mapSupabaseRowToLiveAndShop(row);
    lives.push(mapped.live);
    shops.push(mapped.shop);
  }
  return { lives, shops };
}

export interface SupabaseBoutiqueSummary {
  shop: Shop;
  liveIds: string[];
  verifiedLivesCount: number;
  pendingLivesCount: number;
}

/**
 * Agrège les boutiques réelles depuis la table Supabase `lives` (aucune donnée de démo).
 */
export async function fetchSupabaseBoutiques(): Promise<{
  boutiques: SupabaseBoutiqueSummary[];
  error: string | null;
}> {
  if (!supabase) return { boutiques: [], error: null };
  const { data, error } = await supabase
    .from('lives')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    return { boutiques: [], error: error.message };
  }

  const grouped = new Map<string, SupabaseBoutiqueSummary>();
  for (const row of (data ?? []) as SupabaseLiveRow[]) {
    const mapped = mapSupabaseRowToLiveAndShop(row);
    const key = mapped.shop.name.trim().toLowerCase();
    const existing = grouped.get(key);
    const isVerified = Boolean(row.is_verified);

    if (!existing) {
      grouped.set(key, {
        shop: {
          ...mapped.shop,
          isVerified,
          writtenAuthorizationConfirmed: isVerified,
          isActive: isVerified,
        },
        liveIds: [mapped.live.id],
        verifiedLivesCount: isVerified ? 1 : 0,
        pendingLivesCount: isVerified ? 0 : 1,
      });
    } else {
      existing.liveIds.push(mapped.live.id);
      if (isVerified) {
        existing.verifiedLivesCount += 1;
        existing.shop.isVerified = true;
        existing.shop.writtenAuthorizationConfirmed = true;
        existing.shop.isActive = true;
      } else {
        existing.pendingLivesCount += 1;
      }
      if (!existing.shop.whatsappNumber && mapped.shop.whatsappNumber) {
        existing.shop.whatsappNumber = mapped.shop.whatsappNumber;
      }
    }
  }

  const boutiques = Array.from(grouped.values()).sort((a, b) =>
    a.shop.name.localeCompare(b.shop.name, 'fr')
  );

  return { boutiques, error: null };
}

export async function fetchSupabaseShopBySlug(slug: string): Promise<{
  shop: Shop | null;
  lives: LiveEvent[];
}> {
  const sbFeed = await fetchVerifiedSupabaseLives();
  const matchedShop =
    sbFeed.shops.find((s) => s.slug === slug) ??
    sbFeed.shops.find((s) => slugify(s.name) === slug) ??
    null;

  if (!matchedShop) {
    return { shop: null, lives: [] };
  }

  const normalizedName = matchedShop.name.trim().toLowerCase();
  const matchingShopIds = new Set(
    sbFeed.shops
      .filter((s) => s.name.trim().toLowerCase() === normalizedName)
      .map((s) => s.id)
  );

  const lives = sbFeed.lives.filter((l) => matchingShopIds.has(l.shopId));
  return { shop: matchedShop, lives };
}

/**
 * Soumission publique d'une proposition de live par un commerçant (is_verified: false, clicks_count: 0).
 */
export async function submitSupabaseLiveProposal(
  input: LiveProposalInput
): Promise<{ error: string | null }> {
  if (!supabase) {
    return { error: 'SUPABASE_NOT_CONFIGURED' };
  }
  const { error } = await supabase.from('lives').insert([
    {
      boutique_name: input.boutiqueName.trim(),
      city: input.city,
      category: input.category,
      platform: input.platform,
      live_url: input.liveUrl.trim(),
      whatsapp_number: cleanWhatsAppNumber(input.whatsappNumber),
      start_time: input.startsAt,
      title_fr: input.titleFr.trim(),
      title_ar: input.titleFr.trim(),
      is_live: false,
      is_verified: false,
      clicks_count: 0,
    },
  ]);

  if (error) {
    return { error: error.message };
  }
  return { error: null };
}

/**
 * Lecture modération admin : récupère uniquement les propositions non vérifiées (is_verified = false ou NULL).
 */
export async function fetchPendingSupabaseLives(): Promise<{
  items: PendingLiveItem[];
  error: string | null;
}> {
  if (!supabase) return { items: [], error: null };
  const { data, error } = await supabase
    .from('lives')
    .select('*')
    .or('is_verified.eq.false,is_verified.is.null');

  if (error) {
    return { items: [], error: error.message };
  }

  const items: PendingLiveItem[] = ((data ?? []) as SupabaseLiveRow[])
    .filter((row) => row.is_verified !== true)
    .map((row) => ({
      id: String(row.id),
      source: 'supabase' as const,
      boutiqueName: row.boutique_name?.trim() || '—',
      city: row.city?.trim() || 'Autre',
      category: row.category?.trim() || 'Mode & Caftans',
      platform: normalizePlatform(row.platform),
      liveUrl: row.live_url?.trim() || '',
      whatsappNumber: row.whatsapp_number?.trim() || '',
      startsAt: row.start_time || new Date().toISOString(),
      titleFr: row.title_fr?.trim() || row.boutique_name?.trim() || '—',
      titleAr: row.title_ar?.trim() || undefined,
      clicksCount: Number(row.clicks_count ?? 0),
      createdAt: row.created_at || row.start_time || new Date().toISOString(),
    }))
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());

  return { items, error: null };
}

export async function approveSupabaseLive(id: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'SUPABASE_NOT_CONFIGURED' };
  const { data, error } = await supabase
    .from('lives')
    .update({ is_verified: true })
    .eq('id', id)
    .select('id');
  if (error) {
    return { error: error.message };
  }
  if (!data || data.length === 0) {
    return {
      error:
        'Validation non appliquée dans Supabase (vérifiez la politique RLS UPDATE pour authenticated sur la table lives).',
    };
  }
  return { error: null };
}

export async function updateSupabaseLive(
  id: string,
  fields: {
    boutique_name?: string;
    title_fr?: string;
    title_ar?: string;
    city?: string;
    category?: string;
    platform?: string;
    live_url?: string;
    whatsapp_number?: string;
    start_time?: string;
    is_live?: boolean;
    is_verified?: boolean;
  }
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'SUPABASE_NOT_CONFIGURED' };
  const { data, error } = await supabase
    .from('lives')
    .update(fields)
    .eq('id', id)
    .select('id');
  if (error) {
    return { error: error.message };
  }
  if (!data || data.length === 0) {
    return {
      error:
        'Modification non appliquée dans Supabase (vérifiez la politique RLS UPDATE pour authenticated sur la table lives).',
    };
  }
  return { error: null };
}

export async function createSupabaseLive(fields: {
  boutique_name: string;
  city: string;
  category: string;
  title_fr: string;
  title_ar: string;
  platform: string;
  live_url: string;
  whatsapp_number: string;
  start_time: string;
  is_live: boolean;
}): Promise<{ live: LiveEvent | null; shop: Shop | null; error: string | null }> {
  if (!supabase) return { live: null, shop: null, error: 'SUPABASE_NOT_CONFIGURED' };
  const { data, error } = await supabase
    .from('lives')
    .insert([
      {
        ...fields,
        is_verified: true,
        clicks_count: 0,
      },
    ])
    .select('*');

  if (error) {
    return { live: null, shop: null, error: error.message };
  }
  const row = (data as SupabaseLiveRow[] | null)?.[0];
  if (!row) {
    return { live: null, shop: null, error: null };
  }
  const mapped = mapSupabaseRowToLiveAndShop(row);
  return { live: mapped.live, shop: mapped.shop, error: null };
}

export async function deleteSupabaseLive(id: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'SUPABASE_NOT_CONFIGURED' };
  const { data, error } = await supabase
    .from('lives')
    .delete()
    .eq('id', id)
    .select('id');
  if (error) {
    return { error: error.message };
  }
  if (!data || data.length === 0) {
    return {
      error:
        'Suppression refusée ou introuvable dans Supabase (vérifiez la politique RLS DELETE pour authenticated sur la table lives).',
    };
  }
  return { error: null };
}

export async function updateSupabaseLivesByIds(
  ids: string[],
  fields: {
    boutique_name?: string;
    city?: string;
    category?: string;
    whatsapp_number?: string;
    is_verified?: boolean;
  }
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'SUPABASE_NOT_CONFIGURED' };
  if (ids.length === 0) return { error: null };

  const { data, error } = await supabase
    .from('lives')
    .update(fields)
    .in('id', ids)
    .select('id');
  if (error) {
    return { error: error.message };
  }
  if (!data || data.length === 0) {
    return {
      error:
        'Modification non appliquée dans Supabase (vérifiez la politique RLS UPDATE pour authenticated sur la table lives).',
    };
  }
  return { error: null };
}

export async function deleteSupabaseLivesByIds(
  ids: string[]
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'SUPABASE_NOT_CONFIGURED' };
  if (ids.length === 0) return { error: null };

  const { data, error } = await supabase
    .from('lives')
    .delete()
    .in('id', ids)
    .select('id');
  if (error) {
    return { error: error.message };
  }
  if (!data || data.length === 0) {
    return {
      error:
        'Suppression refusée ou introuvable dans Supabase (vérifiez la politique RLS DELETE pour authenticated sur la table lives).',
    };
  }
  return { error: null };
}

/**
 * Enregistre un clic anonyme côté Supabase sans aucune donnée personnelle ni cookie.
 */
export async function registerClick(liveId: string): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.rpc('increment_live_clicks', { live_id: liveId });
  } catch {
    // Compteur anonyme non bloquant
  }
}
