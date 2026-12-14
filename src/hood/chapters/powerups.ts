/**
 * Chapter 4, "Power-ups": the four kept power-ups and the bees, each acted out at its own station with the game's own numbers (the
 * magnet's reach and time, the marble's weight, the seed piles, the freeze ray's fan, the bees' count).
 */
import * as THREE from 'three/webgpu';
import { MEADOW } from '../../game/biomes.ts';
import {
  BEE_MAX, BEE_SEARCH_RADIUS, FREEZE_DISTANCES, FREEZE_PATCH_RADIUS, FREEZE_SIDES, GLASS_SECONDS, GLASS_WEIGHT, MAGNET_RADIUS, MAGNET_SECONDS,
  SEEDS_PER_PILE, SEED_FAR, SEED_NEAR, SEED_PILES, SEED_PILE_RADIUS, STOCK_MAX,
} from '../../game/tuning.ts';
import { sweetColor } from '../../render/colors.ts';
import { START_RADIUS } from '../../game/tuning.ts';
import { beatWings, createBee, createBeeMaterials, type BeeModel } from '../../world/bee-model.ts';
import { BEE_SCALE } from '../../world/bee-flock.ts';
import { keyframes } from '../timeline.ts';
import { smooth, story, type ChapterDef, type ClipShow, type ChapterScene, type Frame, type Tag } from '../chapter.ts';
import { standard } from '../view.ts';
import type { Card } from '../cards.ts';

const BEAT = { kept: 5, magnet: 13, marble: 24, seeds: 35, freeze: 46, bees: 57, end: 70 } as const;
const STATION_SPACING = 46;
const STATION = { magnet: 0, marble: 1, seeds: 2, freeze: 3, bees: 4 } as const;
/** The seed piles land 14 to 78 m ahead; drawn at this scale so they fit the station. */
const SEED_DRAW_SCALE = 1 / 5;
const FREEZE_PATCHES = FREEZE_DISTANCES.length * FREEZE_SIDES.length;
const JELLY_RADIUS = 1.1;
/** The game's bee, at the size the game draws it next to its jelly (this jelly is drawn bigger than the game's starting one). */
const BEE_DRAWN_SCALE = BEE_SCALE * JELLY_RADIUS / START_RADIUS;
/** A bee's contrail: how many seconds of its path, through how many points. */
const TRAIL_SECONDS = 0.35, TRAIL_POINTS = 24;

const NARRATION = story(
  [0.3, BEAT.kept, BEAT.magnet, BEAT.marble, BEAT.seeds, BEAT.freeze, BEAT.bees],
  [
    'Now and then, something floats above the grass.',
    `Four kinds are kept, not used at once: up to ${STOCK_MAX} of each, spent when you choose, with keys 1 to 4.`,
    `A magnet pulls in everything worth eating within ${MAGNET_RADIUS} metres, for ${MAGNET_SECONDS} seconds.`,
    `A glass marble turns the jelly to glass for ${GLASS_SECONDS} seconds: ${GLASS_WEIGHT === 2 ? 'twice' : `${GLASS_WEIGHT}×`} as heavy, nothing wears it, and rocks shatter.`,
    `A seed packet throws ${SEED_PILES} piles of seeds down the valley. Each seed sprouts into whatever grows where it lands.`,
    `The freeze ray sprays ice ahead in a fan of up to ${FREEZE_PATCHES} patches. Water freezes solid; lava turns to cold black crust.`,
    `And bees join you, up to ${BEE_MAX}. They fly out, fetch things to eat, and bring them back.`,
  ],
  BEAT.end,
);

