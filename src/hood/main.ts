/**
 * "Under the hood": the interactive explainer. The picture is a pure function of the time; this file wires the player, the 3D view, the
 * chapters, the story captions, the cards and the controls to it. `?record=1` hides the controls and exposes `window.__hood` so a
 * script can step through the film frame by frame.
 *
 * Keys: Space plays and pauses; ← and → step between sections; [ and ] between chapters; Tab hides the cards and the controls;
 * M turns the clips' sound on and off.
 */
import './hood.css';
import { createRenderer } from '../render/renderer.ts';
import { UnsupportedError, describeUnsupported } from '../render/unsupported.ts';
import { versionLabel } from '../shared/version.ts';
import { CardVisibility, activeCards } from './cards.ts';
import { CARDS, CHAPTERS, CLIP_SHOWS, DEFS, DURATION, INTROS, NARRATION, stepSection } from './film.ts';
import { ClipLayer } from './clips.ts';
import { View } from './view.ts';
import { Player, chapterAt, clampTime } from './timeline.ts';

const MAX_DPR = 2;
/** Wider than this (CSS pixels), the cards sit beside the picture. */
const WIDE_SCREEN = 700;
/** On a wide screen the caption takes about this much of the bottom (CSS pixels); the picture moves up by half of it. */
const CAPTION_BAND = 150;
const params = new URLSearchParams(location.search);
const recording = params.has('record');
const root = document.querySelector<HTMLDivElement>('#hood')!;
root.className = recording ? 'recording' : '';
root.innerHTML = `
  <div id="stage" class="stage"><div id="labels" class="labels"></div><div id="clips" class="clips"></div></div>
  <header class="top"><b id="chapter-title"></b><span id="chapter-count"></span></header>
  <p id="caption" class="caption" aria-live="polite"></p>
  <aside id="cards" class="cards" aria-live="polite"></aside>
  <div id="cards-hint" class="cards-hint"><kbd>Space</kbd> play · <kbd>←</kbd><kbd>→</kbd> sections · <kbd>Tab</kbd> hide · <kbd>M</kbd> sound</div>
  <footer class="controls">
    <button id="play" type="button" aria-label="Play">▶</button>
    <div class="scrubber"><input id="scrub" type="range" min="0" max="${DURATION}" step="0.01" value="0" aria-label="Time" /><div id="ticks" class="ticks"></div></div>
    <span id="clock">0:00</span>
    <span class="version">${versionLabel()}</span>
  </footer>
  <p id="fatal" class="fatal" hidden></p>`;

const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

