/**
 * Chapter 2, "The jelly": the one soft thing on screen pulled apart into what it really is (a rigid ball, two springs, a skin, the
 * lobes of what it has eaten), then put back together to eat a mushroom, played by the game's own merge timeline.
 */
import * as THREE from 'three/webgpu';
import { MEADOW } from '../../game/biomes.ts';
import { MERGE_BLEND_SECONDS, MERGE_CONTACT_SECONDS, MUSHROOM_MAX_RADIUS, PHYSICS_HZ, START_RADIUS } from '../../game/tuning.ts';
import { createMergeShape, createMergeSpec, mergeDuration, mergeShape, setMergeSpec } from '../../game/merge-timeline.ts';
import { SQUASH_DAMPING_RATIO, SQUASH_FREQUENCY_HZ } from '../../game/wobble.ts';
import { sweetColor } from '../../render/colors.ts';
import { keyframes } from '../timeline.ts';
import { smooth, story, type ChapterDef, type ChapterScene, type Frame, type Tag } from '../chapter.ts';
import { fadeable, setFade, standard } from '../view.ts';
import type { Card } from '../cards.ts';

const BEAT = { apart: 4, ball: 7, springs: 15, skin: 25, lobes: 33, merge: 42, volume: 54, end: 63 } as const;
/** The spring is shown slowed down this much: at its real 5.5 wobbles a second it is a blur. */
const SLOW_MOTION = 4;
/** The mushroom eaten in the merge: the biggest kind, so the merge is easy to see. */
const MUSHROOM_RADIUS = MUSHROOM_MAX_RADIUS;
/** Where it starts from (metres, centre to centre) and how much slower than the game the merge is played. */
const MERGE_START_DISTANCE = 2.6;
const MERGE_SLOW_MOTION = 3;
/** A new mushroom comes along this often (seconds of film). */
const MERGE_EVERY = 5;
/** Vertical gap between the jelly's parts when pulled apart (metres). */
const PART_GAP = 1.9;
const FAINT = 0.2;

const NARRATION = story(
  [0.3, BEAT.ball, BEAT.springs, BEAT.skin, BEAT.lobes, BEAT.merge, BEAT.volume],
  [
    'The jelly looks like one soft thing. It is really four.',
    `Underneath is a plain, rigid ball. It alone decides where the jelly goes — ${PHYSICS_HZ} times a second.`,
    'On top, springs decide its shape: a squash when it lands, a lean when it speeds up. They overshoot on purpose. That is the wobble.',
    'The skin is reshaped every frame and never spins. A sphere looks the same however it turns, so only the bumps need to.',
    'What does turn is everything it has eaten. Each mushroom leaves a coloured lobe; older ones fade into the base colour.',
    'Eating is a merge: the mushroom presses in, a smooth neck melts the two together, and its volume flows across.',
    'Volume is kept. Two equal jellies make one only 26% wider — the cube root of two.',
  ],
  BEAT.end,
);

