# Changelog

Versions follow [semantic versioning](https://semver.org): the minor number goes up for a release with new features, the patch number
for fixes only. The version lives in `package.json`; the deploy script puts it, with the commit it was built from, on the first
screen, in the browser console and in `/api/health`.

## 0.3.0

- "Under the hood", a separate page at `/under-the-hood/` that explains how the game works, in chapters: the jelly, the world and its
  path, the six biomes, power-ups, sound, the score referee, and credits. It plays short recorded clips of the game. The game itself
  never loads it.

## 0.2.2

- Fix: the game could stop with "A little hiccup" (a WebGPU "texture copy range" error) after the window changed size, as when leaving
  full screen, while the giant letters were on screen. three.js kept one size for all its see-through copies of the picture, so one of
  them was never remade at the new size. Each now keeps its own.
- Fix: on the failure screen the mouse pointer stayed hidden, so "Try again" could not be found and the browser had to be closed. The
  pointer now comes back, and "Try again" has the keyboard focus, so Enter works too.

## 0.2.1

- Full screen on phones: a web manifest and the iOS app tags, so the game can be added to the home screen and opens with no browser toolbars (the
  only way on an iPhone). On Android the Play tap goes full screen and a button toggles it. iPhones see a one-line hint on the title screen.

- A "Top rolls" button (and the T key) on the first screen opens the world table.
- Fix: a roll that had been quiet for five minutes (page in the background, locked phone, crash and restart) was refused with "couldn't be
  checked", as was a restart from a saved copy a little behind the last check-in. Neither counts against a roll any more; a saved roll is
  offered back for an hour, and a roll may be up to six hours old. Only the debug keys, an impossible distance and a forged or reused
  token keep a roll off the table. The refusal message says more.
- Fix: dragging a finger off the screen, or the page losing focus, left the stick or jump button held.

## 0.2.0

First version on the live site, https://jellyroll.away.software.

- A world high-scores table: a Cloudflare Worker and D1 referee the time, name entry on a 3D platform of giant jelly letters.
- A first screen with the title in jelly letters, credits (Jelly Baby by Scott Sun) and a link to the source.
- Biomes arrive a few at a time; power-ups are kept and used with the number keys or by tapping; marbles, bees and seeds.
- Freeze ray: freezes lakes (solid ice you can roll on), blackens lava, cools lava ground; scree fog events.
- Demo mode (`?demo=true`) with a set of scenes.
- A phone layout: power-ups and jump on the right edge, tilt and sound on the left; a keyboard that stays up for the name.
- A run is saved while it is played, on a worker thread, and offered back as "Continue your roll" after a crash or reload.
- The graphics being lost, or the browser having no WebGPU, show plain explanations instead of a stack of details.
