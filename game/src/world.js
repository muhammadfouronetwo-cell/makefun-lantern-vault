// The run itself: vault state, smooth movement, pickups, traps, the clock,
// and the explored-map memory that fills in as the lantern passes.

import { LEVELS, PLAYER, SCORE } from './config.js';
import { TILE, distanceField, farthestTile, findPath, floorTiles, generateMaze } from './maze-gen.js';
import { makeRng, shuffle } from './random.js';

export const PHASE = { TITLE: 'title', PLAY: 'play', VAULT_DONE: 'vault-done', WIN: 'win', TIME_UP: 'time-up' };

function placeItems(rng, maze, start, exit, spec) {
  const dist = distanceField(maze, start, true);
  const candidates = shuffle(rng, floorTiles(maze).filter((t) => {
    const d = dist[t.y][t.x];
    return d >= 6 && !(t.x === exit.x && t.y === exit.y);
  }));
  const used = new Set();
  const take = (count, minGap) => {
    const placed = [];
    for (const tile of candidates) {
      if (placed.length >= count) break;
      const key = `${tile.x},${tile.y}`;
      if (used.has(key)) continue;
      if (placed.some((p) => Math.abs(p.x - tile.x) + Math.abs(p.y - tile.y) < minGap)) continue;
      used.add(key);
      placed.push({ ...tile, taken: false });
    }
    return placed;
  };
  // Keys must sit on the start side of every sealed door, or the vault
  // could lock its own solution away. Gems may hide behind doors.
  const closedDist = distanceField(maze, start, false);
  const keyCandidates = candidates.filter((t) => closedDist[t.y][t.x] >= 6);
  const takeKeys = (count) => {
    const placed = [];
    for (const tile of keyCandidates) {
      if (placed.length >= count) break;
      const key = `${tile.x},${tile.y}`;
      if (used.has(key)) continue;
      if (placed.some((p) => Math.abs(p.x - tile.x) + Math.abs(p.y - tile.y) < 8)) continue;
      used.add(key);
      placed.push({ ...tile, taken: false });
    }
    return placed;
  };
  return {
    gems: take(spec.gems, 4),
    keys: takeKeys(spec.keys),
    scrolls: take(spec.scrolls, 10),
    traps: take(spec.traps, 3).map((t) => ({ ...t, sprung: false })),
  };
}

function sealDoors(rng, maze, start, exit, count) {
  // A sealed door sits on a corridor tile near the exit side of the vault;
  // a key somewhere earlier always opens it, so the vault stays solvable.
  const dist = distanceField(maze, start, true);
  const exitDist = dist[exit.y][exit.x];
  const candidates = shuffle(rng, floorTiles(maze).filter((t) => {
    const d = dist[t.y][t.x];
    return d > exitDist * 0.45 && d < exitDist * 0.9;
  }));
  const doors = [];
  for (const tile of candidates) {
    if (doors.length >= count) break;
    if (doors.some((d) => Math.abs(d.x - tile.x) + Math.abs(d.y - tile.y) < 6)) continue;
    maze.grid[tile.y][tile.x] = TILE.DOOR;
    // Keep the exit reachable with a key in hand; otherwise unseal.
    const check = distanceField(maze, start, true);
    if (check[exit.y][exit.x] < 0) {
      maze.grid[tile.y][tile.x] = TILE.FLOOR;
      continue;
    }
    doors.push({ ...tile, open: false });
  }
  return doors;
}

export function createRun(seed) {
  return {
    seed,
    phase: PHASE.TITLE,
    levelIndex: 0,
    score: 0,
    totalSteps: 0,
    totalGems: 0,
    vault: null,
    floaters: [],
    events: [],
    message: '',
    messageUntil: 0,
    elapsed: 0,
  };
}

