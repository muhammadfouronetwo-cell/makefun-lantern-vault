// Rendering: the torch-lit vault on the left, a parchment HUD on the right
// with the clock, the step counter, and the map that fills as you explore.
// Everything is drawn with canvas shapes — no image files, works offline.

import { HELP_LINES, PALETTES, VIEW } from './config.js';
import { TILE } from './maze-gen.js';
import { PHASE, compassBearing, exploredPercent } from './world.js';

const BOARD = { x: 28, y: 92, width: 852, height: 652 };
const PANEL = { x: 904, y: 28, width: 348, height: 744 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, align = 'left', weight = '700') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function boardGeometry(vault) {
  const cell = Math.min(BOARD.width / vault.maze.width, BOARD.height / vault.maze.height);
  const width = cell * vault.maze.width;
  const height = cell * vault.maze.height;
  return {
    cell,
    x: BOARD.x + (BOARD.width - width) / 2,
    y: BOARD.y + (BOARD.height - height) / 2,
    width,
    height,
  };
}

export function tileAtPixel(vault, px, py) {
  const geo = boardGeometry(vault);
  const x = Math.floor((px - geo.x) / geo.cell);
  const y = Math.floor((py - geo.y) / geo.cell);
  if (x < 0 || y < 0 || x >= vault.maze.width || y >= vault.maze.height) return null;
  return { x, y };
}

function drawBackdrop(ctx, palette) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#141a33');
  grad.addColorStop(1, palette.fog);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(255,209,102,0.5)';
  for (let i = 0; i < 70; i += 1) {
    const x = (i * 173) % VIEW.width;
    const y = (i * 97) % 70;
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawHeader(ctx, run, palette) {
  text(ctx, '🏮 LANTERN OF THE SUNKEN VAULT', 28, 34, 30, '#ffd166');
  const vault = run.vault;
  if (vault) {
    text(ctx, vault.spec.name, 28, 66, 19, '#c9d4ff', 'left', '400');
    text(ctx, `SCORE ${run.score.toLocaleString('en-US')}`, 880, 34, 26, '#ffffff', 'right');
  }
}

function drawMaze(ctx, run, palette, now) {
  const vault = run.vault;
  const geo = boardGeometry(vault);
  const { cell } = geo;
  ctx.save();
  roundRect(ctx, geo.x - 10, geo.y - 10, geo.width + 20, geo.height + 20, 14);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(geo.x, geo.y, geo.width, geo.height);
  ctx.clip();

  for (let y = 0; y < vault.maze.height; y += 1) {
    for (let x = 0; x < vault.maze.width; x += 1) {
      const px = geo.x + x * cell;
      const py = geo.y + y * cell;
      const tile = vault.maze.grid[y][x];
      const explored = vault.explored[y][x];
      if (tile === TILE.WALL) {
        ctx.fillStyle = explored ? palette.wall : '#232946';
        ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
        ctx.fillStyle = explored ? palette.wallTop : '#2e3760';
        ctx.fillRect(px, py, cell + 0.5, Math.max(2, cell * 0.22));
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(px, py + cell * 0.78, cell + 0.5, cell * 0.22);
      } else {
        ctx.fillStyle = (x + y) % 2 === 0 ? palette.floor : palette.floorAlt;
        if (!explored) ctx.fillStyle = '#171d38';
        ctx.fillRect(px, py, cell + 0.5, cell + 0.5);
        if (tile === TILE.DOOR) drawDoor(ctx, px, py, cell);
      }
    }
  }

  drawExitPortal(ctx, vault, geo, now);
  for (const trap of vault.traps) if (vault.explored[trap.y][trap.x]) drawTrap(ctx, trap, geo);
  for (const gem of vault.gems) if (!gem.taken && vault.explored[gem.y][gem.x]) drawGem(ctx, gem, geo, now);
  for (const key of vault.keys) if (!key.taken && vault.explored[key.y][key.x]) drawKey(ctx, key, geo, now);
  for (const scroll of vault.scrolls) if (!scroll.taken && vault.explored[scroll.y][scroll.x]) drawScroll(ctx, scroll, geo, now);
  drawPathHint(ctx, vault, geo);
  drawLanternBearer(ctx, vault, geo, now);
  drawLanternGlow(ctx, vault, geo, now);
  ctx.restore();
  drawFloaters(ctx, run, geo);
}

function drawDoor(ctx, px, py, cell) {
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(px + cell * 0.08, py + cell * 0.04, cell * 0.84, cell * 0.92);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = Math.max(1.5, cell * 0.07);
  ctx.strokeRect(px + cell * 0.08, py + cell * 0.04, cell * 0.84, cell * 0.92);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(px + cell / 2, py + cell / 2, cell * 0.13, 0, Math.PI * 2);
  ctx.fill();
}

function drawExitPortal(ctx, vault, geo, now) {
  const cx = geo.x + (vault.exit.x + 0.5) * geo.cell;
  const cy = geo.y + (vault.exit.y + 0.5) * geo.cell;
  const pulse = 1 + Math.sin(now * 3.2) * 0.08;
  const r = geo.cell * 0.46 * pulse;
  const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 1.7);
  grad.addColorStop(0, 'rgba(255,240,190,0.95)');
  grad.addColorStop(0.45, 'rgba(255,209,102,0.75)');
  grad.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = Math.max(2, geo.cell * 0.09);
  ctx.beginPath();
  ctx.arc(cx, cy, r, now * 1.6, now * 1.6 + Math.PI * 1.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, -now * 2.2, -now * 2.2 + Math.PI * 1.4);
  ctx.stroke();
  text(ctx, 'EXIT', cx, cy - geo.cell * 0.72, Math.max(11, geo.cell * 0.42), '#ffd166', 'center', '900');
}

