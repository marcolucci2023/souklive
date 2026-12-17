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
  Product,
  ProductInput,
  Shop,
  SupabaseLiveRow,
  SupabaseProductRow,
  SupabaseShopRow,
} from '../types';
import { cleanWhatsAppNumber } from '../utils/whatsapp';
import { normalizeBoutiqueKey, shopSlugFromName, slugify } from '../utils/slug';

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

export const SUPABASE_ENRICHED_SHOPS_SQL = `-- À exécuter une seule fois dans Supabase SQL Editor pour activer les bannières, logos, grands titres et produits :
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  headline_fr text default '',
  headline_ar text default '',
  description_fr text default '',
  description_ar text default '',
  city text default 'Casablanca',
  primary_category text default 'Mode & Caftans',
  whatsapp_number text default '',
  banner_url text default '',
  logo_url text default '',
  tiktok_url text default '',
  instagram_url text default '',
  facebook_url text default '',
  youtube_url text default '',
  is_verified boolean default true,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  boutique_name text not null,
  shop_slug text not null,
  live_id text,
  name_fr text not null,
  name_ar text default '',
  description_fr text default '',
  description_ar text default '',
  price_mad numeric,
  image_url text default '',
  display_order integer default 1,
  created_at timestamptz default now()
);

alter table public.shops enable row level security;
alter table public.products enable row level security;

create policy "Public read active shops" on public.shops for select using (true);
create policy "Admin manage shops" on public.shops for all to authenticated using (true) with check (true);
create policy "Public read products" on public.products for select using (true);
create policy "Admin manage products" on public.products for all to authenticated using (true) with check (true);

alter table public.lives add column if not exists shop_id text default '';
create index if not exists idx_lives_shop_id on public.lives (shop_id);`;

export const SUPABASE_MEDIA_BUCKET = 'souklive-media';

export const SUPABASE_STORAGE_SQL = `-- À exécuter une seule fois dans Supabase SQL Editor pour activer le bouton Upload (photos lives, boutiques & produits) :
insert into storage.buckets (id, name, public)
values ('souklive-media', 'souklive-media', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read souklive media" on storage.objects;
create policy "Public read souklive media"
on storage.objects for select
using (bucket_id = 'souklive-media');

drop policy if exists "Anyone upload souklive media" on storage.objects;
create policy "Anyone upload souklive media"
on storage.objects for insert
with check (bucket_id = 'souklive-media');`;

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  );
}

function isMissingColumnError(
  error: { code?: string; message?: string } | null,
  columnName: string
): boolean {
  if (!error) return false;
  const code = error.code ?? '';
  const msg = (error.message ?? '').toLowerCase();
  const col = columnName.toLowerCase();
  return (
    msg.includes(col) &&
    (code === '42703' ||
      code === 'PGRST204' ||
      msg.includes('does not exist') ||
      msg.includes('schema cache') ||
      msg.includes('could not find'))
  );
}

function normalizePlatform(raw: string | null | undefined): Platform {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === 'instagram' || value === 'facebook' || value === 'youtube') {
    return value;
  }
  return 'tiktok';
}