const CARDS: Card[] = [
  {
    id: 'kept', from: BEAT.kept, to: BEAT.magnet, title: 'Kept, not used',
    body: `Rolling through a power-up puts it in its slot; the chip at the bottom of the screen counts them, up to ${STOCK_MAX}. Keys 1–4 (or a tap on the chip) use one. Where each floats is hashed from the course distance, like everything else.`,
    source: 'src/game/pickups.ts, src/game/physics.ts',
  },
  {
    id: 'magnet', from: BEAT.magnet, to: BEAT.marble, title: '1 · Magnet',
    body: `For ${MAGNET_SECONDS} s every collectible within ${MAGNET_RADIUS} m is pulled to the jelly and merged. The merge animation starts from where it was, so you see each one snatched in.`,
    source: 'src/game/magnets.ts',
  },
  {
    id: 'marble', from: BEAT.marble, to: BEAT.seeds, title: '2 · Glass marble',
    body: `${GLASS_SECONDS} s of glass: polished and rigid, no wear, no melting, no trail. It weighs ${GLASS_WEIGHT}× the jelly, so it falls harder and bounces less. Rocks it hits break into pieces and it rolls on, to a recording of stone sliding on stone.`,
    source: 'src/game/physics.ts, src/audio/sample-sounds.ts',
  },
  {
    id: 'seeds', from: BEAT.seeds, to: BEAT.freeze, title: '3 · Seed packet',
    body: `${SEED_PILES} piles of ${SEEDS_PER_PILE} seeds, landing ${SEED_NEAR}–${SEED_FAR} m ahead in clumps ${SEED_PILE_RADIUS} m across (drawn at ⅕ scale here). Each sprouts into the collectible of the ground it lands on. The spray is a function of the packet's hash and where you were, so it can be replayed exactly.`,
    source: 'src/game/seeds.ts',
  },
  {
    id: 'freeze', from: BEAT.freeze, to: BEAT.bees, title: '4 · Freeze ray',
    body: `Patches ${FREEZE_PATCH_RADIUS} m across are tried at ${FREEZE_DISTANCES.join(', ')} m ahead, ${FREEZE_SIDES.map(side => `${side} m`).join(', ')} to the side. A patch lands where there is water or lava to freeze. Frozen ground is solid: the terrain function lifts it to the water's level, so the jelly rolls across. Not met until the second loop.`,
    source: 'src/game/frost.ts, src/game/frost-store.ts',
  },
  {
    id: 'bees', from: BEAT.bees, to: BEAT.end, title: 'Bees',
    body: `Up to ${BEE_MAX}. Each looks up to ${BEE_SEARCH_RADIUS} m away for something worth eating, flies out, takes it, and brings it back; the jelly absorbs it as if it had rolled through it. Bees level up on what they bring in and carry more. With nothing to fetch, they heel beside you like a dog.`,
    source: 'src/game/bees.ts',
  },
];

/** A small fixed scatter (no Math.random: the film must be the same every time it plays). */
function scatter(count: number, radius: number, salt: number): [number, number][] {
  const points: [number, number][] = [];
  for (let n = 0; n < count; n++) {
    const angle = (n * 2.399963 + salt) % (Math.PI * 2), r = radius * Math.sqrt((n + 0.5) / count);
    points.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }
  return points;
}

function mushroom(color: number): THREE.Group {
  const group = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), standard(color, { roughness: 0.4, side: THREE.DoubleSide }));
  cap.scale.y = 0.75;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.45, 8), standard(0xf3ead0));
  stem.position.y = -0.2;
  group.add(cap, stem);
  return group;
}

class PowerupsScene implements ChapterScene {
  readonly group = new THREE.Group();
  private readonly chips: THREE.Mesh[] = [];
  private readonly magnetItems: { item: THREE.Group; x: number; z: number; inside: boolean }[] = [];
  private readonly marbleJelly: THREE.Mesh;
  private readonly marbleMaterial: THREE.MeshStandardMaterial;
  private readonly shards: { mesh: THREE.Mesh; dir: THREE.Vector3 }[] = [];
  private readonly rock: THREE.Mesh;
  private readonly seedArcs: THREE.Line[] = [];
  private readonly sprouts: { item: THREE.Group; pile: number }[] = [];
  private readonly patches: THREE.Mesh[] = [];
  private readonly bees: BeeModel[] = [];
  private readonly trails: THREE.Line[] = [];
  private readonly fetched: THREE.Group;

