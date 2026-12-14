import assert from 'node:assert/strict';
import test from 'node:test';
import { activeCards, CardVisibility } from '../src/hood/cards.ts';
import { Player, chapterAt, clampTime, keyframes, layOut, stepBetween, totalDuration } from '../src/hood/timeline.ts';
import { CELL_SIZES, sampleWorld } from '../src/hood/world-sample.ts';
import { HAZARD_CELL, MUSHROOM_CELL, ROCK_CELL } from '../src/game/tuning.ts';

test('chapters lie end to end, and a time finds its chapter', () => {
  const chapters = layOut([{ id: 'a', title: 'A', duration: 10 }, { id: 'b', title: 'B', duration: 5 }]);
  assert.deepEqual(chapters.map(c => c.start), [0, 10]);
  assert.equal(totalDuration(chapters), 15);
  assert.deepEqual([0, 9.99, 10, 15].map(t => chapterAt(chapters, t)), [0, 0, 1, 1]);
  assert.equal(clampTime(-3, 15), 0); assert.equal(clampTime(99, 15), 15); assert.equal(clampTime(NaN, 15), 0);
});

test('keyframes hold at the ends, hit each frame exactly, and ease between', () => {
  const frames = [[2, 0], [6, 1], [8, 0.5]] as const;
  assert.equal(keyframes(0, frames), 0); assert.equal(keyframes(2, frames), 0); assert.equal(keyframes(6, frames), 1);
  assert.equal(keyframes(8, frames), 0.5); assert.equal(keyframes(20, frames), 0.5);
  assert.equal(keyframes(4, frames), 0.5, 'halfway is halfway');
  assert.ok(keyframes(3, frames) < 0.25, 'eases out of the start rather than moving at once');
});

test('the player plays, stops at the end, restarts from the end, and reports each change once', () => {
  const player = new Player(10); const seen: number[] = [];
  player.onChange = t => seen.push(t);
  player.tick(1); assert.deepEqual(seen, [], 'paused: time does not move');
  player.toggle(); player.tick(4); assert.equal(player.t, 4);
  player.seek(4); assert.deepEqual(seen, [4], 'seeking to where it is says nothing');
  player.tick(100); assert.equal(player.t, 10); assert.equal(player.playing, false);
  player.toggle(); assert.equal(player.t, 0, 'playing from the end starts over'); assert.equal(player.playing, true);
});

test('a card shows only inside its stretch, and Tab flips them all', () => {
  const cards = [{ id: 'x', from: 1, to: 3, title: '', body: '' }, { id: 'y', from: 3, to: 5, title: '', body: '' }];
  assert.deepEqual(activeCards(cards, 0.5).map(c => c.id), []);
  assert.deepEqual(activeCards(cards, 1).map(c => c.id), ['x']);
  assert.deepEqual(activeCards(cards, 3).map(c => c.id), ['y'], 'the end is not inside');
  const visibility = new CardVisibility(); const flips: boolean[] = [];
  visibility.onChange = shown => flips.push(shown);
  visibility.toggle(); visibility.toggle();
  assert.deepEqual(flips, [false, true]);
});

test('the world window is the game\'s own ground: same heights, a pond with a level, props inside the window', () => {
  const window = sampleWorld(8190, 100, 24, 1.5);
  assert.equal(window.heights.length, window.columns * window.rows);
  assert.ok(window.heights.every(Number.isFinite));
  assert.ok(window.heights[window.heights.length - 1] < window.heights[0], 'the hill goes down');
  const wetPoints = window.wet.reduce((a, b) => a + b, 0);
  assert.ok(wetPoints > 20, `the meadow pond at 8218 m: ${wetPoints} wet points`);
  for (let i = 0; i < window.wet.length; i++) if (window.wet[i]) assert.ok(Number.isFinite(window.waterLevel[i]));
  assert.ok(window.mushrooms.length > 0 && window.rocks.length > 0, `${window.mushrooms.length} mushrooms, ${window.rocks.length} rocks`);
  for (const m of window.mushrooms) assert.ok(-m.z >= 8190 && -m.z <= 8290);
  const again = sampleWorld(8190, 100, 24, 1.5);
  assert.deepEqual([...again.heights.slice(0, 50)], [...window.heights.slice(0, 50)], 'always the same place');
  assert.deepEqual(CELL_SIZES, { hole: HAZARD_CELL, mushroom: MUSHROOM_CELL, rock: ROCK_CELL });
});

