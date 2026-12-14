/**
 * Chapter 1, "The world is a function": a window of the game's real world (sampled from the functions the game plays on) cut into
 * layers that pull apart, with a jelly rolling through it and a probe that asks each layer its question at the jelly.
 */
import * as THREE from 'three/webgpu';
import { sweetColor } from '../../render/colors.ts';
import { BIOMES, BIOME_LENGTH, BIOME_TRANSITION, MEADOW, dominantBiome } from '../../game/biomes.ts';
import { HAZARD_CELL, MUSHROOM_CELL, ROCK_CELL, WORLD_SEED } from '../../game/tuning.ts';
import { courseCenter } from '../../game/terrain.ts';
import { atmosphereAt, createAtmosphere } from '../../world/biome-looks.ts';
import { probeAt, sampleWorld, type ProbeAnswer, type WorldWindow } from '../world-sample.ts';
import { BEAT, planPath, poseAt, type Path, type WorldPose } from './world-path.ts';
import { smooth, story, type ChapterDef, type ChapterScene, type Frame, type Tag } from '../chapter.ts';
import { fadeable, setFade, standard } from '../view.ts';
import type { Card } from '../cards.ts';

/** Where in the game the picture's window sits: the meadow pond the demo's "freeze the water" scene uses. */
export const WINDOW = { s0: 8190, length: 100, halfWidth: 24, step: 1.5 } as const;
/** The terrain pool the game draws: chunks of this many metres, this many ahead of the jelly. */
const DRAWN_AHEAD_METRES = 432;
const NARRATION = story(
  [0.3, BEAT.probe, BEAT.apart, BEAT.shape, BEAT.ground, BEAT.water, BEAT.props, BEAT.air, BEAT.together, BEAT.window],
  [
    'Most games ship their levels as files. Jelly Roll ships none.',
    'Instead, wherever the jelly is, the game asks the world a few questions.',
    'Pull the world apart, and you can watch each question being answered.',
    'How high is the ground here — and how steep?',
    'What is the ground made of?',
    'Is it wet?',
    'Is anything growing here?',
    'What is the light like?',
    'Five questions, answered from nothing but a distance and a seed. That is the whole level.',
    `And they are only asked for the next ${DRAWN_AHEAD_METRES}\u00a0m. The rest of the world does not exist until you get there.`,
  ],
  BEAT.end,
);

const CARDS: Card[] = [
  {
    id: 'no-level', from: (0.5), to: (BEAT.apart), title: 'There is no level file',
    body: `The hill is not stored anywhere. Every height, pond, rock and mushroom is worked out on demand from one number — how far down the course you are — and a fixed seed (${WORLD_SEED}). The same place is always the same place, and there is nothing to load.`,
    source: 'src/game/terrain.ts',
  },
  {
    id: 'shape', layer: 'shape', from: (BEAT.shape), to: (BEAT.ground), title: '1 · The shape',
    body: 'A steady descent with gentle swells; a valley that meanders and breathes wider and narrower; banks that curve up into ridges; rolling hills and small bumps; the odd launch ramp. The jelly\'s physics asks the same function this picture does, 120 times a second.',
    source: 'terrainHeight() in src/game/terrain.ts',
  },
  {
    id: 'ground', layer: 'ground', from: (BEAT.ground), to: (BEAT.water), title: '2 · The ground',
    body: `Six biomes of ${BIOME_LENGTH} m each, blended across ${BIOME_TRANSITION} m: meadow, scree, ice, dunes, cave, lava, then round again but harder. Each has its own textures, light and wear. This stretch is meadow.`,
    source: 'src/game/biomes.ts, src/world/biome-looks.ts',
  },
  {
    id: 'liquids', layer: 'liquids', from: (BEAT.water), to: (BEAT.props), title: '3 · Water and lava',
    body: `The course is cut into ${HAZARD_CELL} m cells. Each cell is hashed: either it holds one pond, or it holds nothing. A pond is a disc cut into the ground as a basin, with its own surface level. Which liquid depends on the biome: water in the meadow, lava in the lava biome.`,
    source: 'holeInCell() in src/game/hazards.ts',
  },
  {
    id: 'props', layer: 'props', from: (BEAT.props), to: (BEAT.air), title: '4 · Mushrooms and rocks',
    body: `The same trick on finer grids: mushrooms in ${MUSHROOM_CELL} m cells, rocks in ${ROCK_CELL} m cells. A cell's coordinates are hashed into "is there one, how big, what colour". No list of objects exists; only a small record of which mushrooms you have already absorbed. (Drawn bigger here so you can see them.)`,
    source: 'src/game/mushrooms.ts, src/game/rocks.ts',
  },
  {
    id: 'air', layer: 'air', from: (BEAT.air), to: (BEAT.together), title: '5 · Light and fog',
    body: 'Each biome has its own sky, sun, light and fog distance, blended as you pass between them. This sheet stands in for it; the game draws the whole sky. In the scree there is a chance of a fog event that cuts visibility to a tenth.',
    source: 'atmosphereAt() in src/world/biome-looks.ts',
  },
  {
    id: 'window', from: (BEAT.window), to: (BEAT.end), title: 'Only what you can see is built',
    body: `The game keeps a pool of ground chunks that covers about ${DRAWN_AHEAD_METRES} m ahead of the jelly. As you roll, the chunks behind are refilled from the function for the ground ahead. Nothing is allocated while you play.`,
    source: 'src/world/terrain-mesh.ts',
  },
];

