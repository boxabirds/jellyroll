/**
 * Chapter 5, "Sound": the three kinds of sound in the game as three layers. The recorded layer is the real audition (every recording
 * tried for each moment, lit where the game uses it); the synthesised layer is waveforms rendered by the game's own ZzFX recipes; the
 * drone layer is the JP-8 filter's real response to speed.
 */
import * as THREE from 'three/webgpu';
import { CRUISE_SPEED } from '../../game/tuning.ts';
import { CUTOFF_FAST, CUTOFF_SLOW, DRONE_NOTES, droneCutoff } from '../../audio/drone.ts';
import { landingVariants, mergeVariants, type SampleVariant } from '../../audio/sample-sounds.ts';
import { CAVE, DUNES, ICE, LAVA, MEADOW } from '../../game/biomes.ts';
import { renderLayers } from '../../audio/sfx-render.ts';
import { jumpSquish, magnetPickup, seedSpray } from '../../audio/sfx-sounds.ts';
import { AUDITIONS } from '../auditions.ts';
import { keyframes } from '../timeline.ts';
import { smooth, story, type ChapterDef, type ChapterScene, type Frame, type Tag } from '../chapter.ts';
import { fadeable, setFade, standard } from '../view.ts';
import type { Card } from '../cards.ts';

const BEAT = { apart: 5, recorded: 11, gaps: 22, recipes: 33, synth: 43, drone: 53, end: 64 } as const;
const LAYER_GAP = 5.5;
const FAINT = 0.07;
const PANEL = { width: 16, depth: 10 } as const;
const KMH_PER_MS = 3.6;
/** The waveforms are drawn from this many points. */
const WAVE_POINTS = 260;
const SAMPLE_RATE = 44100;
const MIDI_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const midiName = (note: number) => `${MIDI_NAMES[note % 12]}${Math.floor(note / 12) - 1}`;

/** A landing this hard (0..1) or harder plays the hard recipes. */
const HARDEST_LANDING = 1;
/**
 * What the game plays today for each moment auditioned. The jump, the magnet and the seed packet have no recorded recipe: they were
 * synthesised instead. (The crystal was a scree collectible when it was auditioned; it now grows in the cave.)
 */
const PLAYED: Readonly<Record<string, readonly SampleVariant[]>> = {
  'Merge: jelly mushroom (meadow)': mergeVariants(MEADOW) ?? [],
  'Merge: snowball (ice)': mergeVariants(ICE) ?? [],
  'Merge: cactus (dunes)': mergeVariants(DUNES) ?? [],
  'Merge: crystal (scree)': mergeVariants(CAVE) ?? [],
  'Merge: ember (lava)': mergeVariants(LAVA) ?? [],
  'Landing, soft': landingVariants(0),
  'Landing, hard': landingVariants(HARDEST_LANDING),
};
const playedFiles = (title: string) => new Set((PLAYED[title] ?? []).flatMap(variant => variant.map(layer => layer.file)));
/** For each moment auditioned: how many recordings were tried, and how many of them that moment's sound uses now. */
export const AUDITION_SUMMARY = AUDITIONS.map(audition => {
  const files = playedFiles(audition.title);
  return { title: audition.title, tried: audition.files.length, kept: audition.files.filter(file => files.has(file)).length, synthesised: !(audition.title in PLAYED), gap: audition.note.startsWith('GAP') };
});
const tried = AUDITION_SUMMARY.reduce((sum, row) => sum + row.tried, 0);

const NARRATION = story(
  [0.3, BEAT.apart, BEAT.recorded, BEAT.gaps, BEAT.recipes, BEAT.synth, BEAT.drone],
  [
    'Every merge, landing, splash and hiss needed a sound.',
    'There are three kinds of sound in the game, stacked on top of each other.',
    `Recorded sounds came first: ${AUDITIONS.length} moments of the game, ${tried} free recordings tried between them, side by side.`,
    'Some moments had no good match: no spring for the cactus, no fire for the ember. They were marked as gaps, then filled by layering what there was.',
    'A merge sound is a recipe of layers. Each time, one recipe is picked at random and nudged in pitch, and bigger things play lower. No two are the same.',
    'The jump, the magnet and the seed packet are synthesised on the spot. Nothing to download, so they can never be missing.',
    'Underneath runs a drone on the JP-8 synth. Its filter opens with speed: fast sounds like rushing air, slow sounds muffled.',
  ],
  BEAT.end,
);

