import { Camera, PlaySquare, Tv, Video } from 'lucide-react';
import type { Platform } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface PlatformIconProps {
  platform: Platform;
  showLabel?: boolean;
}

export function PlatformIcon({ platform, showLabel = true }: PlatformIconProps) {
  const { t } = useLanguage();

  const Icon =
    platform === 'instagram'
      ? Camera
      : platform === 'tiktok'
        ? Video
        : platform === 'youtube'
          ? PlaySquare
          : Tv;

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted whitespace-nowrap shrink-0">
      <Icon className="w-3.5 h-3.5 text-ink shrink-0" aria-hidden="true" />
      {showLabel && <span>{t.platforms[platform]}</span>}
    </span>
  );
}
