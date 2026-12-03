// world.js — the colony simulation: terrain, colonists, jobs, resources,
// buildings, days and seasons, events, and the win / lose conditions.
import {
  BUILDINGS, CARRY_MAX, COLONIST_COLORS, COLONIST_NAMES, COLS, DAY_SECONDS,
  JOBS, MAP_H, MAP_W, MAP_X, MAP_Y, ROWS, SEASONS, SEASON_DAYS, START_CAPS, START_RES,
  STEP, TILE, WIN_DAY,
} from './config.js';
import { makeRng } from './rng.js';

export const EVENT_BUILD = 'build';
export const EVENT_DEPOSIT = 'deposit';
export const EVENT_HARVEST = 'harvest';
export const EVENT_NEW = 'new';
export const EVENT_BAD = 'bad';
export const EVENT_OVER = 'over';
export const EVENT_WIN = 'win';

const PLAZA = { tx: 16, ty: 8 }; // town square, the stockpile

function tileCenter(tx, ty) {
  return { x: MAP_X + tx * TILE + TILE / 2, y: MAP_Y + ty * TILE + TILE / 2 };
}

function plazaCenter() {
  return tileCenter(PLAZA.tx, PLAZA.ty);
}

function makeTile(terrain, rng) {
  const tile = { t: terrain, amt: 0, shade: rng.range(-8, 8), b: null, crop: 0 };
  if (terrain === 'forest') tile.amt = 3;
  if (terrain === 'rock') tile.amt = 3;
  if (terrain === 'bush') tile.amt = 2;
  return tile;
}

function scatter(rng, tiles, terrain, clusters, perCluster, avoid) {
  for (let c = 0; c < clusters; c++) {
    const cx = rng.int(1, COLS - 2);
    const cy = rng.int(1, ROWS - 2);
    for (let i = 0; i < perCluster; i++) {
      const tx = Math.max(0, Math.min(COLS - 1, cx + rng.int(-2, 2)));
      const ty = Math.max(0, Math.min(ROWS - 1, cy + rng.int(-1, 1)));
      if (avoid(tx, ty)) continue;
      if (tiles[ty][tx].t !== 'grass') continue;
      tiles[ty][tx] = makeTile(terrain, rng);
    }
  }
}

function genTerrain(rng) {
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) {
    const row = [];
    for (let tx = 0; tx < COLS; tx++) row.push(makeTile('grass', rng));
    tiles.push(row);
  }
  const nearPlaza = (tx, ty) => Math.abs(tx - PLAZA.tx) <= 2 && Math.abs(ty - PLAZA.ty) <= 2;
  // A pond in the north-west, away from the plaza.
  const pondX = rng.int(3, 6);
  const pondY = rng.int(2, 4);
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const dx = (tx - pondX) / 2.6;
      const dy = (ty - pondY) / 1.7;
      if (dx * dx + dy * dy < 1) tiles[ty][tx] = makeTile('water', rng);
    }
  }
  scatter(rng, tiles, 'forest', 7, 9, nearPlaza);
  scatter(rng, tiles, 'rock', 4, 5, nearPlaza);
  scatter(rng, tiles, 'bush', 8, 3, nearPlaza);
  scatter(rng, tiles, 'fertile', 5, 6, nearPlaza);
  // Keep the plaza and its ring clear.
  for (let ty = PLAZA.ty - 1; ty <= PLAZA.ty + 1; ty++) {
    for (let tx = PLAZA.tx - 1; tx <= PLAZA.tx + 1; tx++) {
      tiles[ty][tx] = makeTile('grass', rng);
    }
  }
  return tiles;
}