function stripAccentsLower(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizeCategory(raw: string | null | undefined): Category {
  const value = (raw ?? '').trim();
  const fold = stripAccentsLower(value);
  if (!fold) return 'Mode & Caftans';
  if (fold.includes('caftan') || fold.includes('mode')) return 'Mode & Caftans';
  if (fold.includes('beaut') || fold.includes('cosmet')) return 'Beauté & Cosmétiques';
  if (fold.includes('parfum') || fold.includes('oud')) return 'Parfums & Oud';
  if (fold.includes('bijou') || fold.includes('horlog')) return 'Bijoux & Horlogerie';
  if (fold.includes('chaussur') || fold.includes('sac')) return 'Chaussures & Sacs';
  if (fold.includes('maison') || fold.includes('deco')) return 'Maison & Déco';
  if (fold.includes('cuisin') || fold.includes('electromen')) return 'Cuisine & Électroménager';
  if (fold.includes('elect')) return 'Électronique';
  if (fold.includes('enfant') || fold.includes('bebe')) return 'Enfants & Bébé';
  if (fold.includes('aliment') || fold.includes('terroir')) return 'Alimentation & Terroir';
  if (fold.includes('sport') || fold.includes('loisir')) return 'Sport & Loisirs';
  if (fold.includes('auto') || fold.includes('moto')) return 'Auto & Moto';
  if (fold.includes('fripe') || fold.includes('vintage')) return 'Fripe/Vintage';
  if (fold === 'autre') return 'Autre';
  return 'Mode & Caftans';
}

const CITY_LOOKUP: Array<[string, City]> = [
  ['casablanca', 'Casablanca'],
  ['rabat', 'Rabat'],
  ['marrakech', 'Marrakech'],
  ['fes', 'Fès'],
  ['tanger', 'Tanger'],
  ['agadir', 'Agadir'],
  ['meknes', 'Meknès'],
  ['oujda', 'Oujda'],
  ['kenitra', 'Kénitra'],
  ['tetouan', 'Tétouan'],
  ['sale', 'Salé'],
  ['mohammedia', 'Mohammédia'],
  ['el jadida', 'El Jadida'],
  ['safi', 'Safi'],
  ['beni mellal', 'Béni Mellal'],
  ['nador', 'Nador'],
  ['essaouira', 'Essaouira'],
  ['ouarzazate', 'Ouarzazate'],
  ['laayoune', 'Laâyoune'],
  ['dakhla', 'Dakhla'],
  ['autre', 'Autre'],
];

function normalizeCity(raw: string | null | undefined): City {
  const fold = stripAccentsLower(raw ?? '');
  const hit = CITY_LOOKUP.find(([key]) => key === fold);
  return hit ? hit[1] : 'Autre';
}

function categoryDefaultVisual(category: Category): ArtworkTheme {
  switch (category) {
    case 'Beauté & Cosmétiques':
    case 'Parfums & Oud':
      return 'rose-skincare';
    case 'Bijoux & Horlogerie':
      return 'medina-accessories';
    case 'Chaussures & Sacs':
      return 'silk-scarves';
    case 'Maison & Déco':
    case 'Cuisine & Électroménager':
      return 'home-ceramics';
    case 'Électronique':
    case 'Sport & Loisirs':
    case 'Auto & Moto':
      return 'tech-studio';
    case 'Alimentation & Terroir':
      return 'argan-botanical';
    case 'Enfants & Bébé':
      return 'minimal-tailoring';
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

function mapSupabaseShopRowToShop(row: SupabaseShopRow): Shop {
  const category = normalizeCategory(row.primary_category);
  const city = normalizeCity(row.city);
  const name = row.name?.trim() || 'Boutique SoukLive';
  const slug = row.slug?.trim() || shopSlugFromName(name, String(row.id));
  const createdAt = row.created_at || new Date().toISOString();
  const updatedAt = row.updated_at || createdAt;
  const isVerified = row.is_verified !== false;
  const isActive = row.is_active !== false;

  return {
    id: `sb-shop-rec-${row.id}`,
    name,
    slug,
    headlineFr: row.headline_fr?.trim() || undefined,
    headlineAr: row.headline_ar?.trim() || undefined,
    descriptionFr: row.description_fr?.trim() || `${name} — ${category} (${city})`,
    descriptionAr: row.description_ar?.trim() || `${name} — ${city}`,
    city,
    primaryCategory: category,
    whatsappNumber: row.whatsapp_number?.trim() || '',
    bannerUrl: row.banner_url?.trim() || undefined,
    logoUrl: row.logo_url?.trim() || undefined,
    tiktokUrl: row.tiktok_url?.trim() || undefined,
    instagramUrl: row.instagram_url?.trim() || undefined,
    facebookUrl: row.facebook_url?.trim() || undefined,
    youtubeUrl: row.youtube_url?.trim() || undefined,
    visual: categoryDefaultVisual(category),
    isVerified,
    writtenAuthorizationConfirmed: isVerified,
    isActive,
    createdAt,
    updatedAt,
  };
}

function mapSupabaseProductRow(row: SupabaseProductRow): Product {
  return {
    id: String(row.id),
    liveId: row.live_id ? String(row.live_id) : '',
    shopId: row.shop_slug ? `sb-shop-${row.shop_slug}` : undefined,
    boutiqueName: row.boutique_name?.trim() || undefined,
    nameFr: row.name_fr?.trim() || 'Produit',
    nameAr: row.name_ar?.trim() || row.name_fr?.trim() || 'منتج',
    descriptionFr: row.description_fr?.trim() || undefined,
    descriptionAr: row.description_ar?.trim() || undefined,
    priceMad:
      row.price_mad !== null && row.price_mad !== undefined && !Number.isNaN(Number(row.price_mad))
        ? Number(row.price_mad)
        : undefined,
    imageUrl: row.image_url?.trim() || undefined,
    displayOrder: Number(row.display_order ?? 1),
  };
}

function mergeShopDetails(base: Shop, enriched?: Shop): Shop {
  if (!enriched) return base;
  return {
    ...base,
    name: enriched.name || base.name,
    slug: enriched.slug || base.slug,
    headlineFr: enriched.headlineFr ?? base.headlineFr,
    headlineAr: enriched.headlineAr ?? base.headlineAr,
    descriptionFr: enriched.descriptionFr || base.descriptionFr,
    descriptionAr: enriched.descriptionAr || base.descriptionAr,
    city: enriched.city || base.city,
    primaryCategory: enriched.primaryCategory || base.primaryCategory,
    whatsappNumber: enriched.whatsappNumber || base.whatsappNumber,
    bannerUrl: enriched.bannerUrl ?? base.bannerUrl,
    logoUrl: enriched.logoUrl ?? base.logoUrl,
    tiktokUrl: enriched.tiktokUrl ?? base.tiktokUrl,
    instagramUrl: enriched.instagramUrl ?? base.instagramUrl,
    facebookUrl: enriched.facebookUrl ?? base.facebookUrl,
    youtubeUrl: enriched.youtubeUrl ?? base.youtubeUrl,
    isVerified: enriched.isVerified,
    isActive: enriched.isActive,
  };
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
  const rowShopId = row.shop_id?.trim() || '';
  const canonicalSlug = rowShopId || shopSlugFromName(shopName, rowId);
  const shopId = `sb-shop-${canonicalSlug}`;
  const titleFr = row.title_fr?.trim() || shopName;
  const titleAr = row.title_ar?.trim() || titleFr;
  const visual = categoryDefaultVisual(category);
  const liveSlugBase = slugify(titleFr) || 'live';

  const shop: Shop = {
    id: shopId,
    name: shopName,
    slug: canonicalSlug,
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
    slug: `${liveSlugBase}-${slugify(rowId) || rowId}`.slice(0, 80),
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
    imageUrl: row.image_url?.trim() || undefined,
    visual,
    featured: false,
    isVerified: Boolean(row.is_verified),
    createdAt,
    updatedAt: createdAt,
  };

  return { live, shop };
}

async function fetchSafeSupabaseShopsTable(): Promise<{
  shops: Shop[];
  tableExists: boolean;
  error: string | null;
}> {
  if (!supabase) return { shops: [], tableExists: false, error: null };
  const { data, error } = await supabase
    .from('shops')
    .select('*')
    .order('name', { ascending: true });

  if (error) {
    if (isMissingTableError(error)) {
      return { shops: [], tableExists: false, error: null };
    }
    return { shops: [], tableExists: true, error: error.message };
  }

  const shops = ((data ?? []) as SupabaseShopRow[]).map(mapSupabaseShopRowToShop);
  return { shops, tableExists: true, error: null };
}

export async function fetchSafeSupabaseProductsTable(): Promise<{
  products: Product[];
  tableExists: boolean;
  error: string | null;
}> {
  if (!supabase) return { products: [], tableExists: false, error: null };
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .order('display_order', { ascending: true });

  if (error) {
    if (isMissingTableError(error)) {
      return { products: [], tableExists: false, error: null };
    }
    return { products: [], tableExists: true, error: error.message };
  }

  const products = ((data ?? []) as SupabaseProductRow[]).map(mapSupabaseProductRow);
  return { products, tableExists: true, error: null };
}

/**
 * Lecture publique strictement filtrée sur is_verified = true (aucun cookie, aucune IP).
 */
export async function fetchVerifiedSupabaseLives(): Promise<{
  lives: LiveEvent[];
  shops: Shop[];
}> {
  if (!supabase) return { lives: [], shops: [] };
  const [livesRes, shopsRes] = await Promise.all([
    supabase
      .from('lives')
      .select('*')
      .eq('is_verified', true)
      .order('start_time', { ascending: true }),
    fetchSafeSupabaseShopsTable(),
  ]);

  if (livesRes.error || !livesRes.data) {
    return { lives: [], shops: [] };
  }

  const enrichedBySlug = new Map<string, Shop>();
  const enrichedByKey = new Map<string, Shop>();
  for (const s of shopsRes.shops) {
    enrichedBySlug.set(s.slug, s);
    const key = normalizeBoutiqueKey(s.name) || s.slug;
    if (!enrichedByKey.has(key)) enrichedByKey.set(key, s);
  }

  const lives: LiveEvent[] = [];
  const shops: Shop[] = [];
  for (const row of livesRes.data as SupabaseLiveRow[]) {
    const mapped = mapSupabaseRowToLiveAndShop(row);
    const rowShopId = row.shop_id?.trim() || '';
    const nameKey = normalizeBoutiqueKey(mapped.shop.name) || mapped.shop.slug;
    const enriched =
      (rowShopId ? enrichedBySlug.get(rowShopId) : undefined) ??
      enrichedBySlug.get(mapped.shop.slug) ??
      enrichedByKey.get(nameKey);
    const resolvedShop = mergeShopDetails(mapped.shop, enriched);
    lives.push({
      ...mapped.live,
      shopId: resolvedShop.id,
    });
    shops.push(resolvedShop);
  }
  return { lives, shops };
}

export interface PublicBoutiqueSuggestion {
  name: string;
  slug: string;
  city: City;
  primaryCategory: Category;
}

export async function fetchPublicBoutiqueSuggestions(): Promise<PublicBoutiqueSuggestion[]> {
  if (!supabase) return [];
  const [livesRes, shopsRes] = await Promise.all([
    supabase.from('lives').select('boutique_name,city,category,shop_id').eq('is_verified', true),
    fetchSafeSupabaseShopsTable(),
  ]);

  const byKey = new Map<string, PublicBoutiqueSuggestion>();
  for (const s of shopsRes.shops) {
    if (!s.isActive) continue;
    const key = normalizeBoutiqueKey(s.name) || s.slug;
    if (!byKey.has(key)) {
      byKey.set(key, {
        name: s.name,
        slug: s.slug,
        city: s.city,
        primaryCategory: s.primaryCategory,
      });
    }
  }

  if (!livesRes.error && livesRes.data) {
    for (const row of livesRes.data as SupabaseLiveRow[]) {
      const name = row.boutique_name?.trim();
      if (!name) continue;
      const key = normalizeBoutiqueKey(name);
      if (!key || byKey.has(key)) continue;
      byKey.set(key, {
        name,
        slug: row.shop_id?.trim() || shopSlugFromName(name),
        city: normalizeCity(row.city),
        primaryCategory: normalizeCategory(row.category),
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
}

export interface PublicBoutiqueItem {
  shop: Shop;
  liveCount: number;
  activeLiveCount: number;
  productCount: number;
}

export async function fetchPublicSupabaseBoutiques(): Promise<{
  boutiques: PublicBoutiqueItem[];
  error: string | null;
}> {
  if (!supabase) return { boutiques: [], error: null };

  const [livesRes, shopsRes, productsRes] = await Promise.all([
    supabase
      .from('lives')
      .select('*')
      .eq('is_verified', true)
      .order('start_time', { ascending: true }),
    fetchSafeSupabaseShopsTable(),
    fetchSafeSupabaseProductsTable(),
  ]);

  if (livesRes.error) {
    return { boutiques: [], error: livesRes.error.message };
  }

  const byKey = new Map<string, PublicBoutiqueItem>();
  const slugToKey = new Map<string, string>();

  for (const s of shopsRes.shops) {
    if (!s.isActive) continue;
    const key = normalizeBoutiqueKey(s.name) || s.slug;
    byKey.set(key, {
      shop: s,
      liveCount: 0,
      activeLiveCount: 0,
      productCount: 0,
    });
    slugToKey.set(s.slug, key);
  }

  for (const row of (livesRes.data ?? []) as SupabaseLiveRow[]) {
    const mapped = mapSupabaseRowToLiveAndShop(row);
    const rowShopId = row.shop_id?.trim() || '';
    const key =
      (rowShopId ? slugToKey.get(rowShopId) : undefined) ??
      (normalizeBoutiqueKey(mapped.shop.name) || mapped.shop.slug);
    const isActiveLive =
      mapped.live.status === 'live' || mapped.live.status === 'scheduled';
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        shop: mapped.shop,
        liveCount: 1,
        activeLiveCount: isActiveLive ? 1 : 0,
        productCount: 0,
      });
      slugToKey.set(mapped.shop.slug, key);
    } else {
      existing.liveCount += 1;
      if (isActiveLive) existing.activeLiveCount += 1;
      if (!existing.shop.whatsappNumber && mapped.shop.whatsappNumber) {
        existing.shop.whatsappNumber = mapped.shop.whatsappNumber;
      }
    }
  }

  for (const product of productsRes.products) {
    const pKey = product.boutiqueName ? normalizeBoutiqueKey(product.boutiqueName) : '';
    if (pKey && byKey.has(pKey)) {
      byKey.get(pKey)!.productCount += 1;
      continue;
    }
    for (const item of byKey.values()) {
      if (product.shopId && product.shopId === `sb-shop-${item.shop.slug}`) {
        item.productCount += 1;
        break;
      }
    }
  }

  const boutiques = Array.from(byKey.values()).sort((a, b) => {
    if (b.activeLiveCount !== a.activeLiveCount) {
      return b.activeLiveCount - a.activeLiveCount;
    }
    return a.shop.name.localeCompare(b.shop.name, 'fr');
  });

  return { boutiques, error: null };
}

export interface SupabaseBoutiqueSummary {
  shop: Shop;
  liveIds: string[];
  verifiedLivesCount: number;
  pendingLivesCount: number;
  products: Product[];
}

/**
 * Agrège les boutiques réelles depuis la table Supabase `lives` et `shops` (aucune donnée de démo).
 */
export async function fetchSupabaseBoutiques(): Promise<{
  boutiques: SupabaseBoutiqueSummary[];
  shopsTableExists: boolean;
  productsTableExists: boolean;
  error: string | null;
}> {
  if (!supabase) {
    return {
      boutiques: [],
      shopsTableExists: false,
      productsTableExists: false,
      error: null,
    };
  }

  const [livesRes, shopsRes, productsRes] = await Promise.all([
    supabase
      .from('lives')
      .select('*')
      .order('created_at', { ascending: false }),
    fetchSafeSupabaseShopsTable(),
    fetchSafeSupabaseProductsTable(),
  ]);

  if (livesRes.error) {
    return {
      boutiques: [],
      shopsTableExists: shopsRes.tableExists,
      productsTableExists: productsRes.tableExists,
      error: livesRes.error.message,
    };
  }

  const grouped = new Map<string, SupabaseBoutiqueSummary>();
  const slugToKey = new Map<string, string>();

  for (const s of shopsRes.shops) {
    const key = normalizeBoutiqueKey(s.name) || s.slug;
    grouped.set(key, {
      shop: s,
      liveIds: [],
      verifiedLivesCount: 0,
      pendingLivesCount: 0,
      products: [],
    });
    slugToKey.set(s.slug, key);
  }

  for (const row of (livesRes.data ?? []) as SupabaseLiveRow[]) {
    const mapped = mapSupabaseRowToLiveAndShop(row);
    const rowShopId = row.shop_id?.trim() || '';
    const key =
      (rowShopId ? slugToKey.get(rowShopId) : undefined) ??
      (normalizeBoutiqueKey(mapped.shop.name) || mapped.shop.slug);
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
        products: [],
      });
      slugToKey.set(mapped.shop.slug, key);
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

  for (const prod of productsRes.products) {
    const pKey = prod.boutiqueName ? normalizeBoutiqueKey(prod.boutiqueName) : '';
    if (pKey && grouped.has(pKey)) {
      grouped.get(pKey)!.products.push(prod);
      continue;
    }
    for (const summary of grouped.values()) {
      if (prod.shopId === `sb-shop-${summary.shop.slug}`) {
        summary.products.push(prod);
        break;
      }
    }
  }

  const boutiques = Array.from(grouped.values()).sort((a, b) =>
    a.shop.name.localeCompare(b.shop.name, 'fr')
  );

  return {
    boutiques,
    shopsTableExists: shopsRes.tableExists,
    productsTableExists: productsRes.tableExists,
    error: shopsRes.error || productsRes.error,
  };
}

export async function fetchSupabaseShopBySlug(rawSlug: string): Promise<{
  shop: Shop | null;
  lives: LiveEvent[];
  products: Product[];
}> {
  if (!supabase) return { shop: null, lives: [], products: [] };
  const decodedSlug = decodeURIComponent(rawSlug).trim().toLowerCase();

  const [livesRes, shopsRes, productsRes] = await Promise.all([
    supabase
      .from('lives')
      .select('*')
      .order('start_time', { ascending: true }),
    fetchSafeSupabaseShopsTable(),
    fetchSafeSupabaseProductsTable(),
  ]);

  const allRows = (livesRes.data ?? []) as SupabaseLiveRow[];
  const mappedAll = allRows.map((row) => ({
    row,
    ...mapSupabaseRowToLiveAndShop(row),
  }));

  // 1. Match against enriched shops table
  let matchedShop: Shop | null =
    shopsRes.shops.find((s) => s.slug.toLowerCase() === decodedSlug) ??
    shopsRes.shops.find((s) => shopSlugFromName(s.name).toLowerCase() === decodedSlug) ??
    null;

  // 2. Match against lives rows (exact canonical slug, shop_id, legacy rowId-suffixed slug, or prefix)
  let matchedKey = matchedShop ? normalizeBoutiqueKey(matchedShop.name) : '';
  if (!matchedShop) {
    const hit =
      mappedAll.find((item) => item.shop.slug.toLowerCase() === decodedSlug) ??
      mappedAll.find(
        (item) =>
          slugify(`${item.shop.name}-${String(item.row.id).slice(0, 6)}`) === decodedSlug
      ) ??
      mappedAll.find((item) => {
        const base = slugify(item.shop.name);
        return Boolean(base) && decodedSlug.startsWith(`${base}-`);
      });

    if (hit) {
      matchedKey = normalizeBoutiqueKey(hit.shop.name);
      const enriched = shopsRes.shops.find(
        (s) =>
          s.slug === hit.row.shop_id?.trim() ||
          (matchedKey && normalizeBoutiqueKey(s.name) === matchedKey)
      );
      matchedShop = mergeShopDetails(hit.shop, enriched);
    }
  }

  if (!matchedShop) {
    return { shop: null, lives: [], products: [] };
  }

  // Gather all verified lives for this boutique (matching by shop_id OR normalized boutique key)
  const matchingEntries = mappedAll.filter(
    (item) =>
      (item.row.shop_id?.trim() && item.row.shop_id.trim() === matchedShop!.slug) ||
      (matchedKey && normalizeBoutiqueKey(item.shop.name) === matchedKey)
  );
  const verifiedLives = matchingEntries
    .filter((item) => item.row.is_verified === true)
    .map((item) => item.live);

  const lives =
    verifiedLives.length > 0
      ? verifiedLives
      : matchingEntries.map((item) => item.live);

  const matchingLiveIds = new Set(lives.map((l) => l.id));
  const products = productsRes.products.filter(
    (p) =>
      (matchedKey && p.boutiqueName && normalizeBoutiqueKey(p.boutiqueName) === matchedKey) ||
      p.shopId === `sb-shop-${matchedShop!.slug}` ||
      (p.liveId && matchingLiveIds.has(p.liveId))
  );

  return { shop: matchedShop, lives, products };
}

export async function upsertSupabaseShop(fields: {
  name: string;
  slug: string;
  headline_fr?: string;
  headline_ar?: string;
  description_fr?: string;
  description_ar?: string;
  city: string;
  primary_category: string;
  whatsapp_number: string;
  banner_url?: string;
  logo_url?: string;
  tiktok_url?: string;
  instagram_url?: string;
  facebook_url?: string;
  youtube_url?: string;
  is_verified: boolean;
  is_active: boolean;
}): Promise<{ tableMissing: boolean; error: string | null }> {
  if (!supabase) return { tableMissing: false, error: 'SUPABASE_NOT_CONFIGURED' };

  const { error } = await supabase
    .from('shops')
    .upsert(
      {
        ...fields,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'slug' }
    )
    .select('id');

  if (error) {
    if (isMissingTableError(error)) {
      return { tableMissing: true, error: null };
    }
    return { tableMissing: false, error: error.message };
  }
  return { tableMissing: false, error: null };
}

export async function replaceSupabaseShopProducts(
  shopSlug: string,
  boutiqueName: string,
  items: ProductInput[]
): Promise<{ tableMissing: boolean; error: string | null }> {
  if (!supabase) return { tableMissing: false, error: 'SUPABASE_NOT_CONFIGURED' };

  const delRes = await supabase
    .from('products')
    .delete()
    .eq('shop_slug', shopSlug);

  if (delRes.error) {
    if (isMissingTableError(delRes.error)) {
      return { tableMissing: true, error: null };
    }
    return { tableMissing: false, error: delRes.error.message };
  }

  if (items.length === 0) {
    return { tableMissing: false, error: null };
  }

  const payload = items.map((item, idx) => ({
    boutique_name: boutiqueName,
    shop_slug: shopSlug,
    live_id: item.liveId || null,
    name_fr: item.nameFr.trim(),
    name_ar: item.nameAr.trim() || item.nameFr.trim(),
    description_fr: item.descriptionFr?.trim() || '',
    description_ar: item.descriptionAr?.trim() || '',
    price_mad: item.priceMad ?? null,
    image_url: item.imageUrl?.trim() || '',
    display_order: idx + 1,
  }));

  const { error } = await supabase.from('products').insert(payload);
  if (error) {
    if (isMissingTableError(error)) {
      return { tableMissing: true, error: null };
    }
    return { tableMissing: false, error: error.message };
  }

  return { tableMissing: false, error: null };
}

export async function fetchSupabaseProductsByLiveId(
  liveId: string
): Promise<{ products: Product[]; tableMissing: boolean; error: string | null }> {
  if (!supabase) return { products: [], tableMissing: false, error: null };
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('live_id', liveId)
    .order('display_order', { ascending: true });

  if (error) {
    if (isMissingTableError(error)) {
      return { products: [], tableMissing: true, error: null };
    }
    return { products: [], tableMissing: false, error: error.message };
  }

  return {
    products: ((data ?? []) as SupabaseProductRow[]).map(mapSupabaseProductRow),
    tableMissing: false,
    error: null,
  };
}

export async function replaceSupabaseLiveProducts(
  liveId: string,
  shopSlug: string,
  boutiqueName: string,
  items: ProductInput[]
): Promise<{ tableMissing: boolean; error: string | null }> {
  if (!supabase) return { tableMissing: false, error: 'SUPABASE_NOT_CONFIGURED' };

  const delRes = await supabase.from('products').delete().eq('live_id', liveId);
  if (delRes.error) {
    if (isMissingTableError(delRes.error)) {
      return { tableMissing: true, error: null };
    }
    return { tableMissing: false, error: delRes.error.message };
  }

  if (items.length === 0) {
    return { tableMissing: false, error: null };
  }

  const payload = items.map((item, idx) => ({
    boutique_name: boutiqueName,
    shop_slug: shopSlug,
    live_id: liveId,
    name_fr: item.nameFr.trim(),
    name_ar: item.nameAr.trim() || item.nameFr.trim(),
    description_fr: item.descriptionFr?.trim() || '',
    description_ar: item.descriptionAr?.trim() || '',
    price_mad: item.priceMad ?? null,
    image_url: item.imageUrl?.trim() || '',
    display_order: idx + 1,
  }));

  const { error } = await supabase.from('products').insert(payload);
  if (error) {
    if (isMissingTableError(error)) {
      return { tableMissing: true, error: null };
    }
    return { tableMissing: false, error: error.message };
  }

  return { tableMissing: false, error: null };
}

export async function deleteSupabaseShopFull(params: {
  shopSlug: string;
  boutiqueName: string;
  liveIds: string[];
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'SUPABASE_NOT_CONFIGURED' };

  // 1. Delete lives if any
  if (params.liveIds.length > 0) {
    const liveRes = await deleteSupabaseLivesByIds(params.liveIds);
    if (liveRes.error) {
      return { error: liveRes.error };
    }
  }

  // 2. Delete products if table exists
  const prodRes = await supabase
    .from('products')
    .delete()
    .eq('shop_slug', params.shopSlug);
  if (prodRes.error && !isMissingTableError(prodRes.error)) {
    return { error: prodRes.error.message };
  }

  // 3. Delete shop record if table exists
  const shopRes = await supabase
    .from('shops')
    .delete()
    .eq('slug', params.shopSlug);
  if (shopRes.error && !isMissingTableError(shopRes.error)) {
    return { error: shopRes.error.message };
  }

  return { error: null };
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
      image_url: input.imageUrl?.trim() || '',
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
      imageUrl: row.image_url?.trim() || undefined,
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

export async function approveSupabaseLive(
  id: string,
  override?: {
    boutiqueName?: string;
    shopSlug?: string;
    city?: string;
    category?: string;
  }
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'SUPABASE_NOT_CONFIGURED' };
  const payload: Record<string, unknown> = { is_verified: true };
  if (override?.boutiqueName?.trim()) {
    payload.boutique_name = override.boutiqueName.trim();
  }
  if (override?.shopSlug?.trim()) {
    payload.shop_id = override.shopSlug.trim();
  }
  if (override?.city) {
    payload.city = override.city;
  }
  if (override?.category) {
    payload.category = override.category;
  }

  let res = await supabase.from('lives').update(payload).eq('id', id).select('id');
  if (res.error && isMissingColumnError(res.error, 'shop_id')) {
    const { shop_id: _omit, ...fallbackPayload } = payload;
    res = await supabase.from('lives').update(fallbackPayload).eq('id', id).select('id');
  }

  if (res.error) {
    return { error: res.error.message };
  }
  if (!res.data || res.data.length === 0) {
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
    shop_id?: string;
    boutique_name?: string;
    title_fr?: string;
    title_ar?: string;
    city?: string;
    category?: string;
    platform?: string;
    live_url?: string;
    image_url?: string;
    whatsapp_number?: string;
    start_time?: string;
    is_live?: boolean;
    is_verified?: boolean;
  }
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'SUPABASE_NOT_CONFIGURED' };
  let res = await supabase.from('lives').update(fields).eq('id', id).select('id');
  if (res.error && isMissingColumnError(res.error, 'shop_id')) {
    const { shop_id: _omit, ...fallbackFields } = fields;
    res = await supabase.from('lives').update(fallbackFields).eq('id', id).select('id');
  }
  if (res.error) {
    return { error: res.error.message };
  }
  if (!res.data || res.data.length === 0) {
    return {
      error:
        'Modification non appliquée dans Supabase (vérifiez la politique RLS UPDATE pour authenticated sur la table lives).',
    };
  }
  return { error: null };
}

export async function createSupabaseLive(fields: {
  shop_id?: string;
  boutique_name: string;
  city: string;
  category: string;
  title_fr: string;
  title_ar: string;
  platform: string;
  live_url: string;
  image_url?: string;
  whatsapp_number: string;
  start_time: string;
  is_live: boolean;
}): Promise<{ live: LiveEvent | null; shop: Shop | null; error: string | null }> {
  if (!supabase) return { live: null, shop: null, error: 'SUPABASE_NOT_CONFIGURED' };
  let res = await supabase
    .from('lives')
    .insert([
      {
        ...fields,
        is_verified: true,
        clicks_count: 0,
      },
    ])
    .select('*');

  if (res.error && isMissingColumnError(res.error, 'shop_id')) {
    const { shop_id: _omit, ...fallbackFields } = fields;
    res = await supabase
      .from('lives')
      .insert([
        {
          ...fallbackFields,
          is_verified: true,
          clicks_count: 0,
        },
      ])
      .select('*');
  }

  if (res.error) {
    return { live: null, shop: null, error: res.error.message };
  }
  const row = (res.data as SupabaseLiveRow[] | null)?.[0];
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
    shop_id?: string;
    boutique_name?: string;
    city?: string;
    category?: string;
    whatsapp_number?: string;
    is_verified?: boolean;
  }
): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'SUPABASE_NOT_CONFIGURED' };
  if (ids.length === 0) return { error: null };

  let res = await supabase.from('lives').update(fields).in('id', ids).select('id');
  if (res.error && isMissingColumnError(res.error, 'shop_id')) {
    const { shop_id: _omit, ...fallbackFields } = fields;
    res = await supabase.from('lives').update(fallbackFields).in('id', ids).select('id');
  }
  if (res.error) {
    return { error: res.error.message };
  }
  if (!res.data || res.data.length === 0) {
    return {
      error:
        'Modification non appliquée dans Supabase (vérifiez la politique RLS UPDATE pour authenticated sur la table lives).',
    };
  }
  return { error: null };
}