function drawTrap(ctx, trap, geo) {
  const px = geo.x + trap.x * geo.cell;
  const py = geo.y + trap.y * geo.cell;
  const cell = geo.cell;
  ctx.fillStyle = trap.sprung ? '#5a2b2b' : '#3a2438';
  ctx.fillRect(px + cell * 0.1, py + cell * 0.62, cell * 0.8, cell * 0.3);
  ctx.fillStyle = trap.sprung ? '#c9c9c9' : '#8d93b8';
  for (let i = 0; i < 4; i += 1) {
    const sx = px + cell * (0.16 + i * 0.2);
    ctx.beginPath();
    ctx.moveTo(sx, py + cell * 0.66);
    ctx.lineTo(sx + cell * 0.08, py + cell * (trap.sprung ? 0.2 : 0.42));
    ctx.lineTo(sx + cell * 0.16, py + cell * 0.66);
    ctx.closePath();
    ctx.fill();
  }
}

function bob(now, seed) {
  return Math.sin(now * 3 + seed * 1.7) * 0.05;
}

function drawGem(ctx, gem, geo, now) {
  const cx = geo.x + (gem.x + 0.5) * geo.cell;
  const cy = geo.y + (gem.y + 0.5 + bob(now, gem.x + gem.y)) * geo.cell;
  const s = geo.cell * 0.3;
  ctx.fillStyle = '#53d8fb';
  ctx.beginPath();
  ctx.moveTo(cx, cy - s);
  ctx.lineTo(cx + s * 0.75, cy - s * 0.15);
  ctx.lineTo(cx, cy + s);
  ctx.lineTo(cx - s * 0.75, cy - s * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - s);
  ctx.lineTo(cx + s * 0.4, cy - s * 0.15);
  ctx.lineTo(cx - s * 0.4, cy - s * 0.15);
  ctx.closePath();
  ctx.fill();
}