  constructor() {
    const centre = (station: number) => station * STATION_SPACING;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(STATION_SPACING * 5 + 40, 70), standard(0x5e9e3c, { roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(centre(2), -0.01, -10);
    this.group.add(floor);
    for (let station = 0; station < 5; station++) {
      if (station !== STATION.marble) {
        const jelly = new THREE.Mesh(new THREE.SphereGeometry(JELLY_RADIUS, 32, 20), standard(0x62c934, { roughness: 0.15, emissive: 0x1d4a10 }));
        jelly.position.set(centre(station), JELLY_RADIUS, 0);
        this.group.add(jelly);
      }
    }
    // The four slots, as chips floating over the first station.
    const chipColours = [0xe8323c, 0xcfeaff, 0x62c934, 0x7fd0ff];
    chipColours.forEach((colour, n) => {
      const chip = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, 0.5), standard(colour, { roughness: 0.4 }));
      chip.position.set((n - 1.5) * 3, 6, 0);
      this.group.add(chip); this.chips.push(chip);
    });
    // Magnet: mushrooms scattered round the jelly, some inside its reach.
    const ring = new THREE.Mesh(new THREE.RingGeometry(MAGNET_RADIUS - 0.08, MAGNET_RADIUS + 0.08, 96), new THREE.MeshBasicMaterial({ color: 0xe8323c, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(centre(STATION.magnet), 0.03, 0);
    this.group.add(ring);
    scatter(18, 14, 0.7).forEach(([x, z], n) => {
      if (Math.hypot(x, z) < JELLY_RADIUS + 1) return;
      const item = mushroom(sweetColor(MEADOW, n % 6).tint.getHex());
      item.position.set(centre(STATION.magnet) + x, 0.45, z);
      this.group.add(item);
      this.magnetItems.push({ item, x, z, inside: Math.hypot(x, z) <= MAGNET_RADIUS });
    });
    // Marble: the jelly turning to glass, and a rock ahead of it.
    this.marbleMaterial = standard(0x62c934, { roughness: 0.15, emissive: 0x1d4a10 });
    this.marbleJelly = new THREE.Mesh(new THREE.SphereGeometry(JELLY_RADIUS, 32, 20), this.marbleMaterial);
    this.group.add(this.marbleJelly);
    this.rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 0), standard(0x8a8478, { flatShading: true }));
    this.rock.position.set(centre(STATION.marble), 1.1, -7);
    this.group.add(this.rock);
    for (let n = 0; n < 7; n++) {
      const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(0.5, 0), standard(0x8a8478, { flatShading: true }));
      const angle = n * 0.9;
      this.shards.push({ mesh: shard, dir: new THREE.Vector3(Math.cos(angle) * 1.4, 1.6 + (n % 3) * 0.6, -1.2 + Math.sin(angle) * 1.4) });
      this.group.add(shard);
    }
    // Seeds: an arc to each pile, and the sprouts that come up there.
    for (let pile = 0; pile < SEED_PILES; pile++) {
      const along = (SEED_NEAR + (SEED_FAR - SEED_NEAR) * (pile / (SEED_PILES - 1))) * SEED_DRAW_SCALE;
      const side = (pile % 2 === 0 ? -1 : 1) * 2.5;
      const points: number[] = [];
      for (let k = 0; k <= 40; k++) { const u = k / 40; points.push(centre(STATION.seeds) + side * u, JELLY_RADIUS * 2 + Math.sin(Math.PI * u) * (2 + along * 0.4), -along * u); }
      const arc = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)), new THREE.LineBasicMaterial({ color: 0xd9ad70, transparent: true }));
      this.group.add(arc); this.seedArcs.push(arc);
      scatter(SEEDS_PER_PILE, SEED_PILE_RADIUS * SEED_DRAW_SCALE * 2, pile).forEach(([x, z], n) => {
        const item = mushroom(sweetColor(MEADOW, (n + pile) % 6).tint.getHex());
        item.position.set(centre(STATION.seeds) + side + x, 0.4, -along + z);
        this.group.add(item); this.sprouts.push({ item, pile });
      });
    }
    // Freeze: a pond ahead of the jelly, and the fan of patches.
    const pond = new THREE.Mesh(new THREE.CircleGeometry(11, 48), standard(0x2e9fe0, { roughness: 0.1, opacity: 0.9 }));
    pond.rotation.x = -Math.PI / 2; pond.position.set(centre(STATION.freeze), 0.02, -9);
    this.group.add(pond);
    for (const ahead of FREEZE_DISTANCES) for (const side of FREEZE_SIDES) {
      const patch = new THREE.Mesh(new THREE.CircleGeometry(FREEZE_PATCH_RADIUS, 32), standard(0xeaf6ff, { roughness: 0.3, opacity: 0.32 }));
      const rim = new THREE.Mesh(new THREE.RingGeometry(FREEZE_PATCH_RADIUS - 0.09, FREEZE_PATCH_RADIUS, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
      rim.position.z = 0.01; patch.add(rim);
      patch.rotation.x = -Math.PI / 2; patch.position.set(centre(STATION.freeze) + side, 0.04 + this.patches.length * 0.002, -ahead);
      this.group.add(patch); this.patches.push(patch);
    }
    // Bees, and the mushroom one fetches.
    const beeMaterials = createBeeMaterials();
    for (let n = 0; n < BEE_MAX; n++) {
      const bee = createBee(beeMaterials);
      bee.scale.setScalar(BEE_DRAWN_SCALE);
      const trail = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(TRAIL_POINTS * 3), 3)), new THREE.LineBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0.7 }));
      trail.frustumCulled = false;
      this.group.add(bee, trail); this.bees.push(bee); this.trails.push(trail);
    }
    this.fetched = mushroom(sweetColor(MEADOW, 1).tint.getHex());
    this.group.add(this.fetched);
  }

  update(t: number, focus: string | null): Frame {
    void focus;
    const tags: Tag[] = [];
    const centre = (station: number) => station * STATION_SPACING;
    // Chips: shown while "kept" is said, each counting up to the most you can carry.
    const chipsShown = smooth((t - BEAT.kept) * 1.5) * smooth((BEAT.magnet + 1 - t) * 1.5);
    const names = ['Magnet', 'Glass marble', 'Seeds', 'Freeze ray'];
    this.chips.forEach((chip, n) => {
      chip.visible = chipsShown > 0.01; chip.scale.setScalar(Math.max(0.01, chipsShown)); chip.rotation.y = Math.sin(t * 1.3 + n) * 0.25;
      const count = Math.min(STOCK_MAX, Math.floor(Math.max(0, t - BEAT.kept - 1) * 3 * (n + 1) / 2));
      tags.push({ key: `pu-chip-${n}`, html: `<b>${n + 1} · ${names[n]}</b><span>${count} of ${STOCK_MAX}</span>`, at: chip.position.clone().add(new THREE.Vector3(-1, 1.6, 0)), opacity: chipsShown });
    });

    // Magnet: inside the ring, pulled in and eaten over the ten seconds.
    const pull = (t - BEAT.magnet - 1.5) / (BEAT.marble - BEAT.magnet - 3);
    for (const m of this.magnetItems) {
      if (!m.inside) continue;
      const delay = Math.hypot(m.x, m.z) / MAGNET_RADIUS * 0.6;
      const p = smooth((pull - delay * 0.5) * 2.2);
      m.item.position.set(centre(STATION.magnet) + m.x * (1 - p), 0.45 + Math.sin(p * Math.PI) * 1.2, m.z * (1 - p));
      m.item.visible = p < 0.97;
    }
    const magnetLeft = Math.max(0, MAGNET_SECONDS * (1 - Math.min(1, Math.max(0, pull))));
    tags.push({ key: 'pu-magnet', html: `<b>${MAGNET_RADIUS} m reach</b><span>${magnetLeft.toFixed(1)} s left</span>`, at: new THREE.Vector3(centre(STATION.magnet) + MAGNET_RADIUS, 0.3, 0), opacity: smooth((t - BEAT.magnet) * 2) * smooth((BEAT.marble - t) * 2) });

    // Marble: green jelly to clear glass, rolls into the rock, which shatters.
    const glass = smooth((t - BEAT.marble - 1) * 1.2);
    this.marbleMaterial.color.setHex(0x62c934).lerp(new THREE.Color(0xdff3ff), glass);
    this.marbleMaterial.emissive.setHex(0x1d4a10).lerp(new THREE.Color(0x000000), glass);
    this.marbleMaterial.roughness = 0.15 - 0.13 * glass; this.marbleMaterial.metalness = 0.25 * glass; this.marbleMaterial.opacity = 1 - 0.45 * glass;
    const roll = smooth((t - BEAT.marble - 3) / 3.5);
    this.marbleJelly.position.set(centre(STATION.marble), JELLY_RADIUS, 4 - roll * 9.6);
    this.marbleJelly.rotation.x = -roll * 8;
    const smash = Math.max(0, t - BEAT.marble - 6.5);
    this.rock.visible = smash === 0;
    for (const shard of this.shards) {
      shard.mesh.visible = smash > 0 && t < BEAT.seeds;
      shard.mesh.position.set(centre(STATION.marble) + shard.dir.x * smash * 3, Math.max(0.3, 1.1 + shard.dir.y * smash * 3 - 4.9 * smash * smash), -7 + shard.dir.z * smash * 3);
      shard.mesh.rotation.set(smash * 5, smash * 3, 0);
    }
    tags.push({ key: 'pu-marble', html: `<b>Glass</b><span>×${GLASS_WEIGHT} weight · ${GLASS_SECONDS} s · no wear</span>`, at: this.marbleJelly.position.clone().add(new THREE.Vector3(1.4, 1, 0)), opacity: glass * smooth((BEAT.seeds - t) * 2) });

    // Seeds: arcs drawn out, then sprouts popping up pile by pile.
    const sow = (t - BEAT.seeds - 1) / 4;
    this.seedArcs.forEach((arc, pile) => {
      const drawn = smooth((sow - pile * 0.15) * 2);
      arc.geometry.setDrawRange(0, Math.floor(drawn * 41));
      (arc.material as THREE.Material).opacity = smooth((BEAT.freeze - t) * 2);
    });
    for (const sprout of this.sprouts) { const grow = smooth((sow - 0.6 - sprout.pile * 0.15) * 3); sprout.item.visible = grow > 0.01; sprout.item.scale.setScalar(Math.max(0.01, grow)); }
    tags.push({ key: 'pu-seeds', html: `<b>${SEED_PILES} piles × ${SEEDS_PER_PILE}</b><span>${SEED_NEAR}–${SEED_FAR} m ahead · drawn ⅕ scale</span>`, at: new THREE.Vector3(centre(STATION.seeds) + 3.5, 2.5, -8), opacity: smooth((sow - 0.8) * 2) * smooth((BEAT.freeze - t) * 2) });

    // Freeze: the fan, nearest first.
    this.patches.forEach((patch, n) => {
      const row = Math.floor(n / FREEZE_SIDES.length);
      const shown = smooth((t - BEAT.freeze - 1.5 - row * 0.5) * 3);
      patch.visible = shown > 0.01; patch.scale.setScalar(Math.max(0.01, shown));
    });
    tags.push({ key: 'pu-freeze', html: `<b>${FREEZE_PATCHES} patches</b><span>${FREEZE_DISTANCES.join(' · ')} m ahead</span>`, at: new THREE.Vector3(centre(STATION.freeze) + 6, 0.5, -12), opacity: smooth((t - BEAT.freeze - 3) * 2) * smooth((BEAT.bees - t) * 2) });

    // Bees: heeling round the jelly; one flies out for the mushroom and back.
    const beeTime = t - BEAT.bees;
    const fetchOut = smooth((beeTime - 2) / 2.5), fetchBack = smooth((beeTime - 5) / 2.5);
    const target = new THREE.Vector3(centre(STATION.bees) + 5.5, 0.5, -5);
    this.fetched.position.copy(target).lerp(new THREE.Vector3(centre(STATION.bees), JELLY_RADIUS * 2, 0), fetchBack);
    this.fetched.visible = beeTime < 7.4;
    // Where bee n is at film time `at`: circling the jelly, and the first one out to the mushroom and back. A pure function of time, so
    // its heading and its contrail come from the same path.
    const beeAt = (n: number, at: number, out: THREE.Vector3) => {
      const since = at - BEAT.bees, angle = at * 1.6 + n * (Math.PI / 2);
      out.set(centre(STATION.bees) + Math.cos(angle) * 2.6, 2 + Math.sin(at * 3 + n) * 0.3, Math.sin(angle) * 2.6);
      if (n === 0) out.lerp(target.clone().add(new THREE.Vector3(0, 0.8, 0)), smooth((since - 2) / 2.5) * (1 - smooth((since - 5) / 2.5)));
      return out;
    };
    const ahead = new THREE.Vector3(), point = new THREE.Vector3();
    this.bees.forEach((bee, n) => {
      beeAt(n, t, bee.position);
      // The model faces -z: it looks away from where it is about to be, which turns its nose that way.
      beeAt(n, t + 0.05, ahead);
      bee.lookAt(point.copy(bee.position).multiplyScalar(2).sub(ahead));
      bee.visible = beeTime > -1;
      beatWings(bee, t, n * 1.9);
      const positions = this.trails[n].geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k < TRAIL_POINTS; k++) { beeAt(n, t - (k / (TRAIL_POINTS - 1)) * TRAIL_SECONDS, point); positions.setXYZ(k, point.x, point.y, point.z); }
      positions.needsUpdate = true;
      this.trails[n].visible = bee.visible;
    });
    // On the way back the bee carries it.
    if (fetchBack > 0) this.fetched.position.copy(this.bees[0].position).add(new THREE.Vector3(0, -0.45, 0));
    tags.push({ key: 'pu-bees', html: `<b>${BEE_MAX} bees</b><span>${fetchOut > 0.5 && fetchBack < 0.5 ? 'fetching' : fetchBack > 0.5 ? 'bringing it back' : 'heeling'}</span>`, at: this.bees[0].position.clone().add(new THREE.Vector3(0.8, 0.6, 0)), opacity: smooth(beeTime * 2) });

    // The camera visits each station in turn, and holds still on it while it is talked about.
    const stations: [number, number, Frame['shot']][] = [
      [0, BEAT.magnet, { azimuth: -10, elevation: 14, distance: 24, target: [0, 5, 0] }],
      [BEAT.magnet, BEAT.marble, { azimuth: -16, elevation: 50, distance: 34, target: [0, 0, 0] }],
      [BEAT.marble, BEAT.seeds, { azimuth: 32, elevation: 20, distance: 22, target: [centre(1), 1, -2] }],
      [BEAT.seeds, BEAT.freeze, { azimuth: 38, elevation: 34, distance: 30, target: [centre(2), 0, -7] }],
      [BEAT.freeze, BEAT.bees, { azimuth: -20, elevation: 62, distance: 36, target: [centre(3), 0, -7] }],
      [BEAT.bees, BEAT.end, { azimuth: 22, elevation: 30, distance: 21, target: [centre(4) + 1.5, 1.2, -2] }],
    ];
    const MOVE = 1.2;
    const frames = (pick: (shot: Frame['shot']) => number) => stations.flatMap(([from, to, shot]) => [[from + MOVE, pick(shot)], [to - MOVE, pick(shot)]] as [number, number][]);
    return {
      shot: {
        azimuth: keyframes(t, frames(shot => shot.azimuth)),
        elevation: keyframes(t, frames(shot => shot.elevation)),
        distance: keyframes(t, frames(shot => shot.distance)),
        target: [keyframes(t, frames(shot => shot.target[0])), keyframes(t, frames(shot => shot.target[1])), keyframes(t, frames(shot => shot.target[2]))],
      },
      tags,
    };
  }
}

/** At each station, the real thing in a corner while the picture explains it. */
const IN_THE_GAME = 'In the game';
const CLIPS: ClipShow[] = [
  { from: BEAT.magnet, to: BEAT.marble, layout: 'corner', clips: [{ id: 'merge', label: IN_THE_GAME }] },
  { from: BEAT.marble, to: BEAT.seeds, layout: 'corner', clips: [{ id: 'marble', label: IN_THE_GAME }] },
  { from: BEAT.seeds, to: BEAT.freeze, layout: 'corner', clips: [{ id: 'seeds', label: IN_THE_GAME }] },
  { from: BEAT.freeze, to: BEAT.bees, layout: 'corner', clips: [{ id: 'freeze', label: IN_THE_GAME }] },
  { from: BEAT.bees, to: BEAT.end, layout: 'corner', clips: [{ id: 'bees', label: IN_THE_GAME }] },
];

export const POWERUPS: ChapterDef = { id: 'powerups', title: 'Power-ups', duration: BEAT.end, narration: NARRATION, cards: CARDS, build: () => new PowerupsScene(), clips: CLIPS };
