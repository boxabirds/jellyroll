/**
 * The film: the chapters in order, laid end to end, with their stories and cards moved onto one timeline. Every claim on a card is about
 * code in this repository; its `source` line says where, so a reader can check it.
 */
import type { Card } from './cards.ts';
import type { ChapterDef, ClipShow, Line } from './chapter.ts';
import { layOut, stepBetween, totalDuration } from './timeline.ts';
import { WORLD } from './chapters/world.ts';
import { JELLY } from './chapters/jelly.ts';
import { BIOMES_CHAPTER } from './chapters/biomes.ts';
import { POWERUPS } from './chapters/powerups.ts';
import { SOUND } from './chapters/sound.ts';
import { REFEREE } from './chapters/referee.ts';
import { CREDITS } from './chapters/credits.ts';

export const DEFS: readonly ChapterDef[] = [WORLD, JELLY, BIOMES_CHAPTER, POWERUPS, SOUND, REFEREE, CREDITS];
/** Seconds of real game each chapter opens with, before its own picture starts. */
export const INTROS: readonly number[] = DEFS.map(def => def.intro?.seconds ?? 0);
/** When the first caption of a chapter (or its intro) begins. */
const FIRST_LINE = 0.3;
export const CHAPTERS = layOut(DEFS.map((def, n) => ({ id: def.id, title: def.title, duration: def.duration + INTROS[n] })));
export const DURATION = totalDuration(CHAPTERS);
/** Where chapter n's own time 0 is on the film's timeline. */
const own = (n: number) => CHAPTERS[n].start + INTROS[n];

export const NARRATION: readonly Line[] = DEFS.flatMap((def, n) => [
  ...(def.intro ? [{ from: CHAPTERS[n].start + FIRST_LINE, to: own(n), text: def.intro.text }] : []),
  ...def.narration.map(line => ({ ...line, from: line.from + own(n), to: line.to + own(n) })),
]);
export const CARDS: readonly Card[] = DEFS.flatMap((def, n) => def.cards.map(card => ({ ...card, from: card.from + own(n), to: card.to + own(n) })));
export const CLIP_SHOWS: readonly ClipShow[] = DEFS.flatMap((def, n) => [
  ...(def.intro ? [{ from: CHAPTERS[n].start, to: own(n), layout: def.intro.layout, clips: def.intro.clips }] : []),
  ...(def.clips ?? []).map(show => ({ ...show, from: show.from + own(n), to: show.to + own(n) })),
]);

/** The start of each section (a line of the story), for stepping with the arrow keys. */
export const SECTIONS: readonly number[] = [...new Set(NARRATION.map(line => line.from))].sort((a, b) => a - b);

/** Where the left and right arrows go from time `t` (see stepSection in timeline.ts). */
export const stepSection = (t: number, direction: 1 | -1) => stepBetween(SECTIONS, t, direction, DURATION);
