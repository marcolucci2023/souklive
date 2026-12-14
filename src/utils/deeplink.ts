import type { Platform } from '../types';

export function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/**
 * Builds a mobile app URI scheme for TikTok, Instagram, Facebook, or YouTube
 * while retaining the HTTPS web URL as fallback.
 */
export function buildDeepLinkUri(platform: Platform, webUrl: string): string {
  try {
    const parsed = new URL(webUrl);
    const segments = parsed.pathname.split('/').filter(Boolean);

    if (platform === 'tiktok') {
      const handleSegment = segments.find((s) => s.startsWith('@'));
      if (handleSegment) {
        return `snssdk1233://user/profile/${handleSegment.slice(1)}`;
      }
      return `tiktok://`;
    }

    if (platform === 'instagram') {
      const username = segments[0];
      if (username && !['p', 'reel', 'stories', 'explore'].includes(username)) {
        return `instagram://user?username=${encodeURIComponent(username)}`;
      }
      return `instagram://`;
    }

    if (platform === 'facebook') {
      return `fb://facewebmodal/f?href=${encodeURIComponent(webUrl)}`;
    }

    if (platform === 'youtube') {
      const videoId = parsed.searchParams.get('v');
      if (videoId) {
        return `vnd.youtube://watch?v=${encodeURIComponent(videoId)}`;
      }
      const handle = segments[0];
      if (handle) {
        return `vnd.youtube://www.youtube.com/${encodeURIComponent(handle)}`;
      }
      return `vnd.youtube://`;
    }
  } catch {
    return webUrl;
  }

  return webUrl;
}

/**
 * Triggers native mobile app URI scheme first on touch devices, falling back
 * to the web URL if the app did not capture focus. Desktop browsers follow
 * the standard anchor href directly.
 */
export function triggerPlatformDeepLink(
  event: React.MouseEvent<HTMLAnchorElement>,
  platform: Platform,
  webUrl: string,
  onNavigate?: () => void
): void {
  onNavigate?.();

  if (!isMobileDevice()) {
    return;
  }

  event.preventDefault();
  const deepLinkUri = buildDeepLinkUri(platform, webUrl);
  const startedAt = Date.now();

  const fallbackTimer = window.setTimeout(() => {
    const elapsed = Date.now() - startedAt;
    if (document.visibilityState === 'visible' && elapsed < 1800) {
      const anchor = document.createElement('a');
      anchor.href = webUrl;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    }
  }, 900);

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      window.clearTimeout(fallbackTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
  };

  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.location.href = deepLinkUri;
}
