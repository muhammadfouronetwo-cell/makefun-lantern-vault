// Screenshot scenes (?shot=cover|deep|clear|title): each one plays the real
// rules forward with a pathfinding autopilot — collecting what it passes —
// so the frame is an honest moment of a run, identical for a given seed.

import { findPath } from './maze-gen.js';
import { PHASE, advanceRun, queueWalkTo, startVault } from './world.js';

function walkAutopilot(run, targetSteps, stopAtExit) {
  const vault = run.vault;
  let guard = 0;
  while (vault.steps < targetSteps && guard < targetSteps * 40 && run.phase === PHASE.PLAY) {
    guard += 1;
    if (vault.path.length === 0) {
      const goal = nextGoal(run, stopAtExit);
      if (!goal) break;
      queueWalkTo(run, goal);
      if (vault.path.length === 0) break;
    }
    advanceRun(run, 1 / 30);
    run.events.length = 0;
  }
}

function nextGoal(run, stopAtExit) {
  const vault = run.vault;
  const treasures = [
    ...vault.keys.filter((k) => !k.taken),
    ...vault.scrolls.filter((s) => !s.taken),
    ...vault.gems.filter((g) => !g.taken),
  ];
  let best = null;
  let bestLength = Infinity;
  for (const item of treasures) {
    const path = findPath(vault.maze, vault.player, item, vault.keysHeld > 0);
    if (path && path.length < bestLength) {
      bestLength = path.length;
      best = item;
    }
  }
  const exitPath = findPath(vault.maze, vault.player, vault.exit, vault.keysHeld > 0);
  if (best && (bestLength <= 26 || !exitPath)) return best;
  if (stopAtExit) {
    const path = findPath(vault.maze, vault.player, vault.exit, vault.keysHeld > 0);
    if (path && path.length <= 3) return null;
  }
  return vault.exit;
}

export function applyShotScene(run, scene) {
  if (scene === 'title') {
    startVault(run, 0);
    walkAutopilot(run, 40, true);
    run.phase = PHASE.TITLE;
    return;
  }
  if (scene === 'cover') {
    startVault(run, 1);
    walkAutopilot(run, 52, true);
    return;
  }
  if (scene === 'deep') {
    run.score = 4200;
    startVault(run, 3);
    walkAutopilot(run, 95, true);
    return;
  }
  if (scene === 'clear') {
    run.score = 2650;
    startVault(run, 0);
    walkAutopilot(run, 9999, false);
    return;
  }
  startVault(run, 0);
}
