export type DealStatus = 'active' | 'closed' | 'sold_out';
export type AdminDealStatus = DealStatus | 'planned';

export type PriceMove = 'drop' | 'rise' | 'hold';

export interface DealProduct {
  title: string;
  image_url: string;
  media_urls?: string[];
  video_url?: string | null;
  vendor_alias: string;
  whatsapp_target: string;
}

export interface PriceHistoryPoint {
  epoch: number;
  price: number;
  at?: string;
  move?: PriceMove;
}

export interface DealPricing {
  currency: 'MAD';
  start_price: number;
  floor_price: number;
  current_price: number;
  previous_price?: number;
  step_down_max: number;
  step_up_max: number;
  last_move: PriceMove;
  updated_at: string;
  history?: PriceHistoryPoint[];
}

export interface DealInventory {
  initial_stock: number;
  remaining_stock: number;
  anonymous_clicks_1h: number;
  anonymous_clicks_total: number;
}

export interface DealAntiCheat {
  price_epoch: number;
  lock_token: string;
  valid_for_seconds: number;
  whatsapp_template: string;
}

export interface DealData {
  deal_id: string;
  date: string;
  status: DealStatus;
  expires_at: string;
  product: DealProduct;
  pricing: DealPricing;
  inventory: DealInventory;
  anti_cheat: DealAntiCheat;
}

export interface DealRow {
  id: string;
  deal_id: string;
  date: string;
  status: AdminDealStatus;
  expires_at: string;
  title: string;
  vendor_alias: string;
  image_url: string;
  media_urls?: string[] | null;
  video_url?: string | null;
  whatsapp_target: string;
  start_price: number;
  floor_price: number;
  current_price: number;
  step_down_max: number;
  step_up_max: number;
  last_move: PriceMove;
  initial_stock: number;
  remaining_stock: number;
  price_epoch: number;
  lock_token: string;
  updated_at: string;
}

export function isValidDealData(value: unknown): value is DealData {
  if (!value || typeof value !== 'object') return false;
  const d = value as Record<string, unknown>;
  const hasCore =
    typeof d.deal_id === 'string' &&
    typeof d.date === 'string' &&
    (d.status === 'active' || d.status === 'closed' || d.status === 'sold_out') &&
    typeof d.expires_at === 'string';
  if (!hasCore) return false;

  const product = d.product as Record<string, unknown> | undefined;
  const pricing = d.pricing as Record<string, unknown> | undefined;
  const inventory = d.inventory as Record<string, unknown> | undefined;
  const antiCheat = d.anti_cheat as Record<string, unknown> | undefined;

  return (
    !!product &&
    typeof product.title === 'string' &&
    typeof product.image_url === 'string' &&
    typeof product.vendor_alias === 'string' &&
    typeof product.whatsapp_target === 'string' &&
    !!pricing &&
    typeof pricing.start_price === 'number' &&
    typeof pricing.floor_price === 'number' &&
    typeof pricing.current_price === 'number' &&
    typeof pricing.step_down_max === 'number' &&
    typeof pricing.step_up_max === 'number' &&
    (pricing.last_move === 'drop' || pricing.last_move === 'rise' || pricing.last_move === 'hold') &&
    typeof pricing.updated_at === 'string' &&
    !!inventory &&
    typeof inventory.initial_stock === 'number' &&
    typeof inventory.remaining_stock === 'number' &&
    typeof inventory.anonymous_clicks_1h === 'number' &&
    typeof inventory.anonymous_clicks_total === 'number' &&
    !!antiCheat &&
    typeof antiCheat.price_epoch === 'number' &&
    typeof antiCheat.lock_token === 'string' &&
    typeof antiCheat.valid_for_seconds === 'number' &&
    typeof antiCheat.whatsapp_template === 'string'
  );
}
