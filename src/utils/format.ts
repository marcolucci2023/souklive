export function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function formatMad(amount: number): string {
  const safe = roundCurrency(amount);
  const hasDecimals = Math.abs(safe % 1) > 0.001;
  return new Intl.NumberFormat('fr-MA', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  })
    .format(safe)
    .replace(/\u202f|\u00a0/g, ' ');
}

export function formatTimeOnly(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fr-MA', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatDealDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('fr-MA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsed);
}

export function splitCountdown(remainingMs: number): {
  hours: string;
  minutes: string;
  seconds: string;
} {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
  };
}

export function formatCountdown(remainingMs: number): string {
  const { hours, minutes, seconds } = splitCountdown(remainingMs);
  return `${hours}:${minutes}:${seconds}`;
}

export function formatValidityMinutes(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return `${minutes} min`;
}

export function sanitizeWhatsappTarget(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function buildWhatsappUrl(target: string, template: string): string {
  const phone = sanitizeWhatsappTarget(target);
  return `https://wa.me/${phone}?text=${encodeURIComponent(template)}`;
}
