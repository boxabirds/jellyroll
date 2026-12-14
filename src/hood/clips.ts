/**
 * The clips of the real game laid over the picture. A clip follows the film's time exactly: scrubbing seeks it, playing plays it (and
 * pulls it back if it drifts), and a recording waits until every clip on screen has the right frame up.
 */
import type { ClipShow } from './chapter.ts';

/** Where the clips are served from (copied from public/ into the built site). */
const CLIP_FOLDER = './clips/';
/** A clip fades in and out over this long (seconds). */
const FADE = 0.45;
/** While playing, a clip more than this far from the film's time (seconds) is moved back into step. */
const DRIFT = 0.25;
/** Paused, a clip within this of the right time (one frame) is left alone. */
const FRAME = 1 / 60;
const ASPECT = 16 / 9;
/** The big clip's shape on a tall screen (width over height). */
const TALL_CROP = 4 / 5;

interface Box { left: number; top: number; width: number; height: number }

/** Where each panel of a show goes, as boxes in pixels, for a stage of `width` × `height`; `beside` is the left edge free of the cards. */
export function layoutPanels(layout: ClipShow['layout'], count: number, width: number, height: number, beside: number): Box[] {
  const tall = height > width;
  if (layout === 'corner') {
    const w = tall ? width * 0.6 : width * 0.36;
    return [{ left: width - w - (tall ? 12 : 22), top: tall ? height * 0.22 : 70, width: w, height: w / ASPECT }];
  }
  if (layout === 'full') {
    // As big as the screen allows, leaving the title above and the caption below.
    // On a tall screen the clip is cropped taller (its middle, where the jelly is), so it fills the space under the caption.
    const aspect = tall ? TALL_CROP : ASPECT;
    const w = tall ? Math.min(width * 0.96, height * 0.6 * aspect) : Math.min((width - beside) * 0.96, height * 0.74 * aspect);
    const left = tall ? (width - w) / 2 : beside + (width - beside - w) / 2;
    return [{ left, top: tall ? height * 0.24 : height * 0.455 - w / aspect / 2, width: w, height: w / aspect }];
  }
  // A grid: rows of three (two on a tall screen), the last row centred.
  const perRow = tall ? 2 : 3, gap = tall ? 8 : 14;
  const rows = Math.ceil(count / perRow);
  const areaWidth = tall ? width * 0.97 : (width - beside) * 0.97;
  const areaHeight = tall ? height * 0.56 : height * 0.74;
  const w = Math.min((areaWidth - gap * (perRow - 1)) / perRow, ((areaHeight - gap * (rows - 1)) / rows) * ASPECT);
  const h = w / ASPECT;
  const top0 = tall ? height * 0.27 : height * 0.43 - (rows * h + (rows - 1) * gap) / 2;
  const centre = tall ? width / 2 : beside + (width - beside) / 2;
  return Array.from({ length: count }, (_, n) => {
    const row = Math.floor(n / perRow), inRow = Math.min(perRow, count - row * perRow), column = n % perRow;
    return { left: centre - (inRow * w + (inRow - 1) * gap) / 2 + column * (w + gap), top: top0 + row * (h + gap), width: w, height: h };
  });
}

/** How far into its clip a panel is at film time `t` (seconds), going round again past the clip's end. */
export function clipTime(show: ClipShow, t: number, duration: number): number {
  const into = (show.offset ?? 0) + Math.max(0, t - show.from);
  return Number.isFinite(duration) && duration > 0 ? into % duration : into;
}

export class ClipLayer {
  /** Whether the clips are heard (M flips it). A grid of several is always silent: their sounds together are noise. */
  soundOn = true;
  private readonly videos = new Map<string, { panel: HTMLElement; video: HTMLVideoElement }>();
  private readonly root: HTMLElement;

  constructor(root: HTMLElement) { this.root = root; }

  private panel(id: string, label: string) {
    let found = this.videos.get(id);
    if (!found) {
      const panel = document.createElement('figure');
      panel.className = 'clip-panel';
      const video = document.createElement('video');
      video.src = `${CLIP_FOLDER}${id}.mp4`; video.muted = true; video.volume = 1; video.playsInline = true; video.preload = 'auto'; video.loop = true;
      const caption = document.createElement('figcaption');
      panel.append(video, caption);
      this.root.append(panel);
      found = { panel, video };
      this.videos.set(id, found);
    }
    found.panel.querySelector('figcaption')!.textContent = label;
    return found;
  }

  /** Show the clips of these shows at film time `t`; `playing` lets them run by themselves, otherwise each is held on its exact frame. */
  update(shows: readonly ClipShow[], t: number, playing: boolean, width: number, height: number, beside: number) {
    const seen = new Set<string>();
    for (const show of shows) {
      if (t < show.from || t >= show.to) continue;
      const fade = Math.min(1, (t - show.from) / FADE, (show.to - t) / FADE);
      const boxes = layoutPanels(show.layout, show.clips.length, width, height, beside);
      show.clips.forEach((clip, n) => {
        const { panel, video } = this.panel(clip.id, clip.label);
        seen.add(clip.id);
        const box = boxes[n];
        panel.style.cssText = `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;opacity:${fade}`;
        panel.dataset.layout = show.layout;
        const target = clipTime(show, t, video.duration);
        video.muted = !this.soundOn || show.layout === 'grid';
        if (playing) {
          // Sound needs the page to have been clicked or keyed first; without that the clip plays silent rather than not at all.
          if (video.paused) { video.currentTime = target; void video.play().catch(() => { video.muted = true; void video.play().catch(() => {}); }); }
          else if (Math.abs(video.currentTime - target) > DRIFT) video.currentTime = target;
        } else {
          if (!video.paused) video.pause();
          if (Math.abs(video.currentTime - target) > FRAME) video.currentTime = target;
        }
      });
    }
    for (const [id, { panel, video }] of this.videos) if (!seen.has(id)) { panel.style.opacity = '0'; if (!video.paused) video.pause(); }
  }

  /** Resolves once every clip on screen has finished seeking and has a frame to show. */
  async settled(): Promise<void> {
    const showing = [...this.videos.values()].filter(({ panel }) => panel.style.opacity !== '0' && Number(panel.style.opacity) > 0);
    await Promise.all(showing.map(({ video }) => new Promise<void>(resolve => {
      const ready = () => !video.seeking && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
      if (ready()) { resolve(); return; }
      const check = () => { if (ready()) { video.removeEventListener('seeked', check); video.removeEventListener('loadeddata', check); resolve(); } };
      video.addEventListener('seeked', check); video.addEventListener('loadeddata', check);
    })));
  }
}
