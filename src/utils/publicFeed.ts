import type { DataService } from '../services/DataService';
import { fetchVerifiedSupabaseLives, isSupabaseConfigured } from '../lib/supabase';
import type { LiveEvent, LiveFilters, Shop } from '../types';
import { isLiveInDateFilter } from './date';

export function filterVerifiedLives(
  lives: LiveEvent[],
  shopsMap: Map<string, Shop>,
  filters?: LiveFilters
): LiveEvent[] {
  let result = lives.filter((live) => {
    if (live.isVerified === false) return false;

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
      const shopName = shopsMap.get(live.shopId)?.name.toLowerCase() ?? '';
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

  result = [...result].sort((a, b) => {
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

export async function loadVerifiedPublicFeed(
  service: DataService,
  filters?: LiveFilters
): Promise<{
  allVerifiedLives: LiveEvent[];
  filteredLives: LiveEvent[];
  shopsMap: Map<string, Shop>;
}> {
  if (isSupabaseConfigured) {
    const supabaseFeed = await fetchVerifiedSupabaseLives();
    const shopsMap = new Map<string, Shop>();
    for (const s of supabaseFeed.shops) shopsMap.set(s.id, s);

    const allVerifiedLives = supabaseFeed.lives.filter(
      (l) => l.isVerified === true && l.status !== 'cancelled'
    );
    const filteredLives = filterVerifiedLives(allVerifiedLives, shopsMap, filters);
    return { allVerifiedLives, filteredLives, shopsMap };
  }

  const [localLives, localShops] = await Promise.all([
    service.getLives({}),
    service.getShops(),
  ]);

  const shopsMap = new Map<string, Shop>();
  for (const s of localShops) shopsMap.set(s.id, s);

  const allVerifiedLives = localLives.filter(
    (l) => l.isVerified !== false && l.status !== 'cancelled'
  );
  const filteredLives = filterVerifiedLives(allVerifiedLives, shopsMap, filters);

  return { allVerifiedLives, filteredLives, shopsMap };
}
