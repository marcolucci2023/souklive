import type {
  DashboardStats,
  LiveEvent,
  LiveEventInput,
  LiveFilters,
  LiveProposalInput,
  PendingLiveItem,
  Product,
  ProductInput,
  Shop,
  ShopInput,
} from '../types';

export interface DataService {
  // Shops
  getShops(options?: { includeInactive?: boolean }): Promise<Shop[]>;
  getShopById(id: string): Promise<Shop | null>;
  getShopBySlug(slug: string): Promise<Shop | null>;
  createShop(input: ShopInput): Promise<Shop>;
  updateShop(id: string, input: Partial<ShopInput>): Promise<Shop>;
  deleteShop(id: string): Promise<void>;

  // Lives
  getLives(filters?: LiveFilters): Promise<LiveEvent[]>;
  getLiveById(id: string): Promise<LiveEvent | null>;
  getLiveBySlug(slug: string): Promise<LiveEvent | null>;
  getLivesByShopId(shopId: string): Promise<LiveEvent[]>;
  createLive(input: LiveEventInput): Promise<LiveEvent>;
  updateLive(id: string, input: Partial<LiveEventInput>): Promise<LiveEvent>;
  deleteLive(id: string): Promise<void>;
  incrementInterest(liveId: string): Promise<number>;

  // Merchant proposals & moderation
  submitLiveProposal(input: LiveProposalInput): Promise<LiveEvent>;
  getPendingLiveProposals(): Promise<PendingLiveItem[]>;
  approveLiveProposal(liveId: string): Promise<void>;
  rejectLiveProposal(liveId: string): Promise<void>;

  // Products
  getProductsByLiveId(liveId: string): Promise<Product[]>;
  upsertProduct(input: ProductInput): Promise<Product>;
  replaceProductsForLive(liveId: string, products: ProductInput[]): Promise<Product[]>;
  deleteProduct(id: string): Promise<void>;

  // Admin stats
  getDashboardStats(): Promise<DashboardStats>;
}
