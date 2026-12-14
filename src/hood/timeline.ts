/**
 * Time for the "under the hood" page. The picture is a pure function of one number, the time, so scrubbing, playing and recording a video
 * frame by frame all go through the same path and always show the same thing.
 */
export interface Chapter { id: string; title: string; start: number; duration: number }

/** Clamp a time into the film. */
export function clampTime(t: number, duration: number): number {
  return Math.min(Math.max(Number.isFinite(t) ? t : 0, 0), duration);
}

/** The chapter a time falls in (the last one at the very end). */
export function chapterAt(chapters: readonly Chapter[], t: number): number {
  let found = 0;
  for (let i = 0; i < chapters.length; i++) if (t >= chapters[i].start) found = i;
  return found;
}

/** Chapters laid end to end from 0, given their lengths. */
export function layOut(chapters: readonly Omit<Chapter, 'start'>[]): Chapter[] {
  let start = 0;
  return chapters.map(chapter => { const laid = { ...chapter, start }; start += chapter.duration; return laid; });
}

export function totalDuration(chapters: readonly Chapter[]): number {
  const last = chapters[chapters.length - 1];
  return last ? last.start + last.duration : 0;
}

const smooth = (x: number) => x * x * (3 - 2 * x);

/** A value that moves between keyframes [time, value] with a smooth ease; held before the first and after the last. */
export function keyframes(t: number, frames: readonly (readonly [number, number])[]): number {
  if (frames.length === 0) return 0;
  if (t <= frames[0][0]) return frames[0][1];
  for (let i = 1; i < frames.length; i++) {
    const [t1, v1] = frames[i];
    if (t <= t1) {
      const [t0, v0] = frames[i - 1];
      return t1 === t0 ? v1 : v0 + (v1 - v0) * smooth((t - t0) / (t1 - t0));
    }
  }
  return frames[frames.length - 1][1];
}

/** Plays and pauses, and tells whoever listens when the time changed. */
export class Player {
  private time = 0;
  playing = false;
  onChange: (t: number) => void = () => {};

  readonly duration: number;
  constructor(duration: number) { this.duration = duration; }

  get t(): number { return this.time; }

  seek(t: number) {
    const next = clampTime(t, this.duration);
    if (next === this.time) return;
    this.time = next;
    this.onChange(next);
  }

  toggle() {
    if (!this.playing && this.time >= this.duration) this.time = 0;
    this.playing = !this.playing;
  }

  /** Move on by `dt` seconds of real time while playing; stops at the end. */
  tick(dt: number) {
    if (!this.playing) return;
    const next = this.time + dt;
    if (next >= this.duration) { this.playing = false; this.time = this.duration; } else this.time = next;
    this.onChange(this.time);
  }
}

/** Within this many seconds of a section's start, the left arrow goes to the section before rather than back to this one's start. */
export const SECTION_GRACE = 1;

/** Where the arrows go from time `t`: right to the next section's start; left to the start of this one, or, near its start, the one before. */
export function stepBetween(starts: readonly number[], t: number, direction: 1 | -1, duration: number): number {
  if (direction > 0) return starts.find(start => start > t + 1e-6) ?? duration;
  const before = starts.filter(start => start <= t + 1e-6);
  const current = before[before.length - 1] ?? 0;
  return t - current > SECTION_GRACE ? current : (before[before.length - 2] ?? 0);
}
