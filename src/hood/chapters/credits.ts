/**
 * Chapter 7, "Credits": the game's source folders pulled apart, and each piece of other people's work (and the author's own earlier
 * projects) tagged on the folder it lives in. Everything here is from NOTICE.md and the credits files it points to.
 */
import * as THREE from 'three/webgpu';
import { GAME_REPO_URL, JELLY_TECH_URL } from '../../app/splash-links.ts';
import { keyframes } from '../timeline.ts';
import { smooth, story, type ChapterDef, type ChapterScene, type Frame, type Tag } from '../chapter.ts';
import { fadeable, setFade, standard } from '../view.ts';
import type { Card } from '../cards.ts';

const BEAT = { apart: 4, jelly: 5, sweets: 14, assets: 23, stack: 33, open: 40, end: 50 } as const;
const repo = GAME_REPO_URL.replace(/^https:\/\//, '');

/** The folders, bottom to top, and what each holds (from README "How it is put together"). */
const FOLDERS = [
  { id: 'worker', label: 'worker/', note: 'the score referee', color: 0xf38020 },
  { id: 'app', label: 'src/app/', note: 'input, screens, the frame loop', color: 0x8a7fd0 },
  { id: 'audio', label: 'src/audio/', note: 'recorded, synthesised, drone', color: 0xd9ad70 },
  { id: 'render', label: 'src/render/', note: 'WebGPU, the jelly material', color: 0x3a8bff },
  { id: 'world', label: 'src/world/', note: 'drawing the world', color: 0x6fbf45 },
  { id: 'game', label: 'src/game/', note: 'the simulation, no graphics', color: 0xe8323c },
] as const;
type FolderId = typeof FOLDERS[number]['id'];

/** Who made what, on which folder, and when in the chapter it is named. */
const CREDIT_LINES: readonly { folder: FolderId; from: number; html: string }[] = [
  { folder: 'render', from: BEAT.jelly, html: '<b>Jelly Baby</b><span>Scott Sun · GPL-3.0</span>' },
  { folder: 'render', from: BEAT.sweets, html: '<b>xiuxiueig, piece 2</b><span>colours, patterns, merge rule</span>' },
  { folder: 'world', from: BEAT.sweets, html: '<b>Unix Jelly</b><span>the giant letters · Titan One (OFL)</span>' },
  { folder: 'world', from: BEAT.assets, html: '<b>ambientCG</b><span>ground textures · CC0</span>' },
  { folder: 'audio', from: BEAT.assets, html: '<b>Kenney · OpenGameArt · Freesound</b><span>recordings · CC0</span>' },
  { folder: 'audio', from: BEAT.assets + 2, html: '<b>ZzFX</b><span>Frank Force · MIT · and JP-8</span>' },
  { folder: 'game', from: BEAT.stack, html: '<b>three.js</b><span>on WebGPU · MIT</span>' },
  { folder: 'worker', from: BEAT.stack, html: '<b>Cloudflare</b><span>Workers · D1 · Turnstile</span>' },
];

const NARRATION = story(
  [0.3, BEAT.jelly, BEAT.sweets, BEAT.assets, BEAT.stack, BEAT.open],
  [
    'Nothing here was made alone.',
    'The jelly\'s see-through skin, and the renderer under it, come from Scott Sun\'s Jelly Baby — open source, under the GPL.',
    'The sweets\' colours, patterns and merge rule come from piece 2 of xiuxiueig. The giant letters come from Unix Jelly, set in Titan One.',
    'The ground textures are free from ambientCG; the recordings are free from Kenney, OpenGameArt and Freesound. ZzFX is Frank Force\'s; the drone is the author\'s own JP-8.',
    'It is drawn with three.js on WebGPU, and refereed by a Cloudflare Worker.',
    `And all of it is open source. Read it, change it, roll further: ${repo}`,
  ],
  BEAT.end,
);

const CARDS: Card[] = [
  {
    id: 'jelly-baby', from: BEAT.jelly, to: BEAT.sweets, title: 'Jelly Baby',
    body: `Jelly Roll is a derivative work of Scott Sun's Jelly Baby (${JELLY_TECH_URL.replace(/^https:\/\//, '')}), GPL-3.0. The renderer, its failure handling, the HDR environment, the transmissive jelly material, local reflections, bloom and grade are adapted from it; every adapted file says what changed.`,
    source: 'NOTICE.md',
  },
  {
    id: 'own', from: BEAT.sweets, to: BEAT.assets, title: 'The author\'s earlier work',
    body: 'Piece 2 of xiuxiueig (GPL-3.0) gave the colours, the layered and bit patterns (re-expressed on the skin) and the volume-keeping merge. Unix Jelly (GPL-3.0) gave the squishy letters, themselves a port of Jelly Baby\'s soft body; their shapes are Titan One, SIL Open Font License.',
    source: 'NOTICE.md',
  },
  {
    id: 'assets', from: BEAT.assets, to: BEAT.stack, title: 'Free to use',
    body: 'Every recording and ground texture is CC0 (public domain): no credit required, but every source is listed with its licence evidence. ZzFX is MIT, vendored with its licence. JP-8 is Apache-2.0, vendored as compiled WebAssembly, unmodified.',
    source: 'src/audio/samples/CREDITS.md, src/assets/ground/README.md',
  },
  {
    id: 'open', from: BEAT.open, to: BEAT.end, title: 'GPL-3.0',
    body: `The whole game, this page included, is free software under the GNU GPL v3. If you share a changed version, share its source too. ${GAME_REPO_URL}`,
    source: 'LICENSE, NOTICE.md',
  },
];

/** On a tall screen a credit stays up this many seconds, so the newest few are readable. */
const RECENT = 9;
const BLOCK = { width: 7, height: 0.8, depth: 4, gap: 1.6 } as const;

class CreditsScene implements ChapterScene {
  readonly group = new THREE.Group();
  /** Asks the view whether the screen is tall (where only the newest credits fit). */
  isTall: () => boolean = () => false;
  private readonly blocks: { id: FolderId; mesh: THREE.Mesh; materials: THREE.Material[] }[] = [];

  constructor() {
    for (const folder of FOLDERS) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(BLOCK.width, BLOCK.height, BLOCK.depth), standard(folder.color, { roughness: 0.55, emissive: folder.color, emissiveIntensity: 0.12 }));
      this.group.add(mesh);
      this.blocks.push({ id: folder.id, mesh, materials: fadeable(mesh) });
    }
  }

  update(t: number): Frame {
    const tall = this.isTall();
    const spread = keyframes(t, [[0, 0], [BEAT.apart, 0], [BEAT.jelly, 1], [BEAT.open, 1], [BEAT.open + 3, 0.15]]);
    const count = this.blocks.length;
    const tags: Tag[] = [];
    // Each credit stacks on the right of its folder, in the order it is named.
    const onFolder = new Map<FolderId, number>();
    this.blocks.forEach((block, n) => {
      const y = (n - (count - 1) / 2) * (BLOCK.height + BLOCK.gap * spread);
      block.mesh.position.set(0, y, 0);
      block.mesh.rotation.y = 0.15 * Math.sin(t * 0.4 + n);
      const named = CREDIT_LINES.some(credit => credit.folder === block.id && t >= credit.from && t < BEAT.open);
      setFade(block.materials, t < BEAT.jelly || named || t >= BEAT.open ? 1 : 0.35);
      const folder = FOLDERS[n];
      tags.push({ key: `credit-folder-${folder.id}`, html: `<b>${folder.label}</b><span>${folder.note}</span>`, at: new THREE.Vector3(-BLOCK.width / 2 - 0.2, y + 0.3, BLOCK.depth / 2), opacity: smooth((spread - 0.4) * 3), wideOnly: true });
    });
    for (const credit of CREDIT_LINES) {
      const n = FOLDERS.findIndex(folder => folder.id === credit.folder);
      const slot = onFolder.get(credit.folder) ?? 0;
      onFolder.set(credit.folder, slot + 1);
      const y = this.blocks[n].mesh.position.y;
      tags.push({ key: `credit-${credit.html}`, html: credit.html, at: new THREE.Vector3(BLOCK.width / 2 + 0.4, y + 0.55 - slot * 0.95, 0), opacity: smooth((t - credit.from) * 1.5) * smooth((BEAT.open + 1 - t) * 1.5) * (tall ? smooth((credit.from + RECENT - t) * 1.5) : 1), focus: t - credit.from < 4, flip: false });
    }
    tags.push({ key: 'credit-repo', html: `<b>${repo}</b><span>GPL-3.0 · this page included</span>`, at: new THREE.Vector3(-1.8, (count / 2) * BLOCK.height + 1.4, 0), opacity: smooth((t - BEAT.open - 1) * 1.5), focus: true });
    return {
      shot: {
        azimuth: keyframes(t, [[0, -30], [BEAT.jelly, -14], [BEAT.stack, 12], [BEAT.end, 0]]),
        elevation: keyframes(t, [[0, 26], [BEAT.jelly, 12], [BEAT.open, 12], [BEAT.end, 20]]),
        distance: keyframes(t, [[0, 18], [BEAT.jelly, 25], [BEAT.open, 25], [BEAT.end, 17]]),
        target: [keyframes(t, [[BEAT.jelly, 2.5], [BEAT.open, 2.5], [BEAT.open + 3, 0]]), 0, 0],
      },
      tags,
    };
  }
}

export const CREDITS: ChapterDef = { id: 'credits', title: 'Credits', duration: BEAT.end, narration: NARRATION, cards: CARDS, build: view => { const scene = new CreditsScene(); scene.isTall = () => view.tall; return scene; } };
