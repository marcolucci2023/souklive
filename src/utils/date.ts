import { APP_CONFIG } from '../config';
import type { DateFilter, Language } from '../types';

function getLocale(lang: Language): string {
  return lang === 'ar' ? 'ar-MA-u-nu-latn' : 'fr-FR';
}

export function getCasablancaDateKey(dateInput: Date | string): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_CONFIG.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function isTodayInCasablanca(iso: string): boolean {
  const todayKey = getCasablancaDateKey(new Date());
  return getCasablancaDateKey(iso) === todayKey;
}

export function isTomorrowInCasablanca(iso: string): boolean {
  const todayKey = getCasablancaDateKey(new Date());
  const tomorrowKey = addDaysToDateKey(todayKey, 1);
  return getCasablancaDateKey(iso) === tomorrowKey;
}

export function isThisWeekInCasablanca(iso: string): boolean {
  const todayKey = getCasablancaDateKey(new Date());
  const endKey = addDaysToDateKey(todayKey, 6);
  const targetKey = getCasablancaDateKey(iso);
  return targetKey >= todayKey && targetKey <= endKey;
}

export function isLiveInDateFilter(iso: string, filter: DateFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'today') return isTodayInCasablanca(iso);
  if (filter === 'tomorrow') return isTomorrowInCasablanca(iso);
  if (filter === 'week') return isThisWeekInCasablanca(iso);
  return true;
}

export function formatCasablancaDate(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(getLocale(lang), {
    timeZone: APP_CONFIG.timezone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date);
}

export function formatCasablancaFullDate(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(getLocale(lang), {
    timeZone: APP_CONFIG.timezone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatCasablancaTime(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(getLocale(lang), {
    timeZone: APP_CONFIG.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatCasablancaDateTime(iso: string, lang: Language): string {
  const dateStr = formatCasablancaDate(iso, lang);
  const timeStr = formatCasablancaTime(iso, lang);
  if (!dateStr || !timeStr) return '';
  return `${dateStr} · ${timeStr}`;
}

export function formatPriceMad(price: number, lang: Language): string {
  const formatted = new Intl.NumberFormat(getLocale(lang), {
    maximumFractionDigits: 0,
  }).format(price);
  return lang === 'ar' ? `${formatted} د.م.` : `${formatted} MAD`;
}

/**
 * Converts an ISO timestamp into a `YYYY-MM-DDTHH:mm` string in Africa/Casablanca
 * for HTML datetime-local inputs.
 */
export function toCasablancaDateTimeInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_CONFIG.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  let h = parts.find((p) => p.type === 'hour')?.value ?? '00';
  if (h === '24') h = '00';
  const min = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${y}-${m}-${d}T${h}:${min}`;
}

/**
 * Converts a `YYYY-MM-DDTHH:mm` wall-clock string interpreted in Africa/Casablanca
 * back into a UTC ISO string.
 */
export function fromCasablancaDateTimeInput(value: string): string {
  if (!value || !value.includes('T')) {
    return new Date().toISOString();
  }
  const [datePart, timePart] = value.split('T');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);

  const baseUtc = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0));
  const casaDate = new Date(baseUtc.toLocaleString('en-US', { timeZone: APP_CONFIG.timezone }));
  const utcDate = new Date(baseUtc.toLocaleString('en-US', { timeZone: 'UTC' }));
  const diffMs = utcDate.getTime() - casaDate.getTime();
  return new Date(baseUtc.getTime() + diffMs).toISOString();
}
