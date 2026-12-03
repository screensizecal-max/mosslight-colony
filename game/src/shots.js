// shots.js — deterministic staged scenes for the screenshots. Each shot is
// a real colony state reached by running the real simulation forward from
// a fresh world with a fixed seed and scripted builds, so the pictures are
// true renders of the game, not mock-ups.
//   ?shot=start   Title card over the fresh settlement, Day 1
//   ?shot=play    Day 4: cottages, farm and quarry up, settlers at work
//   ?shot=build   Build menu open, placing a Farm Plot on fertile soil
//   ?shot=season  Day 13, autumn evening, a grown colony
import { COLS, ROWS, STEP } from './config.js';

function advance(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) world.step(STEP, {});
}

// Nearest free tile to (tx, ty), preferring fertile soil when asked.
function findFreeTile(world, tx, ty, fertileOnly = false) {
  const s = world.state;
  let best = null;
  let bestD = Infinity;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const tile = s.tiles[y][x];
      if (tile.b) continue;
      if (fertileOnly ? tile.t !== 'fertile' : tile.t !== 'grass' && tile.t !== 'fertile') continue;
      const d = (x - tx) ** 2 + (y - ty) ** 2;
      if (d < bestD) { bestD = d; best = { tx: x, ty: y }; }
    }
  }
  return best;
}

function buildNear(world, id, tx, ty, fertileOnly = false) {
  const spot = findFreeTile(world, tx, ty, fertileOnly);
  if (!spot) return false;
  return world.tryPlace(id, spot.tx, spot.ty, true);
}

/**
 * Set `world` to the named scene and return the screen to draw.
 * `world` is the object createWorld returns; its state is mutated in place.
 */
export function stageShot(name, world) {
  world.reset();
  const s = world.state; // reset() replaces the state object; take the fresh one
  world.begin();
  const px = 16;
  const py = 8;
  if (name === 'start') {
    // Morning on Day 1: the plaza, four settlers, the build menu open.
    advance(world, 8);
    s.screen = 'title';
    s.menuOpen = true;
    return { screen: 'title' };
  }
  if (name === 'play') {
    buildNear(world, 'house', px - 3, py - 2);
    buildNear(world, 'house', px + 3, py + 2);
    buildNear(world, 'farm', px - 2, py + 3, true);
    buildNear(world, 'lumber', px + 4, py - 2);
    buildNear(world, 'quarry', px - 4, py - 3);
    buildNear(world, 'well', px + 1, py + 3);
    advance(world, 3 * 50 + 20);
    s.menuOpen = true;
    s.buildSel = 'farm';
    // Ghost on a quiet patch of open meadow, away from the working settlers
    // and clear of the build menu panel.
    const ghost = findFreeTile(world, 8, 14);
    if (ghost) world.setGhost(ghost.tx * 40 + 20, ghost.ty * 40 + 46 + 20);
    return { screen: 'play' };
  }
  if (name === 'build') {
    buildNear(world, 'house', px - 3, py - 2);
    buildNear(world, 'farm', px + 2, py + 3, true);
    buildNear(world, 'lumber', px + 4, py - 2);
    advance(world, 60);
    // A fresh cottage going up right now, and the Farm Plot picked in the menu.
    buildNear(world, 'house', px + 3, py + 2);
    s.menuOpen = true;
    s.buildSel = 'farm';
    const ghost = findFreeTile(world, 9, 13, true) || findFreeTile(world, 9, 13);
    if (ghost) world.setGhost(ghost.tx * 40 + 20, ghost.ty * 40 + 46 + 20);
    return { screen: 'play' };
  }
  if (name === 'season') {
    buildNear(world, 'house', px - 3, py - 2);
    buildNear(world, 'house', px + 3, py + 2);
    buildNear(world, 'house', px - 3, py + 3);
    buildNear(world, 'farm', px - 2, py + 3, true);
    buildNear(world, 'farm', px + 2, py - 3, true);
    buildNear(world, 'lumber', px + 4, py - 2);
    buildNear(world, 'quarry', px - 4, py - 3);
    buildNear(world, 'well', px + 1, py + 3);
    buildNear(world, 'workshop', px + 4, py + 3);
    buildNear(world, 'granary', px - 4, py + 1);
    buildNear(world, 'lantern', px - 1, py - 3);
    buildNear(world, 'lantern', px + 1, py - 3);
    // Twelve full days, then into an autumn evening.
    advance(world, 12 * 50 + 24);
    s.menuOpen = true;
    s.buildSel = 'workshop';
    world.log('Autumn settles over Mosslight. The harvest is gathered in.');
    return { screen: 'play' };
  }
  world.reset();
  return { screen: 'title' };
}
