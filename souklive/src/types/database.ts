export type UserRole = 'buyer' | 'seller' | 'admin';

export type LiveStatus = 'draft' | 'scheduled' | 'live' | 'ended';

export type LivePlatform = 'facebook' | 'instagram' | 'tiktok' | 'youtube';

export type ProductStatus = 'available' | 'reserved' | 'sold_out' | 'hidden';

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string | null;
  avatar_url: string | null;
  city: string | null;
  whatsapp_phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface SocialLinks {
  facebook?: string;
  instagram?: string;
  tiktok?: string;
  youtube?: string;
}

export interface Seller {
  id: string;
  user_id: string;
  shop_name: string;
  slug: string;
  description: string | null;
  city: string;
  categories: string[];
  whatsapp_number: string;
  social_links: SocialLinks;
  logo_url: string | null;
  cover_url: string | null;
  verified: boolean;
  verified_at: string | null;
  verified_by: string | null;
  is_suspended: boolean;
  followers_count: number;
  rating_avg: number;
  reviews_count: number;
  created_at: string;
  updated_at: string;
}

export interface Live {
  id: string;
  seller_id: string;
  title: string;
  description: string | null;
  category: string;
  city: string | null;
  status: LiveStatus;
  platform: LivePlatform;
  external_url: string;
  stream_provider: 'external';
  thumbnail_url: string | null;
  scheduled_at: string;
  started_at: string | null;
  ended_at: string | null;
  delivery_cities: string[];
  whatsapp_order_phone: string | null;
  interests_count: number;
  clicks_count: number;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  live_id: string;
  seller_id: string;
  name: string;
  price_mad: number;
  size: string | null;
  quantity: number;
  status: ProductStatus;
  image_url: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}
