/**
 * Chapter 6, "The score referee": the browser, the Worker and the database, with the messages between them; then the one rule that
 * matters, drawn from the shared run rules: a distance is only believed if top speed could have covered it in the server's own time.
 */
import * as THREE from 'three/webgpu';
import { FLOOD_ALLOWANCE, FLOOD_WINDOW_SECONDS, HEARTBEAT_SECONDS, MAX_RUN_SECONDS, NAME_MAX_LETTERS, SLACK_METRES, SPEED_TOLERANCE, maxDistance } from '../../shared/run-rules.ts';
import { MAX_SPEED_KMH } from '../../game/tuning.ts';
import { keyframes } from '../timeline.ts';
import { smooth, story, type ChapterDef, type ChapterScene, type Frame, type Tag } from '../chapter.ts';
import { standard } from '../view.ts';
import type { Card } from '../cards.ts';

const BEAT = { register: 6, beats: 15, clock: 24, refuse: 34, gaps: 44, honest: 52, end: 60 } as const;
const NODE_X = { browser: -9, worker: 0, database: 9 } as const;
/** The graph: this many seconds of a run across, drawn this wide and tall (scene units). */
const GRAPH = { seconds: 600, width: 16, height: 8, y: 6, z: -6 } as const;
/** The honest roll drawn: its average speed (m/s), and the stretch where the page was hidden (seconds into the run). */
const HONEST_SPEED = 27;
const HIDDEN = { from: 300, to: 420 } as const;
/** The fake claim: this far, this many seconds in. */
const FAKE = { seconds: 180, metres: 22_000 } as const;
const MINUTE = 60, HOUR = 3600;
/** The lines of the graph are tubes (a WebGPU line is one pixel wide): drawn through this many points, in this many segments. */
const CURVE_POINTS = 120, TUBE_SEGMENTS = 240, TUBE_SIDES = 6;
/** Indices in one segment of a tube: two triangles per side. */
const INDICES_PER_SEGMENT = TUBE_SIDES * 6;

const NARRATION = story(
  [0.3, BEAT.register, BEAT.beats, BEAT.clock, BEAT.refuse, BEAT.gaps, BEAT.honest],
  [
    'The score is the one thing the browser is never trusted with.',
    'When a roll starts, a small server on Cloudflare registers it and hands back a signed token.',
    'While you roll, the game checks in every few seconds with how far it has got.',
    'The server keeps its own clock. A distance is only believed if top speed could have covered it in the time the server measured.',
    'Claim more, and the score is refused. A token is spent once, and cannot be forged.',
    'Gaps are fine: a hidden tab, a locked phone, a crash and a restart. Only the impossible is refused.',
    'It will not stop a patient cheat. It stops the one-line fake score, and never punishes an honest roll.',
  ],
  BEAT.end,
);

const CARDS: Card[] = [
  {
    id: 'token', from: BEAT.register, to: BEAT.beats, title: 'A signed token',
    body: 'The Worker writes the run into its D1 database with the server\'s time, and returns runId.startTime.signature, signed with HMAC-SHA256 and a secret the browser never sees. Change one character and it is refused.',
    source: 'worker/src/token.ts, worker/src/runs.ts',
  },
  {
    id: 'beats', from: BEAT.beats, to: BEAT.clock, title: 'Checking in',
    body: `Every ${HEARTBEAT_SECONDS} s while the page is showing, the game sends its token and its distance. The server keeps the furthest distance it has been told, and when it heard it.`,
    source: 'src/app/run-session.ts, recordHeartbeat() in worker/src/runs.ts',
  },
  {
    id: 'clock', from: BEAT.clock, to: BEAT.gaps, title: 'The one rule',
    body: `most metres = seconds × ${MAX_SPEED_KMH} km/h × ${1 + SPEED_TOLERANCE} + ${SLACK_METRES} m, measured from the run's start and from the last check-in, on the server's clock. A run may be up to ${MAX_RUN_SECONDS / HOUR} hours old. Browser and server share the one definition.`,
    source: 'maxDistance() in src/shared/run-rules.ts',
  },
  {
    id: 'gaps', from: BEAT.gaps, to: BEAT.honest, title: 'Gaps are not cheating',
    body: 'Silence between check-ins is never held against a roll, and a restart from a saved copy a few seconds behind the last check-in is fine.',
    source: 'impossible() in worker/src/runs.ts',
  },
  {
    id: 'honest', from: BEAT.honest, to: BEAT.end, title: 'And the rest',
    body: `Names are ${NAME_MAX_LETTERS} letters or digits, checked against a blocked list. A Turnstile check asks if you are a person. One address may post ${FLOOD_ALLOWANCE} scores per ${FLOOD_WINDOW_SECONDS / MINUTE} minutes, and addresses are hashed with a secret, never stored. Rolls that used a debug key are never offered.`,
    source: 'worker/src/',
  },
];