export function startVault(run, levelIndex) {
  const spec = LEVELS[levelIndex];
  const rng = makeRng(run.seed * 7919 + levelIndex * 104729 + 17);
  const maze = generateMaze(rng, spec.cols, spec.rows);
  const start = { x: 1, y: 1 };
  const exit = farthestTile(maze, start).tile;
  const doors = sealDoors(rng, maze, start, exit, spec.keys);
  const items = placeItems(rng, maze, start, exit, spec);
  run.levelIndex = levelIndex;
  run.vault = {
    spec,
    maze,
    start,
    exit,
    ...items,
    doors,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, facing: 1, moving: false },
    path: [],
    keysHeld: 0,
    steps: 0,
    gemsFound: 0,
    secondsLeft: spec.seconds,
    explored: Array.from({ length: maze.height }, () => new Array(maze.width).fill(false)),
    seenCount: 0,
    floorCount: floorTiles(maze).length,
    finishedIn: null,
  };
  revealAround(run.vault, start, PLAYER.lanternRadiusCells);
  run.phase = PHASE.PLAY;
  say(run, `${spec.name} — find the gold exit portal!`);
  return run.vault;
}

export function revealAround(vault, center, radius) {
  const r = Math.ceil(radius);
  for (let y = center.y - r; y <= center.y + r; y += 1) {
    for (let x = center.x - r; x <= center.x + r; x += 1) {
      if (x < 0 || y < 0 || x >= vault.maze.width || y >= vault.maze.height) continue;
      if (Math.hypot(x - center.x, y - center.y) > radius + 0.4) continue;
      if (!vault.explored[y][x]) {
        vault.explored[y][x] = true;
        if (vault.maze.grid[y][x] !== TILE.WALL) vault.seenCount += 1;
      }
    }
  }
}

export function exploredPercent(vault) {
  return Math.min(100, Math.round((vault.seenCount / Math.max(1, vault.floorCount)) * 100));
}

function say(run, text) {
  run.message = text;
  run.messageUntil = run.elapsed + 3.2;
}

function addFloater(run, x, y, text, color) {
  run.floaters.push({ x, y, text, color, born: run.elapsed });
}

export function queueMove(run, dx, dy) {
  const vault = run.vault;
  if (!vault || run.phase !== PHASE.PLAY) return;
  const target = { x: vault.player.x + dx, y: vault.player.y + dy };
  tryStep(run, target);
}

export function queueWalkTo(run, tile) {
  const vault = run.vault;
  if (!vault || run.phase !== PHASE.PLAY) return;
  const path = findPath(vault.maze, vault.player, tile, vault.keysHeld > 0);
  if (path && path.length > 0) vault.path = path;
}

function tryStep(run, target) {
  const vault = run.vault;
  const { maze } = vault;
  if (target.x < 0 || target.y < 0 || target.x >= maze.width || target.y >= maze.height) return false;
  const tile = maze.grid[target.y][target.x];
  if (tile === TILE.WALL) {
    run.events.push({ kind: 'bump' });
    return false;
  }
  if (tile === TILE.DOOR) {
    const door = vault.doors.find((d) => d.x === target.x && d.y === target.y);
    if (door && !door.open) {
      if (vault.keysHeld <= 0) {
        say(run, 'Sealed door — find a brass key first!');
        run.events.push({ kind: 'locked' });
        vault.path = [];
        return false;
      }
      vault.keysHeld -= 1;
      door.open = true;
      maze.grid[target.y][target.x] = TILE.FLOOR;
      say(run, 'The brass key turns. Door open!');
      run.events.push({ kind: 'door' });
      addFloater(run, target.x, target.y, 'UNSEALED', '#ffd166');
    }
  }
  vault.player.x = target.x;
  vault.player.y = target.y;
  if (target.x !== vault.player.px) vault.player.facing = target.x > vault.player.px ? 1 : -1;
  vault.steps += 1;
  run.totalSteps += 1;
  run.score = Math.max(0, run.score - SCORE.stepCost);
  revealAround(vault, target, PLAYER.lanternRadiusCells);
  collectAt(run, target);
  return true;
}