export async function mergeSupabaseBoutiques(params: {
  sourceShopSlug: string;
  sourceLiveIds: string[];
  targetShop: Shop;
}): Promise<{ error: string | null }> {
  if (!supabase) return { error: 'SUPABASE_NOT_CONFIGURED' };

  if (params.sourceLiveIds.length > 0) {
    const liveFields: {
      shop_id?: string;
      boutique_name: string;
      city: string;
      category: string;
      whatsapp_number?: string;
    } = {
      shop_id: params.targetShop.slug,
      boutique_name: params.targetShop.name,
      city: params.targetShop.city,
      category: params.targetShop.primaryCategory,
    };
    if (params.targetShop.whatsappNumber) {
      liveFields.whatsapp_number = cleanWhatsAppNumber(params.targetShop.whatsappNumber);
    }
    const livesRes = await updateSupabaseLivesByIds(params.sourceLiveIds, liveFields);
    if (livesRes.error) {
      return { error: livesRes.error };
    }
  }

  const prodMoveRes = await supabase
    .from('products')
    .update({
      shop_slug: params.targetShop.slug,
      boutique_name: params.targetShop.name,
    })
    .eq('shop_slug', params.sourceShopSlug);
  if (prodMoveRes.error && !isMissingTableError(prodMoveRes.error)) {
    return { error: prodMoveRes.error.message };
  }

  const delShopRes = await supabase
    .from('shops')
    .delete()
    .eq('slug', params.sourceShopSlug);
  if (delShopRes.error && !isMissingTableError(delShopRes.error)) {
    return { error: delShopRes.error.message };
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

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('FILE_READ_FAILED'));
    reader.readAsDataURL(blob);
  });
}

