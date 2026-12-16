export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function stableShortHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function shopSlugFromName(name: string, fallbackSuffix?: string): string {
  const clean = name.trim();
  const latin = slugify(clean);
  if (latin) return latin;
  if (fallbackSuffix) {
    const cleanSuffix = slugify(fallbackSuffix);
    if (cleanSuffix) return `boutique-${cleanSuffix}`;
  }
  return `boutique-${stableShortHash(clean.toLowerCase() || 'souklive')}`;
}