/** The honest roll's distance at `seconds` (it pauses while the page is hidden). */
export function honestDistance(seconds: number): number {
  const moving = Math.min(seconds, HIDDEN.from) + Math.max(0, seconds - HIDDEN.to);
  return moving * HONEST_SPEED;
}

const toGraph = (seconds: number, metres: number, top: number) =>
  new THREE.Vector3((seconds / GRAPH.seconds - 0.5) * GRAPH.width, GRAPH.y + (metres / top - 0.5) * GRAPH.height, GRAPH.z);

class RefereeScene implements ChapterScene {
  readonly group = new THREE.Group();
  private readonly packets: THREE.Mesh[] = [];
  private readonly honest: THREE.Mesh;
  private readonly limit: THREE.Mesh;
  private readonly nodes: THREE.Mesh[] = [];
  private readonly fake: THREE.Mesh;
  private readonly top = maxDistance(GRAPH.seconds);
  private readonly graph = new THREE.Group();

  constructor() {
    const browser = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 0.3), standard(0x3a8bff, { roughness: 0.4 }));
    browser.position.set(NODE_X.browser, 1.4, 0);
    const worker = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.6), standard(0xf38020, { roughness: 0.4 }));
    worker.position.set(NODE_X.worker, 1.3, 0);
    const database = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.4, 32), standard(0x9fb2bc, { roughness: 0.5 }));
    database.position.set(NODE_X.database, 1.2, 0);
    this.group.add(browser, worker, database);
    this.nodes.push(browser, worker, database);
    for (let n = 0; n < 6; n++) {
      const packet = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 10), standard(0xffc61a, { emissive: 0x6a4a00 }));
      this.group.add(packet); this.packets.push(packet);
    }
    const curve = (distance: (seconds: number) => number) => new THREE.CatmullRomCurve3(Array.from({ length: CURVE_POINTS + 1 }, (_, n) => toGraph((n / CURVE_POINTS) * GRAPH.seconds, distance((n / CURVE_POINTS) * GRAPH.seconds), this.top)));
    this.limit = new THREE.Mesh(new THREE.TubeGeometry(curve(maxDistance), TUBE_SEGMENTS, 0.09, TUBE_SIDES), standard(0xffc61a, { emissive: 0x6a4a00 }));
    this.honest = new THREE.Mesh(new THREE.TubeGeometry(curve(honestDistance), TUBE_SEGMENTS, 0.09, TUBE_SIDES), standard(0x62c934, { emissive: 0x1d4a10 }));
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(GRAPH.width + 1, GRAPH.height + 1), standard(0x1b2232, { opacity: 0.85, roughness: 1 }));
    frame.position.set(0, GRAPH.y, GRAPH.z - 0.05);
    const hidden = new THREE.Mesh(new THREE.PlaneGeometry(((HIDDEN.to - HIDDEN.from) / GRAPH.seconds) * GRAPH.width, GRAPH.height), standard(0x3a4560, { opacity: 0.7, roughness: 1 }));
    hidden.position.set(((HIDDEN.from + HIDDEN.to) / 2 / GRAPH.seconds - 0.5) * GRAPH.width, GRAPH.y, GRAPH.z - 0.02);
    this.fake = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 10), standard(0xe8323c, { emissive: 0x6a0000 }));
    this.fake.position.copy(toGraph(FAKE.seconds, FAKE.metres, this.top));
    this.graph.add(frame, hidden, this.limit, this.honest, this.fake);
    this.group.add(this.graph);
  }

  /** A packet on its way from one node to another, `share` of the way (an arc over the gap). */
  private fly(packet: THREE.Mesh, from: number, to: number, share: number) {
    packet.visible = share > 0 && share < 1;
    packet.position.set(from + (to - from) * share, 2.8 + Math.sin(Math.PI * share) * 1.4, 0);
  }

  update(t: number): Frame {
    const tags: Tag[] = [];
    for (const packet of this.packets) packet.visible = false;
    // Registering: the request, the row, the token back.
    const register = (t - BEAT.register - 0.5) / 2.5;
    if (register > 0 && register < 3) {
      this.fly(this.packets[0], NODE_X.browser, NODE_X.worker, register);
      this.fly(this.packets[1], NODE_X.worker, NODE_X.database, register - 1);
      this.fly(this.packets[2], NODE_X.worker, NODE_X.browser, register - 2);
    }
    // Checking in: a steady stream, each one also written to the database.
    const BEAT_EVERY = 1.6;
    if (t > BEAT.beats && t < BEAT.clock + 2) {
      const phase = ((t - BEAT.beats) % BEAT_EVERY) / BEAT_EVERY;
      this.fly(this.packets[3], NODE_X.browser, NODE_X.worker, phase * 1.6);
      this.fly(this.packets[4], NODE_X.worker, NODE_X.database, phase * 1.6 - 0.8);
    }
    const nodes = [
      { key: 'browser', x: NODE_X.browser, label: 'Your browser', note: 'plays the game' },
      { key: 'worker', x: NODE_X.worker, label: 'Cloudflare Worker', note: 'the referee' },
      { key: 'database', x: NODE_X.database, label: 'D1 database', note: 'runs and scores' },
    ];
    for (const node of nodes) tags.push({ key: `ref-${node.key}`, html: `<b>${node.label}</b><span>${node.note}</span>`, at: new THREE.Vector3(node.x - 1.2, -0.4, 1.4), opacity: smooth(t * 1.5) * smooth((BEAT.clock - t) * 1.5) });
    if (register > 2 && t < BEAT.beats + 1) tags.push({ key: 'ref-token', html: '<b>token</b><span>a1f3….1794733832976.9c0e…</span>', at: new THREE.Vector3(NODE_X.browser, 3.6, 0), opacity: 1 });
    if (t > BEAT.beats && t < BEAT.clock + 1) tags.push({ key: 'ref-beat', html: `<b>check-in</b><span>every ${HEARTBEAT_SECONDS} s</span>`, at: this.packets[3].position.clone().add(new THREE.Vector3(0.4, 0.5, 0)), opacity: this.packets[3].visible ? 1 : 0 });

    // The graph rises in, the honest roll draws itself, the fake claim lands above the line.
    const graphShown = smooth((t - BEAT.clock + 1) * 1.2);
    this.graph.visible = graphShown > 0.01;
    this.graph.position.y = (1 - graphShown) * -4;
    const drawn = smooth((t - BEAT.clock - 1) / 6);
    this.limit.geometry.setDrawRange(0, Math.floor(TUBE_SEGMENTS * drawn) * INDICES_PER_SEGMENT);
    const honestDrawn = keyframes(t, [[BEAT.clock + 2, 0], [BEAT.refuse, 0.5], [BEAT.gaps, 0.5], [BEAT.honest - 1, 1]]);
    this.honest.geometry.setDrawRange(0, Math.floor(TUBE_SEGMENTS * honestDrawn) * INDICES_PER_SEGMENT);
    // The three machines step back while the graph is up.
    for (const node of this.nodes) { node.visible = graphShown < 0.6; }
    this.fake.visible = t > BEAT.refuse + 1;
    this.fake.scale.setScalar(1 + 0.25 * Math.sin(t * 6));
    const lift = (s: number, m: number) => toGraph(s, m, this.top).add(new THREE.Vector3(0, this.graph.position.y, 0));
    tags.push({ key: 'ref-limit', html: '<b>Top speed\'s reach</b><span>maxDistance(seconds)</span>', at: lift(GRAPH.seconds * 0.62, maxDistance(GRAPH.seconds * 0.62)).add(new THREE.Vector3(-0.6, 0.6, 0)), opacity: drawn });
    tags.push({ key: 'ref-honest', html: '<b>An honest roll</b>', at: lift(GRAPH.seconds * 0.95, honestDistance(GRAPH.seconds * 0.95)).add(new THREE.Vector3(-1.5, -0.6, 0)), opacity: smooth((honestDrawn - 0.4) * 5) });
    tags.push({ key: 'ref-fake', html: `<b>Refused</b><span>${(FAKE.metres / 1000).toFixed(0)} km in ${FAKE.seconds / MINUTE} min</span>`, at: lift(FAKE.seconds, FAKE.metres).add(new THREE.Vector3(0.4, 0.3, 0)), opacity: this.fake.visible ? 1 : 0, focus: true });
    tags.push({ key: 'ref-hidden', html: '<b>Page hidden</b><span>still counts</span>', at: lift((HIDDEN.from + HIDDEN.to) / 2, this.top * 0.15).add(new THREE.Vector3(-0.9, 0, 0)), opacity: smooth((t - BEAT.gaps) * 1.5), focus: t > BEAT.gaps && t < BEAT.honest });

    return {
      shot: {
        azimuth: keyframes(t, [[0, -14], [BEAT.beats, 10], [BEAT.clock, 0], [BEAT.end, 6]]),
        elevation: keyframes(t, [[0, 24], [BEAT.clock - 1, 22], [BEAT.clock + 1, 10], [BEAT.end, 12]]),
        distance: keyframes(t, [[0, 24], [BEAT.clock - 1, 24], [BEAT.clock + 1, 22], [BEAT.end, 22]]),
        target: [0, keyframes(t, [[BEAT.clock - 1, 1.5], [BEAT.clock + 1, GRAPH.y - 0.5]]), keyframes(t, [[BEAT.clock - 1, 0], [BEAT.clock + 1, GRAPH.z]])],
      },
      tags,
    };
  }
}

export const REFEREE: ChapterDef = { id: 'referee', title: 'The score referee', duration: BEAT.end, narration: NARRATION, cards: CARDS, build: () => new RefereeScene() };
