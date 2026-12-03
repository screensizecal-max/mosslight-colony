// config.js — Mosslight Colony: every tuned number lives here.
export const VIEW = { w: 1280, h: 720 };
export const HUD_H = 46; // top resource bar
export const PANEL_W = 200; // build menu panel, floating over the map
export const BAR_H = 34; // bottom log / info bar
export const MAP_X = 0;
export const MAP_Y = HUD_H;
export const COLS = 32;
export const ROWS = 16;
export const TILE = 40;
export const MAP_W = COLS * TILE; // 1280
export const MAP_H = ROWS * TILE; // 640
export const STEP = 1 / 60;
export const DAY_SECONDS = 50; // one in-game day at 1x speed
export const SEASON_DAYS = 6;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const WIN_DAY = 30; // reach Day 30 for a thriving colony
export const CARRY_MAX = 6;

export const START_RES = { wood: 30, stone: 15, food: 25, gold: 0 };
export const START_CAPS = { wood: 100, stone: 100, food: 100, gold: 999 };

// id, name, cost, short description, build time in builder-seconds.
export const BUILDINGS = {
  house: { name: 'Cottage', cost: { wood: 10 }, desc: '+4 housing', key: '1' },
  farm: { name: 'Farm Plot', cost: { wood: 8 }, desc: 'Grows food', key: '2' },
  lumber: { name: 'Lumber Camp', cost: { wood: 6 }, desc: 'Lumberjacks +1 wood', key: '3' },
  quarry: { name: 'Quarry', cost: { wood: 5, stone: 5 }, desc: 'Miners dig stone', key: '4' },
  well: { name: 'Well', cost: { stone: 6 }, desc: '+10 happiness', key: '5' },
  workshop: { name: 'Workshop', cost: { wood: 12, stone: 8 }, desc: '+25% all output', key: '6' },
  granary: { name: 'Granary', cost: { wood: 8, stone: 4 }, desc: '+100 storage', key: '7' },
  lantern: { name: 'Lantern', cost: { wood: 2 }, desc: '+3 happiness, light', key: '8' },
};
export const BUILD_ORDER = ['house', 'farm', 'lumber', 'quarry', 'well', 'workshop', 'granary', 'lantern'];

export const JOBS = {
  farmer: { name: 'Farmer', color: '#e8b93c' },
  lumberjack: { name: 'Lumberjack', color: '#d95f3b' },
  miner: { name: 'Miner', color: '#8d99ae' },
  builder: { name: 'Builder', color: '#4d9de0' },
  idle: { name: 'Settler', color: '#7fb069' },
};
export const JOB_ORDER = ['farmer', 'lumberjack', 'miner', 'builder', 'idle'];

export const COLONIST_NAMES = [
  'Mira', 'Bram', 'Sella', 'Odo', 'Tamsin', 'Rurik', 'Elowen', 'Perrin',
  'Wren', 'Jory', 'Nessa', 'Hob', 'Isolde', 'Finn', 'Greta', 'Aldous',
  'Poppy', 'Silas', 'Mabel', 'Corin', 'Tilda', 'Emric',
];
export const COLONIST_COLORS = ['#e07a5f', '#81b29a', '#f2cc8f', '#a78bfa', '#f28482', '#84a59d'];