const CARDS: Card[] = [
  {
    id: 'ball', layer: 'ball', from: BEAT.ball, to: BEAT.springs, title: '1 · A rigid ball',
    body: `The simulation is a rolling ball on the terrain function: gravity, slope, drag, steering and bounces, stepped ${PHYSICS_HZ} times a second. It allocates nothing per step and imports nothing from the renderer, so it can be tested on its own.`,
    source: 'src/game/physics.ts',
  },
  {
    id: 'springs', layer: 'springs', from: BEAT.springs, to: BEAT.skin, title: '2 · Two springs',
    body: `A squash along the ground (kicked by landings and rock hits) and a lean that lags behind acceleration. The squash rings at ${SQUASH_FREQUENCY_HZ} Hz with a damping ratio of ${SQUASH_DAMPING_RATIO}: well under 1, so it overshoots and wobbles. Shown here ${SLOW_MOTION}× slower.`,
    source: 'src/game/wobble.ts',
  },
  {
    id: 'skin', layer: 'skin', from: BEAT.skin, to: BEAT.lobes, title: '3 · The skin',
    body: 'Each frame the sphere\'s vertices are moved in world axes from the wobble: flattened where it touches the ground, bulging above. The see-through jelly material comes from Scott Sun\'s Jelly Baby; the inner glow that keeps a red sweet red on green grass comes from piece 2 of xiuxiueig.',
    source: 'src/world/jelly-ball.ts, src/render/jelly-material.ts',
  },
  {
    id: 'lobes', layer: 'lobes', from: BEAT.lobes, to: BEAT.merge, title: '4 · Lobes',
    body: 'Each merged mushroom becomes a lobe fixed in the jelly\'s own coordinates: a lump where it went in, and a patch with its colours and pattern. The newest few stay distinct; older ones fold into the base, so over a run the jelly becomes a mix of everything it has eaten.',
    source: 'src/world/jelly-ball.ts',
  },
  {
    id: 'merge', from: BEAT.merge, to: BEAT.volume, title: 'A merge, step by step',
    body: `Contact (${MERGE_CONTACT_SECONDS.toFixed(2)} s): it presses in and flattens, the jelly dents. Blend (${MERGE_BLEND_SECONDS.toFixed(2)} s): a smooth union grows between them while it sinks in and its volume flows across. The physics has already grown the jelly; this is only how it looks. Played ${MERGE_SLOW_MOTION}× slower here.`,
    source: 'src/game/merge-timeline.ts',
  },
  {
    id: 'volume', from: BEAT.volume, to: BEAT.end, title: 'Conserving volume',
    body: 'new radius = ∛(jelly³ + mushroom³). The same rule as piece 2 of xiuxiueig. It is why a big jelly needs a lot of eating to grow, and why the "+N cm" after a merge gets smaller as you get bigger.',
    source: 'src/game/growth.ts',
  },
];

/** The squash spring's answer to one landing, `age` seconds after it: a decaying wobble (fraction of radius). */
export function squashAfterLanding(age: number, kick = 0.35): number {
  if (age < 0) return 0;
  const omega = 2 * Math.PI * SQUASH_FREQUENCY_HZ, zeta = SQUASH_DAMPING_RATIO;
  const damped = omega * Math.sqrt(1 - zeta * zeta);
  return kick * Math.exp(-zeta * omega * age) * Math.sin(damped * age);
}

/** The jelly's radius once a mushroom's volume has flowed in by `share` (0..1): radii add as cubes. */
export function mergedRadius(jelly: number, mushroom: number, share: number): number {
  return Math.cbrt(jelly ** 3 + share * mushroom ** 3);
}

interface Part { id: string; label: string; group: THREE.Group; materials: THREE.Material[] }

class JellyScene implements ChapterScene {
  readonly group = new THREE.Group();
  private readonly parts: Part[] = [];
  private readonly spring: THREE.Mesh;
  private readonly trace: THREE.Line;
  private readonly lobes = new THREE.Group();
  private readonly mushroom = new THREE.Group();
  private readonly neck: THREE.Mesh;
  private readonly spec = setMergeSpec(createMergeSpec(), MERGE_START_DISTANCE, START_RADIUS, MUSHROOM_RADIUS);
  private readonly shape = createMergeShape();
  private readonly skin: THREE.Mesh;

