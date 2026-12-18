import type {
  ArtworkTheme,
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
import type { DataService } from './DataService';
import { INITIAL_LIVES, INITIAL_PRODUCTS, INITIAL_SHOPS } from '../data/mockData';
import { isLiveInDateFilter, isTodayInCasablanca } from '../utils/date';
import { normalizeBoutiqueKey, slugify } from '../utils/slug';
import { cleanWhatsAppNumber } from '../utils/whatsapp';

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export class MockDataService implements DataService {
  private shops: Shop[] = clone(INITIAL_SHOPS);
  private lives: LiveEvent[] = clone(INITIAL_LIVES);
  private products: Product[] = clone(INITIAL_PRODUCTS);

  private generateUniqueSlug(base: string, existingSlugs: string[]): string {
    const clean = slugify(base) || 'element';
    if (!existingSlugs.includes(clean)) {
      return clean;
    }
    let counter = 2;
    while (existingSlugs.includes(`${clean}-${counter}`)) {
      counter += 1;
    }
    return `${clean}-${counter}`;
  }

  async getShops(options?: { includeInactive?: boolean }): Promise<Shop[]> {
    const includeInactive = options?.includeInactive ?? false;
    const list = includeInactive ? this.shops : this.shops.filter((s) => s.isActive);
    return clone(list).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }

  async getShopById(id: string): Promise<Shop | null> {
    const found = this.shops.find((s) => s.id === id);
    return found ? clone(found) : null;
  }

  async getShopBySlug(slug: string): Promise<Shop | null> {
    const found = this.shops.find((s) => s.slug === slug);
    return found ? clone(found) : null;
  }

  async createShop(input: ShopInput): Promise<Shop> {
    if (input.isActive && !input.writtenAuthorizationConfirmed) {
      throw new Error('AUTHORIZATION_REQUIRED');
    }
    const now = new Date().toISOString();
    const slug = this.generateUniqueSlug(
      input.slug?.trim() || input.name,
      this.shops.map((s) => s.slug)
    );
    const shop: Shop = {
      ...input,
      id: `shop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      slug,
      createdAt: now,
      updatedAt: now,
    };
    this.shops.push(shop);
    return clone(shop);
  }

  async updateShop(id: string, input: Partial<ShopInput>): Promise<Shop> {
    const idx = this.shops.findIndex((s) => s.id === id);
    if (idx === -1) {
      throw new Error('SHOP_NOT_FOUND');
    }
    const current = this.shops[idx];
    const nextIsActive = input.isActive ?? current.isActive;
    const nextAuth = input.writtenAuthorizationConfirmed ?? current.writtenAuthorizationConfirmed;
    if (nextIsActive && !nextAuth) {
      throw new Error('AUTHORIZATION_REQUIRED');
    }
    const updatedSlug = input.slug?.trim()
      ? this.generateUniqueSlug(
          input.slug,
          this.shops.filter((s) => s.id !== id).map((s) => s.slug)
        )
      : current.slug;

    const updated: Shop = {
      ...current,
      ...input,
      slug: updatedSlug,
      updatedAt: new Date().toISOString(),
    };
    this.shops[idx] = updated;
    return clone(updated);
  }

  async deleteShop(id: string): Promise<void> {
    const liveIds = this.lives.filter((l) => l.shopId === id).map((l) => l.id);
    this.products = this.products.filter((p) => !liveIds.includes(p.liveId));
    this.lives = this.lives.filter((l) => l.shopId !== id);
    this.shops = this.shops.filter((s) => s.id !== id);
  }

  async getLives(filters?: LiveFilters): Promise<LiveEvent[]> {
    const includeInactiveShops = filters?.includeInactiveShops ?? false;
    const includeUnverified = filters?.includeUnverified ?? false;
    const activeShopIds = new Set(this.shops.filter((s) => s.isActive).map((s) => s.id));
    const shopNameMap = new Map(this.shops.map((s) => [s.id, s.name.toLowerCase()]));

    let result = this.lives.filter((live) => {
      if (!includeUnverified && live.isVerified === false) {
        return false;
      }
      if (!includeInactiveShops && !activeShopIds.has(live.shopId)) {
        return false;
      }
      if (filters?.statusTab && filters.statusTab !== 'all') {
        if (filters.statusTab === 'live' && live.status !== 'live') return false;
        if (filters.statusTab === 'scheduled' && live.status !== 'scheduled') return false;
        if (filters.statusTab === 'ended' && live.status !== 'ended') return false;
      }
      if (filters?.category && filters.category !== 'all' && live.category !== filters.category) {
        return false;
      }
      if (filters?.city && filters.city !== 'all' && live.city !== filters.city) {
        return false;
      }
      if (filters?.platform && filters.platform !== 'all' && live.platform !== filters.platform) {
        return false;
      }
      if (filters?.dateFilter && filters.dateFilter !== 'all') {
        if (!isLiveInDateFilter(live.startsAt, filters.dateFilter)) {
          return false;
        }
      }
      if (filters?.query && filters.query.trim().length > 0) {
        const q = filters.query.trim().toLowerCase();
        const shopName = shopNameMap.get(live.shopId) ?? '';
        const matchesTitle =
          live.titleFr.toLowerCase().includes(q) ||
          live.titleAr.toLowerCase().includes(q) ||
          live.descriptionFr.toLowerCase().includes(q);
        const matchesShop = shopName.includes(q);
        if (!matchesTitle && !matchesShop) {
          return false;
        }
      }
      return true;
    });

    const statusPriority: Record<LiveEvent['status'], number> = {
      live: 0,
      scheduled: 1,
      ended: 2,
      cancelled: 3,
    };

    result = clone(result).sort((a, b) => {
      const pA = statusPriority[a.status];
      const pB = statusPriority[b.status];
      if (pA !== pB) return pA - pB;

      const timeA = new Date(a.startsAt).getTime();
      const timeB = new Date(b.startsAt).getTime();
      if (a.status === 'ended' && b.status === 'ended') {
        return timeB - timeA;
      }
      return timeA - timeB;
    });

    return result;
  }

  async getLiveById(id: string): Promise<LiveEvent | null> {
    const found = this.lives.find((l) => l.id === id);
    return found ? clone(found) : null;
  }

  async getLiveBySlug(slug: string): Promise<LiveEvent | null> {
    const found = this.lives.find((l) => l.slug === slug);
    return found ? clone(found) : null;
  }

  async getLivesByShopId(shopId: string): Promise<LiveEvent[]> {
    const list = this.lives.filter((l) => l.shopId === shopId);
    return clone(list).sort(
      (a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime()
    );
  }

  async createLive(input: LiveEventInput): Promise<LiveEvent> {
    const now = new Date().toISOString();
    const slug = this.generateUniqueSlug(
      input.slug?.trim() || input.titleFr,
      this.lives.map((l) => l.slug)
    );
    const live: LiveEvent = {
      ...input,
      id: `live-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      slug,
      createdAt: now,
      updatedAt: now,
    };
    this.lives.push(live);
    return clone(live);
  }

  async updateLive(id: string, input: Partial<LiveEventInput>): Promise<LiveEvent> {
    const idx = this.lives.findIndex((l) => l.id === id);
    if (idx === -1) {
      throw new Error('LIVE_NOT_FOUND');
    }
    const current = this.lives[idx];
    const updatedSlug = input.slug?.trim()
      ? this.generateUniqueSlug(
          input.slug,
          this.lives.filter((l) => l.id !== id).map((l) => l.slug)
        )
      : current.slug;

    const updated: LiveEvent = {
      ...current,
      ...input,
      slug: updatedSlug,
      updatedAt: new Date().toISOString(),
    };
    this.lives[idx] = updated;
    return clone(updated);
  }

  async deleteLive(id: string): Promise<void> {
    this.products = this.products.filter((p) => p.liveId !== id);
    this.lives = this.lives.filter((l) => l.id !== id);
  }

  async incrementInterest(liveId: string): Promise<number> {
    const target = this.lives.find((l) => l.id === liveId);
    if (!target) return 0;
    target.interestCount += 1;
    return target.interestCount;
  }

  async submitLiveProposal(input: LiveProposalInput): Promise<LiveEvent> {
    const now = new Date().toISOString();
    const cleanedName = input.boutiqueName.trim();
    const cleanedKey = normalizeBoutiqueKey(cleanedName);
    const existingShop = this.shops.find(
      (s) => normalizeBoutiqueKey(s.name) === cleanedKey
    );

    const visualMap: Record<LiveProposalInput['category'], ArtworkTheme> = {
      'Mode & Caftans': 'caftan-atelier',
      Vêtements: 'minimal-tailoring',
      'Beauté & Cosmétiques': 'rose-skincare',
      'Parfums & Oud': 'rose-skincare',
      'Bijoux & Horlogerie': 'medina-accessories',
      'Chaussures & Sacs': 'silk-scarves',
      'Maison & Déco': 'home-ceramics',
      'Cuisine & Électroménager': 'home-ceramics',
      Électronique: 'tech-studio',
      'Enfants & Bébé': 'minimal-tailoring',
      'Alimentation & Terroir': 'argan-botanical',
      'Sport & Loisirs': 'tech-studio',
      'Auto & Moto': 'tech-studio',
      'Fripe/Vintage': 'vintage-archive',
      Autre: 'caftan-atelier',
    };
    const visual = visualMap[input.category] ?? 'caftan-atelier';

    let shopId: string;
    if (existingShop) {
      shopId = existingShop.id;
    } else {
      const shopSlug = this.generateUniqueSlug(
        cleanedName,
        this.shops.map((s) => s.slug)
      );
      const newShop: Shop = {
        id: `shop-prop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanedName,
        slug: shopSlug,
        descriptionFr: `${cleanedName} — ${input.category} (${input.city})`,
        descriptionAr: `${cleanedName} — ${input.city}`,
        city: input.city,
        primaryCategory: input.category,
        whatsappNumber: cleanWhatsAppNumber(input.whatsappNumber),
        visual,
        isVerified: false,
        writtenAuthorizationConfirmed: input.cndpConfirmed,
        isActive: false,
        createdAt: now,
        updatedAt: now,
      };
      this.shops.push(newShop);
      shopId = newShop.id;
    }

    const liveSlug = this.generateUniqueSlug(
      input.titleFr,
      this.lives.map((l) => l.slug)
    );
    const live: LiveEvent = {
      id: `live-prop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      shopId,
      slug: liveSlug,
      titleFr: input.titleFr.trim(),
      titleAr: input.titleFr.trim(),
      descriptionFr: '',
      descriptionAr: '',
      category: input.category,
      city: input.city,
      platform: input.platform,
      liveUrl: input.liveUrl.trim(),
      imageUrl: input.imageUrl?.trim() || undefined,
      startsAt: input.startsAt,
      durationMinutes: 60,
      status: 'scheduled',
      interestCount: 0,
      visual,
      featured: false,
      isVerified: false,
      createdAt: now,
      updatedAt: now,
    };

    this.lives.push(live);
    return clone(live);
  }

  async getPendingLiveProposals(): Promise<PendingLiveItem[]> {
    const shopMap = new Map(this.shops.map((s) => [s.id, s]));
    return this.lives
      .filter((live) => live.isVerified === false)
      .map((live) => {
        const shop = shopMap.get(live.shopId);
        return {
          id: live.id,
          source: 'local' as const,
          boutiqueName: shop?.name ?? 'Boutique',
          city: live.city,
          category: live.category,
          platform: live.platform,
          liveUrl: live.liveUrl,
          imageUrl: live.imageUrl,
          whatsappNumber: shop?.whatsappNumber ?? '',
          startsAt: live.startsAt,
          titleFr: live.titleFr,
          titleAr: live.titleAr,
          clicksCount: live.interestCount,
          createdAt: live.createdAt,
        };
      })
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  async approveLiveProposal(liveId: string): Promise<void> {
    const live = this.lives.find((l) => l.id === liveId);
    if (!live) return;
    live.isVerified = true;
    live.updatedAt = new Date().toISOString();

    const shop = this.shops.find((s) => s.id === live.shopId);
    if (shop) {
      shop.writtenAuthorizationConfirmed = true;
      shop.isActive = true;
      shop.isVerified = true;
      shop.updatedAt = new Date().toISOString();
    }
  }

  async rejectLiveProposal(liveId: string): Promise<void> {
    await this.deleteLive(liveId);
  }

  async getProductsByLiveId(liveId: string): Promise<Product[]> {
    const list = this.products
      .filter((p) => p.liveId === liveId)
      .sort((a, b) => a.displayOrder - b.displayOrder);
    return clone(list);
  }

  async upsertProduct(input: ProductInput): Promise<Product> {
    if (input.id) {
      const idx = this.products.findIndex((p) => p.id === input.id);
      if (idx !== -1) {
        const updated: Product = { ...this.products[idx], ...input, id: input.id };
        this.products[idx] = updated;
        return clone(updated);
      }
    }
    const product: Product = {
      ...input,
      id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    this.products.push(product);
    return clone(product);
  }

  async replaceProductsForLive(liveId: string, items: ProductInput[]): Promise<Product[]> {
    this.products = this.products.filter((p) => p.liveId !== liveId);
    const created: Product[] = items.map((item, idx) => ({
      id: item.id || `prod-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      liveId,
      nameFr: item.nameFr,
      nameAr: item.nameAr,
      descriptionFr: item.descriptionFr,
      descriptionAr: item.descriptionAr,
      priceMad: item.priceMad,
      visual: item.visual,
      displayOrder: item.displayOrder ?? idx + 1,
    }));
    this.products.push(...created);
    return clone(created);
  }

  async deleteProduct(id: string): Promise<void> {
    this.products = this.products.filter((p) => p.id !== id);
  }

  async getDashboardStats(): Promise<DashboardStats> {
    const activeShopsCount = this.shops.filter((s) => s.isActive).length;
    const verifiedLives = this.lives.filter((l) => l.isVerified !== false);
    const livesTodayCount = verifiedLives.filter(
      (l) => l.status !== 'cancelled' && isTodayInCasablanca(l.startsAt)
    ).length;
    const upcomingLivesCount = verifiedLives.filter((l) => l.status === 'scheduled').length;
    const cancelledLivesCount = verifiedLives.filter((l) => l.status === 'cancelled').length;
    const pendingLivesCount = this.lives.filter((l) => l.isVerified === false).length;

    return {
      activeShopsCount,
      livesTodayCount,
      upcomingLivesCount,
      cancelledLivesCount,
      pendingLivesCount,
    };
  }
}
