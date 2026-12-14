/** What a chapter of the film is: its words, and a 3D scene that poses itself for any moment of the chapter. */
import type * as THREE from 'three/webgpu';
import type { Card } from './cards.ts';
import type { View } from './view.ts';

/** One line of the story, shown as a caption. Times are seconds into the chapter. */
export interface Line { from: number; to: number; text: string }

/** Where the camera is: round (degrees), up (degrees), how far (metres), and the point it looks at. */
export interface Shot {
  azimuth: number; elevation: number; distance: number; target: readonly [number, number, number];
  /** How much further back the camera stands on a tall screen (default 1.1: a little, for the narrower view). */
  tallFit?: number;
}

/** A name tag floating at a point in the scene. */
export interface Tag {
  key: string; html: string; at: THREE.Vector3; focus?: boolean; opacity?: number;
  /** Shown only on a wide screen (a tall one has no room for every tag). */
  wideOnly?: boolean;
  /** On a tall screen a tag past the middle goes to the left of its point; false keeps it on the right. */
  flip?: boolean;
}

export interface Frame { shot: Shot; tags: Tag[] }

export interface ChapterScene {
  readonly group: THREE.Group;
  /** Pose everything for `t` seconds into the chapter; `focus` is the layer a card is about, if any. */
  update(t: number, focus: string | null): Frame;
}

/** A clip of the real game (recorded from a demo scene by scripts/hood-clips.py), shown over the 3D picture. */
export interface Clip { id: string; label: string }

/** Clips on screen for a stretch of the chapter: one big ("here it is in the game"), several side by side, or one small in a corner. */
export interface ClipShow {
  from: number; to: number;
  layout: 'full' | 'grid' | 'corner';
  clips: readonly Clip[];
  /** Seconds into each clip at `from` (they play on from there, round again if the stretch is longer). */
  offset?: number;
}

export interface ChapterDef {
  id: string;
  title: string;
  duration: number;
  narration: readonly Line[];
  cards: readonly Card[];
  build(view: View): ChapterScene;
  /** Before the picture: the real game, with a line of the story. The chapter's own times start after it. */
  intro?: { seconds: number; text: string; layout: 'full' | 'grid'; clips: readonly Clip[] };
  /** Clips during the chapter (in the chapter's own times). */
  clips?: readonly ClipShow[];
}

/** Lines laid end to end from `beats` (the time each starts) and the texts; the last runs to `end`. */
export function story(beats: readonly number[], texts: readonly string[], end: number): Line[] {
  return texts.map((text, n) => ({ from: beats[n], to: n + 1 < beats.length ? beats[n + 1] : end, text }));
}

export const smooth = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