/** Gap between layers when pulled fully apart (metres). */
const LAYER_GAP = 15;
const FAINT = 0.22;
/** Mushrooms and rocks are small against a 100 m window, so they are drawn this much bigger here (the card says so). */
export const PROP_SCALE = 2.6;
/** The jelly in the picture (metres; drawn a little large, like the props). */
const JELLY_RADIUS = 1.4;
const MARKER_RADIUS = 0.55;
const PROBE_COLOR = 0xffc61a;

const DRAWN_LAYERS = [
  { id: 'shape', label: 'Shape' },
  { id: 'ground', label: 'Ground' },
  { id: 'liquids', label: 'Water' },
  { id: 'props', label: 'Mushrooms & rocks' },
  { id: 'air', label: 'Light & fog' },
] as const;

interface Layer { info: { id: string; label: string }; group: THREE.Group; materials: THREE.Material[]; opacity: (spread: number) => number }

class WorldScene implements ChapterScene {
  readonly group = new THREE.Group();
  readonly layers: Layer[] = [];
  private readonly origin = new THREE.Vector3();
  private readonly jelly: THREE.Mesh;
  private readonly probeLine: THREE.Line;
  private readonly markers: THREE.Mesh[] = [];
  private readonly atmosphere = createAtmosphere();
  private readonly path: Path;
  answer: ProbeAnswer | null = null;

  private readonly world: WorldWindow;

