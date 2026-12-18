import { useEffect, useState } from 'react';
import type { ArtworkTheme, Category } from '../types';

interface ArtworkPreviewProps {
  imageUrl?: string;
  theme?: ArtworkTheme;
  category?: Category;
  title?: string;
  aspect?: 'card' | 'hero' | 'square';
  className?: string;
}

interface PaletteSpec {
  bg: string;
  accent: string;
  secondary: string;
  line: string;
}

const THEME_PALETTES: Record<ArtworkTheme, PaletteSpec> = {
  'caftan-atelier': {
    bg: '#161922',
    accent: '#D4A359',
    secondary: '#EF4444',
    line: '#272C3A',
  },
  'argan-botanical': {
    bg: '#131A19',
    accent: '#25D366',
    secondary: '#D4A359',
    line: '#222F2C',
  },
  'minimal-tailoring': {
    bg: '#15171D',
    accent: '#E2E8F0',
    secondary: '#94A3B8',
    line: '#262A35',
  },
  'rose-skincare': {
    bg: '#1B1519',
    accent: '#F472B6',
    secondary: '#E2E8F0',
    line: '#2D2229',
  },
  'medina-accessories': {
    bg: '#1A1613',
    accent: '#F59E0B',
    secondary: '#E2E8F0',
    line: '#2D2621',
  },
  'velvet-evening': {
    bg: '#14151E',
    accent: '#A78BFA',
    secondary: '#E2E8F0',
    line: '#262839',
  },
  'home-ceramics': {
    bg: '#14191D',
    accent: '#38BDF8',
    secondary: '#D4A359',
    line: '#232C33',
  },
  'tech-studio': {
    bg: '#11161F',
    accent: '#38BDF8',
    secondary: '#25D366',
    line: '#202938',
  },
  'vintage-archive': {
    bg: '#181714',
    accent: '#F59E0B',
    secondary: '#94A3B8',
    line: '#2C2A24',
  },
  'silk-scarves': {
    bg: '#141A1C',
    accent: '#2DD4BF',
    secondary: '#F59E0B',
    line: '#232E32',
  },
};

function defaultThemeForCategory(category: Category): ArtworkTheme {
  switch (category) {
    case 'Beauté & Cosmétiques':
      return 'argan-botanical';
    case 'Parfums & Oud':
      return 'rose-skincare';
    case 'Bijoux & Horlogerie':
      return 'medina-accessories';
    case 'Chaussures & Sacs':
      return 'silk-scarves';
    case 'Maison & Déco':
    case 'Cuisine & Électroménager':
      return 'home-ceramics';
    case 'Électronique':
    case 'Sport & Loisirs':
    case 'Auto & Moto':
      return 'tech-studio';
    case 'Alimentation & Terroir':
      return 'argan-botanical';
    case 'Enfants & Bébé':
    case 'Vêtements':
      return 'minimal-tailoring';
    case 'Fripe/Vintage':
      return 'vintage-archive';
    default:
      return 'caftan-atelier';
  }
}