const CARDS: Card[] = [
  {
    id: 'recorded', layer: 'recorded', from: BEAT.recorded, to: BEAT.gaps, title: '1 · Recorded (CC0)',
    body: `Candidates came from free CC0 packs — Kenney and OpenGameArt (and one from Freesound, for the marble) — and were put on one page to listen to side by side. Each row here is a moment; each tile a recording tried; lit tiles are the ones the game plays. Every file's source and licence evidence is listed.`,
    source: 'src/audio/samples/CREDITS.md, src/audio/sample-sounds.ts',
  },
  {
    id: 'gaps', layer: 'recorded', from: BEAT.gaps, to: BEAT.recipes, title: 'Filling the gaps',
    body: 'The notes from the audition say it plainly: "GAP: no boing or spring in these packs" (cactus), "GAP: no fire or hiss in these packs" (ember). The cactus became a grass crunch laid over wet mud; the ember, mud and slime slowed to about ¾ speed with a deep bubble under them. Fire and steam recordings from two more CC0 packs now cover the lava and the steam vents.',
    source: 'CACTUS, EMBER in src/audio/sample-sounds.ts',
  },
  {
    id: 'recipes', layer: 'recorded', from: BEAT.recipes, to: BEAT.synth, title: 'Recipes, not files',
    body: 'A variant is a list of layers: which file, how fast, how loud, how long after the start. The jelly mushroom has three, the crystal eight. One is chosen at random and played up to 6% faster or slower; small things play up to 25% faster, big ones 20% slower, and a quick run of merges climbs in pitch.',
    source: 'src/audio/sample-sounds.ts, src/audio/sound.ts',
  },
  {
    id: 'synth', layer: 'synth', from: BEAT.synth, to: BEAT.drone, title: '2 · Synthesised (ZzFX)',
    body: 'ZzFX by Frank Force is a tiny sound generator: a sound is a short list of numbers. The game renders them into plain audio buffers at start-up, so these sounds need no files. These waveforms are rendered by the same code, here, in your browser.',
    source: 'src/audio/sfx-sounds.ts, src/audio/zzfx/',
  },
  {
    id: 'drone', layer: 'drone', from: BEAT.drone, to: BEAT.end, title: '3 · The drone (JP-8)',
    body: `JP-8 is the author's own synth engine, written in Rust and compiled to WebAssembly, run in an AudioWorklet. The patch holds ${DRONE_NOTES.map(midiName).join(', ')} — an open fifth — on two detuned saws. Nothing retriggers; only the filter moves, from ${CUTOFF_SLOW} Hz at a crawl to ${CUTOFF_FAST} Hz at ${Math.round(CRUISE_SPEED * KMH_PER_MS)} km/h.`,
    source: 'src/audio/drone.ts, src/audio/jp8-worklet.js',
  },
];

/** A waveform as points across `width`, `height` tall (peak-normalised). */
function waveform(samples: Float32Array, width: number, height: number): number[] {
  const points: number[] = [];
  let peak = 1e-6;
  for (const value of samples) peak = Math.max(peak, Math.abs(value));
  const per = Math.max(1, Math.floor(samples.length / WAVE_POINTS));
  for (let n = 0; n < WAVE_POINTS; n++) {
    let biggest = 0;
    for (let k = n * per; k < Math.min(samples.length, (n + 1) * per); k++) if (Math.abs(samples[k]) > Math.abs(biggest)) biggest = samples[k];
    points.push((n / WAVE_POINTS - 0.5) * width, 0.05, (biggest / peak) * height * 0.5);
  }
  return points;
}

const line = (points: number[], color: number) => new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)), new THREE.LineBasicMaterial({ color, transparent: true }));

interface SoundLayer { id: string; label: string; group: THREE.Group; materials: THREE.Material[] }

