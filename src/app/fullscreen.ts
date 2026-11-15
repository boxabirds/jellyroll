/**
 * Full screen on a phone. Android browsers allow it from a tap; iPhone browsers do not allow it for a page at all, so there the only way
 * to lose the toolbars is to add the game to the home screen (the manifest and the iOS tags in index.html make it open with none).
 */
const root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
const doc = document as Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => Promise<void> };

/** True when the page can be made full screen from a tap. */
export function canFullscreen(): boolean {
  return document.fullscreenEnabled === true || typeof root.webkitRequestFullscreen === 'function';
}

export function isFullscreen(): boolean {
  return Boolean(document.fullscreenElement ?? doc.webkitFullscreenElement) || isInstalled();
}

/** Opened from the home screen: no browser toolbars to hide. */
export function isInstalled(): boolean {
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standalone || matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches;
}

/** An iPhone or iPad browser (an iPad can say it is a Mac, but a Mac has no touch points). */
export function isIOS(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** Must be called from a tap. Never throws: a refusal just leaves the toolbars where they were. */
export async function enterFullscreen(): Promise<void> {
  if (isFullscreen()) return;
  try {
    if (document.fullscreenEnabled) await root.requestFullscreen({ navigationUI: 'hide' });
    else await root.webkitRequestFullscreen?.();
  } catch { /* refused */ }
}

export async function exitFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await doc.webkitExitFullscreen?.();
  } catch { /* nothing to leave */ }
}

export function toggleFullscreen(): Promise<void> {
  return document.fullscreenElement ?? doc.webkitFullscreenElement ? exitFullscreen() : enterFullscreen();
}
