/**
 * Chapter 3, "Six biomes, and the loop": the course as the game lays it out (from biomes.ts), one row per loop, each loop a biome longer
 * than the last; then each biome's wear as a bar.
 */
import * as THREE from 'three/webgpu';
import { BIOMES, BIOME_COUNT, BIOME_LENGTH, BIOME_ORDER, BIOME_TRANSITION, CAVE, DUNES, ICE, LAVA, LOOP_SPEED_GAIN, LOOP_WEAR_GAIN, MEADOW, SCREE, biomeOfStretch, biomesInLoop, loopStart } from '../../game/biomes.ts';
import { SHIELD_REDUCTION, SHIELD_STEPS } from '../../game/tuning.ts';
import { keyframes } from '../timeline.ts';
import { smooth, story, type ChapterDef, type ChapterScene, type Frame, type Tag } from '../chapter.ts';
import { fadeable, setFade, standard } from '../view.ts';
import type { Card } from '../cards.ts';

const BEAT = { stretches: 6, loops: 15, full: 24, wear: 33, harder: 43, end: 55 } as const;
/** The loops drawn: up to and including the first that has every biome, and one more like it. */
export const LOOPS_DRAWN = BIOME_COUNT;
/** Scene units: one stretch is this long, rows are this far apart, a slab this thick. */
const STRETCH = 1.5, ROW = 1.3, SLAB = 0.18, GAP = 0.06;
/** Height of a wear bar per unit of the biome's wear multiplier. */
const BAR_PER_WEAR = 0.9;

/** The colour each biome is drawn in here (a swatch of its ground). */
export const BIOME_SWATCH: Readonly<Record<number, number>> = {
  [MEADOW]: 0x6fbf45, [SCREE]: 0x9a9aa8, [ICE]: 0xe4f3ff, [DUNES]: 0xe8b766, [CAVE]: 0x5a5f9a, [LAVA]: 0xff5a14,
};

const pct = (x: number) => `${Math.round(x * 100)}%`;
const order = BIOME_ORDER.map(kind => BIOMES[kind].name.toLowerCase()).join(', ');

const NARRATION = story(
  [0.3, BEAT.stretches, BEAT.loops, BEAT.full, BEAT.wear, BEAT.harder],
  [
    'Roll far enough and the world changes under you.',
    `Six biomes, ${BIOME_LENGTH / 1000} km each, blending into one another over ${BIOME_TRANSITION} m.`,
    `You do not meet them all at once. The first loop is just ${BIOMES[BIOME_ORDER[0]].name.toLowerCase()} and ${BIOMES[BIOME_ORDER[1]].name.toLowerCase()}.`,
    'Each loop goes one biome further, until a loop has all six. From then on, every loop does.',
    `Every biome wears the jelly at its own rate. Lava, more than three times as fast as meadow.`,
    `And every lap round, wear rises by half again and the jelly runs ${pct(LOOP_SPEED_GAIN)} faster. The hill never ends. It just gets harder.`,
  ],
  BEAT.end,
);

const CARDS: Card[] = [
  {
    id: 'order', from: BEAT.stretches, to: BEAT.loops, title: 'The order',
    body: `${order}, then round again. Each biome has its own ground, light, holes and thing to eat; terrain shape (hills, bumps, valley width, rocks) is scaled per biome and blended across the ${BIOME_TRANSITION} m between them, so there is never a seam.`,
    source: 'BIOMES, BIOME_ORDER in src/game/biomes.ts',
  },
  {
    id: 'loops', from: BEAT.loops, to: BEAT.wear, title: 'Discovered a few at a time',
    body: `Loop n holds the first n + 2 biomes of the order, capped at all ${BIOME_COUNT}: ${Array.from({ length: LOOPS_DRAWN }, (_, loop) => biomesInLoop(loop)).join(', ')} biomes in the loops drawn here. So the first new biome comes after only ${2 * BIOME_LENGTH / 1000} km, and the cave and the lava are a long way off.`,
    source: 'biomesInLoop(), loopStart() in src/game/biomes.ts',
  },
  {
    id: 'wear', layer: 'wear', from: BEAT.wear, to: BEAT.harder, title: 'Wear per biome',
    body: `${BIOME_ORDER.map(kind => `${BIOMES[kind].name} ×${BIOMES[kind].wear}`).join(' · ')}. Eating a biome's things fills its shield (${SHIELD_STEPS.join(', then ')} more for levels 1 to ${SHIELD_STEPS.length}), which takes ${SHIELD_REDUCTION.map(pct).join(', ')} of that biome's wear away.`,
    source: 'src/game/biomes.ts, src/game/progression.ts',
  },
  {
    id: 'harder', from: BEAT.harder, to: BEAT.end, title: 'Every loop, harder',
    body: `Each loop round the whole sequence adds ${pct(LOOP_WEAR_GAIN)} of the base wear again, and the jelly's minimum and default speeds compound by ${pct(LOOP_SPEED_GAIN)}. Holes also grow bigger and more joined up with every biome passed.`,
    source: 'LOOP_WEAR_GAIN, LOOP_SPEED_GAIN in src/game/biomes.ts',
  },
];

