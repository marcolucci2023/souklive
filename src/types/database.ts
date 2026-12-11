export type UserRole = 'buyer' | 'seller' | 'admin';

export type LiveStatus = 'draft' | 'scheduled' | 'live' | 'ended';

export type LivePlatform = 'facebook' | 'instagram' | 'tiktok' | 'youtube';

export type ProductStatus = 'available' | 'reserved' | 'sold_out' | 'hidden';

export type ReportTargetType = 'seller' | 'live' | 'product' | 'review';
export type ReportReason =
  | 'scam'
  | 'fake_products'
  | 'broken_link'
  | 'inappropriate'
  | 'wrong_info'
  | 'other';
export type ReportStatus = 'pending' | 'reviewed' | 'resolved' | 'dismissed';

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string | null;
  avatar_url: string | null;
  city: string | null;
  whatsapp_phone: string | null;
  is_blocked: boolean;
  blocked_at: string | null;
  blocked_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicProfile {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  city: string | null;
  created_at: string;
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
  whatsapp_clicks_count: number;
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
  whatsapp_clicks_count: number;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
}

export interface LiveWithSeller extends Live {
  seller?: Pick<Seller, 'id' | 'shop_name' | 'slug' | 'city' | 'logo_url' | 'whatsapp_number' | 'verified'> | null;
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

export interface Review {
  id: string;
  buyer_id: string;
  seller_id: string;
  live_id: string | null;
  rating: number;
  comment: string | null;
  ordered_confirmed: boolean;
  seller_reply: string | null;
  seller_replied_at: string | null;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReviewWithAuthor extends Review {
  author?: PublicProfile | null;
}

export interface Reminder {
  id: string;
  buyer_id: string;
  live_id: string;
  remind_before_minutes: 5 | 15 | 30 | 60;
  channel: 'in_app' | 'web_push' | 'email';
  sent_at: string | null;
  created_at: string;
}

export interface Report {
  id: string;
  reporter_id: string;
  target_type: ReportTargetType;
  target_id: string;
  reason: ReportReason;
  details: string | null;
  status: ReportStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}