export function ArtworkPreview({
  imageUrl,
  theme,
  category = 'Mode & Caftans',
  title = '',
  aspect = 'card',
  className = '',
}: ArtworkPreviewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const cleanImageUrl = imageUrl?.trim() || '';
  const hasHttpImage =
    cleanImageUrl.startsWith('https://') ||
    cleanImageUrl.startsWith('http://') ||
    cleanImageUrl.startsWith('data:image/');

  useEffect(() => {
    setImgFailed(false);
  }, [cleanImageUrl]);

  const resolvedTheme: ArtworkTheme = theme ?? defaultThemeForCategory(category);
  const palette = THEME_PALETTES[resolvedTheme] ?? THEME_PALETTES['caftan-atelier'];

  const aspectClass =
    aspect === 'hero'
      ? 'aspect-[16/10]'
      : aspect === 'square'
        ? 'aspect-square'
        : 'aspect-[16/9]';

  if (hasHttpImage && !imgFailed) {
    return (
      <div
        className={`relative overflow-hidden select-none bg-surface-muted ${aspectClass} ${className}`}
      >
        <img
          src={cleanImageUrl}
          alt={title || resolvedTheme}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden select-none ${aspectClass} ${className}`}
      style={{ backgroundColor: palette.bg }}
      role="img"
      aria-label={title || resolvedTheme}
    >
      <svg
        viewBox="0 0 400 225"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full object-cover"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <rect x="16" y="16" width="368" height="193" stroke={palette.line} strokeWidth="1" />

        {/* Architectural frame */}
        <path
          d="M135 209V106C135 70.1015 164.101 41 200 41C235.899 41 265 70.1015 265 106V209"
          stroke={palette.line}
          strokeWidth="1.5"
          fill="rgba(255,255,255,0.02)"
        />

        {(resolvedTheme === 'argan-botanical' || resolvedTheme === 'rose-skincare') && (
          <g>
            <rect
              x="178"
              y="98"
              width="44"
              height="68"
              rx="6"
              stroke={palette.accent}
              strokeWidth="1.5"
              fill="rgba(255,255,255,0.03)"
            />
            <rect x="191" y="80" width="18" height="18" rx="2" fill={palette.accent} fillOpacity="0.85" />
            <rect x="186" y="114" width="28" height="34" rx="2" stroke={palette.line} strokeWidth="1" />
            <circle cx="200" cy="131" r="5" fill={palette.secondary} fillOpacity="0.85" />
          </g>
        )}

        {(resolvedTheme === 'caftan-atelier' ||
          resolvedTheme === 'velvet-evening' ||
          resolvedTheme === 'minimal-tailoring' ||
          resolvedTheme === 'silk-scarves') && (
          <g>
            <path
              d="M170 82L186 74H214L230 82L244 120L226 125L218 104V174H182V104L174 125L156 120L170 82Z"
              stroke={palette.accent}
              strokeWidth="1.5"
              fill="rgba(255,255,255,0.03)"
            />
            <line x1="200" y1="78" x2="200" y2="174" stroke={palette.accent} strokeWidth="1.5" />
            <circle cx="200" cy="96" r="2" fill={palette.secondary} />
            <circle cx="200" cy="108" r="2" fill={palette.secondary} />
            <circle cx="200" cy="120" r="2" fill={palette.secondary} />
          </g>
        )}

        {resolvedTheme === 'tech-studio' && (
          <g>
            <rect
              x="174"
              y="72"
              width="52"
              height="92"
              rx="8"
              stroke={palette.accent}
              strokeWidth="1.75"
              fill="rgba(255,255,255,0.03)"
            />
            <rect x="182" y="84" width="36" height="62" rx="3" stroke={palette.line} strokeWidth="1" />
            <circle cx="200" cy="155" r="3" fill={palette.secondary} />
            <circle cx="242" cy="112" r="14" stroke={palette.secondary} strokeWidth="1.5" />
            <circle cx="242" cy="112" r="5" fill={palette.accent} fillOpacity="0.7" />
          </g>
        )}

        {resolvedTheme === 'home-ceramics' && (
          <g>
            <path
              d="M176 164H224L216 112H184L176 164Z"
              stroke={palette.accent}
              strokeWidth="1.75"
              fill="rgba(255,255,255,0.03)"
            />
            <ellipse cx="200" cy="112" rx="16" ry="4" stroke={palette.secondary} strokeWidth="1.5" />
            <rect
              x="162"
              y="172"
              width="76"
              height="6"
              rx="3"
              fill={palette.line}
            />
          </g>
        )}

        {(resolvedTheme === 'vintage-archive' || resolvedTheme === 'medina-accessories') && (
          <g>
            <rect
              x="166"
              y="84"
              width="68"
              height="82"
              rx="4"
              stroke={palette.accent}
              strokeWidth="1.5"
              fill="rgba(255,255,255,0.03)"
            />
            <path d="M184 84V74C184 68 190 64 200 64C210 64 216 68 216 74V84" stroke={palette.secondary} strokeWidth="1.5" />
            <line x1="166" y1="118" x2="234" y2="118" stroke={palette.line} strokeWidth="1" />
            <circle cx="200" cy="118" r="4" fill={palette.accent} />
          </g>
        )}

        <circle cx="38" cy="38" r="2.5" fill={palette.accent} fillOpacity="0.6" />
        <circle cx="362" cy="187" r="2.5" fill={palette.secondary} fillOpacity="0.6" />
      </svg>
    </div>
  );
}