function drawKey(ctx, key, geo, now) {
  const cx = geo.x + (key.x + 0.5) * geo.cell;
  const cy = geo.y + (key.y + 0.5 + bob(now, key.x)) * geo.cell;
  const s = geo.cell * 0.34;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = Math.max(2, geo.cell * 0.1);
  ctx.beginPath();
  ctx.arc(cx - s * 0.45, cy, s * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.05, cy);
  ctx.lineTo(cx + s, cy);
  ctx.moveTo(cx + s * 0.65, cy);
  ctx.lineTo(cx + s * 0.65, cy + s * 0.45);
  ctx.moveTo(cx + s, cy);
  ctx.lineTo(cx + s, cy + s * 0.55);
  ctx.stroke();
}

function drawScroll(ctx, scroll, geo, now) {
  const cx = geo.x + (scroll.x + 0.5) * geo.cell;
  const cy = geo.y + (scroll.y + 0.5 + bob(now, scroll.y)) * geo.cell;
  const w = geo.cell * 0.62;
  const h = geo.cell * 0.44;
  ctx.fillStyle = '#f3e2b3';
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, 3);
  ctx.fill();
  ctx.strokeStyle = '#b98a3e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = '#8a6a3b';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.32, cy - h * 0.16);
  ctx.lineTo(cx + w * 0.3, cy - h * 0.16);
  ctx.moveTo(cx - w * 0.32, cy + h * 0.14);
  ctx.lineTo(cx + w * 0.12, cy + h * 0.14);
  ctx.stroke();
}