test('the probe gives the game\'s own answers: height from terrainHeight, wet inside the pond, a mushroom where one grows', async () => {
  const { probeAt } = await import('../src/hood/world-sample.ts');
  const { terrainHeight, courseCenter } = await import('../src/game/terrain.ts');
  const window = sampleWorld(8190, 100, 24, 1.5);
  const dry = probeAt(window, 8200, 0);
  assert.equal(dry.height, terrainHeight(courseCenter(8200), -8200));
  assert.ok(Number.isFinite(dry.slope) && dry.slope >= 0);
  const wetAt = window.wet.indexOf(1);
  const j = Math.floor(wetAt / window.columns), i = wetAt % window.columns;
  const s = window.s0 + j * window.step;
  const wet = probeAt(window, s, window.xs[wetAt] - courseCenter(s));
  assert.equal(wet.wet, true); assert.ok(wet.waterLevel >= wet.height - 1e-6, 'the surface is above the pond bed');
  const m = window.mushrooms[0];
  const near = probeAt(window, -m.z, m.x - courseCenter(-m.z));
  assert.equal(near.prop?.kind, 'mushroom'); assert.ok(near.prop!.distance < 1e-9);
});

test('the film\'s jelly is in real water while water is asked about, and on a real mushroom while mushrooms are', async () => {
  const { planPath, poseAt, BEAT } = await import('../src/hood/chapters/world-path.ts');
  const { probeAt } = await import('../src/hood/world-sample.ts');
  const window = sampleWorld(8190, 100, 24, 1.5);
  const path = planPath(window);
  const at = (t: number) => { const p = poseAt(t, path).probe!; return probeAt(window, p.s, p.lateral); };
  for (let t = BEAT.water + 2; t <= BEAT.props - 0.5; t += 0.25) assert.equal(at(t).wet, true, `in the water at ${t} s`);
  for (let t = BEAT.props + 2; t <= BEAT.air - 0.5; t += 0.25) assert.equal(at(t).prop?.kind, 'mushroom', `on a mushroom at ${t} s`);
});

test('the arrows step between sections: right to the next, left to this one\'s start, or the one before when already at a start', () => {
  const starts = [0, 5, 12, 20];
  assert.equal(stepBetween(starts, 0, 1, 30), 5);
  assert.equal(stepBetween(starts, 7, 1, 30), 12);
  assert.equal(stepBetween(starts, 25, 1, 30), 30, 'past the last section: the end');
  assert.equal(stepBetween(starts, 8, -1, 30), 5, 'back to the start of this section');
  assert.equal(stepBetween(starts, 5.5, -1, 30), 0, 'just started: the one before');
  assert.equal(stepBetween(starts, 0, -1, 30), 0);
});

test('clip panels: one big one centred beside the cards, five in rows of three (two on a tall screen), all on screen and none overlapping', async () => {
  const { layoutPanels, clipTime } = await import('../src/hood/clips.ts');
  for (const [width, height, beside] of [[1920, 1080, 440], [1280, 720, 0], [1080, 1920, 0], [540, 960, 0]]) {
    const [big] = layoutPanels('full', 1, width, height, beside);
    assert.ok(big.left >= beside && big.left + big.width <= width && big.top >= 0 && big.top + big.height <= height, `full at ${width}×${height}`);
    const grid = layoutPanels('grid', 5, width, height, beside);
    assert.equal(grid.length, 5);
    for (const box of grid) assert.ok(box.left >= 0 && box.left + box.width <= width + 1e-6 && box.top >= 0 && box.top + box.height <= height, `grid panel off screen at ${width}×${height}`);
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) {
      const A = grid[a], B = grid[b], h = A.height;
      const apart = A.left + A.width <= B.left + 1e-6 || B.left + B.width <= A.left + 1e-6 || A.top + h <= B.top + 1e-6 || B.top + h <= A.top + 1e-6;
      assert.ok(apart, `panels ${a} and ${b} overlap at ${width}×${height}`);
    }
    const rows = new Set(grid.map(box => Math.round(box.top))).size;
    assert.equal(rows, height > width ? 3 : 2);
  }
  const show = { from: 10, to: 30, layout: 'corner' as const, clips: [], offset: 1 };
  assert.equal(clipTime(show, 10, 8), 1);
  assert.equal(clipTime(show, 14, 8), 5);
  assert.equal(clipTime(show, 18, 8), 1, 'round again past the end');
  assert.equal(clipTime(show, 18, NaN), 9, 'length not known yet: no wrapping');
});
