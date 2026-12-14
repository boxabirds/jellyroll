/**
 * Chapter 1's timing and the jelly's route, kept apart from the drawing so they can be tested without a browser.
 */
import { courseCenter } from '../../game/terrain.ts';
import { keyframes } from '../timeline.ts';
import { probeAt, type WorldWindow } from '../world-sample.ts';
import type { Shot } from '../chapter.ts';

/** When each part of the chapter happens (seconds into it). */
export const BEAT = { probe: 5, apart: 10, shape: 16, ground: 25, water: 34, props: 43, air: 52, together: 59, window: 66, end: 75 } as const;

/** Keyframes for the jelly's course distance and its offset from the valley's middle. */
export interface Path { s: (readonly [number, number])[]; lateral: (readonly [number, number])[] }

/** How far into the window the jelly starts and ends (metres). */
const PATH_MARGIN = 6;
/** The search across the valley for a wet spot or a mushroom (metres either side, and the step). */
const SEARCH_HALF_WIDTH = 18;
const SEARCH_STEP = 0.5;

/**
 * The jelly's route: down the window, through real water while the water is being asked about and onto a real mushroom while the
 * mushrooms are, so each answer on screen is the interesting one. Found by searching the window, not placed by hand.
 */
export function planPath(window: WorldWindow): Path {
  const first = window.s0 + PATH_MARGIN, last = window.s0 + window.length - PATH_MARGIN;
  const middleOf = (from: number, to: number) => (from + to) / 2;
  const waterTime = middleOf(BEAT.water, BEAT.props), propsTime = middleOf(BEAT.props, BEAT.air);
  // Where along the window those moments fall if the jelly kept a steady pace.
  const pace = (last - first) / BEAT.end;
  let wet: [number, number] | null = null;
  for (let ds = 0; ds < window.length && !wet; ds += SEARCH_STEP) {
    for (const sign of [1, -1]) {
      const s = first + waterTime * pace + sign * ds;
      if (s < first || s > last) continue;
      for (let u = 0; u <= SEARCH_HALF_WIDTH && !wet; u += SEARCH_STEP) for (const side of [u, -u]) if (!wet && probeAt(window, s, side).wet) wet = [s, side];
    }
  }
  const after = wet ? wet[0] : first + waterTime * pace;
  const mushroom = window.mushrooms
    .filter(m => -m.z > after + SEARCH_STEP && -m.z <= last && Math.abs(m.x - courseCenter(-m.z)) <= SEARCH_HALF_WIDTH)
    .sort((a, b) => Math.abs(-a.z - (first + propsTime * pace)) - Math.abs(-b.z - (first + propsTime * pace)))[0];
  // The jelly arrives a moment after each question is put, and stays until the next, so the answer holds still long enough to read.
  const ARRIVE = 2, LEAVE = 0.5;
  const s: [number, number][] = [[0, first]], lateral: [number, number][] = [[0, 0], [BEAT.shape, 0]];
  if (wet) { s.push([BEAT.water + ARRIVE, wet[0]], [BEAT.props - LEAVE, wet[0]]); lateral.push([BEAT.water + ARRIVE, wet[1]], [BEAT.props - LEAVE, wet[1]]); }
  if (mushroom) {
    const ms = -mushroom.z, mu = mushroom.x - courseCenter(ms);
    s.push([BEAT.props + ARRIVE, ms], [BEAT.air - LEAVE, ms]); lateral.push([BEAT.props + ARRIVE, mu], [BEAT.air - LEAVE, mu]);
  }
  s.push([BEAT.end, last]); lateral.push([BEAT.together, 0]);
  return { s, lateral };
}


export interface WorldPose {
  spread: number;
  shot: Shot;
  probe: { s: number; lateral: number } | null;
  probeShown: number;
}

/** What the picture does at time `t` seconds into the chapter. */
export function poseAt(t: number, path: Path): WorldPose {
  return {
    spread: keyframes(t, [[0, 0], [BEAT.apart, 0], [BEAT.shape, 1], [BEAT.together, 1], [BEAT.window, 0], [BEAT.end, 0]]),
    shot: {
      azimuth: keyframes(t, [[0, -34], [BEAT.shape, -22], [BEAT.props, 14], [BEAT.together, -8], [BEAT.end, -34]]),
      elevation: keyframes(t, [[0, 30], [BEAT.apart, 30], [BEAT.shape, 13], [BEAT.together, 13], [BEAT.window, 30], [BEAT.end, 30]]),
      distance: keyframes(t, [[0, 100], [BEAT.apart, 100], [BEAT.shape, 175], [BEAT.together, 175], [BEAT.window, 100], [BEAT.end, 100]]),
      target: [0, 0, 0],
    },
    probe: { s: keyframes(t, path.s), lateral: keyframes(t, path.lateral) },
    probeShown: keyframes(t, [[0, 0], [BEAT.probe, 0], [BEAT.probe + 1, 1], [BEAT.together, 1], [BEAT.together + 2, 0]]),
  };
}