async function compressImageForUpload(
  file: File,
  maxDimension = 1280,
  quality = 0.84
): Promise<{ blob: Blob; ext: string; contentType: string }> {
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') {
    const ext = file.type === 'image/gif' ? 'gif' : 'svg';
    return { blob: file, ext, contentType: file.type };
  }

  try {
    const objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('IMG_DECODE_FAILED'));
      el.src = objectUrl;
    });
    URL.revokeObjectURL(objectUrl);

    const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round((img.width || maxDimension) * scale));
    const targetH = Math.max(1, Math.round((img.height || maxDimension) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('CANVAS_UNAVAILABLE');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const ext = outputType === 'image/png' ? 'png' : 'jpg';
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error('TO_BLOB_FAILED'))),
        outputType,
        outputType === 'image/jpeg' ? quality : undefined
      );
    });
    return { blob, ext, contentType: outputType };
  } catch {
    const rawExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    return {
      blob: file,
      ext: /^[a-z0-9]+$/.test(rawExt) ? rawExt : 'jpg',
      contentType: file.type || 'image/jpeg',
    };
  }
}

export async function uploadImageToSupabase(
  file: File,
  folder: 'lives' | 'shops' | 'products'
): Promise<{ url: string | null; storageMissing: boolean; error: string | null }> {
  if (!file.type.startsWith('image/')) {
    return { url: null, storageMissing: false, error: 'INVALID_IMAGE_TYPE' };
  }
  if (file.size > 12 * 1024 * 1024) {
    return { url: null, storageMissing: false, error: 'IMAGE_TOO_LARGE' };
  }

  const { blob, ext, contentType } = await compressImageForUpload(file);

  if (!supabase) {
    try {
      const dataUrl = await readBlobAsDataUrl(blob);
      return { url: dataUrl, storageMissing: false, error: null };
    } catch {
      return { url: null, storageMissing: false, error: 'FILE_READ_FAILED' };
    }
  }

  const safeRand = Math.random().toString(36).slice(2, 8);
  const path = `${folder}/${Date.now()}-${safeRand}.${ext}`;

  const { error } = await supabase.storage
    .from(SUPABASE_MEDIA_BUCKET)
    .upload(path, blob, {
      contentType,
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    const msg = (error.message ?? '').toLowerCase();
    const isSetupMissing =
      msg.includes('bucket') ||
      msg.includes('not found') ||
      msg.includes('row-level security') ||
      msg.includes('policy') ||
      msg.includes('unauthorized') ||
      msg.includes('403') ||
      msg.includes('404');
    return { url: null, storageMissing: isSetupMissing, error: error.message };
  }

  const { data } = supabase.storage.from(SUPABASE_MEDIA_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, storageMissing: false, error: null };
}
