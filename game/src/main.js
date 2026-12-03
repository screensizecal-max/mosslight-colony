// main.js — wires Mosslight Colony together: the fixed-step loop, keyboard
// and pointer input, sound effects, the best-score save, and the ?shot=
// staging used for the screenshots.
import { BUILD_ORDER, STEP, VIEW, WIN_DAY } from './config.js';
import {
  EVENT_BAD, EVENT_BUILD, EVENT_HARVEST,
  EVENT_NEW, EVENT_OVER, EVENT_WIN, createWorld,
} from './world.js';
import { render, hitTest, W, H } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';
import { loadBest, saveBest } from './state.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const isShot = !!shotName && ['start', 'play', 'build', 'season'].includes(shotName);
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);

const world = createWorld(isShot ? 1 : seed);
let state = world.state;
window.__mosslight = { world, state };
state.best = loadBest();
if (isShot) setMuted(true);

const input = createInput(canvas);

function playEvents(events) {
  for (const e of events) {
    if (e === EVENT_BUILD) sfx.build();
    else if (e === EVENT_HARVEST) sfx.harvest();
    else if (e === EVENT_NEW) sfx.good();
    else if (e === EVENT_BAD) sfx.bad();
    else if (e === EVENT_WIN) sfx.done();
    else if (e === EVENT_OVER) sfx.over();
  }
}

function setStatus() {
  const el = $('status');
  if (!el) return;
  if (state.screen === 'title') el.textContent = 'Mosslight Colony. Click or press Enter to found your colony.';
  else if (state.screen === 'over') el.textContent = `The colony is gone after ${state.day - 1} days. Press Enter to try again.`;
  else if (state.screen === 'paused') el.textContent = 'Paused. Space to resume.';
  else if (state.won && !state.wonAck) el.textContent = `Day ${WIN_DAY} — Mosslight thrives! Press Enter to keep playing.`;
  else el.textContent = `Day ${state.day} · ${state.colonists.length} settlers · Score ${state.score} · Best ${state.best}`;
}

function dismissOverlays() {
  if (state.screen === 'title' || state.screen === 'over') {
    world.begin();
    setStatus();
    return true;
  }
  if (state.won && !state.wonAck) {
    state.wonAck = true;
    setStatus();
    return true;
  }
  return false;
}

if (isShot) {
  const staged = stageShot(shotName, world);
  state = world.state; // stageShot resets the world; take the fresh state
  window.__mosslight.state = state;
  state.best = loadBest();
  state.screen = staged.screen;
  render(ctx, state, world, 1.2, true);
  setStatus();
  document.title = `Mosslight Colony — ${shotName}`;
  window.__shotReady = true;
} else {
  input.onClick((x, y, button) => {
    if (state.screen === 'title' || state.screen === 'over') { dismissOverlays(); return; }
    if (state.won && !state.wonAck) { dismissOverlays(); return; }
    if (state.screen === 'paused' && button === 0) {
      // A click while paused resumes only via the pause button; map clicks wait.
    }
    const hit = hitTest(x, y, state, world);
    if (hit.type === 'pause') { world.togglePause(); setStatus(); return; }
    if (hit.type === 'speed1') { state.speed = 1; if (state.screen === 'paused') state.screen = 'play'; setStatus(); return; }
    if (hit.type === 'speed2') { state.speed = 2; if (state.screen === 'paused') state.screen = 'play'; setStatus(); return; }
    if (hit.type === 'sound') { setMuted(!isMuted()); $('soundBtn').textContent = isMuted() ? 'Sound off' : 'Sound on'; return; }
    if (hit.type === 'job') {
      const c = world.selectedColonist();
      if (c) { world.assignJob(c, hit.job); sfx.click(); setStatus(); }
      return;
    }
    if (hit.type === 'demolish') {
      if (state.selected && state.selected.kind === 'building') {
        world.demolish(state.selected.tx, state.selected.ty);
        state.selected = null;
        sfx.click();
      }
      return;
    }
    if (hit.type === 'build') {
      state.buildSel = state.buildSel === hit.id ? null : hit.id;
      state.ghost = null;
      sfx.click();
      return;
    }
    if (hit.type === 'menu') { state.menuOpen = true; return; }
    if (hit.type === 'panel') return;
    if (hit.type === 'map') {
      if (button === 2) { state.buildSel = null; state.ghost = null; return; }
      if (state.screen !== 'play') return;
      const hadSel = state.buildSel;
      if (world.clickAt(x, y) && hadSel) sfx.build();
      else sfx.click();
      setStatus();
    }
  });
  input.onMove((x, y) => {
    world.setGhost(x, y);
  });
  input.onContextMenu(() => {
    state.buildSel = null;
    state.ghost = null;
  });
  input.onKey((code, key) => {
    if (code === 'Enter' || code === 'NumpadEnter') { dismissOverlays(); return; }
    if (code === 'Space') {
      if (state.screen === 'play' || state.screen === 'paused') world.togglePause();
      setStatus();
      return;
    }
    if (state.screen !== 'play') return;
    if (code === 'Escape') { state.buildSel = null; state.selected = null; state.ghost = null; return; }
    if (code === 'KeyB') { state.menuOpen = !state.menuOpen; return; }
    if (code === 'KeyM') { setMuted(!isMuted()); $('soundBtn').textContent = isMuted() ? 'Sound off' : 'Sound on'; return; }
    if (code === 'KeyF') { state.speed = state.speed === 2 ? 1 : 2; setStatus(); return; }
    if (code.startsWith('Digit')) {
      const n = Number.parseInt(code.slice(5), 10);
      if (n >= 1 && n <= BUILD_ORDER.length) {
        const id = BUILD_ORDER[n - 1];
        state.buildSel = state.buildSel === id ? null : id;
        state.ghost = null;
        sfx.click();
      }
    }
  });

  const soundBtn = $('soundBtn');
  if (soundBtn) {
    soundBtn.addEventListener('click', () => {
      setMuted(!isMuted());
      soundBtn.textContent = isMuted() ? 'Sound off' : 'Sound on';
    });
  }
  const startBtn = $('startBtn');
  if (startBtn) {
    startBtn.addEventListener('click', () => {
      if (dismissOverlays()) return;
      world.togglePause();
      setStatus();
    });
  }

  setStatus();
  let last = performance.now();
  let acc = 0;
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (state.screen === 'play' || state.screen === 'title') {
      acc += dt * state.speed;
      let guard = 0;
      while (acc >= STEP && guard < 12) {
        const events = world.step(STEP, {});
        playEvents(events);
        acc -= STEP;
        guard++;
      }
      if (guard >= 12) acc = 0;
      if (state.score > state.best) {
        state.best = state.score;
        saveBest(state.best);
      }
    }
    render(ctx, state, world, now / 1000, isMuted());
    setStatus();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
