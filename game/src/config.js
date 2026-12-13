// Lantern of the Sunken Vault: every tuning number and palette in one place.
// A run is five vaults deep. Each vault is a bigger maze with more traps,
// a tighter clock, and a richer haul — wrong turns cost seconds, not lives.

export const VIEW = { width: 1280, height: 800 };

export const LEVELS = [
  { name: 'Vault I — The Drowned Steps', cols: 17, rows: 13, seconds: 95, gems: 6, traps: 5, keys: 1, scrolls: 1 },
  { name: 'Vault II — Hall of Echoes', cols: 21, rows: 15, seconds: 110, gems: 8, traps: 9, keys: 1, scrolls: 1 },
  { name: 'Vault III — The Sunken Market', cols: 25, rows: 17, seconds: 125, gems: 10, traps: 14, keys: 2, scrolls: 1 },
  { name: 'Vault IV — Crypt of Tides', cols: 29, rows: 19, seconds: 140, gems: 12, traps: 20, keys: 2, scrolls: 2 },
  { name: 'Vault V — Heart of the Vault', cols: 33, rows: 21, seconds: 160, gems: 15, traps: 28, keys: 3, scrolls: 2 },
];

export const PALETTES = [
  { floor: '#1c2340', floorAlt: '#232c52', wall: '#3d4a8f', wallTop: '#5a6fc4', accent: '#ffd166', fog: '#0b0e1a' },
  { floor: '#14261f', floorAlt: '#1b332a', wall: '#2e5d4b', wallTop: '#47876c', accent: '#8ef0c1', fog: '#08130e' },
  { floor: '#2a1a2e', floorAlt: '#38223d', wall: '#5d3468', wallTop: '#87509a', accent: '#ff9de2', fog: '#140a18' },
  { floor: '#26160f', floorAlt: '#33200f', wall: '#6e3f1d', wallTop: '#a05e2c', accent: '#ffb347', fog: '#160c06' },
  { floor: '#101d33', floorAlt: '#16283f', wall: '#274b73', wallTop: '#3d74ab', accent: '#7ce7ff', fog: '#060d18' },
];

export const SCORE = {
  gem: 150,
  key: 250,
  scroll: 100,
  trapPenaltySeconds: 4,
  stepCost: 1,
  secondBonus: 25,
  vaultBonus: 1000,
};

export const PLAYER = { speedCellsPerSecond: 6.2, lanternRadiusCells: 3.4 };

export const HELP_LINES = [
  'WASD / Arrows — move; click a tile to walk',
  'Explore to fill the map; EXIT glows gold',
  'Gems +150 · Brass keys open sealed doors',
  'Spike traps steal 4 seconds of clock',
  'Map scrolls reveal a whole wing at once',
  'Beat the clock through all five vaults',
];
