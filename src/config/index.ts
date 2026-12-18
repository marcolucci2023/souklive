import type { ArtworkTheme, Category, City, LiveStatus, Platform } from '../types';

export const APP_CONFIG = {
  brandName: 'SOUKLIVE.ma',
  timezone: 'Africa/Casablanca',
  currency: 'MAD',
  whatsappChannelUrl:
    (import.meta.env.VITE_WHATSAPP_CHANNEL_URL as string | undefined)?.trim() ||
    'https://whatsapp.com/channel/0029VaSOUKLIVE',
} as const;

export const CATEGORIES: readonly Category[] = [
  'Mode & Caftans',
  'Vêtements',
  'Beauté & Cosmétiques',
  'Parfums & Oud',
  'Bijoux & Horlogerie',
  'Chaussures & Sacs',
  'Maison & Déco',
  'Cuisine & Électroménager',
  'Électronique',
  'Enfants & Bébé',
  'Alimentation & Terroir',
  'Sport & Loisirs',
  'Auto & Moto',
  'Fripe/Vintage',
  'Autre',
] as const;

export const CITIES: readonly City[] = [
  'Casablanca',
  'Rabat',
  'Marrakech',
  'Fès',
  'Tanger',
  'Agadir',
  'Meknès',
  'Oujda',
  'Kénitra',
  'Tétouan',
  'Salé',
  'Mohammédia',
  'El Jadida',
  'Safi',
  'Béni Mellal',
  'Nador',
  'Essaouira',
  'Ouarzazate',
  'Laâyoune',
  'Dakhla',
  'Autre',
] as const;

export const PLATFORMS: readonly Platform[] = ['tiktok', 'instagram', 'facebook', 'youtube'] as const;

export const LIVE_STATUSES: readonly LiveStatus[] = ['live', 'scheduled', 'ended', 'cancelled'] as const;

export const ARTWORK_THEMES: readonly ArtworkTheme[] = [
  'caftan-atelier',
  'argan-botanical',
  'minimal-tailoring',
  'rose-skincare',
  'medina-accessories',
  'velvet-evening',
  'home-ceramics',
  'tech-studio',
  'vintage-archive',
  'silk-scarves',
] as const;