function drawPathHint(ctx, vault, geo) {
  if (vault.path.length === 0) return;
  ctx.fillStyle = 'rgba(255,209,102,0.55)';
  for (const tile of vault.path.slice(0, 14)) {
    ctx.beginPath();
    ctx.arc(geo.x + (tile.x + 0.5) * geo.cell, geo.y + (tile.y + 0.5) * geo.cell, Math.max(2, geo.cell * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLanternBearer(ctx, vault, geo, now) {
  const player = vault.player;
  const cx = geo.x + (player.px + 0.5) * geo.cell;
  const cy = geo.y + (player.py + 0.5) * geo.cell;
  const s = geo.cell;
  const stride = player.moving ? Math.sin(now * 14) * s * 0.07 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + s * 0.38, s * 0.3, s * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak
  ctx.fillStyle = '#e4572e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.42);
  ctx.quadraticCurveTo(cx + s * 0.34, cy - s * 0.1, cx + s * 0.26, cy + s * 0.36 + stride);
  ctx.lineTo(cx - s * 0.26, cy + s * 0.36 - stride);
  ctx.quadraticCurveTo(cx - s * 0.34, cy - s * 0.1, cx, cy - s * 0.42);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = '#f2c094';
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.24, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b53a17';
  ctx.lineWidth = Math.max(2, s * 0.09);
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.26, s * 0.21, Math.PI * 0.95, Math.PI * 2.05);
  ctx.stroke();
  // Lantern held out toward the facing side
  const lx = cx + player.facing * s * 0.42;
  const ly = cy + s * 0.02 + Math.sin(now * 4) * s * 0.03;
  ctx.strokeStyle = '#6b4a1f';
  ctx.lineWidth = Math.max(1.5, s * 0.06);
  ctx.beginPath();
  ctx.moveTo(cx + player.facing * s * 0.18, cy - s * 0.05);
  ctx.lineTo(lx, ly - s * 0.16);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, lx - s * 0.11, ly - s * 0.14, s * 0.22, s * 0.3, 3);
  ctx.fill();
  ctx.strokeStyle = '#8a5a2b';
  ctx.stroke();
}

function drawLanternGlow(ctx, vault, geo, now) {
  const cx = geo.x + (vault.player.px + 0.5) * geo.cell;
  const cy = geo.y + (vault.player.py + 0.5) * geo.cell;
  const radius = geo.cell * (3.6 + Math.sin(now * 5) * 0.12);
  const grad = ctx.createRadialGradient(cx, cy, geo.cell * 0.4, cx, cy, radius);
  grad.addColorStop(0, 'rgba(255,214,120,0.28)');
  grad.addColorStop(0.6, 'rgba(255,180,80,0.10)');
  grad.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(geo.x, geo.y, geo.width, geo.height);
  const shade = ctx.createRadialGradient(cx, cy, radius * 0.55, cx, cy, radius * 2.1);
  shade.addColorStop(0, 'rgba(4,6,16,0)');
  shade.addColorStop(1, 'rgba(4,6,16,0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(geo.x, geo.y, geo.width, geo.height);
}

function drawFloaters(ctx, run, geo) {
  for (const floater of run.floaters) {
    const age = run.elapsed - floater.born;
    const alpha = Math.max(0, 1 - age / 1.4);
    ctx.globalAlpha = alpha;
    text(
      ctx,
      floater.text,
      geo.x + (floater.x + 0.5) * geo.cell,
      geo.y + (floater.y - age * 0.7) * geo.cell,
      Math.max(13, geo.cell * 0.44),
      floater.color,
      'center',
      '900',
    );
    ctx.globalAlpha = 1;
  }
}

function drawPanel(ctx, run, palette, now) {
  const vault = run.vault;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 16);
  ctx.fillStyle = 'rgba(16,20,40,0.92)';
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (!vault) return;
  const left = PANEL.x + 24;
  const right = PANEL.x + PANEL.width - 24;

  // The clock — big, because the run is timed.
  const seconds = Math.max(0, vault.secondsLeft);
  const urgent = seconds < 15 && run.phase === PHASE.PLAY;
  text(ctx, '⏱ TIME LEFT', left, 62, 17, '#9fb2e8');
  text(
    ctx,
    `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`,
    right,
    66,
    44,
    urgent && Math.sin(now * 8) > 0 ? '#ff6b6b' : '#ffffff',
    'right',
    '900',
  );
  const frac = seconds / vault.spec.seconds;
  roundRect(ctx, left, 92, PANEL.width - 48, 12, 6);
  ctx.fillStyle = '#232946';
  ctx.fill();
  roundRect(ctx, left, 92, (PANEL.width - 48) * Math.max(0, Math.min(1, frac)), 12, 6);
  ctx.fillStyle = urgent ? '#ff6b6b' : '#ffd166';
  ctx.fill();

  const rows = [
    ['👣 STEPS', `${vault.steps}`],
    ['💎 GEMS', `${vault.gemsFound} / ${vault.gems.length}`],
    ['🗝 KEYS HELD', `${vault.keysHeld}`],
    ['🧭 EXIT', `${compassBearing(vault).name} · ${compassBearing(vault).tiles} tiles`],
    ['🏆 SCORE', run.score.toLocaleString('en-US')],
  ];
  rows.forEach(([label, value], i) => {
    const y = 134 + i * 34;
    text(ctx, label, left, y, 18, '#9fb2e8');
    text(ctx, value, right, y, 20, '#ffffff', 'right');
  });

  drawMinimap(ctx, vault, palette, left, 312, PANEL.width - 48, 252);
  text(ctx, `🗺 MAP — ${exploredPercent(vault)}% explored`, left, 292, 18, '#ffd166');

  text(ctx, 'HOW TO PLAY', left, 596, 17, '#ffd166');
  HELP_LINES.slice(0, 5).forEach((line, i) => {
    text(ctx, `• ${line}`, left, 622 + i * 24, 14.5, '#c9d4ff', 'left', '400');
  });
}

function drawMinimap(ctx, vault, palette, x, y, w, h) {
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 10);
  ctx.fillStyle = '#0a0e22';
  ctx.fill();
  ctx.strokeStyle = '#3d4a8f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const cell = Math.min(w / vault.maze.width, h / vault.maze.height);
  const ox = x + (w - cell * vault.maze.width) / 2;
  const oy = y + (h - cell * vault.maze.height) / 2;
  for (let ty = 0; ty < vault.maze.height; ty += 1) {
    for (let tx = 0; tx < vault.maze.width; tx += 1) {
      if (!vault.explored[ty][tx]) continue;
      const tile = vault.maze.grid[ty][tx];
      ctx.fillStyle = tile === TILE.WALL ? palette.wall : tile === TILE.DOOR ? '#b98a3e' : '#aebfff';
      ctx.fillRect(ox + tx * cell, oy + ty * cell, cell + 0.4, cell + 0.4);
    }
  }
  const dot = (tile, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (tile.x + 0.5) * cell, oy + (tile.y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  if (vault.explored[vault.exit.y][vault.exit.x]) dot(vault.exit, '#ffd166', Math.max(4, cell * 0.7));
  for (const gem of vault.gems) if (!gem.taken && vault.explored[gem.y][gem.x]) dot(gem, '#53d8fb', Math.max(2.5, cell * 0.42));
  dot(vault.player, '#ff7b4d', Math.max(4.5, cell * 0.75));
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ox + (vault.player.px + 0.5) * cell, oy + (vault.player.py + 0.5) * cell, Math.max(6, cell * 0.95), 0, Math.PI * 2);
  ctx.stroke();
}

function drawOverlay(ctx, run, palette) {
  const titles = {
    [PHASE.TITLE]: ['LANTERN OF THE', 'SUNKEN VAULT'],
    [PHASE.VAULT_DONE]: ['VAULT CLEARED!'],
    [PHASE.WIN]: ['🏆 THE HEART IS YOURS!'],
    [PHASE.TIME_UP]: ['⏱ THE LANTERN DIES…'],
  };
  const lines = {
    [PHASE.TITLE]: [
      'Five flooded vaults. One lantern. A ticking clock.',
      'Explore to fill the map, pocket gems and brass keys,',
      'dodge the spike traps, and reach the gold EXIT portal.',
      '',
      'WASD / Arrows to move · Click a tile to walk there',
      'Press ENTER or click to begin the run',
    ],
    [PHASE.VAULT_DONE]: [
      `Score ${run.score.toLocaleString('en-US')} · ${run.totalSteps} steps so far`,
      'The next vault is bigger, darker, and meaner.',
      'Press ENTER to descend',
    ],
    [PHASE.WIN]: [
      `Final score ${run.score.toLocaleString('en-US')}`,
      `${run.totalGems} gems · ${run.totalSteps} steps through five vaults`,
      'Press ENTER to run it again with a new seed',
    ],
    [PHASE.TIME_UP]: [
      `Score ${run.score.toLocaleString('en-US')} · reached ${run.vault.spec.name}`,
      'Wrong turns cost seconds. The map remembers — so will you.',
      'Press ENTER to try again',
    ],
  };
  const title = titles[run.phase];
  if (!title) return;
  ctx.fillStyle = 'rgba(5,8,20,0.68)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = 452;
  let y = 250;
  for (const line of title) {
    text(ctx, line, cx, y, 54, '#ffd166', 'center', '900');
    y += 62;
  }
  y += 16;
  for (const line of lines[run.phase]) {
    text(ctx, line, cx, y, 21, '#e8eeff', 'center', '400');
    y += 32;
  }
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  roundRect(ctx, cx - 360, 196, 720, y - 196 + 6, 18);
  ctx.stroke();
}

export function drawGame(ctx, run, now) {
  const palette = PALETTES[Math.min(run.levelIndex, PALETTES.length - 1)];
  drawBackdrop(ctx, palette);
  drawHeader(ctx, run, palette);
  if (run.vault) {
    drawMaze(ctx, run, palette, now);
    drawPanel(ctx, run, palette, now);
  }
  if (run.message && run.elapsed < run.messageUntil && run.phase === PHASE.PLAY) {
    const w = Math.min(820, 40 + run.message.length * 10.5);
    roundRect(ctx, 452 - w / 2, 752, w, 38, 19);
    ctx.fillStyle = 'rgba(10,14,34,0.9)';
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, run.message, 452, 772, 19, '#ffe9a8', 'center');
  }
  drawOverlay(ctx, run, palette);
}
