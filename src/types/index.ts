export type Language = 'fr' | 'ar';

export type Platform = 'tiktok' | 'instagram' | 'facebook' | 'youtube';

export type LiveStatus = 'live' | 'scheduled' | 'ended' | 'cancelled';

export type StatusTab = 'all' | 'live' | 'scheduled' | 'ended';

export type Category =
  | 'Mode & Caftans'
  | 'Vêtements'
  | 'Beauté & Cosmétiques'
  | 'Maison & Déco'
  | 'Électronique'
  | 'Fripe/Vintage'
  | 'Bijoux & Horlogerie'
  | 'Parfums & Oud'
  | 'Chaussures & Sacs'
  | 'Cuisine & Électroménager'
  | 'Enfants & Bébé'
  | 'Alimentation & Terroir'
  | 'Sport & Loisirs'
  | 'Auto & Moto'
  | 'Autre';

export type City =
  | 'Casablanca'
  | 'Rabat'
  | 'Marrakech'
  | 'Fès'
  | 'Tanger'
  | 'Agadir'
  | 'Meknès'
  | 'Oujda'
  | 'Kénitra'
  | 'Tétouan'
  | 'Salé'
  | 'Mohammédia'
  | 'El Jadida'
  | 'Safi'
  | 'Béni Mellal'
  | 'Nador'
  | 'Essaouira'
  | 'Ouarzazate'
  | 'Laâyoune'
  | 'Dakhla'
  | 'Autre';

export type DateFilter = 'all' | 'today' | 'tomorrow' | 'week';

export type ArtworkTheme =
  | 'caftan-atelier'
  | 'argan-botanical'
  | 'minimal-tailoring'
  | 'rose-skincare'
  | 'medina-accessories'
  | 'velvet-evening'
  | 'home-ceramics'
  | 'tech-studio'
  | 'vintage-archive'
  | 'silk-scarves';

export interface Shop {
  id: string;
  name: string;
  slug: string;
  headlineFr?: string;
  headlineAr?: string;
  descriptionFr: string;
  descriptionAr: string;
  city: City;
  primaryCategory: Category;
  whatsappNumber: string;
  bannerUrl?: string;
  logoUrl?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  youtubeUrl?: string;
  visual?: ArtworkTheme;
  isVerified: boolean;
  writtenAuthorizationConfirmed: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LiveEvent {
  id: string;
  shopId: string;
  slug: string;
  titleFr: string;
  titleAr: string;
  descriptionFr: string;
  descriptionAr: string;
  category: Category;
  city: City;
  platform: Platform;
  liveUrl: string;
  startsAt: string;
  durationMinutes: number;
  status: LiveStatus;
  interestCount: number;
  imageUrl?: string;
  visual?: ArtworkTheme;
  featured: boolean;
  isVerified?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  liveId: string;
  shopId?: string;
  boutiqueName?: string;
  nameFr: string;
  nameAr: string;
  descriptionFr?: string;
  descriptionAr?: string;
  priceMad?: number;
  imageUrl?: string;
  visual?: ArtworkTheme;
  displayOrder: number;
}

export interface LiveFilters {
  query?: string;
  statusTab?: StatusTab;
  category?: Category | 'all';
  city?: City | 'all';
  platform?: Platform | 'all';
  dateFilter?: DateFilter;
  includeInactiveShops?: boolean;
  includeUnverified?: boolean;
}

export interface DashboardStats {
  activeShopsCount: number;
  livesTodayCount: number;
  upcomingLivesCount: number;
  cancelledLivesCount: number;
  pendingLivesCount: number;
}

export interface LiveProposalInput {
  boutiqueName: string;
  city: City;
  category: Category;
  platform: Platform;
  liveUrl: string;
  imageUrl?: string;
  whatsappNumber: string;
  startsAt: string;
  titleFr: string;
  cndpConfirmed: boolean;
}

export interface PendingLiveItem {
  id: string;
  source: 'supabase' | 'local';
  boutiqueName: string;
  city: string;
  category: string;
  platform: Platform;
  liveUrl: string;
  imageUrl?: string;
  whatsappNumber: string;
  startsAt: string;
  titleFr: string;
  titleAr?: string;
  clicksCount: number;
  createdAt: string;
}

export interface SupabaseLiveRow {
  id: string;
  shop_id?: string | null;
  boutique_name: string | null;
  city: string | null;
  category: string | null;
  title_fr: string | null;
  title_ar: string | null;
  platform: string | null;
  live_url: string | null;
  image_url?: string | null;
  whatsapp_number: string | null;
  start_time: string | null;
  is_live: boolean | null;
  is_verified: boolean | null;
  clicks_count: number | null;
  created_at?: string | null;
}

export interface SupabaseShopRow {
  id: string;
  name: string;
  slug: string;
  headline_fr?: string | null;
  headline_ar?: string | null;
  description_fr?: string | null;
  description_ar?: string | null;
  city?: string | null;
  primary_category?: string | null;
  whatsapp_number?: string | null;
  banner_url?: string | null;
  logo_url?: string | null;
  tiktok_url?: string | null;
  instagram_url?: string | null;
  facebook_url?: string | null;
  youtube_url?: string | null;
  is_verified?: boolean | null;
  is_active?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface SupabaseProductRow {
  id: string;
  boutique_name?: string | null;
  shop_slug?: string | null;
  live_id?: string | null;
  name_fr: string;
  name_ar?: string | null;
  description_fr?: string | null;
  description_ar?: string | null;
  price_mad?: number | null;
  image_url?: string | null;
  display_order?: number | null;
  created_at?: string | null;
}

export type ShopInput = Omit<Shop, 'id' | 'slug' | 'createdAt' | 'updatedAt'> & {
  slug?: string;
};

export type LiveEventInput = Omit<LiveEvent, 'id' | 'slug' | 'createdAt' | 'updatedAt'> & {
  slug?: string;
};

export type ProductInput = Omit<Product, 'id'> & {
  id?: string;
};