function newColonist(world, name, job, x, y) {
  const c = {
    id: world.nextColonistId++,
    name,
    job,
    x,
    y,
    tx: x,
    ty: y,
    mode: 'idle',
    workT: 0,
    workDur: 1,
    workTile: null,
    path: null,
    carry: 0,
    carryKind: null,
    hunger: 0,
    health: 100,
    speed: 56,
    scaredT: 0,
    color: COLONIST_COLORS[world.rng.int(0, COLONIST_COLORS.length - 1)],
    bob: world.rng.range(0, Math.PI * 2),
    wanderT: 0,
  };
  world.state.colonists.push(c);
  return c;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    rng,
    state: null,
    nextColonistId: 1,
    usedNames: new Set(),
  };
  world.log = (text) => {
    const s = world.state;
    if (!s) return;
    s.log.unshift({ day: s.day, text });
    if (s.log.length > 40) s.log.length = 40;
    s.toast = text;
    s.toastT = 5;
  };
  world.reset = () => {
    world.rng = makeRng(seed);
    world.nextColonistId = 1;
    world.usedNames = new Set();
    const tiles = genTerrain(world.rng);
    const state = {
      screen: 'title',
      day: 1,
      timeOfDay: 0.08, // just after dawn
      tiles,
      res: { ...START_RES },
      caps: { ...START_CAPS },
      colonists: [],
      log: [],
      toast: null,
      toastT: 0,
      selected: null, // {kind:'colonist'|'building'|'tile', ...}
      buildSel: null,
      ghost: null, // {tx, ty, valid}
      menuOpen: true,
      speed: 1,
      score: 0,
      best: 0,
      builtCount: 0,
      harvested: 0,
      won: false,
      wonAck: false,
      overReason: '',
      animT: 0,
    };
    world.state = state;
    // The town square: the colony's stockpile and heart.
    tiles[PLAZA.ty][PLAZA.tx].b = { id: 'plaza', progress: 1, damaged: false, hp: 100 };
    const pc = plazaCenter();
    const starters = [
      ['Mira', 'farmer'],
      ['Bram', 'lumberjack'],
      ['Sella', 'miner'],
      ['Odo', 'builder'],
    ];
    starters.forEach(([name, job], i) => {
      world.usedNames.add(name);
      const angle = (i / starters.length) * Math.PI * 2;
      newColonist(world, name, job, pc.x + Math.cos(angle) * 46, pc.y + Math.sin(angle) * 46);
    });
    world.log('Your settlers land at Mosslight. Found a colony!');
  };
  world.reset();

  world.seasonIndex = () => Math.floor((world.state.day - 1) / SEASON_DAYS) % 4;
  world.seasonName = () => SEASONS[world.seasonIndex()];

  world.popCap = () => {
    let cap = 4; // the plaza shelters four
    for (const row of world.state.tiles) {
      for (const tile of row) {
        if (tile.b && tile.b.id === 'house' && tile.b.progress >= 1) cap += 4;
      }
    }
    return cap;
  };

  world.buildingCount = (id) => {
    let n = 0;
    for (const row of world.state.tiles) {
      for (const tile of row) {
        if (tile.b && tile.b.id === id && tile.b.progress >= 1) n++;
      }
    }
    return n;
  };

  world.happiness = () => {
    const s = world.state;
    let h = 62;
    h += world.buildingCount('well') * 10;
    h += world.buildingCount('lantern') * 3;
    h += world.buildingCount('workshop') * 2;
    if (s.res.food <= 0) h -= 18;
    const pop = s.colonists.length;
    if (pop > world.popCap()) h -= 12;
    for (const c of s.colonists) if (c.hunger > 40) h -= 4;
    return Math.max(5, Math.min(100, Math.round(h)));
  };

  world.outputBonus = () => 1 + world.buildingCount('workshop') * 0.25;

  world.canAfford = (cost) => {
    const s = world.state;
    return Object.entries(cost).every(([k, v]) => (s.res[k] ?? 0) >= v);
  };

  world.costText = (cost) => Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ');

  // Place a building. `free` skips the cost (used by the screenshot staging).
  world.tryPlace = (id, tx, ty, free = false) => {
    const s = world.state;
    if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return false;
    const tile = s.tiles[ty][tx];
    if (tile.b) return false;
    if (tile.t !== 'grass' && tile.t !== 'fertile') return false;
    const def = BUILDINGS[id];
    if (!def) return false;
    if (!free) {
      if (!world.canAfford(def.cost)) return false;
      for (const [k, v] of Object.entries(def.cost)) s.res[k] -= v;
    }
    tile.b = { id, progress: 0, damaged: false, hp: 100, fertile: tile.t === 'fertile' };
    tile.crop = 0;
    s.builtCount++;
    return true;
  };

  world.demolish = (tx, ty) => {
    const s = world.state;
    const tile = s.tiles[ty][tx];
    if (!tile.b || tile.b.id === 'plaza') return false;
    const def = BUILDINGS[tile.b.id];
    if (def) {
      for (const [k, v] of Object.entries(def.cost)) {
        s.res[k] = Math.min(s.caps[k], s.res[k] + Math.floor(v / 2));
      }
    }
    tile.b = null;
    tile.crop = 0;
    world.log(`Demolished a ${def ? def.name : 'building'}; half its materials salvaged.`);
    return true;
  };

  world.begin = () => {
    const s = world.state;
    if (s.screen === 'title' || s.screen === 'over') {
      if (s.screen === 'over') world.reset();
      s.screen = 'play';
    }
  };

  world.togglePause = () => {
    const s = world.state;
    if (s.screen === 'play') s.screen = 'paused';
    else if (s.screen === 'paused') s.screen = 'play';
  };

  world.pickName = () => {
    const free = COLONIST_NAMES.filter((n) => !world.usedNames.has(n));
    const name = free.length > 0 ? world.rng.pick(free) : `Settler ${world.nextColonistId}`;
    world.usedNames.add(name);
    return name;
  };

  world.addColonist = (job = 'idle') => {
    const s = world.state;
    const pc = plazaCenter();
    const c = newColonist(world, world.pickName(), job, pc.x + world.rng.range(-50, 50), pc.y + world.rng.range(-50, 50));
    return c;
  };

  function nearestTile(state, fromX, fromY, match) {
    let best = null;
    let bestD = Infinity;
    for (let ty = 0; ty < ROWS; ty++) {
      for (let tx = 0; tx < COLS; tx++) {
        const tile = state.tiles[ty][tx];
        if (!match(tile, tx, ty)) continue;
        const c = tileCenter(tx, ty);
        const d = (c.x - fromX) ** 2 + (c.y - fromY) ** 2;
        if (d < bestD) { bestD = d; best = { tx, ty, tile }; }
      }
    }
    return best;
  }

  function nearestSite(state, fromX, fromY, match) {
    // Construction sites and damaged buildings that need a builder.
    let best = null;
    let bestD = Infinity;
    for (let ty = 0; ty < ROWS; ty++) {
      for (let tx = 0; tx < COLS; tx++) {
        const tile = state.tiles[ty][tx];
        if (!tile.b || !match(tile.b)) continue;
        const c = tileCenter(tx, ty);
        const d = (c.x - fromX) ** 2 + (c.y - fromY) ** 2;
        if (d < bestD) { bestD = d; best = { tx, ty, tile }; }
      }
    }
    return best;
  }

  function setTarget(c, tx, ty, mode, workTile) {
    const p = tileCenter(tx, ty);
    c.tx = p.x + world.rng.range(-8, 8);
    c.ty = p.y + world.rng.range(-8, 8);
    c.mode = mode;
    c.workTile = workTile || { tx, ty };
    const fromTx = Math.max(0, Math.min(COLS - 1, Math.floor((c.x - MAP_X) / TILE)));
    const fromTy = Math.max(0, Math.min(ROWS - 1, Math.floor((c.y - MAP_Y) / TILE)));
    c.path = findPath(world.state, fromTx, fromTy, tx, ty);
  }

  function chooseWork(world, c) {
    const s = world.state;
    // Builders (and idle hands) go to construction first.
    if (c.job === 'builder' || c.job === 'idle') {
      const site = nearestSite(s, c.x, c.y, (b) => b.progress < 1 || b.damaged);
      if (site) {
        setTarget(c, site.tx, site.ty, 'build', { tx: site.tx, ty: site.ty });
        return;
      }
      if (c.job === 'builder') {
        // Nothing to build: forage for the colony.
        const bush = nearestTile(s, c.x, c.y, (t) => t.t === 'bush' && t.amt > 0);
        if (bush) { setTarget(c, bush.tx, bush.ty, 'work', { tx: bush.tx, ty: bush.ty }); return; }
      }
    }
    if (c.job === 'farmer') {
      const ripe = nearestTile(s, c.x, c.y, (t) => t.b && t.b.id === 'farm' && t.b.progress >= 1 && t.crop >= 1);
      if (ripe) { setTarget(c, ripe.tx, ripe.ty, 'work', { tx: ripe.tx, ty: ripe.ty }); return; }
      const farm = nearestTile(s, c.x, c.y, (t) => t.b && t.b.id === 'farm' && t.b.progress >= 1);
      if (farm) { setTarget(c, farm.tx, farm.ty, 'work', { tx: farm.tx, ty: farm.ty }); return; }
      const bush = nearestTile(s, c.x, c.y, (t) => t.t === 'bush' && t.amt > 0);
      if (bush) { setTarget(c, bush.tx, bush.ty, 'work', { tx: bush.tx, ty: bush.ty }); return; }
    }
    if (c.job === 'lumberjack') {
      const tree = nearestTile(s, c.x, c.y, (t) => t.t === 'forest' && t.amt > 0);
      if (tree) { setTarget(c, tree.tx, tree.ty, 'work', { tx: tree.tx, ty: tree.ty }); return; }
    }
    if (c.job === 'miner') {
      const quarry = nearestTile(s, c.x, c.y, (t) => t.b && t.b.id === 'quarry' && t.b.progress >= 1);
      if (quarry) { setTarget(c, quarry.tx, quarry.ty, 'work', { tx: quarry.tx, ty: quarry.ty }); return; }
      const rock = nearestTile(s, c.x, c.y, (t) => t.t === 'rock' && t.amt > 0);
      if (rock) { setTarget(c, rock.tx, rock.ty, 'work', { tx: rock.tx, ty: rock.ty }); return; }
    }
    if (c.job === 'idle') {
      const bush = nearestTile(s, c.x, c.y, (t) => t.t === 'bush' && t.amt > 0);
      if (bush && s.res.food < s.caps.food * 0.6) {
        setTarget(c, bush.tx, bush.ty, 'work', { tx: bush.tx, ty: bush.ty });
        return;
      }
    }
    // Nothing to do: wander near the plaza, on open ground.
    const pc = plazaCenter();
    for (let tries = 0; tries < 8; tries++) {
      const tx = Math.max(0, Math.min(COLS - 1, Math.floor((pc.x + world.rng.range(-130, 130) - MAP_X) / TILE)));
      const ty = Math.max(0, Math.min(ROWS - 1, Math.floor((pc.y + world.rng.range(-110, 110) - MAP_Y) / TILE)));
      const tile = s.tiles[ty][tx];
      if (!tile.b && tile.t !== 'water') {
        const p = tileCenter(tx, ty);
        c.tx = p.x;
        c.ty = p.y;
        break;
      }
    }
    c.mode = 'wander';
    c.path = null;
    c.wanderT = world.rng.range(2, 5);
  }

  function finishWork(world, c) {
    const s = world.state;
    const wt = c.workTile;
    if (!wt) { c.mode = 'idle'; return; }
    const tile = s.tiles[wt.ty][wt.tx];
    const bonus = world.outputBonus();
    const events = [];
    if (tile.b && tile.b.id === 'farm' && tile.b.progress >= 1) {
      if (tile.crop >= 1) {
        const yieldFood = Math.round(5 * bonus * (tile.b.fertile ? 1.5 : 1));
        c.carry = Math.min(CARRY_MAX, c.carry + yieldFood);
        c.carryKind = 'food';
        tile.crop = 0;
        s.harvested++;
        events.push(EVENT_HARVEST);
      } else {
        tile.crop = Math.min(1, tile.crop + 0.3); // tending hurries the crop
      }
    } else if (tile.t === 'forest' && tile.amt > 0) {
      const camp = world.buildingCount('lumber') > 0 ? 1 : 0;
      c.carry = Math.min(CARRY_MAX, c.carry + Math.round((2 + camp) * bonus));
      c.carryKind = 'wood';
      tile.amt--;
      if (tile.amt <= 0) { tile.t = 'grass'; tile.amt = 0; }
    } else if (tile.t === 'rock' && tile.amt > 0) {
      c.carry = Math.min(CARRY_MAX, c.carry + Math.round(3 * bonus));
      c.carryKind = 'stone';
      tile.amt--;
      if (tile.amt <= 0) { tile.t = 'grass'; tile.amt = 0; }
    } else if (tile.b && tile.b.id === 'quarry' && tile.b.progress >= 1) {
      c.carry = Math.min(CARRY_MAX, c.carry + Math.round(3 * bonus));
      c.carryKind = 'stone';
    } else if (tile.t === 'bush' && tile.amt > 0) {
      c.carry = Math.min(CARRY_MAX, c.carry + Math.round(3 * bonus));
      c.carryKind = 'food';
      tile.amt--;
      if (tile.amt <= 0) { tile.t = 'grass'; tile.amt = 0; }
    }
    c.workTile = null;
    if (c.carry >= CARRY_MAX || (c.carry > 0 && world.rng.chance(0.3))) {
      const pc = plazaCenter();
      c.tx = pc.x;
      c.ty = pc.y;
      c.mode = 'home';
      const fromTx = Math.max(0, Math.min(COLS - 1, Math.floor((c.x - MAP_X) / TILE)));
      const fromTy = Math.max(0, Math.min(ROWS - 1, Math.floor((c.y - MAP_Y) / TILE)));
      c.path = findPath(world.state, fromTx, fromTy, PLAZA.tx, PLAZA.ty);
    } else {
      c.mode = 'idle';
    }
    return events;
  }

  // Breadth-first path across the tile grid, avoiding water and buildings
  // (the destination tile itself is always allowed: it is the work site).
  // Returns pixel waypoints, tile centre to tile centre, or null when the
  // destination cannot be reached on foot.
  function findPath(state, fromTx, fromTy, toTx, toTy) {
    const passable = (tx, ty) => {
      if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return false;
      if (tx === toTx && ty === toTy) return true;
      const t = state.tiles[ty][tx];
      if (t.t === 'water') return false;
      if (t.b && t.b.id !== 'plaza') return false;
      return true;
    };
    if (!passable(toTx, toTy)) return null;
    const key = (tx, ty) => ty * COLS + tx;
    const prev = new Map();
    const queue = [{ tx: fromTx, ty: fromTy }];
    prev.set(key(fromTx, fromTy), null);
    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur.tx === toTx && cur.ty === toTy) {
        const cells = [];
        let node = cur;
        while (node) {
          cells.unshift(node);
          node = prev.get(key(node.tx, node.ty));
        }
        return cells.slice(1).map(({ tx, ty }) => ({ x: MAP_X + tx * TILE + TILE / 2, y: MAP_Y + ty * TILE + TILE / 2 }));
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.tx + dx;
        const ny = cur.ty + dy;
        if (!passable(nx, ny) || prev.has(key(nx, ny))) continue;
        prev.set(key(nx, ny), cur);
        queue.push({ tx: nx, ty: ny });
      }
    }
    return null;
  }

  // Walk toward (c.tx, c.ty) along the colonist's path, steering around
  // buildings and water. A straight line past a building can wedge a
  // colonist against it forever, so the walk follows a tile path instead.
  function moveToward(c, dt) {
    let goalX = c.tx;
    let goalY = c.ty;
    if (c.path && c.path.length > 0) {
      goalX = c.path[0].x;
      goalY = c.path[0].y;
    }
    const dx = goalX - c.x;
    const dy = goalY - c.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 3) {
      if (c.path && c.path.length > 0) {
        c.path.shift();
        return false;
      }
      return true;
    }
    const speed = c.speed * (c.scaredT > 0 ? 0.55 : 1) * (c.hunger > 60 ? 0.8 : 1);
    const stepLen = Math.min(dist, speed * dt);
    const nx = c.x + (dx / dist) * stepLen;
    const ny = c.y + (dy / dist) * stepLen;
    // Simple collision: buildings and water block; slide along one axis.
    const blocked = (x, y) => {
      const tx = Math.floor((x - MAP_X) / TILE);
      const ty = Math.floor((y - MAP_Y) / TILE);
      if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return true;
      const tile = world.state.tiles[ty][tx];
      if (tile.t === 'water') return true;
      if (tile.b && tile.b.id !== 'plaza') {
        // Allow stepping onto the tile the colonist is working on.
        if (c.workTile && c.workTile.tx === tx && c.workTile.ty === ty) return false;
        if (c.mode === 'build' && c.workTile && c.workTile.tx === tx && c.workTile.ty === ty) return false;
        return true;
      }
      return false;
    };
    // Move on each axis independently, sliding along walls: an x move that
    // succeeds must never swallow the y move (the old else-chain froze
    // colonists on mostly-vertical walks, and nothing ever got built).
    const ox = c.x;
    const oy = c.y;
    if (!blocked(nx, c.y)) c.x = nx;
    if (!blocked(c.x, ny)) c.y = ny;
    if (c.x === ox && c.y === oy) {
      // Wedged anyway (a building went up on the path): drop the path and
      // call it arrived — the colonist works from where they stand.
      c.path = null;
      return true;
    }
    return Math.hypot(goalX - c.x, goalY - c.y) < 3 && (!c.path || c.path.length === 0);
  }

  function updateColonist(world, c, dt) {
    const s = world.state;
    c.bob += dt * 6;
    if (c.scaredT > 0) c.scaredT -= dt;
    if (c.mode === 'idle' || c.mode === 'wander') {
      if (c.mode === 'wander') {
        c.wanderT -= dt;
        if (moveToward(c, dt) || c.wanderT <= 0) c.mode = 'idle';
      } else {
        chooseWork(world, c);
      }
      return;
    }
    if (c.mode === 'work' || c.mode === 'build' || c.mode === 'home') {
      const arrived = moveToward(c, dt);
      if (!arrived) return;
      if (c.mode === 'home') {
        if (c.carry > 0 && c.carryKind) {
          s.res[c.carryKind] = Math.min(s.caps[c.carryKind], s.res[c.carryKind] + c.carry);
          c.carry = 0;
          c.carryKind = null;
        }
        c.mode = 'idle';
        return;
      }
      if (c.mode === 'work') {
        c.mode = 'working';
        c.workT = 0;
        const wt = c.workTile;
        const tile = wt ? s.tiles[wt.ty][wt.tx] : null;
        c.workDur = tile && tile.b && tile.b.id === 'farm' ? 2.2 : 3;
        return;
      }
      if (c.mode === 'build') {
        c.mode = 'building';
        c.workT = 0;
        c.workDur = 1.4;
      }
      return;
    }
    if (c.mode === 'working') {
      c.workT += dt;
      if (c.workT >= c.workDur) finishWork(world, c);
      return;
    }
    if (c.mode === 'building') {
      c.workT += dt;
      if (c.workT < c.workDur) return;
      c.workT = 0;
      const wt = c.workTile;
      if (!wt) { c.mode = 'idle'; return; }
      const tile = s.tiles[wt.ty][wt.tx];
      if (!tile.b) { c.mode = 'idle'; return; }
      if (tile.b.damaged) {
        tile.b.damaged = false;
        tile.b.hp = 100;
        world.log(`${c.name} repaired the ${BUILDINGS[tile.b.id].name}.`);
        c.mode = 'idle';
        return;
      }
      tile.b.progress = Math.min(1, tile.b.progress + 0.34);
      if (tile.b.progress >= 1) {
        world.log(`${c.name} finished the ${BUILDINGS[tile.b.id].name}.`);
        c.mode = 'idle';
      }
    }
  }

  function dawn(world) {
    const s = world.state;
    const events = [];
    s.day++;
    // Eat: one food per colonist.
    let food = s.res.food;
    for (const c of s.colonists) {
      if (food >= 1) {
        food -= 1;
        c.hunger = Math.max(0, c.hunger - 40);
        c.health = Math.min(100, c.health + 8);
      } else {
        c.hunger = Math.min(100, c.hunger + 30);
        c.health -= 6;
      }
    }
    s.res.food = food;
    // The hungry weaken; the dead are mourned.
    const dead = s.colonists.filter((c) => c.health <= 0);
    for (const c of dead) {
      world.log(`${c.name} has died. The colony mourns.`);
      events.push(EVENT_BAD);
    }
    s.colonists = s.colonists.filter((c) => c.health > 0);
    if (s.colonists.length === 0) {
      s.screen = 'over';
      s.overReason = 'Every colonist is gone. The fires of Mosslight go out.';
      events.push(EVENT_OVER);
      return events;
    }
    // Regrowth at dawn.
    for (const row of s.tiles) {
      for (const tile of row) {
        if (tile.t === 'forest' && tile.amt < 3 && (world.seasonIndex() < 2 || world.rng.chance(0.3))) {
          tile.amt++;
        }
        if (tile.t === 'bush' && tile.amt < 2 && world.rng.chance(0.4)) tile.amt++;
      }
    }
    // A new settler may arrive when there is room, food and hope.
    if (s.colonists.length < world.popCap() && s.res.food >= 10 && world.happiness() >= 50 && world.rng.chance(0.6)) {
      const c = world.addColonist('idle');
      world.log(`A settler, ${c.name}, joined the colony!`);
      events.push(EVENT_NEW);
    }
    // A dawn event, most mornings.
    if (world.rng.chance(0.45)) {
      const roll = world.rng.next();
      if (roll < 0.25 && world.buildingCount('farm') > 0) {
        s.res.food = Math.min(s.caps.food, s.res.food + 12);
        world.log('Bountiful harvest! +12 food.');
        events.push(EVENT_HARVEST);
      } else if (roll < 0.5) {
        const sites = [];
        for (let ty = 0; ty < ROWS; ty++) {
          for (let tx = 0; tx < COLS; tx++) {
            const b = s.tiles[ty][tx].b;
            if (b && b.id !== 'plaza' && b.progress >= 1 && !b.damaged) sites.push({ tx, ty, b });
          }
        }
        if (sites.length > 0) {
          const hit = world.rng.pick(sites);
          hit.b.damaged = true;
          hit.b.hp = 50;
          world.log(`A storm battered the ${BUILDINGS[hit.b.id].name}. A builder must repair it.`);
          events.push(EVENT_BAD);
        } else {
          s.res.gold = Math.min(s.caps.gold, s.res.gold + 4);
          world.log('A wandering peddler left 4 gold for your hospitality.');
        }
      } else if (roll < 0.75) {
        s.res.gold = Math.min(s.caps.gold, s.res.gold + 8);
        if (s.res.food >= 5) s.res.food -= 5;
        world.log('A trader passed through: +8 gold, −5 food.');
        events.push(EVENT_NEW);
      } else {
        const c = world.rng.pick(s.colonists);
        if (c) {
          c.scaredT = DAY_SECONDS;
          world.log(`Wolves howled beyond the trees. ${c.name} is shaken all day.`);
          events.push(EVENT_BAD);
        }
      }
    }
    // Victory: Day 30 with a real colony — at least 8 settlers and 5
    // buildings raised. Merely hiding in the meadow is not thriving.
    if (s.day >= WIN_DAY && !s.won && s.colonists.length >= 8 && s.builtCount >= 5) {
      s.won = true;
      events.push(EVENT_WIN);
      world.log('Day 30 — Mosslight thrives! Your colony endures.');
    }
    return events;
  }

  world.step = (dt, input) => {
    const s = world.state;
    s.animT += dt;
    if (s.toastT > 0) {
      s.toastT -= dt;
      if (s.toastT <= 0) s.toast = null;
    }
    if (s.screen !== 'play' && s.screen !== 'title') return [];
    const events = [];
    // Crops grow through the day; winter slows them, summer hurries them.
    const season = world.seasonIndex();
    const growthRate = (season === 3 ? 0.35 : season === 1 ? 1.5 : 1) / (DAY_SECONDS * 1.6);
    for (const row of s.tiles) {
      for (const tile of row) {
        if (tile.b && tile.b.id === 'farm' && tile.b.progress >= 1 && tile.crop < 1) {
          tile.crop = Math.min(1, tile.crop + growthRate * dt * (tile.b.fertile ? 1.4 : 1));
        }
      }
    }
    const prevTime = s.timeOfDay;
    s.timeOfDay += dt / DAY_SECONDS;
    if (s.timeOfDay >= 1) {
      s.timeOfDay -= 1;
      events.push(...dawn(world));
      if (s.screen !== 'play' && s.screen !== 'title') return events;
    }
    if (prevTime < 0.5 && s.timeOfDay >= 0.5) {
      // Dusk falls; nothing special, the lanterns take over.
    }
    for (const c of s.colonists) updateColonist(world, c, dt);
    // Score: days survived, people, buildings, stores.
    const stored = s.res.wood + s.res.stone + s.res.food + s.res.gold;
    s.score = (s.day - 1) * 10 + s.colonists.length * 15 + s.builtCount * 20 + Math.floor(stored / 5);
    return events;
  };

  // Click handling for the map area (canvas coordinates).
  world.clickAt = (px, py) => {
    const s = world.state;
    if (px < MAP_X || py < MAP_Y || px >= MAP_X + MAP_W || py >= MAP_Y + MAP_H) return false;
    const tx = Math.floor((px - MAP_X) / TILE);
    const ty = Math.floor((py - MAP_Y) / TILE);
    if (tx < 0 || tx >= COLS || ty < 0 || ty >= ROWS) return false;
    if (s.buildSel) {
      if (world.tryPlace(s.buildSel, tx, ty)) {
        s.selected = { kind: 'building', tx, ty };
        return true;
      }
      s.ghost = { tx, ty, valid: false };
      return true;
    }
    // Pick the nearest colonist to the click, if one is close.
    let best = null;
    let bestD = 30 * 30;
    for (const c of s.colonists) {
      const d = (c.x - px) ** 2 + (c.y - py) ** 2;
      if (d < bestD) { bestD = d; best = c; }
    }
    if (best) {
      s.selected = { kind: 'colonist', id: best.id };
      return true;
    }
    s.selected = { kind: 'tile', tx, ty };
    return true;
  };

  world.setGhost = (px, py) => {
    const s = world.state;
    if (!s.buildSel) { s.ghost = null; return; }
    if (px < MAP_X || py < MAP_Y || px >= MAP_X + MAP_W || py >= MAP_Y + MAP_H) {
      s.ghost = null;
      return;
    }
    const tx = Math.floor((px - MAP_X) / TILE);
    const ty = Math.floor((py - MAP_Y) / TILE);
    const tile = s.tiles[ty][tx];
    s.ghost = {
      tx,
      ty,
      valid: !tile.b && (tile.t === 'grass' || tile.t === 'fertile'),
    };
  };

  world.selectedColonist = () => {
    const s = world.state;
    if (!s.selected || s.selected.kind !== 'colonist') return null;
    return s.colonists.find((c) => c.id === s.selected.id) || null;
  };

  world.assignJob = (colonist, job) => {
    if (!colonist || !JOBS[job]) return;
    colonist.job = job;
    colonist.mode = 'idle';
    colonist.workTile = null;
    colonist.path = null;
  };

  return world;
}
