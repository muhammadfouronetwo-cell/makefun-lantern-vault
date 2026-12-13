# Lantern of the Sunken Vault

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/muhammadfouronetwo-cell/makefun-lantern-vault/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/muhammadfouronetwo-cell/makefun-lantern-vault/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

Entry for the make.fun bounty "Make the best maze game"
(`best-maze-game-20261212-1200`).

Five flooded vaults, one lantern, a ticking clock. Explore each maze to
fill the map, pocket gems and brass keys, dodge spike traps that steal
your seconds, read map scrolls to reveal a wing at once, and reach the
glowing gold EXIT portal before the timer dies. Every vault is bigger,
darker, and meaner than the last; the run is timed and step-counted, and
the compass always whispers which way the exit lies.

## Play

Open `game/index.html` in a desktop browser — static files only, no
network requests, no build step.

- WASD / arrow keys move tile to tile (hold to keep walking)
- Mouse click pathfinds to any tile; touch swipes step
- Enter starts the run and descends to the next vault
- `?seed=<number>` replays a specific run; `?shot=cover|deep|clear|title`
  frames the screenshot scenes

## Layout

- `game/src/config.js` — vault specs, palettes, scoring
- `game/src/maze-gen.js` — labyrinth carving, loops, pathfinding
- `game/src/world.js` — run state, movement, pickups, traps, the clock
- `game/src/render.js` — torch-lit vault, HUD, filling minimap
- `game/src/input.js`, `game/src/audio.js` — controls, synthesized sound
- `game/src/shots.js` — deterministic screenshot scenes (real autopilot)
- `main.ts` — copies `game/` + `screenshots/` out and writes the dossier