class SoundScene implements ChapterScene {
  readonly group = new THREE.Group();
  private readonly layers: SoundLayer[] = [];
  private readonly tiles: { mesh: THREE.Mesh; row: number; kept: boolean; gap: boolean }[] = [];
  private readonly dot: THREE.Mesh;
  private readonly curveWidth = PANEL.width * 0.8;
  private readonly curveHeight = PANEL.depth * 0.6;

  constructor() {
    // Bottom: the drone's filter curve, cutoff against speed.
    const drone = this.panel(0x1b2440);
    const curve: number[] = [];
    const top = CRUISE_SPEED * 1.15;
    for (let n = 0; n <= 120; n++) { const speed = (n / 120) * top; curve.push((n / 120 - 0.5) * this.curveWidth, 0.06, this.curveHeight / 2 - ((droneCutoff(speed) - CUTOFF_SLOW) / (CUTOFF_FAST - CUTOFF_SLOW)) * this.curveHeight); }
    drone.add(line(curve, 0xffc61a));
    this.dot = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 10), standard(0x62c934, { emissive: 0x2a6a10 }));
    drone.add(this.dot);
    this.add('drone', 'Drone · JP-8', drone);

    // Middle: three synthesised sounds, rendered by the game's own ZzFX recipes (a fixed "random" so the film never changes).
    const synth = this.panel(0x1f2a1f);
    const steady = () => 0.5;
    [jumpSquish(steady), magnetPickup(steady), seedSpray(steady)].forEach((layers, n) => {
      const wave = line(waveform(renderLayers(layers, SAMPLE_RATE), PANEL.width * 0.85, 2.2), [0x9be06a, 0xe8323c, 0xd9ad70][n]);
      wave.position.z = (n - 1) * 3; synth.add(wave);
    });
    this.add('synth', 'Synthesised · ZzFX', synth);

    // Top: the audition grid.
    const recorded = this.panel(0x2a1f24);
    const widest = Math.max(...AUDITIONS.map(a => a.files.length));
    const cell = PANEL.width * 0.9 / widest, rowStep = PANEL.depth * 0.9 / AUDITIONS.length;
    AUDITIONS.forEach((audition, row) => {
      const gap = audition.note.startsWith('GAP');
      const files = playedFiles(audition.title);
      audition.files.forEach((file, column) => {
        const kept = files.has(file);
        const tile = new THREE.Mesh(new THREE.BoxGeometry(cell * 0.82, 0.18, rowStep * 0.72), standard(0x46505e, { roughness: 0.6 }));
        tile.position.set(-PANEL.width * 0.45 + cell * (column + 0.5), 0.1, -PANEL.depth * 0.45 + rowStep * (row + 0.5));
        recorded.add(tile);
        this.tiles.push({ mesh: tile, row, kept, gap });
      });
    });
    this.add('recorded', 'Recorded · CC0', recorded);
  }

  private panel(color: number): THREE.Group {
    const group = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(PANEL.width, 0.1, PANEL.depth), standard(color, { roughness: 0.9, opacity: 0.92 }));
    group.add(slab);
    return group;
  }

  private add(id: string, label: string, group: THREE.Group) {
    this.group.add(group);
    this.layers.push({ id, label, group, materials: fadeable(group) });
  }

  update(t: number, focus: string | null): Frame {
    const spread = keyframes(t, [[0, 0.15], [BEAT.apart, 0.15], [BEAT.recorded, 1]]);
    this.layers.forEach((layer, n) => {
      layer.group.position.y = (n - 1) * LAYER_GAP * spread;
      setFade(layer.materials, focus === null || focus === layer.id ? 1 : FAINT);
    });
    // Tiles light as the audition plays out: the kept ones gold; at the gaps, the gap rows red.
    const lit = smooth((t - BEAT.recorded - 2) / 4);
    const showGaps = smooth((t - BEAT.gaps) * 1.5) * smooth((BEAT.recipes + 1 - t) * 1.5);
    for (const tile of this.tiles) {
      const material = tile.mesh.material as THREE.MeshStandardMaterial;
      material.color.setHex(0x46505e);
      if (tile.kept) material.color.lerp(new THREE.Color(0xffc61a), lit);
      if (tile.gap) material.color.lerp(new THREE.Color(0xe8323c), showGaps * 0.8);
      tile.mesh.scale.y = 1 + (tile.kept ? lit * 2 : 0);
    }
    // The drone's dot rides the curve as the speed rises and falls.
    const speed = CRUISE_SPEED * 1.15 * (0.5 - 0.5 * Math.cos(Math.max(0, t - BEAT.drone) * 0.9));
    const share = speed / (CRUISE_SPEED * 1.15);
    const cutoff = droneCutoff(speed);
    this.dot.position.set((share - 0.5) * this.curveWidth, 0.3, this.curveHeight / 2 - ((cutoff - CUTOFF_SLOW) / (CUTOFF_FAST - CUTOFF_SLOW)) * this.curveHeight);

    const reveal = smooth((spread - 0.5) * 3);
    const tags: Tag[] = this.layers.map(layer => ({ key: `sound-${layer.id}`, html: `<b>${layer.label}</b>`, at: new THREE.Vector3(PANEL.width / 2 + 0.3, layer.group.position.y + 0.3, PANEL.depth / 2), focus: focus === layer.id, opacity: reveal }));
    const rowStep = PANEL.depth * 0.9 / AUDITIONS.length;
    const rowsShown = smooth((t - BEAT.recorded - 1) * 1.5) * smooth((BEAT.synth - t) * 1.5);
    AUDITION_SUMMARY.forEach((row, n) => tags.push({
      key: `sound-row-${n}`, html: `<b>${row.title}</b><span>${row.synthesised ? `none of ${row.tried}: synthesised` : `${row.kept} of ${row.tried} used`}${row.gap ? ' · gap' : ''}</span>`,
      at: new THREE.Vector3(-PANEL.width / 2 - 0.2, this.layers[2].group.position.y + 0.2, -PANEL.depth * 0.45 + rowStep * (n + 0.5)), opacity: rowsShown, focus: row.gap && showGaps > 0.5, wideOnly: true,
    }));
    const names = ['Jump', 'Magnet', 'Seed packet'];
    names.forEach((name, n) => tags.push({ key: `sound-wave-${n}`, html: `<b>${name}</b>`, at: new THREE.Vector3(-PANEL.width * 0.45, this.layers[1].group.position.y + 0.3, (n - 1) * 3 - 0.8), opacity: smooth((t - BEAT.synth) * 1.5) * smooth((BEAT.drone + 2 - t)) }));
    tags.push({ key: 'sound-cutoff', html: `<b>${Math.round(cutoff)} Hz</b><span>at ${Math.round(speed * KMH_PER_MS)} km/h</span>`, at: this.dot.position.clone().add(new THREE.Vector3(0.4, this.layers[0].group.position.y + 0.4, 0)), opacity: smooth((t - BEAT.drone) * 1.5) });

    return {
      shot: {
        azimuth: keyframes(t, [[0, -20], [BEAT.recorded, -8], [BEAT.synth, 10], [BEAT.end, 0]]),
        elevation: keyframes(t, [[0, 28], [BEAT.apart, 22], [BEAT.recorded, 50], [BEAT.synth - 1, 50], [BEAT.synth + 1, 42], [BEAT.drone - 1, 42], [BEAT.drone + 1, 50]]),
        distance: keyframes(t, [[0, 30], [BEAT.apart, 34], [BEAT.recorded, 21], [BEAT.synth - 1, 21], [BEAT.synth + 1, 19], [BEAT.drone - 1, 19], [BEAT.drone + 1, 18]]),
        // The camera rides to the layer being talked about.
        target: [0, keyframes(t, [[BEAT.apart, 0], [BEAT.recorded, LAYER_GAP], [BEAT.synth - 1, LAYER_GAP], [BEAT.synth + 1, 0], [BEAT.drone - 1, 0], [BEAT.drone + 1, -LAYER_GAP]]), 0],
      },
      tags,
    };
  }
}

export const SOUND: ChapterDef = { id: 'sound', title: 'Sound', duration: BEAT.end, narration: NARRATION, cards: CARDS, build: () => new SoundScene() };