  constructor(world: WorldWindow) {
    this.world = world;
    const mid = world.s0 + world.length / 2;
    const midRow = Math.floor(world.rows / 2), midColumn = Math.floor(world.columns / 2);
    this.origin.set(courseCenter(mid), world.heights[midRow * world.columns + midColumn], -mid);
    const shape = this.groundGeometry();
    this.add('shape', [new THREE.Mesh(shape, standard(0x4d6a86, { flatShading: true })), new THREE.Mesh(shape, standard(0xbfe0ff, { wireframe: true }))], spread => smooth(spread * 4));
    this.add('ground', [new THREE.Mesh(shape, standard(0xffffff, { vertexColors: true }))], () => 1);
    this.add('liquids', [this.liquidMesh()], () => 1);
    this.add('props', this.propMeshes(), () => 1);
    this.add('air', [this.airMesh()], spread => smooth(spread * 4));
    this.jelly = new THREE.Mesh(new THREE.SphereGeometry(JELLY_RADIUS, 32, 20), new THREE.MeshStandardMaterial({ color: 0x62c934, roughness: 0.15, metalness: 0, emissive: 0x1f4a10 }));
    this.group.add(this.jelly);
    const lineGeometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3));
    this.probeLine = new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({ color: PROBE_COLOR, transparent: true }));
    this.group.add(this.probeLine);
    for (let n = 0; n < this.layers.length; n++) {
      const marker = new THREE.Mesh(new THREE.SphereGeometry(MARKER_RADIUS, 16, 10), new THREE.MeshBasicMaterial({ color: PROBE_COLOR, transparent: true }));
      this.markers.push(marker); this.group.add(marker);
    }
    this.path = planPath(world);
  }

  private add(id: string, meshes: THREE.Object3D[], opacity: (spread: number) => number) {
    const info = DRAWN_LAYERS.find(layer => layer.id === id)!;
    const group = new THREE.Group();
    group.add(...meshes);
    this.group.add(group);
    this.layers.push({ info, group, materials: fadeable(group), opacity });
  }

  /** The window's surface as a mesh, painted by height and slope the way the meadow looks from above. */
  private groundGeometry(): THREE.BufferGeometry {
    const { columns, rows, xs, heights, s0, step } = this.world;
    const positions = new Float32Array(columns * rows * 3), colors = new Float32Array(columns * rows * 3);
    const grass = new THREE.Color(0x6fbf45), dry = new THREE.Color(0xa9b25a), dark = new THREE.Color(0x3d7a35), pale = sweetColor(MEADOW, 0).tint;
    const tone = new THREE.Color();
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) {
        const at = j * columns + i;
        positions[at * 3] = xs[at] - this.origin.x; positions[at * 3 + 1] = heights[at] - this.origin.y; positions[at * 3 + 2] = -(s0 + j * step) - this.origin.z;
        const left = heights[j * columns + Math.max(0, i - 1)], right = heights[j * columns + Math.min(columns - 1, i + 1)];
        const slope = Math.min(1, Math.abs(right - left) / (2 * step) * 1.6);
        tone.copy(grass).lerp(dry, 0.5 + 0.5 * Math.sin(xs[at] * 0.21 + j * 0.13)).lerp(dark, slope).lerp(pale, 0.05);
        colors[at * 3] = tone.r; colors[at * 3 + 1] = tone.g; colors[at * 3 + 2] = tone.b;
      }
    }
    const index: number[] = [];
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < columns - 1; i++) {
      const a = j * columns + i, b = a + 1, c = a + columns, d = c + 1;
      index.push(a, b, c, b, d, c);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  }

  /** The surface of every pond or lava lake in the window: one flat square wherever any of a cell's corners is wet. */
  private liquidMesh(): THREE.Mesh {
    const { columns, rows, xs, wet, waterLevel, liquidKind, s0, step } = this.world;
    const positions: number[] = [], colors: number[] = [];
    const water = new THREE.Color(0x2e9fe0), lava = new THREE.Color(0xff5a14);
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < columns - 1; i++) {
      const corners = [j * columns + i, j * columns + i + 1, (j + 1) * columns + i, (j + 1) * columns + i + 1];
      const wetCorners = corners.filter(at => wet[at]);
      if (wetCorners.length === 0) continue;
      const level = Math.max(...wetCorners.map(at => waterLevel[at])) - this.origin.y;
      const colour = liquidKind[wetCorners[0]] === 4 ? lava : water;
      const quad = [[corners[0], 0, 0], [corners[2], 0, 1], [corners[1], 1, 0], [corners[1], 1, 0], [corners[2], 0, 1], [corners[3], 1, 1]] as const;
      for (const [at] of quad) { positions.push(xs[at] - this.origin.x, level, -(s0 + Math.floor(at / columns) * step) - this.origin.z); colors.push(colour.r, colour.g, colour.b); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const m = standard(0xffffff, { vertexColors: true, opacity: 0.82, side: THREE.DoubleSide, roughness: 0.15 });
    return new THREE.Mesh(geometry, m);
  }

  private propMeshes(): THREE.Object3D[] {
    const { mushrooms, rocks } = this.world;
    const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), standard(0xffffff, { roughness: 0.4, side: THREE.DoubleSide }), Math.max(1, mushrooms.length));
    const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.34, 1, 8), standard(0xf3ead0, { roughness: 0.8 }), Math.max(1, mushrooms.length));
    const stone = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), standard(0x8a8478, { flatShading: true, roughness: 0.95 }), Math.max(1, rocks.length));
    const matrix = new THREE.Matrix4(), colour = new THREE.Color();
    mushrooms.forEach((m, n) => {
      const x = m.x - this.origin.x, y = m.y - this.origin.y, z = m.z - this.origin.z;
      matrix.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(m.radius * PROP_SCALE, m.radius * 0.7 * PROP_SCALE, m.radius * PROP_SCALE));
      caps.setMatrixAt(n, matrix); caps.setColorAt(n, colour.copy(sweetColor(m.kind, m.color).tint));
      matrix.compose(new THREE.Vector3(x, y - m.radius * 0.35 * PROP_SCALE, z), new THREE.Quaternion(), new THREE.Vector3(m.radius * 0.8 * PROP_SCALE, m.radius * 0.7 * PROP_SCALE, m.radius * 0.8 * PROP_SCALE));
      stems.setMatrixAt(n, matrix);
    });
    rocks.forEach((r, n) => {
      matrix.compose(new THREE.Vector3(r.x - this.origin.x, r.y - this.origin.y, r.z - this.origin.z), new THREE.Quaternion(), new THREE.Vector3(r.radius * PROP_SCALE, r.radius * 0.8 * PROP_SCALE, r.radius * PROP_SCALE));
      stone.setMatrixAt(n, matrix);
    });
    caps.count = stems.count = mushrooms.length; stone.count = rocks.length;
    return [caps, stems, stone];
  }

  /** A faint sheet above the hill that stands for the light and the fog, which the game draws as the whole sky. */
  private airMesh(): THREE.Mesh {
    const size = this.world.halfWidth * 2.4;
    const geometry = new THREE.PlaneGeometry(size, this.world.length * 1.1);
    geometry.rotateX(-Math.PI / 2);
    return new THREE.Mesh(geometry, standard(0xd3ecf3, { opacity: 0.32, side: THREE.DoubleSide, roughness: 1 }));
  }

  update(t: number, focus: string | null): Frame {
    const pose = poseAt(t, this.path);
    this.layers.forEach((layer, n) => {
      // Layers stack upwards from the shape, each a gap above the last; together again, they sit where the game has them.
      layer.group.position.y = pose.spread * n * LAYER_GAP - (pose.spread * LAYER_GAP * (this.layers.length - 1)) / 2;
      const base = layer.opacity(pose.spread);
      layer.group.visible = base > 0.01;
      setFade(layer.materials, base * (focus === null || pose.spread < 0.3 || focus === layer.info.id ? 1 : FAINT));
    });
    this.placeProbe(pose);
    return { shot: pose.shot, tags: this.tags(pose, focus) };
  }

  /** The jelly on the ground, and while the layers are apart, a line down through them with a marker where each answers. */
  private placeProbe(pose: WorldPose) {
    this.answer = pose.probe ? probeAt(this.world, pose.probe.s, pose.probe.lateral) : null;
    this.jelly.visible = this.answer !== null;
    const shown = this.answer ? pose.probeShown : 0;
    this.probeLine.visible = shown > 0.01;
    (this.probeLine.material as THREE.Material).opacity = shown;
    if (!this.answer) { for (const marker of this.markers) marker.visible = false; return; }
    const a = this.answer, x = a.x - this.origin.x, z = -a.s - this.origin.z;
    const ground = this.layers[1].group.position.y + a.height - this.origin.y;
    const surface = a.wet ? Math.max(a.height, a.waterLevel) - this.origin.y + this.layers[1].group.position.y : ground;
    this.jelly.position.set(x, surface + JELLY_RADIUS * 0.9, z);
    this.layers.forEach((layer, n) => {
      const local = layer.info.id === 'air' ? 0 : layer.info.id === 'liquids' && a.wet ? a.waterLevel - this.origin.y : a.height - this.origin.y;
      this.markers[n].position.set(x, layer.group.position.y + local, z);
      this.markers[n].visible = shown > 0.01;
      (this.markers[n].material as THREE.Material).opacity = shown;
    });
    const bottom = this.markers[0].position.y, top = this.markers[this.markers.length - 1].position.y;
    const line = this.probeLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    line.setXYZ(0, x, bottom, z); line.setXYZ(1, x, top + 4, z); line.needsUpdate = true;
  }

  /** What each layer says at the jelly, in the words the page shows beside it. */
  private answerOf(id: string): string {
    const a = this.answer;
    if (!a) return '';
    if (id === 'shape') return `terrainHeight() → ${a.height.toFixed(1)} m · ${Math.round(a.slope * 100)}% slope`;
    if (id === 'ground') return BIOMES[dominantBiome(a.s)].name;
    if (id === 'liquids') return a.wet ? `water, surface at ${a.waterLevel.toFixed(1)} m` : 'dry';
    if (id === 'props') return a.prop ? `${a.prop.kind}, ${(a.prop.radius * 2).toFixed(1)} m across` : 'nothing here';
    atmosphereAt(a.s, this.atmosphere);
    return `fog from ${Math.round(this.atmosphere.fogStart * 100)}% of the view`;
  }

  /** Each layer's name and its answer float beside the marker where the line crosses it (or at its corner with no jelly). */
  private tags(pose: WorldPose, focus: string | null): Tag[] {
    const reveal = smooth((pose.spread - 0.5) * 3);
    return this.layers.map((layer, n) => {
      const at = this.answer && pose.probeShown > 0.5 ? this.markers[n].position.clone() : new THREE.Vector3(this.world.halfWidth * 0.9, layer.group.position.y, -this.world.length * 0.5);
      const text = pose.probeShown > 0.5 ? this.answerOf(layer.info.id) : '';
      return { key: `world-${layer.info.id}`, html: `<b>${layer.info.label}</b>${text ? `<span>${text}</span>` : ''}`, at, focus: focus === layer.info.id, opacity: reveal };
    });
  }
}

export const WORLD: ChapterDef = {
  id: 'world', title: 'The world is a function', duration: BEAT.end, narration: NARRATION, cards: CARDS,
  intro: { seconds: 6, text: 'Here is the game: a jelly rolling down a meadow, and through a pond.', layout: 'full', clips: [{ id: 'pond', label: 'In the game' }] },
  build: () => new WorldScene(sampleWorld(WINDOW.s0, WINDOW.length, WINDOW.halfWidth, WINDOW.step)),
};
