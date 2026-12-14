/**
 * A window of the game's real world, sampled from the same functions the game plays on (nothing here is drawn by hand): the height of
 * the ground, where the water is and at what level, and the mushrooms and rocks. The page turns it into layers.
 */
import { HAZARD_CELL, MUSHROOM_CELL, ROCK_CELL } from '../game/tuning.ts';
import { createHazardSample, isLiquidKind } from '../game/hazards.ts';
import { createMushroom, mushroomCellIndex, mushroomInCell } from '../game/mushrooms.ts';
import { createRock, rockCellIndex, rockInCell } from '../game/rocks.ts';
import { courseCenter, holeEffectAt, holeLevel, terrainHeight } from '../game/terrain.ts';
import type { Mushroom } from '../game/mushrooms.ts';
import type { Rock } from '../game/rocks.ts';

export interface WorldWindow {
  /** Course distance (metres down the hill) where the window starts, its length, and its half width across the valley. */
  s0: number; length: number; halfWidth: number;
  /** Grid: `columns` × `rows` points, `step` metres apart; point (i, j) is at world x = centre(s) + (i - mid) * step, z = -(s0 + j * step). */
  columns: number; rows: number; step: number;
  /** World x of each point, then its height. Row-major, rows along the course. */
  xs: Float32Array; heights: Float32Array;
  /** 1 where the ground is wet or burning (water or lava) at that point, and the level of the surface there. */
  wet: Uint8Array; waterLevel: Float32Array; liquidKind: Uint8Array;
  mushrooms: Mushroom[]; rocks: Rock[];
}

/** The window of `length` metres from course distance `s0`, `halfWidth` either side of the valley's middle, sampled every `step`. */
export function sampleWorld(s0: number, length: number, halfWidth: number, step: number): WorldWindow {
  const columns = Math.floor((2 * halfWidth) / step) + 1, rows = Math.floor(length / step) + 1;
  const xs = new Float32Array(columns * rows), heights = new Float32Array(columns * rows);
  const wet = new Uint8Array(columns * rows), waterLevel = new Float32Array(columns * rows), liquidKind = new Uint8Array(columns * rows);
  const hazard = createHazardSample();
  const mid = (columns - 1) / 2;
  for (let j = 0; j < rows; j++) {
    const s = s0 + j * step, centre = courseCenter(s);
    for (let i = 0; i < columns; i++) {
      const x = centre + (i - mid) * step, at = j * columns + i;
      xs[at] = x;
      heights[at] = terrainHeight(x, -s);
      if (holeEffectAt(x, -s, hazard) > 0.25 && isLiquidKind(hazard.kind)) { wet[at] = 1; waterLevel[at] = holeLevel(hazard); liquidKind[at] = hazard.kind; }
    }
  }
  const inside = (x: number, z: number) => {
    const s = -z;
    return s >= s0 && s <= s0 + length && Math.abs(x - courseCenter(s)) <= halfWidth;
  };
  const mushrooms: Mushroom[] = [], rocks: Rock[] = [];
  const reach = halfWidth + courseCenterSwing(s0, length);
  const mushroom = createMushroom(), rock = createRock();
  for (let cz = mushroomCellIndex(-(s0 + length)) - 1; cz <= mushroomCellIndex(-s0) + 1; cz++) {
    for (let cx = mushroomCellIndex(-reach) - 1; cx <= mushroomCellIndex(reach) + 1; cx++) {
      if (mushroomInCell(cx, cz, mushroom) && inside(mushroom.x, mushroom.z)) mushrooms.push({ ...mushroom });
    }
  }
  for (let cz = rockCellIndex(-(s0 + length)) - 1; cz <= rockCellIndex(-s0) + 1; cz++) {
    for (let cx = rockCellIndex(-reach) - 1; cx <= rockCellIndex(reach) + 1; cx++) {
      if (rockInCell(cx, cz, rock) && inside(rock.x, rock.z)) rocks.push({ ...rock });
    }
  }
  return { s0, length, halfWidth, columns, rows, step, xs, heights, wet, waterLevel, liquidKind, mushrooms, rocks };
}

/** How far the valley's middle wanders from x = 0 over a stretch (so the cell search covers it). */
function courseCenterSwing(s0: number, length: number): number {
  let widest = 0;
  for (let s = s0; s <= s0 + length; s += HAZARD_CELL) widest = Math.max(widest, Math.abs(courseCenter(s)));
  return widest;
}

export const CELL_SIZES = { hole: HAZARD_CELL, mushroom: MUSHROOM_CELL, rock: ROCK_CELL } as const;

/** What the world answers at one spot: the questions the game asks wherever the jelly is. */
export interface ProbeAnswer {
  x: number; s: number;
  height: number;
  /** Ground steepness (rise over run across the slope's steepest way). */
  slope: number;
  wet: boolean; waterLevel: number;
  /** The nearest mushroom or rock within reach, or null. */
  prop: { kind: 'mushroom' | 'rock'; radius: number; distance: number } | null;
}

/** How near a mushroom or rock must be to count as "here" (metres). */
export const PROBE_REACH = 3;
const SLOPE_STEP = 0.5;

/** Ask the world about the point `lateral` metres from the valley's middle at course distance `s`, using the window's props. */
export function probeAt(window: WorldWindow, s: number, lateral: number): ProbeAnswer {
  const x = courseCenter(s) + lateral, z = -s;
  const height = terrainHeight(x, z);
  const dx = (terrainHeight(x + SLOPE_STEP, z) - terrainHeight(x - SLOPE_STEP, z)) / (2 * SLOPE_STEP);
  const dz = (terrainHeight(x, z + SLOPE_STEP) - terrainHeight(x, z - SLOPE_STEP)) / (2 * SLOPE_STEP);
  const hazard = createHazardSample();
  const wet = holeEffectAt(x, z, hazard) > 0.25 && isLiquidKind(hazard.kind);
  let prop: ProbeAnswer['prop'] = null;
  for (const m of window.mushrooms) {
    const distance = Math.hypot(m.x - x, m.z - z);
    if (distance <= PROBE_REACH && (!prop || distance < prop.distance)) prop = { kind: 'mushroom', radius: m.radius, distance };
  }
  for (const r of window.rocks) {
    const distance = Math.max(0, Math.hypot(r.x - x, r.z - z) - r.radius);
    if (distance <= PROBE_REACH && (!prop || distance < prop.distance)) prop = { kind: 'rock', radius: r.radius, distance };
  }
  return { x, s, height, slope: Math.hypot(dx, dz), wet, waterLevel: wet ? holeLevel(hazard) : NaN, prop };
}