function collectAt(run, tile) {
  const vault = run.vault;
  for (const gem of vault.gems) {
    if (!gem.taken && gem.x === tile.x && gem.y === tile.y) {
      gem.taken = true;
      vault.gemsFound += 1;
      run.totalGems += 1;
      run.score += SCORE.gem;
      addFloater(run, tile.x, tile.y, `+${SCORE.gem} GEM`, '#7ce7ff');
      run.events.push({ kind: 'gem' });
    }
  }
  for (const key of vault.keys) {
    if (!key.taken && key.x === tile.x && key.y === tile.y) {
      key.taken = true;
      vault.keysHeld += 1;
      run.score += SCORE.key;
      addFloater(run, tile.x, tile.y, `+${SCORE.key} BRASS KEY`, '#ffd166');
      say(run, 'Brass key! It opens one sealed door.');
      run.events.push({ kind: 'key' });
    }
  }
  for (const scroll of vault.scrolls) {
    if (!scroll.taken && scroll.x === tile.x && scroll.y === tile.y) {
      scroll.taken = true;
      run.score += SCORE.scroll;
      revealAround(vault, tile, 8);
      addFloater(run, tile.x, tile.y, `+${SCORE.scroll} MAP SCROLL`, '#c3a6ff');
      say(run, 'Map scroll — a wing of the vault fills in!');
      run.events.push({ kind: 'scroll' });
    }
  }
  for (const trap of vault.traps) {
    if (!trap.sprung && trap.x === tile.x && trap.y === tile.y) {
      trap.sprung = true;
      vault.secondsLeft = Math.max(0, vault.secondsLeft - SCORE.trapPenaltySeconds);
      addFloater(run, tile.x, tile.y, `SPIKES! -${SCORE.trapPenaltySeconds}s`, '#ff6b6b');
      say(run, 'Spike trap! The vault steals your seconds.');
      run.events.push({ kind: 'trap' });
    }
  }
  if (tile.x === vault.exit.x && tile.y === vault.exit.y) finishVault(run);
}

function finishVault(run) {
  const vault = run.vault;
  const timeBonus = Math.floor(vault.secondsLeft) * SCORE.secondBonus;
  run.score += SCORE.vaultBonus + timeBonus;
  vault.finishedIn = vault.spec.seconds - vault.secondsLeft;
  run.events.push({ kind: 'vault-done' });
  if (run.levelIndex >= LEVELS.length - 1) {
    run.phase = PHASE.WIN;
    say(run, 'The Heart of the Vault is yours!');
  } else {
    run.phase = PHASE.VAULT_DONE;
    say(run, `Vault cleared! +${SCORE.vaultBonus} and +${timeBonus} time bonus.`);
  }
}

export function advanceRun(run, dt) {
  run.elapsed += dt;
  run.floaters = run.floaters.filter((f) => run.elapsed - f.born < 1.4);
  const vault = run.vault;
  if (!vault || run.phase !== PHASE.PLAY) return;
  vault.secondsLeft -= dt;
  if (vault.secondsLeft <= 0) {
    vault.secondsLeft = 0;
    run.phase = PHASE.TIME_UP;
    run.events.push({ kind: 'time-up' });
    say(run, 'The lantern dies. The vault keeps its gold… this time.');
    return;
  }
  const player = vault.player;
  const dx = player.x - player.px;
  const dy = player.y - player.py;
  const distance = Math.hypot(dx, dy);
  const step = PLAYER.speedCellsPerSecond * dt;
  if (distance <= step) {
    player.px = player.x;
    player.py = player.y;
    player.moving = false;
    if (vault.path.length > 0) {
      const next = vault.path.shift();
      if (!tryStep(run, next)) vault.path = [];
    }
  } else {
    player.px += (dx / distance) * step;
    player.py += (dy / distance) * step;
    player.moving = true;
  }
}

export function compassBearing(vault) {
  const dx = vault.exit.x - vault.player.x;
  const dy = vault.exit.y - vault.player.y;
  const names = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  const angle = Math.atan2(dy, dx);
  const index = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
  return { name: names[index], angle, tiles: Math.round(Math.hypot(dx, dy)) };
}