  constructor() {
    const r = START_RADIUS;
    const ball = new THREE.Group();
    ball.add(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), standard(0x9fd0ff, { wireframe: true })));
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.35, 12), standard(0xffc61a));
    arrow.rotation.z = -Math.PI / 2; arrow.position.set(r + 0.45, 0, 0);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), standard(0xffc61a));
    shaft.rotation.z = Math.PI / 2; shaft.position.set(r + 0.05, 0, 0);
    ball.add(arrow, shaft);
    this.addPart('ball', 'Rigid ball', ball);

    const springs = new THREE.Group();
    this.spring = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 18), standard(0xd8e6f0, { flatShading: true, roughness: 0.6 }));
    const points: number[] = [];
    const TRACE_SECONDS = 1, TRACE_SAMPLES = 120, TRACE_WIDTH = 2.4, TRACE_HEIGHT = 2.2;
    for (let n = 0; n <= TRACE_SAMPLES; n++) { const age = (n / TRACE_SAMPLES) * TRACE_SECONDS; points.push(r + 0.4 + (age / TRACE_SECONDS) * TRACE_WIDTH, squashAfterLanding(age) * TRACE_HEIGHT, 0); }
    this.trace = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)), new THREE.LineBasicMaterial({ color: 0xffc61a, transparent: true }));
    springs.add(this.spring, this.trace);
    this.addPart('springs', 'Springs', springs);

    const skin = new THREE.Group();
    this.skin = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), standard(0x62c934, { opacity: 0.62, roughness: 0.12, emissive: 0x1d4a10, emissiveIntensity: 0.6 }));
    skin.add(this.skin);
    this.addPart('skin', 'Skin', skin);

    const lobeColours = [sweetColor(MEADOW, 0).tint, sweetColor(MEADOW, 2).tint, sweetColor(MEADOW, 4).tint];
    lobeColours.forEach((colour, n) => {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r * (1.01 + n * 0.012), 24, 12, 0, Math.PI * 2, 0, 0.55), standard(colour.getHex(), { roughness: 0.3, side: THREE.DoubleSide }));
      cap.rotation.set(0.9 + n * 1.1, n * 2.1, 0.4 * n);
      this.lobes.add(cap);
    });
    const lobes = new THREE.Group(); lobes.add(this.lobes);
    this.addPart('lobes', 'Lobes', lobes);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), standard(sweetColor(MEADOW, 3).tint.getHex(), { roughness: 0.35, side: THREE.DoubleSide }));
    cap.scale.set(1, 0.75, 1);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.8, 12), standard(0xf3ead0));
    stem.position.y = -0.35;
    this.mushroom.add(cap, stem);
    this.neck = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), standard(0x62c934, { opacity: 0.62, roughness: 0.12, emissive: 0x1d4a10, emissiveIntensity: 0.6 }));
    this.group.add(this.mushroom, this.neck);
  }

  private addPart(id: string, label: string, group: THREE.Group) {
    this.group.add(group);
    this.parts.push({ id, label, group, materials: fadeable(group) });
  }

  update(t: number, focus: string | null): Frame {
    const spread = keyframes(t, [[0, 0], [BEAT.apart, 0], [BEAT.ball, 1], [BEAT.merge - 2, 1], [BEAT.merge, 0], [BEAT.end, 0]]);
    const together = 1 - spread;
    // Pulled apart, the parts stack up: the ball at the bottom, the lobes on top. Together, only the skin and lobes show.
    this.parts.forEach((part, n) => {
      part.group.position.y = spread * (n - (this.parts.length - 1) / 2) * PART_GAP;
      const hidden = (part.id === 'ball' || part.id === 'springs') ? smooth(spread * 3) : 1;
      setFade(part.materials, hidden * (focus === null || spread < 0.3 || focus === part.id ? 1 : FAINT));
      part.group.visible = hidden > 0.01;
    });
    // The spring rings after a landing every 1.5 s of film, slowed down so it can be seen.
    const LANDING_EVERY = 1.5;
    const age = (t % LANDING_EVERY) / SLOW_MOTION;
    const squash = squashAfterLanding(age);
    this.spring.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    // The lobes turn with the roll; the skin under them does not.
    this.lobes.rotation.x = -t * 0.6;

    // Merges, one after another, each from the game's own timeline; the jelly keeps what each one gave it.
    const merging = t >= BEAT.merge - 1;
    const sinceFirst = Math.max(0, t - BEAT.merge - 1);
    const eaten = Math.floor(sinceFirst / MERGE_EVERY);
    const before = Math.cbrt(START_RADIUS ** 3 + eaten * MUSHROOM_RADIUS ** 3);
    setMergeSpec(this.spec, MERGE_START_DISTANCE * before / START_RADIUS, before, MUSHROOM_RADIUS);
    mergeShape(this.spec, Math.min((sinceFirst - eaten * MERGE_EVERY) / MERGE_SLOW_MOTION, mergeDuration(this.spec)), this.shape);
    const radius = merging ? mergedRadius(before, MUSHROOM_RADIUS, this.shape.transferred) : START_RADIUS;
    const grow = radius / START_RADIUS;
    for (const part of this.parts) if (part.id === 'skin' || part.id === 'lobes') part.group.scale.setScalar(grow);
    this.mushroom.visible = merging && this.shape.size > 0.01;
    const size = this.shape.size;
    this.mushroom.position.set(this.shape.distance, 0, 0);
    this.mushroom.rotation.z = Math.PI / 2 * this.shape.tilt;
    this.mushroom.scale.set(size * (1 - 0.35 * this.shape.squash), size * (1 + 0.15 * this.shape.squash), size);
    this.neck.visible = merging && this.shape.unionScale > 0.01 && size > 0.01;
    const neckRadius = this.shape.k * this.shape.unionScale * 0.6 + 0.01;
    this.neck.position.set(this.shape.distance * 0.55, 0, 0);
    this.neck.scale.set(Math.max(0.01, this.shape.distance * 0.45), neckRadius, neckRadius);

    const tags: Tag[] = this.parts.map((part, n) => ({
      key: `jelly-${part.id}`, html: `<b>${part.label}</b>${part.id === 'springs' ? `<span>squash ${(squash * 100).toFixed(0)}% · ${SLOW_MOTION}× slower</span>` : ''}`,
      at: new THREE.Vector3(START_RADIUS * 1.3, part.group.position.y + 0.2, 0), focus: focus === part.id, opacity: smooth((spread - 0.5) * 3) * (n >= 0 ? 1 : 0),
    }));
    if (merging) {
      const phase = ['approach', 'contact', 'blend', 'done'][this.shape.phase];
      tags.push({ key: 'jelly-merge', html: `<b>Merge: ${phase}</b><span>${eaten + 1}${['st', 'nd', 'rd'][eaten] ?? 'th'} mushroom · volume moved ${(this.shape.transferred * 100).toFixed(0)}% · radius ${(radius * 100).toFixed(1)} cm</span>`, at: new THREE.Vector3(0, -START_RADIUS * grow - 0.2, 0), opacity: together });
    }
    return {
      shot: {
        azimuth: keyframes(t, [[0, -20], [BEAT.ball, -12], [BEAT.lobes, 18], [BEAT.merge, 0], [BEAT.end, 10]]),
        elevation: keyframes(t, [[0, 18], [BEAT.ball, 8], [BEAT.merge - 2, 8], [BEAT.merge, 22], [BEAT.end, 22]]),
        distance: keyframes(t, [[0, 6], [BEAT.apart, 6], [BEAT.ball, 15.5], [BEAT.merge - 2, 15.5], [BEAT.merge, 6.4], [BEAT.end, 6.4]]),
        target: [keyframes(t, [[BEAT.merge - 2, 0.6], [BEAT.merge, 0.9]]), 0, 0],
        // The parts stack up and down, which a tall screen has room for: it can come in close.
        tallFit: keyframes(t, [[BEAT.apart, 1.1], [BEAT.ball, 0.72], [BEAT.merge - 2, 0.72], [BEAT.merge, 1.1]]),
      },
      tags,
    };
  }
}

export const JELLY: ChapterDef = {
  id: 'jelly', title: 'The jelly', duration: BEAT.end, narration: NARRATION, cards: CARDS, build: () => new JellyScene(),
  intro: { seconds: 6, text: 'Watch it eat: every jelly mushroom it rolls into becomes part of it.', layout: 'full', clips: [{ id: 'merge', label: 'In the game' }] },
};