class BiomesScene implements ChapterScene {
  readonly group = new THREE.Group();
  private readonly rows: { group: THREE.Group; materials: THREE.Material[] }[] = [];
  private readonly bars: { mesh: THREE.Mesh; kind: number; materials: THREE.Material[] }[] = [];
  private readonly jelly = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 12), standard(0x62c934, { roughness: 0.2, emissive: 0x1d4a10 }));
  private readonly width: number;

  constructor() {
    this.width = BIOME_COUNT * STRETCH;
    for (let loop = 0; loop < LOOPS_DRAWN; loop++) {
      const row = new THREE.Group();
      const first = loopStart(loop), count = biomesInLoop(loop);
      for (let n = 0; n < count; n++) {
        const kind = biomeOfStretch(first + n);
        const slab = new THREE.Mesh(new THREE.BoxGeometry(STRETCH - GAP, SLAB, 0.9), standard(BIOME_SWATCH[kind], { roughness: 0.7 }));
        slab.position.set(n * STRETCH - this.width / 2 + STRETCH / 2, 0, 0);
        row.add(slab);
      }
      row.position.z = -loop * ROW;
      this.group.add(row);
      this.rows.push({ group: row, materials: fadeable(row) });
    }
    BIOME_ORDER.forEach((kind, n) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(STRETCH * 0.55, 1, 0.5), standard(BIOME_SWATCH[kind], { roughness: 0.5, emissive: BIOME_SWATCH[kind], emissiveIntensity: 0.15 }));
      mesh.position.set(n * STRETCH - this.width / 2 + STRETCH / 2, 0, 1.6);
      this.group.add(mesh);
      this.bars.push({ mesh, kind, materials: fadeable(mesh) });
    });
    this.group.add(this.jelly);
  }

  update(t: number): Frame {
    const tags: Tag[] = [];
    // Rows arrive one at a time: the first with the stretches, the rest with the loops.
    const rowsShown = keyframes(t, [[0, 0], [BEAT.stretches, 1], [BEAT.loops, 1], [BEAT.full, 3], [BEAT.full + 6, LOOPS_DRAWN]]);
    this.rows.forEach((row, loop) => {
      const shown = smooth(rowsShown - loop);
      row.group.visible = shown > 0.01;
      row.group.position.y = (1 - shown) * 1.5;
      setFade(row.materials, shown);
      tags.push({ key: `biome-loop-${loop}`, html: `<b>Loop ${loop + 1}</b><span>${biomesInLoop(loop)} biomes</span>`, at: new THREE.Vector3(-this.width / 2 - 0.2, 0.2, -loop * ROW), opacity: shown * smooth((BEAT.wear - t) / 2) });
    });
    // The first row's biomes are named while it is the only one.
    const firstRow = loopStart(0);
    for (let n = 0; n < biomesInLoop(0); n++) {
      const kind = biomeOfStretch(firstRow + n);
      tags.push({ key: `biome-name-${n}`, html: `<b>${BIOMES[kind].name}</b><span>${BIOME_LENGTH} m</span>`, at: new THREE.Vector3(n * STRETCH - this.width / 2 + STRETCH * 0.2, 0.35, 0), opacity: smooth(t - BEAT.stretches) * smooth((BEAT.full - t) / 2) });
    }
    const grow = smooth((t - BEAT.wear) / 3);
    this.bars.forEach(bar => {
      const height = Math.max(0.001, BIOMES[bar.kind].wear * BAR_PER_WEAR * grow);
      bar.mesh.scale.y = height; bar.mesh.position.y = height / 2;
      bar.mesh.visible = grow > 0.01;
      setFade(bar.materials, grow);
      tags.push({ key: `biome-wear-${bar.kind}`, html: `<b>×${BIOMES[bar.kind].wear}</b><span>${BIOMES[bar.kind].name}</span>`, at: new THREE.Vector3(bar.mesh.position.x - 0.35, height + 0.25, 1.6), opacity: grow, focus: true });
    });
    // The jelly runs along the rows, in course order.
    const stretch = Math.max(0, keyframes(t, [[0, 0], [BEAT.stretches, 0], [BEAT.end, loopStart(LOOPS_DRAWN) - 0.01]]));
    let loop = 0; while (loop + 1 < LOOPS_DRAWN && loopStart(loop + 1) <= stretch) loop++;
    const along = stretch - loopStart(loop);
    this.jelly.position.set(along * STRETCH - this.width / 2, SLAB / 2 + 0.16 + (1 - smooth(rowsShown - loop)) * 1.5, -loop * ROW);
    this.jelly.visible = t > BEAT.stretches && smooth(rowsShown - loop) > 0.5;
    return {
      shot: {
        azimuth: keyframes(t, [[0, -12], [BEAT.full, 8], [BEAT.wear, 0], [BEAT.end, -10]]),
        elevation: keyframes(t, [[0, 40], [BEAT.full, 46], [BEAT.wear, 26], [BEAT.end, 30]]),
        distance: keyframes(t, [[0, 9], [BEAT.loops, 10], [BEAT.full + 6, 13], [BEAT.wear, 12.5], [BEAT.end, 13]]),
        target: [0, 0, keyframes(t, [[BEAT.loops, 0], [BEAT.full + 6, -2.8], [BEAT.wear, -1.2]])],
      },
      tags,
    };
  }
}

export const BIOMES_CHAPTER: ChapterDef = {
  id: 'biomes', title: 'Six biomes, and the loop', duration: BEAT.end, narration: NARRATION, cards: CARDS, build: () => new BiomesScene(),
  intro: {
    seconds: 8, text: 'After the meadow come five more worlds, each its own place.', layout: 'grid',
    clips: [SCREE, ICE, DUNES, CAVE, LAVA].map(kind => ({ id: BIOMES[kind].name.toLowerCase(), label: BIOMES[kind].name })),
  },
};
