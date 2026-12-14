export type Language = 'fr' | 'ar';

export type Platform = 'tiktok' | 'instagram' | 'facebook' | 'youtube';

export type LiveStatus = 'live' | 'scheduled' | 'ended' | 'cancelled';

export type StatusTab = 'all' | 'live' | 'scheduled' | 'ended';

export type Category =
  | 'Mode & Caftans'
  | 'Beauté & Cosmétiques'
  | 'Maison & Déco'
  | 'Électronique'
  | 'Fripe/Vintage';

export type City =
  | 'Casablanca'
  | 'Rabat'
  | 'Marrakech'
  | 'Fès'
  | 'Tanger'
  | 'Agadir'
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
  descriptionFr: string;
  descriptionAr: string;
  city: City;
  primaryCategory: Category;
  whatsappNumber: string;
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
  visual?: ArtworkTheme;
  featured: boolean;
  isVerified?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  liveId: string;
  nameFr: string;
  nameAr: string;
  descriptionFr?: string;
  descriptionAr?: string;
  priceMad?: number;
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
  whatsappNumber: string;
  startsAt: string;
  titleFr: string;
  titleAr?: string;
  clicksCount: number;
  createdAt: string;
}

export interface SupabaseLiveRow {
  id: string;
  boutique_name: string | null;
  city: string | null;
  category: string | null;
  title_fr: string | null;
  title_ar: string | null;
  platform: string | null;
  live_url: string | null;
  whatsapp_number: string | null;
  start_time: string | null;
  is_live: boolean | null;
  is_verified: boolean | null;
  clicks_count: number | null;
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
