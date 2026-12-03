// render.js — draws Mosslight Colony: the terrain, the settlement, the
// named colonists at work, the HUD, the build menu over the map, and the
// title / pause / victory / game-over cards.
import {
  BAR_H, BUILDINGS, BUILD_ORDER, COLS, HUD_H, JOBS, JOB_ORDER, MAP_H,
  MAP_X, MAP_Y, MAP_W, PANEL_W, ROWS, SEASONS, TILE, VIEW,
} from './config.js';

export const W = VIEW.w;
export const H = VIEW.h;
export const PANEL = { x: 8, y: MAP_Y + 8, w: PANEL_W, h: 556 };
const ITEM_H = 52;
const ITEM_Y0 = PANEL.y + 40;

const GRASS = ['#79b657', '#5da244', '#b3a44e', '#a9b8a4']; // spring..winter
const CANOPY = ['#2f6b2f', '#2a6128', '#c07a2e', '#6b4a2f'];
const DIRT = '#7a5230';

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

function label(ctx, s, x, y, font = 'bold 10px system-ui, sans-serif') {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(s, x, y);
  ctx.fillStyle = '#fff';
  ctx.fillText(s, x, y);
}

// ---- resource icons (drawn, never emoji) ----
export function drawResIcon(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'wood') {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(-7, -3, 14, 6);
    ctx.fillStyle = '#c89b6a';
    ctx.beginPath();
    ctx.arc(7, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b4423';
    ctx.beginPath();
    ctx.arc(7, 0, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'stone') {
    ctx.fillStyle = '#9a9a9a';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9c9c9';
    ctx.beginPath();
    ctx.arc(-2, -2, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'food') {
    ctx.fillStyle = '#e8b93c';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(i * 4, 0, 2.2, 5, i * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#b98a1e';
    ctx.beginPath();
    ctx.moveTo(0, 5);
    ctx.lineTo(0, 9);
    ctx.stroke();
  } else if (kind === 'gold') {
    ctx.fillStyle = '#f4c542';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b98a1e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#b98a1e';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('G', 0, 0.5);
  } else if (kind === 'pop') {
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.arc(0, -3, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 6, 5, Math.PI, 0);
    ctx.fill();
  } else if (kind === 'happy') {
    ctx.fillStyle = '#e85d75';
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-8, -2, -4, -8, 0, -3);
    ctx.bezierCurveTo(4, -8, 8, -2, 0, 6);
    ctx.fill();
  }
  ctx.restore();
}

function drawSunMoon(ctx, x, y, timeOfDay) {
  if (timeOfDay < 0.5) {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11);
      ctx.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#e8e4c8';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9c4a4';
    ctx.beginPath();
    ctx.arc(x - 3, y - 2, 2.5, 0, Math.PI * 2);
    ctx.arc(x + 3, y + 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- terrain ----
function drawTile(ctx, tile, tx, ty, season, t) {
  const x = MAP_X + tx * TILE;
  const y = MAP_Y + ty * TILE;
  ctx.fillStyle = shade(GRASS[season], tile.shade);
  ctx.fillRect(x, y, TILE, TILE);
  if (tile.t === 'water') {
    ctx.fillStyle = '#4d8fd1';
    ctx.fillRect(x, y, TILE, TILE);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    const wob = Math.sin(t * 1.4 + tx * 0.7 + ty) * 3;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 14 + wob);
    ctx.quadraticCurveTo(x + 20, y + 10 + wob, x + 34, y + 14 + wob);
    ctx.moveTo(x + 6, y + 26 - wob);
    ctx.quadraticCurveTo(x + 20, y + 22 - wob, x + 34, y + 26 - wob);
    ctx.stroke();
    return;
  }
  if (tile.t === 'fertile') {
    ctx.fillStyle = shade(DIRT, tile.shade);
    ctx.fillRect(x + 2, y + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x + 4, y + i * 10);
      ctx.lineTo(x + TILE - 4, y + i * 10);
      ctx.stroke();
    }
    return;
  }
  // Specks of grass detail.
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 1;
  const gx = x + 8 + ((tile.shade + 8) % 24);
  ctx.beginPath();
  ctx.moveTo(gx, y + 30);
  ctx.lineTo(gx + 2, y + 25);
  ctx.moveTo(gx + 6, y + 32);
  ctx.lineTo(gx + 8, y + 27);
  ctx.stroke();
  if (tile.t === 'forest') {
    const s = 0.6 + tile.amt * 0.14;
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x + 17, y + 22, 6, 12);
    ctx.fillStyle = shade(CANOPY[season], tile.shade);
    ctx.beginPath();
    ctx.arc(x + 20, y + 16, 13 * s + 3, 0, Math.PI * 2);
    ctx.arc(x + 12, y + 21, 8 * s + 2, 0, Math.PI * 2);
    ctx.arc(x + 28, y + 21, 8 * s + 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (tile.t === 'rock') {
    ctx.fillStyle = shade('#8f8f8f', tile.shade);
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 30);
    ctx.lineTo(x + 12, y + 14);
    ctx.lineTo(x + 26, y + 10);
    ctx.lineTo(x + 33, y + 24);
    ctx.lineTo(x + 28, y + 32);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 14);
    ctx.lineTo(x + 26, y + 10);
    ctx.lineTo(x + 22, y + 18);
    ctx.closePath();
    ctx.fill();
    if (tile.amt < 3) {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${tile.amt}/3`, x + 20, y + 36);
    }
  } else if (tile.t === 'bush') {
    ctx.fillStyle = '#2e5d33';
    ctx.beginPath();
    ctx.arc(x + 14, y + 24, 9, 0, Math.PI * 2);
    ctx.arc(x + 26, y + 26, 8, 0, Math.PI * 2);
    ctx.arc(x + 20, y + 17, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d94f4f';
    for (let i = 0; i < tile.amt + 1; i++) {
      ctx.beginPath();
      ctx.arc(x + 12 + i * 7, y + 20 + (i % 2) * 5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---- buildings ----
function drawBuildingShape(ctx, id, x, y, t, season) {
  // x, y are the tile's top-left corner.
  if (id === 'plaza') {
    ctx.fillStyle = '#b0a89a';
    ctx.beginPath();
    ctx.arc(x + 20, y + 20, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a8172';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#5a4632';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 20, y + 20);
    ctx.lineTo(x + 20, y - 6);
    ctx.stroke();
    const wave = Math.sin(t * 3) * 3;
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(x + 20, y - 6);
    ctx.lineTo(x + 33, y - 2 + wave * 0.3);
    ctx.lineTo(x + 20, y + 2);
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (id === 'house') {
    ctx.fillStyle = '#b08954';
    ctx.fillRect(x + 6, y + 16, 28, 18);
    ctx.fillStyle = '#a33f2e';
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 17);
    ctx.lineTo(x + 20, y + 4);
    ctx.lineTo(x + 36, y + 17);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(x + 17, y + 24, 7, 10);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(x + 9, y + 20, 5, 5);
    ctx.fillRect(x + 26, y + 20, 5, 5);
    return;
  }
  if (id === 'farm') {
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(x + 4, y + 6, 32, 28);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 6 + i * 7);
      ctx.lineTo(x + 36, y + 6 + i * 7);
      ctx.stroke();
    }
    return;
  }
  if (id === 'lumber') {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(x + 6, y + 24, 28, 8);
    ctx.fillStyle = '#a9743f';
    ctx.beginPath();
    ctx.arc(x + 11, y + 24, 4, 0, Math.PI * 2);
    ctx.arc(x + 20, y + 24, 4, 0, Math.PI * 2);
    ctx.arc(x + 29, y + 24, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(x + 8, y + 10, 5, 14);
    ctx.fillRect(x + 27, y + 10, 5, 14);
    ctx.fillStyle = '#c0392b';
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 10);
    ctx.lineTo(x + 32, y + 10);
    ctx.lineTo(x + 20, y + 2);
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (id === 'quarry') {
    ctx.fillStyle = '#8f8f8f';
    ctx.fillRect(x + 6, y + 18, 12, 14);
    ctx.fillRect(x + 18, y + 12, 14, 20);
    ctx.fillStyle = '#6f6f6f';
    ctx.fillRect(x + 6, y + 18, 12, 4);
    ctx.fillRect(x + 18, y + 12, 14, 4);
    ctx.fillStyle = '#4a4a4a';
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 32);
    ctx.lineTo(x + 30, y + 32);
    ctx.lineTo(x + 20, y + 36);
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (id === 'well') {
    ctx.fillStyle = '#9a9a9a';
    ctx.beginPath();
    ctx.arc(x + 20, y + 22, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e4a66';
    ctx.beginPath();
    ctx.arc(x + 20, y + 22, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(x + 9, y + 6, 3, 12);
    ctx.fillRect(x + 28, y + 6, 3, 12);
    ctx.fillStyle = '#a33f2e';
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 8);
    ctx.lineTo(x + 20, y + 0);
    ctx.lineTo(x + 34, y + 8);
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (id === 'workshop') {
    ctx.fillStyle = '#9c7a4a';
    ctx.fillRect(x + 5, y + 14, 30, 20);
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 15);
    ctx.lineTo(x + 20, y + 3);
    ctx.lineTo(x + 37, y + 15);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6f6f6f';
    ctx.fillRect(x + 28, y + 2, 5, 10);
    ctx.fillStyle = 'rgba(200,200,200,0.7)';
    const puff = (t * 0.5) % 1;
    ctx.beginPath();
    ctx.arc(x + 30, y - 2 - puff * 12, 3 + puff * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(x + 9, y + 20, 6, 6);
    ctx.fillRect(x + 24, y + 20, 6, 6);
    return;
  }
  if (id === 'granary') {
    ctx.fillStyle = '#c9a227';
    ctx.beginPath();
    ctx.ellipse(x + 20, y + 24, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + 8, y + 10, 24, 15);
    ctx.fillStyle = '#8a6d1a';
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 11);
    ctx.lineTo(x + 20, y + 0);
    ctx.lineTo(x + 34, y + 11);
    ctx.closePath();
    ctx.fill();
    return;
  }
  if (id === 'lantern') {
    ctx.fillStyle = '#4a3220';
    ctx.fillRect(x + 18, y + 12, 4, 22);
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(x + 20, y + 10, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6d1a';
    ctx.fillRect(x + 15, y + 4, 10, 3);
    return;
  }
}

function drawBuilding(ctx, tile, tx, ty, t, season, timeOfDay) {
  const b = tile.b;
  const x = MAP_X + tx * TILE;
  const y = MAP_Y + ty * TILE;
  ctx.save();
  if (b.id === 'farm' && b.progress >= 1) {
    drawBuildingShape(ctx, 'farm', x, y, t, season);
    // Crops: sprouts that grow golden as they ripen.
    const g = tile.crop;
    const ripe = g >= 1;
    ctx.fillStyle = ripe ? '#e8b93c' : '#4d8a3a';
    for (let i = 0; i < 4; i++) {
      const cx = x + 9 + i * 7;
      const h = 3 + g * 9;
      ctx.beginPath();
      ctx.ellipse(cx, y + 30 - h / 2, 2.5, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (ripe) {
      ctx.fillStyle = '#fff3c4';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('RIPE', x + 20, y + 6);
    }
  } else {
    drawBuildingShape(ctx, b.id, x, y, t, season);
  }
  if (b.progress < 1) {
    // Scaffolding and a progress bar while under construction.
    ctx.strokeStyle = 'rgba(90,58,26,0.9)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 3, y + 3, TILE - 6, TILE - 6);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x + 4, y - 1, TILE - 8, 5);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(x + 4, y - 1, (TILE - 8) * b.progress, 5);
  }
  if (b.damaged) {
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 8, y + 8);
    ctx.lineTo(x + 32, y + 32);
    ctx.moveTo(x + 32, y + 8);
    ctx.lineTo(x + 8, y + 32);
    ctx.stroke();
    ctx.fillStyle = 'rgba(60,60,60,0.35)';
    ctx.fillRect(x, y, TILE, TILE);
    label(ctx, 'REPAIR', x + 20, y + 6, 'bold 8px system-ui, sans-serif');
  }
  ctx.restore();
  // Lantern light at night.
  if (b.id === 'lantern' && b.progress >= 1 && timeOfDay > 0.5) {
    const glow = ctx.createRadialGradient(x + 20, y + 10, 2, x + 20, y + 10, 60);
    glow.addColorStop(0, 'rgba(255,217,77,0.35)');
    glow.addColorStop(1, 'rgba(255,217,77,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 45, y - 55, 130, 130);
  }
}

// ---- colonists ----
function drawColonist(ctx, c, t) {
  const bob = Math.sin(c.bob) * 1.5;
  const moving = c.mode === 'work' || c.mode === 'build' || c.mode === 'home' || c.mode === 'wander';
  const bounce = moving ? Math.abs(Math.sin(c.bob)) * 2 : 0;
  ctx.save();
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 10, 9, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = JOBS[c.job].color;
  ctx.beginPath();
  ctx.arc(c.x, c.y + 2 - bounce + bob * 0.3, 9, 0, Math.PI * 2);
  ctx.fill();
  // Head.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(c.x, c.y - 7 - bounce + bob * 0.3, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Job hat.
  ctx.fillStyle = c.job === 'farmer' ? '#e8c85a' : c.job === 'lumberjack' ? '#c0392b' : c.job === 'miner' ? '#8d99ae' : c.job === 'builder' ? '#f2f2f2' : '#6b4423';
  ctx.beginPath();
  ctx.arc(c.x, c.y - 9 - bounce + bob * 0.3, 5.5, Math.PI, 0);
  ctx.fill();
  if (c.job === 'farmer') {
    ctx.fillRect(c.x - 8, c.y - 10 - bounce + bob * 0.3, 16, 2);
  }
  // Carried goods.
  if (c.carry > 0) {
    ctx.fillStyle = c.carryKind === 'wood' ? '#8a5a2b' : c.carryKind === 'stone' ? '#9a9a9a' : '#e8b93c';
    ctx.beginPath();
    ctx.arc(c.x + 10, c.y + 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Work progress ring.
  if (c.mode === 'working' || c.mode === 'building') {
    const p = Math.min(1, c.workT / c.workDur);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(c.x, c.y - 2, 13, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
    ctx.stroke();
  }
  // Name label — every colonist is named, always visible.
  label(ctx, c.name, c.x, c.y - 17 - bounce);
  // Job + status line under the name, small.
  const status = c.hunger > 60 ? `${JOBS[c.job].name} · hungry!` : c.scaredT > 0 ? `${JOBS[c.job].name} · scared` : JOBS[c.job].name;
  ctx.font = '8px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText(status, c.x, c.y - 17 - bounce - 11);
  ctx.fillStyle = c.hunger > 60 ? '#ff9a9a' : '#d8e8d0';
  ctx.fillText(status, c.x, c.y - 17 - bounce - 11);
  ctx.restore();
}

// ---- HUD ----
function drawHUD(ctx, state, world, t) {
  ctx.fillStyle = 'rgba(18,26,18,0.94)';
  ctx.fillRect(0, 0, W, HUD_H);
  ctx.fillStyle = '#7fb069';
  ctx.fillRect(0, HUD_H - 2, W, 2);
  text(ctx, 'MOSSLIGHT COLONY', 12, 29, 'bold 17px system-ui, sans-serif', '#e8f0d8');
  // Day / season / time of day.
  const season = SEASONS[world.seasonIndex()];
  const dx = 218;
  drawSunMoon(ctx, dx, 23, state.timeOfDay);
  text(ctx, `Day ${state.day}`, dx + 16, 21, 'bold 15px system-ui, sans-serif', '#fff');
  text(ctx, season, dx + 16, 37, '12px system-ui, sans-serif', '#c9d6b8');
  // Day progress bar.
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(dx + 110, 14, 60, 6);
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(dx + 110, 14, 60 * state.timeOfDay, 6);
  text(ctx, state.timeOfDay < 0.5 ? 'daytime' : 'night', dx + 110, 36, '11px system-ui, sans-serif', '#c9d6b8');
  // Resources with counts.
  const resX = 470;
  const items = [
    ['wood', `${state.res.wood}/${state.caps.wood}`],
    ['stone', `${state.res.stone}/${state.caps.stone}`],
    ['food', `${state.res.food}/${state.caps.food}`],
    ['gold', `${state.res.gold}`],
    ['pop', `${state.colonists.length}/${world.popCap()}`],
    ['happy', `${world.happiness()}%`],
  ];
  let x = resX;
  for (const [kind, val] of items) {
    drawResIcon(ctx, kind, x + 8, 23);
    text(ctx, val, x + 20, 28, 'bold 14px system-ui, sans-serif', '#fff');
    x += kind === 'pop' || kind === 'happy' ? 92 : 108;
  }
  text(ctx, `Score ${state.score}`, W - 14, 29, 'bold 14px system-ui, sans-serif', '#ffd94d', 'right');
}

// ---- build menu (open over the map) ----
export function panelItemRect(i) {
  return { x: PANEL.x + 6, y: ITEM_Y0 + i * (ITEM_H + 4), w: PANEL.w - 12, h: ITEM_H };
}

function drawPanel(ctx, state, world) {
  if (!state.menuOpen) {
    ctx.fillStyle = 'rgba(18,26,18,0.9)';
    rr(ctx, PANEL.x, PANEL.y, 40, 34, 6);
    ctx.fill();
    text(ctx, 'BUILD', PANEL.x + 20, PANEL.y + 22, 'bold 12px system-ui, sans-serif', '#fff', 'center');
    return;
  }
  ctx.fillStyle = 'rgba(18,26,18,0.92)';
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 10);
  ctx.stroke();
  text(ctx, 'BUILD  ·  B to hide', PANEL.x + 12, PANEL.y + 24, 'bold 14px system-ui, sans-serif', '#e8f0d8');
  BUILD_ORDER.forEach((id, i) => {
    const def = BUILDINGS[id];
    const r = panelItemRect(i);
    const afford = world.canAfford(def.cost);
    const selected = state.buildSel === id;
    ctx.fillStyle = selected ? 'rgba(127,176,105,0.45)' : 'rgba(255,255,255,0.06)';
    rr(ctx, r.x, r.y, r.w, r.h, 6);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#ffd94d';
      ctx.lineWidth = 2;
      rr(ctx, r.x, r.y, r.w, r.h, 6);
      ctx.stroke();
    }
    // Mini glyph of the building.
    ctx.save();
    ctx.translate(r.x + 24, r.y + 26);
    ctx.scale(0.85, 0.85);
    drawBuildingShape(ctx, id, -20, -20, 0, 0);
    ctx.restore();
    text(ctx, `${def.key}. ${def.name}`, r.x + 48, r.y + 20, 'bold 13px system-ui, sans-serif', afford ? '#fff' : '#9a9a9a');
    text(ctx, `${def.desc} · ${world.costText(def.cost)}`, r.x + 48, r.y + 38, '11px system-ui, sans-serif', afford ? '#c9d6b8' : '#777');
  });
  const hintY = PANEL.y + PANEL.h - 34;
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(PANEL.x + 8, hintY - 14, PANEL.w - 16, 1);
  if (state.buildSel) {
    text(ctx, `Placing ${BUILDINGS[state.buildSel].name} —`, PANEL.x + 12, hintY + 4, '11px system-ui, sans-serif', '#ffd94d');
    text(ctx, 'click a tile · right-click / Esc cancels', PANEL.x + 12, hintY + 20, '11px system-ui, sans-serif', '#c9d6b8');
  } else {
    text(ctx, 'Click a building, then click', PANEL.x + 12, hintY + 4, '11px system-ui, sans-serif', '#c9d6b8');
    text(ctx, 'a tile to build it. Farms love', PANEL.x + 12, hintY + 20, '11px system-ui, sans-serif', '#c9d6b8');
  }
}

// ---- bottom bar ----
export function speedButtons() {
  const y = H - BAR_H + 5;
  return [
    { id: 'pause', label: '❚❚', x: W - 218, y, w: 44, h: 24 },
    { id: 'speed1', label: '1×', x: W - 168, y, w: 44, h: 24 },
    { id: 'speed2', label: '2×', x: W - 118, y, w: 44, h: 24 },
    { id: 'sound', label: '♪', x: W - 62, y, w: 48, h: 24 },
  ];
}

export function jobButtons() {
  const y = H - BAR_H + 5;
  return JOB_ORDER.map((job, i) => ({ id: job, label: JOBS[job].name, x: 560 + i * 92, y, w: 86, h: 24 }));
}

function drawBottomBar(ctx, state, world, muted) {
  ctx.fillStyle = 'rgba(18,26,18,0.94)';
  ctx.fillRect(0, H - BAR_H, W, BAR_H);
  // Left: selection info, else the latest log line.
  const sel = state.selected;
  let info = '';
  if (sel) {
    if (sel.kind === 'colonist') {
      const c = world.selectedColonist();
      if (c) info = `${c.name} — ${JOBS[c.job].name} · health ${Math.round(c.health)} · hunger ${Math.round(c.hunger)}${c.carry > 0 ? ` · carrying ${c.carry} ${c.carryKind}` : ''}`;
    } else if (sel.kind === 'building') {
      const tile = state.tiles[sel.ty][sel.tx];
      const b = tile && tile.b;
      if (b && b.id !== 'plaza') {
        const def = BUILDINGS[b.id];
        info = `${def.name} — ${b.progress < 1 ? `under construction ${Math.round(b.progress * 100)}%` : b.damaged ? 'damaged — needs a builder' : def.desc}${b.id === 'farm' ? ` · crop ${Math.round(tile.crop * 100)}% grown` : ''}`;
      } else if (b) info = 'Town Square — the stockpile. Everything your colonists carry comes home here.';
    } else if (sel.kind === 'tile') {
      const tile = state.tiles[sel.ty][sel.tx];
      const names = { grass: 'Meadow', forest: 'Forest', rock: 'Rocky ground', water: 'Pond', fertile: 'Fertile soil', bush: 'Berry bushes' };
      info = `${names[tile.t]} — ${tile.t === 'forest' ? `${tile.amt} trees left` : tile.t === 'rock' ? `${tile.amt} stone left` : tile.t === 'bush' ? `${tile.amt} berry harvests left` : tile.t === 'fertile' ? 'crops grow 40% faster here' : tile.t === 'water' ? 'fish? not yet — the colonists drink here' : 'open ground, ready to build on'}`;
    }
  }
  if (!info) {
    const last = state.log[0];
    info = last ? `Day ${last.day}: ${last.text}` : 'Click a colonist or a building to inspect it.';
  }
  text(ctx, info, 12, H - 12, '12px system-ui, sans-serif', '#d8e8d0');
  // Job chips when a colonist is selected.
  if (sel && sel.kind === 'colonist' && world.selectedColonist()) {
    const c = world.selectedColonist();
    for (const b of jobButtons()) {
      const active = c.job === b.id;
      ctx.fillStyle = active ? '#7fb069' : 'rgba(255,255,255,0.12)';
      rr(ctx, b.x, b.y, b.w, b.h, 5);
      ctx.fill();
      text(ctx, b.label, b.x + b.w / 2, b.y + 17, 'bold 11px system-ui, sans-serif', active ? '#12200f' : '#fff', 'center');
    }
  }
  // Demolish chip when a building is selected.
  if (sel && sel.kind === 'building') {
    const tile = state.tiles[sel.ty][sel.tx];
    if (tile && tile.b && tile.b.id !== 'plaza') {
      ctx.fillStyle = 'rgba(192,57,43,0.85)';
      rr(ctx, 560, H - BAR_H + 5, 92, 24, 5);
      ctx.fill();
      text(ctx, 'Demolish', 606, H - BAR_H + 22, 'bold 11px system-ui, sans-serif', '#fff', 'center');
    }
  }
  for (const b of speedButtons()) {
    const active = (b.id === 'pause' && state.screen === 'paused') || (b.id === 'speed1' && state.speed === 1 && state.screen === 'play') || (b.id === 'speed2' && state.speed === 2);
    ctx.fillStyle = active ? '#7fb069' : 'rgba(255,255,255,0.12)';
    rr(ctx, b.x, b.y, b.w, b.h, 5);
    ctx.fill();
    text(ctx, b.id === 'sound' ? (muted ? '♪ off' : '♪ on') : b.label, b.x + b.w / 2, b.y + 17, 'bold 11px system-ui, sans-serif', active ? '#12200f' : '#fff', 'center');
  }
}

// ---- overlays ----
function overlayCard(ctx, title, lines, foot, accent = '#7fb069') {
  ctx.fillStyle = 'rgba(8,14,8,0.72)';
  ctx.fillRect(0, 0, W, H);
  const w = 560;
  const h = 150 + lines.length * 26;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  ctx.fillStyle = 'rgba(24,34,22,0.97)';
  rr(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 12);
  ctx.stroke();
  text(ctx, title, W / 2, y + 52, 'bold 30px system-ui, sans-serif', '#fff', 'center');
  lines.forEach((line, i) => {
    text(ctx, line, W / 2, y + 92 + i * 26, '15px system-ui, sans-serif', '#d8e8d0', 'center');
  });
  if (foot) text(ctx, foot, W / 2, y + h - 24, 'bold 14px system-ui, sans-serif', '#ffd94d', 'center');
}

function drawToast(ctx, state) {
  if (!state.toast || state.toastT <= 0) return;
  const alpha = Math.min(1, state.toastT);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 14px system-ui, sans-serif';
  const w = ctx.measureText(state.toast).width + 32;
  const x = (W - w) / 2;
  const y = HUD_H + 10;
  ctx.fillStyle = 'rgba(18,26,18,0.92)';
  rr(ctx, x, y, w, 30, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, 30, 8);
  ctx.stroke();
  text(ctx, state.toast, W / 2, y + 20, 'bold 14px system-ui, sans-serif', '#fff', 'center');
  ctx.restore();
}

function drawGhost(ctx, state) {
  if (!state.buildSel || !state.ghost) return;
  const { tx, ty, valid } = state.ghost;
  const x = MAP_X + tx * TILE;
  const y = MAP_Y + ty * TILE;
  ctx.save();
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = valid ? '#8fd14f' : '#e05a4e';
  ctx.fillRect(x + 1, y + 1, TILE - 2, TILE - 2);
  ctx.globalAlpha = 1;
  drawBuildingShape(ctx, state.buildSel, x, y, 0, 0);
  ctx.restore();
  ctx.strokeStyle = valid ? '#ffd94d' : '#ff6b5e';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
  label(ctx, valid ? 'BUILD HERE' : 'CANNOT BUILD', x + 20, y - 2, 'bold 9px system-ui, sans-serif');
}

// ---- main render ----
export function render(ctx, state, world, t, muted = false) {
  const season = world.seasonIndex();
  // Map.
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      drawTile(ctx, state.tiles[ty][tx], tx, ty, season, t);
    }
  }
  // Buildings, then colonists.
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const tile = state.tiles[ty][tx];
      if (tile.b) drawBuilding(ctx, tile, tx, ty, t, season, state.timeOfDay);
    }
  }
  // Selection ring on the selected tile.
  if (state.selected && (state.selected.kind === 'tile' || state.selected.kind === 'building')) {
    const { tx, ty } = state.selected;
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    ctx.strokeRect(MAP_X + tx * TILE + 1, MAP_Y + ty * TILE + 1, TILE - 2, TILE - 2);
  }
  drawGhost(ctx, state);
  for (const c of state.colonists) drawColonist(ctx, c, t);
  // Night falls over the map.
  const night = state.timeOfDay > 0.5 ? Math.min(1, (state.timeOfDay - 0.5) * 4) * 0.34 : 0;
  if (night > 0) {
    ctx.fillStyle = `rgba(10,16,44,${night})`;
    ctx.fillRect(MAP_X, MAP_Y, MAP_W, MAP_H);
  }
  // Selected colonist ring.
  const selC = world.selectedColonist();
  if (selC) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(selC.x, selC.y + 2, 16, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawPanel(ctx, state, world);
  drawHUD(ctx, state, world, t);
  drawBottomBar(ctx, state, world, muted);
  drawToast(ctx, state);
  // Overlays.
  if (state.screen === 'title') {
    overlayCard(ctx, 'MOSSLIGHT COLONY', [
      'Land on a wild meadow. Raise cottages, farms and quarries.',
      'Your named settlers chop, mine, harvest and build — keep them fed,',
      'or watch the colony fade. Reach Day 30 with 8 settlers and 5 buildings,',
      'and Mosslight thrives. Mere survival is not enough.',
      'Click a building in the menu, then a tile. Click a settler to give orders.',
      state.best > 0 ? `Best score so far: ${state.best}` : 'Your first colony awaits its founder.',
    ], 'Click or press Enter to found your colony');
  } else if (state.screen === 'paused') {
    overlayCard(ctx, 'PAUSED', [
      `Day ${state.day} · ${SEASONS[season]} · ${state.colonists.length} settlers · Score ${state.score}`,
      'Space to resume. B toggles the build menu. M toggles sound.',
    ], 'Press Space to keep building');
  } else if (state.screen === 'over') {
    overlayCard(ctx, 'THE COLONY IS GONE', [
      state.overReason,
      `You survived ${state.day - 1} days with a score of ${state.score}.`,
      state.score > state.best ? 'A new best score!' : `Best score: ${state.best}`,
    ], 'Press Enter to found a new colony', '#c0392b');
  } else if (state.won && !state.wonAck) {
    overlayCard(ctx, 'THRIVING COLONY!', [
      `Day ${WIN_DAY} — Mosslight endures, ${state.colonists.length} settlers strong,`,
      `${state.builtCount} buildings raised and the stores full.`,
      `Score ${state.score} · ${state.harvested} harvests gathered.`,
      'The judges call it a triumph. The colony, of course, just keeps growing.',
    ], 'Press Enter to keep playing', '#ffd94d');
  }
}

// ---- click hit-testing (shared with main.js) ----
export function hitTest(px, py, state, world) {
  // Bottom-bar buttons first.
  for (const b of speedButtons()) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return { type: b.id };
  }
  if (state.selected && state.selected.kind === 'colonist' && world.selectedColonist()) {
    for (const b of jobButtons()) {
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return { type: 'job', job: b.id };
    }
  }
  if (state.selected && state.selected.kind === 'building') {
    if (px >= 560 && px <= 652 && py >= H - BAR_H + 5 && py <= H - BAR_H + 29) return { type: 'demolish' };
  }
  // Build menu.
  if (state.menuOpen) {
    if (px >= PANEL.x && px <= PANEL.x + PANEL.w && py >= PANEL.y && py <= PANEL.y + PANEL.h) {
      for (let i = 0; i < BUILD_ORDER.length; i++) {
        const r = panelItemRect(i);
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
          return { type: 'build', id: BUILD_ORDER[i] };
        }
      }
      return { type: 'panel' };
    }
  } else if (px >= PANEL.x && px <= PANEL.x + 40 && py >= PANEL.y && py <= PANEL.y + 34) {
    return { type: 'menu' };
  }
  if (px >= MAP_X && px < MAP_X + MAP_W && py >= MAP_Y && py < MAP_Y + MAP_H) {
    return { type: 'map', x: px, y: py };
  }
  return { type: 'none' };
}