async function start() {
  const stageElement = $('#stage');
  const renderer = await createRenderer(error => { throw error; });
  renderer.domElement.setAttribute('aria-label', 'A 3D picture of how the game works, pulled apart into its parts');
  stageElement.prepend(renderer.domElement);
  const view = new View($('#labels'));
  const scenes = DEFS.map(def => { const scene = def.build(view); scene.group.visible = false; view.scene.add(scene.group); return scene; });
  const player = new Player(DURATION), cards = new CardVisibility();
  const clips = new ClipLayer($('#clips'));
  const scrub = $<HTMLInputElement>('#scrub'), play = $<HTMLButtonElement>('#play');
  $('#ticks').innerHTML = CHAPTERS.map(chapter => `<i style="left:${(chapter.start / DURATION) * 100}%" title="${chapter.title}"></i>`).join('');
  let frames = 0, lastCardIds = '', shownChapter = -1;

  const resize = () => {
    const width = stageElement.clientWidth, height = stageElement.clientHeight;
    if (width <= 0 || height <= 0) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_DPR)); renderer.setSize(width, height, false);
    view.resize(width, height);
    root.classList.toggle('tall', height > width);
  };
  new ResizeObserver(resize).observe(stageElement); resize();

  const showCards = (t: number) => {
    const active = activeCards(CARDS, t);
    const ids = `${active.map(card => card.id).join()}|${cards.shown}`;
    if (ids === lastCardIds) return;
    lastCardIds = ids;
    $('#cards').innerHTML = cards.shown ? active.map(card => `
      <article class="card"><h2>${card.title}</h2><p>${card.body}</p>${card.source ? `<code>${card.source}</code>` : ''}</article>`).join('') : '';
  };
  const draw = () => {
    const t = player.t, chapter = chapterAt(CHAPTERS, t), local = Math.max(0, t - CHAPTERS[chapter].start - INTROS[chapter]);
    if (chapter !== shownChapter) { scenes.forEach((scene, n) => { scene.group.visible = n === chapter; }); shownChapter = chapter; }
    const focus = activeCards(CARDS, t).find(card => card.layer)?.layer ?? null;
    const frame = scenes[chapter].update(local, focus);
    // During a chapter's intro the real game is on screen alone: the picture appears when the clip has gone ("here is how it works").
    const inIntro = t < CHAPTERS[chapter].start + INTROS[chapter];
    scenes[chapter].group.visible = !inIntro;
    root.classList.toggle('intro', inIntro);
    // On a wide screen the cards take the left: the picture moves over to be centred in the space beside them.
    const cardsElement = $('#cards');
    const wide = !view.tall && stageElement.clientWidth > WIDE_SCREEN;
    view.setShift(cards.shown && wide && !inIntro ? (cardsElement.offsetLeft + cardsElement.offsetWidth) / 2 : 0, wide ? CAPTION_BAND / 2 : 0);
    view.aim(frame.shot);
    view.showTags(inIntro ? [] : frame.tags);
    clips.update(CLIP_SHOWS, t, player.playing, stageElement.clientWidth, stageElement.clientHeight, cards.shown && wide && cardsElement.childElementCount > 0 ? cardsElement.offsetLeft + cardsElement.offsetWidth : 0);
    const line = NARRATION.find(l => t >= l.from && t < l.to)?.text ?? '';
    const caption = $('#caption');
    if (caption.textContent !== line) { caption.textContent = line; caption.classList.remove('fresh'); void caption.offsetWidth; caption.classList.add('fresh'); }
    $('#chapter-title').textContent = CHAPTERS[chapter].title;
    $('#chapter-count').textContent = `${chapter + 1} / ${CHAPTERS.length}`;
    scrub.value = String(t); $('#clock').textContent = `${clock(t)} / ${clock(DURATION)}`;
    play.textContent = player.playing ? '❚❚' : '▶'; play.setAttribute('aria-label', player.playing ? 'Pause' : 'Play');
    showCards(t);
    renderer.render(view.scene, view.camera);
    frames++;
  };

  // Tab hides everything laid over the picture that is not the story: the cards and the player's controls.
  cards.onChange = shown => { root.classList.toggle('cards-hidden', !shown); lastCardIds = ''; };
  play.addEventListener('click', () => { player.toggle(); play.blur(); });
  scrub.addEventListener('input', () => player.seek(Number(scrub.value)));
  scrub.addEventListener('change', () => scrub.blur());
  window.addEventListener('keydown', event => {
    if (event.key === 'Tab') { event.preventDefault(); cards.toggle(); return; }
    if (event.key === ' ') { event.preventDefault(); player.toggle(); return; }
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); player.seek(stepSection(player.t, event.key === 'ArrowRight' ? 1 : -1)); return; }
    if (event.key === 'm' || event.key === 'M') { clips.soundOn = !clips.soundOn; return; }
    if (event.key === ']') player.seek(CHAPTERS[Math.min(CHAPTERS.length - 1, chapterAt(CHAPTERS, player.t) + 1)].start);
    else if (event.key === '[') { const now = chapterAt(CHAPTERS, player.t); player.seek(CHAPTERS[player.t - CHAPTERS[now].start > 1 ? now : Math.max(0, now - 1)].start); }
  });
  const timeParam = Number(params.get('t'));
  if (params.has('t') && Number.isFinite(timeParam)) player.seek(clampTime(timeParam, DURATION));

  let last = performance.now();
  await renderer.setAnimationLoop(now => { const dt = Math.min(0.1, (now - last) / 1000); last = now; player.tick(dt); draw(); });
  (window as unknown as { __hood: unknown }).__hood = {
    duration: DURATION,
    chapters: CHAPTERS,
    /** Show the film at time `t` and resolve once that picture has been drawn. */
    async setTime(t: number) {
      player.playing = false; player.seek(t);
      let target = frames + 1; while (frames < target) await new Promise(requestAnimationFrame);
      await clips.settled();
      target = frames + 1; while (frames < target) await new Promise(requestAnimationFrame);
    },
    toggleCards() { cards.toggle(); },
  };
}

start().catch(error => {
  const fatal = $('#fatal'); fatal.hidden = false;
  fatal.textContent = error instanceof UnsupportedError ? `${describeUnsupported(error.kind).title} ${describeUnsupported(error.kind).message}` : `Could not start: ${error instanceof Error ? error.message : String(error)}`;
  console.error(error);
});
