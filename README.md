# Jellyland

An endless downhill for one small jelly. The hill never ends and never repeats,
and the jelly never stops.

Source: https://github.com/boxabirds/jellyroll (GPL-3.0). The soft-body jelly it is built on is
[Jelly Baby](https://github.com/scottstts/Jelly-Baby) by Scott Sun, credited on the first screen.

![A jelly rolling down a grassy valley, a magnet pulling jelly mushrooms toward it](docs/screenshot.png)

Rolling wears the jelly away. Roll into the things that grow in patches down
the valley to merge with them: each one is pulled in with a plop, and the jelly
grows and takes on its colours, patterns and lumps. With nothing to eat a jelly
shrinks to nothing, and bigger jellies wear faster. The faint slime trail
behind it is the jelly it is losing. Top speed is 150 km/h; it takes a lot of W
and a good drop to get there.

The run passes through six biomes, 1.5 km each, in the order below, blending into one another
over 400 m. Each has its own ground, light, terrain and thing to eat, and its own wear:

| Biome | Wear | To eat | Character |
| --- | --- | --- | --- |
| Meadow | ×1 | jelly mushrooms | a mild clear day |
| Scree | ×2.2 | ore: gold, silver, opal | narrow, rough, rocky, overcast |
| Ice | ×1.25 | snowballs | bright, wide, slippery; snow packs onto a fast jelly |
| Dunes | ×1.6 | cacti | big rolling swells under a gold sun |
| Cave | ×2.6 | glowing crystals | dark; lit only by the crystals and the glowing pools; stalagmites and stalactites everywhere |
| Lava | ×3.2 | embers | night, lit by glowing cracks |

| | |
| --- | --- |
| ![Meadow](docs/gallery/meadow.jpg) Meadow | ![Scree](docs/gallery/scree.jpg) Scree |
| ![Ice](docs/gallery/ice.jpg) Ice | ![Dunes](docs/gallery/dunes.jpg) Dunes |
| ![The mouth of the cave](docs/gallery/cave-mouth.jpg) The mouth of the cave | ![Inside the cave](docs/gallery/cave.jpg) Inside the cave |
| ![Lava](docs/gallery/lava.jpg) Lava | |

The biomes are found a few at a time. The first stretch of the course is Meadow, Scree; then it
starts again with one more: Meadow, Scree, Ice; then Meadow, Scree, Ice, Dunes; and so on, until a
loop has all six, and from then on every loop does. Wear grows by half again, and the jelly's
minimum and default speeds by 20%, for every six biomes' worth of distance.

### Holes

From about 220 m the ground starts to have holes in it, a different kind in each
biome. They begin small and sparse, and every biome passed makes them bigger and
more joined up, and they hurt up to twice as much by the time they have finished growing. None of them is instant death: each takes a little jelly at a
time, and none can slow the jelly below its minimum speed.

| Biome | Hole | What it does |
| --- | --- | --- |
| Meadow | pond | huge friction, melts the jelly fast |
| Ice | ice shards | each shard stabs and tears a piece off |
| Dunes | oasis | like a pond |
| Scree | steam vents | burn the jelly and throw it into the air, perhaps onto the next vent |
| Cave | glowing pool | like a pond |
| Lava | lava | burns hard and slows the jelly a lot |

Three lanes down the valley are always kept clear, however narrow they get, so
there are always three ways through. Holes cover the banks up to the ridge, so
riding the wall is no way round. A jump clears a small hole.

### The cave

The valley ends at a mountain, and a giant cave opens in its foot. The mountain is the ground itself (the banks rise into
it); the cavern is far wider than the valley floor and many times as high, with an uneven vaulted roof that swells and sags,
and stalactites up to 24 m long hang from it. Nothing about it is regular. It is dark:
there is no sky, and the only light is what glows. The crystals (they used to grow in the scree, which
now has ore: gold, silver and opal) glow, and each lights the floor round it in its own colour; so do the pools. Stalagmites stand all over the floor and the
jelly bounces off them like posts. Stalactites hang over it, and about one in five lets go as the jelly comes: it is timed
to come down where the jelly is heading, cracks as it goes, and takes 7% of the jelly and a good deal of its speed if it
strikes. A glass marble is not hurt by them: stalagmites do not slow it (it knocks them over as it knocks rocks to pieces) and it smashes any stalactite it touches, hanging or falling.

Four power-ups float above the grass now and then. They are **kept, not used at once**: rolling through one puts it
in its slot (shown as a chip at the bottom of the screen, up to nine of each), and the number key uses it (1 to 4). Tap the chip on a phone.


- **Magnet** (red horseshoe, key **1**): for ten seconds every collectible within nine
  metres is pulled in.
- **Seed packet** (key **3**): sprays a pile of seeds in arcs down the valley ahead. They
  land and sprout at once into the collectible of the ground they landed on,
  ready to roll through.

- **Freeze ray** (ice crystals, key **4**; two to four in every biome, but not met until the second loop of the
  course): sprays ice in front of the jelly. Water it lands on freezes (with the sound of ice cracking) and stops
  hurting; lava it lands on goes black and cold and stops burning; ordinary ground in the lava biome cools; the cooled
  lava and ground steam and hiss. Elsewhere it is just a spray of ice. (Debug: **F** adds one.)

Two more floating things turn up now and then:

- **Glass marble** (a clear ball with a twist of colour, key **2**; two to four in every
  biome): for twenty-four seconds the
  jelly is a glass marble, polished and rigid, and nothing wears or melts it. It
  is twice as heavy as the jelly: it comes down harder in the air and bounces much less.
  It rolls with a recording of stone sliding on stone, louder the faster it goes, and
  hits like a boulder on rock: rocks it hits smash into pieces and it rolls on.
- **Bee**: about one biome in two has a bee floating in it (the first is in the
  first meadow). Roll through it and it joins you, up to four. A bee flies out,
  picks a collectible nearby and brings it back; the jelly absorbs it as if it had
  rolled through it. A level 1 bee carries one at a time. With nothing to fetch a
  bee flies beside the jelly, the way a dog heels. Bees are small and fast and
  leave contrails.

| | |
| --- | --- |
| ![Two bees bringing mushrooms back to the jelly](docs/gallery/bees-fetching.jpg) Bringing mushrooms back | ![Four bees flying beside the jelly](docs/gallery/bees-heeling.jpg) Heeling |

The seed packet's label shows what it grows where the seeds will land: a
mushroom in the meadow, ore in the scree, a snowball on the ice, a cactus in the
dunes, a crystal in the cave, an ember in the lava.

**Shields.** A row of badges at the top left, one shield per biome, each showing
that biome's collectible and a level, all 0 to begin with. Every collectible of
a kind fills its shield: 100 take the shield to level 1, 200 more to level 2, 300
more to level 3. Level 1 takes 10% off that biome's wear, level 2 30% and level
3 60%. Bees have the same ladder, counted in what they bring in: 100 make them
carry two, 200 more three, 300 more four, 400 more five. Shields and bees start
again with each run.

**Damage.** Each gain shows as a green "+N cm"; what a hazard takes (water, spikes,
steam, lava) is added up and shown as a red "−N cm" that drops away from the
jelly. Ordinary rolling wear is not shown: it would be constant noise.

Each merge plays out like two jellies melting together: the collectible presses
against the jelly and flattens, a smooth neck blends them as it sinks in, its
colour spreads through the jelly, and the jelly swells and wobbles. A small
"+N cm" shows how much the jelly grew.

**Scores:** distance covered, and air time (total seconds off the ground).

## Play

```sh
npm install
npm run dev
```

Open the printed URL in a WebGPU browser (Chrome, Edge, Safari 26+). There is no
WebGL fallback; an unsupported browser gets an error card, not a black canvas.
Sound starts on your first key press.

| Key | Does |
| --- | --- |
| `W` / `↑` | accelerate |
| `S` / `↓` | decelerate (never to a stop: the jelly cannot be stopped) |
| `A` / `←` | steer left |
| `D` / `→` | steer right |
| `Space` | jump (and roll again once worn away) |
| `R` | restart from the top |
| `M` | mute |
| `?` | show or hide the controls in the game |

### On a phone

Controls appear on touch screens: a translucent joystick on the left (up
accelerates, down decelerates, left and right steer), a large jump button on the
right (it also rolls again once worn away), and two small buttons for tilt
steering and sound. Tap the tilt button to steer by tilting the phone; the
position it is held in when you tap becomes "straight", and it works in portrait
and landscape. iOS asks for motion permission the first time. Sound starts on
your first touch, and the screen is kept awake while you play.

WebGPU needs a secure page, so a phone must load the game over HTTPS (a deployed
site or a tunnel); plain `http://<LAN address>` will report no WebGPU.

## World high scores

When the jelly wears away, the player signs the roll by typing up to nine letters
or digits. Each appears in the game as a giant jelly letter (the squishy
letters from the Unix Jelly guides, drawn in the game's own scene) that falls in with a
thump, and Enter sends it. Once the jelly has worn away, **T**, or the
"Top rolls" button on the game over screen, shows the table. It is not offered during play.

The browser is never trusted with the score. A small Cloudflare Worker (`worker/`,
with a D1 database) acts as the referee of time:

- when a run starts the game asks the Worker to register it and gets a signed
  token; while it plays, the game checks in every few seconds with its distance;
- a score is accepted only for a run the server saw start and kept hearing from,
  once, and only if the distance is something a jelly at top speed could have
  rolled in the time the *server* measured (`src/shared/run-rules.ts`);
- names are checked against a blocked list, posts per address are limited, a
  Turnstile check is asked for, and the owner can remove a row.

This stops the one-line fake score; it does not stop someone who waits out the
clock, or a program that plays well. Rolls that used a debug key are never offered.
Going live is in `docs/plans/global-high-scores-todo.md`.

### First screen

The game opens on a title screen: "Jelly Roll" in giant jelly letters, a link to this repository, a credit and
link for Jelly Baby, and a Play button (Enter or Space also play). `?splash=0` skips it (for scripts), and the
demo (`?demo=true`) and the `?test=` pages never show it.

### Versions

`package.json` holds the version (semantic: a minor number for a release with features, a patch number for fixes only) and
`CHANGELOG.md` says what is in each. A build knows its version and the commit it was built from: both are on the first screen
(small, at the bottom), in the browser console, in the crash screen's details and, once deployed, in `/api/health`
(`version`, `sha`, `deployedAt`). To release: bump the version (`npm version minor --no-git-tag-version`), add a heading and notes to
`CHANGELOG.md` (a test checks it is there), commit, push, then `ATTACH_DOMAIN=1 scripts/deploy`. The deploy script refuses to run
unless the tree is clean and HEAD is what `origin/main` has, and it appends each deploy to `deploys.csv` (kept on this machine).

### Picking a roll up again

A roll in progress is saved every three seconds (and the moment the page is hidden or the graphics are lost) on a worker thread, to
IndexedDB, so the page only copies a small message. If the graphics, the page or the tab is lost, the first screen offers
"Continue your roll" for the next hour; "New roll" starts again. Silence between check-ins (a hidden tab, a locked phone, a crash) never
counts against a roll: only a distance top speed could not cover does, a run over six hours old, and the debug keys. A roll that has ended, or is under 30 m, is not saved, and the server still checks a resumed roll like any other.

### Debug keys

For trying things out (a run that uses one is never offered for the leaderboard):

| Key | Does |
| --- | --- |
| **Shift + 1 to 6** | jump to the next stretch of Meadow, Scree, Ice, Dunes, Cave, Lava |
| **,** | go back 100 m |
| **- / =** | smaller / bigger holes |
| **B** | add a bee |
| **G** | add a glass marble to carry (use it with 2) |
| **F** | add a freeze ray to carry (use it with 4) |

### Demo mode

Open the game with `?demo=true` and it plays itself: a loop of short scenes, each showing one thing off, with a
caption and a fade between them. It runs through rolling and merging (with a magnet), bees fetching, a glass
marble smashing rocks, a pond, seeds sprouting, ice, the cave and the lava. The controls are off (Esc leaves
the demo to play), the HUD is hidden, nothing is sent to the score server, and the jelly cannot wear away.
Click once for sound. The autopilot is `src/game/autopilot.ts`; the scenes are in `src/app/demo.ts`.

### Run it locally

```sh
npm run stack:migrate    # once: create the local database
npm run stack            # the score server on :8787 (wrangler dev, Miniflare underneath)
npm run dev              # the game on :5173; /api is proxied to the server
```

To see the name screen without playing, open the game with `?test=leaderboard-entry`
(for example `http://localhost:5173/?test=leaderboard-entry`): a moment after loading the
jelly wears away with a small score, and if the local table has a free place you get the
giant letters at once. Press `R` and wait for the next wear-out for another go, or fill
the table (`tests/e2e-scores.test.py` shows how) to see the "would be 11th" message instead.

The local secrets are in `worker/.dev.vars` (not committed), and the local
database is under `worker/.wrangler/`. `npm run test:worker` runs the server
tests against a real local D1 database.

## Deploy

The game itself is plain static files: HTML, JavaScript, images and two small
binaries. The world high scores table is the one part with a server (see below);
without it the game plays exactly the same and the end of a run says it cannot
go on the table.

```sh
npm install
npm run build      # writes the site to dist/
npm run preview    # optional: serve dist/ locally to check it
```

Upload the contents of `dist/` to any static host. Two things the host must do:

- serve over **HTTPS** (WebGPU and audio worklets need a secure context;
  `localhost` also counts);
- nothing else. No special headers are needed, and asset paths are relative,
  so the site works from a sub-folder as well as from the root.

Needs Node 20.19 or newer (Node 22 recommended) to build.

### Replit

The repository includes a `.replit` file:

- **Run** starts the dev server (`npm install && npm run dev`) on port 5173.
- **Deploy** as a **Static** deployment: build command
  `npm install && npm run build`, public directory `dist`.

If Replit asks for these in its deployment form instead of reading the file,
enter the same build command and public directory.

## How it is put together

- `src/game/` is the whole simulation and has no rendering imports: the terrain
  as a pure height function, the biome sequence, hashed rock, collectible and
  magnet placement, the holes (`hazards.ts`), the rolling-ball physics, wear and growth, and the jelly's
  wobble springs.
  `src/game/tuning.ts` holds every gameplay number.
- `src/world/` draws it: pooled terrain chunks refilled from the height
  function, instanced rocks and mushrooms, the shards, steam and bubbles of the holes, the deforming jelly (with the lobes
  of whatever it has absorbed), merge droplets, the slime trail, sky, chase
  camera, and a floating render origin so precision holds at any distance.
- `src/render/` is the renderer adapted from
  [Jelly Baby](https://github.com/scottstts/Jelly-Baby): WebGPU setup and
  failure policy, HDR environment, transmissive jelly material, local
  reflection probe, bloom and grade. It also holds the jelly colours and looks.
- `src/audio/` plays recorded CC0 sounds for merges (a random recipe per kind of
  collectible, with slight pitch variation) and landings; the jump, magnet, seed
  packet, lava ember and the sounds of the holes are synthesised with ZzFX; a drone runs on the JP-8 synth,
  a Rust/WASM engine in an AudioWorklet, whose filter opens with speed.
- `src/app/` is input, HUD and the frame loop.

## Checks

```sh
npm test    # simulation invariants, and the score server on a real local D1 (node --test)
uv run --with playwright scripts/drive.py http://localhost:5173/ shots "wait:2,shot:start,snap"
```

The second command drives the running dev server in real Chrome with real key
presses, writes screenshots, and prints the game state; see the docstring in
`scripts/drive.py`.

`tests/e2e-scores.test.py` plays the whole world-table flow in real Chrome against the
local stack: a registered run that checks in, giant letters with the nine-letter
limit, a blocked name then a good one, the highlighted table row, a debug-key run,
and a run with the server down.

## Water

The water in the holes is drawn by one shader (`src/water/material.ts`) that reads the scene behind it: what is under the
water is bent by the surface and darkened and tinted by how deep the water is, the shore thins out and foams where the water
gets shallow, and the sky and sun lie on top. The ripples (`sim.ts`) are a simulated wave grid, the splash (`spray.ts`) is a
crown, a jet, droplets, foam and mist, and `src/world/water-interaction.ts` is what the jelly does to them.

Every setting of it is in `src/water/params.ts`. **Processor intensity** (0 to 100) sets how much work the water does: it
picks one of four tiers (ripple grid size, surface triangles, how many steps the shader takes, how much spray). At load the
game runs a half-second benchmark of the real scene and picks the intensity and render scale this device can hold 60 fps
at (`?intensity=NN` skips it).

Liquid is level. A pool has one surface height, the lowest point of its rim; its water exists only inside its own outline
and only where the ground is below that height, and everything else of the surface sits under the ground, so on a hill no
sheet of water can hang in the air (`src/game/water-shore.ts`, with a test). Where a neighbouring pool has cut the ground
along a rim, the rim is built back up to the pool's surface as a ridge.

### Water designer

```sh
npm run dev      # then open http://localhost:5173/water-designer.html
```

A separate page for designing the water: a pool, a jelly to drop or throw in, click-to-splash, rain, quick sliders
(processor intensity first) and a slider for every detailed setting. It needs a WebGPU browser. "Copy settings" gives the
values as JSON; "Use in game" keeps them in this browser, and the game reads them at load.

## Licence

GPL-3.0-only (see `LICENSE`). Jellyland is a derivative of Jelly Baby by Scott
Sun; `NOTICE.md` lists exactly which files are adapted and from where, including
the Apache-2.0 JP-8 engine.
