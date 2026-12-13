// Lantern of the Sunken Vault — entry point. Wires the canvas, the run,
// the input, and the sound together; the rules live in world.js and the
// drawing in render.js. Seed comes from ?seed= so runs can be shared.

import { VIEW } from './config.js';
import { playEvent, unlockAudio } from './audio.js';
import { attachInput } from './input.js';
import { drawGame, tileAtPixel } from './render.js';
import { applyShotScene } from './shots.js';
import { PHASE, advanceRun, createRun, queueMove, queueWalkTo, startVault } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - VIEW.width * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - VIEW.height * scale) / 2)}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261213;
const shot = params.get('shot');
let run = createRun(seed);
if (shot) {
  applyShotScene(run, shot);
} else {
  startVault(run, 0);
  run.phase = PHASE.TITLE;
}

function confirm() {
  unlockAudio();
  if (run.phase === PHASE.TITLE) {
    startVault(run, 0);
  } else if (run.phase === PHASE.VAULT_DONE) {
    startVault(run, run.levelIndex + 1);
  } else if (run.phase === PHASE.WIN || run.phase === PHASE.TIME_UP) {
    run = createRun(seed + Math.floor(Math.random() * 100000));
    startVault(run, 0);
  }
  announce();
}

function announce() {
  const vault = run.vault;
  status.textContent = vault
    ? `${vault.spec.name}. ${Math.ceil(vault.secondsLeft)} seconds left, ${vault.steps} steps, score ${run.score}.`
    : '';
}

const input = attachInput(canvas, {
  onAnyInput: unlockAudio,
  onConfirm: confirm,
  onStep(dx, dy) {
    if (run.phase !== PHASE.PLAY) {
      confirm();
      return;
    }
    run.vault.path = [];
    queueMove(run, dx, dy);
  },
  onClick(x, y) {
    if (run.phase !== PHASE.PLAY) {
      confirm();
      return;
    }
    const tile = tileAtPixel(run.vault, x, y);
    if (tile) queueWalkTo(run, tile);
  },
});

let last = performance.now();
let announceTimer = 0;
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) {
    input.poll(dt);
    advanceRun(run, dt);
    for (const event of run.events.splice(0)) playEvent(event.kind);
    announceTimer += dt;
    if (announceTimer > 2) {
      announceTimer = 0;
      announce();
    }
  }
  drawGame(ctx, run, nowMs / 1000);
  window.requestAnimationFrame(frame);
}
window.requestAnimationFrame(frame);
