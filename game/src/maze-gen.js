// Maze carving: a recursive-backtracker labyrinth with a few loops knocked
// through, so the shortest route is a choice, not a single forced thread.
// Also owns pathfinding (breadth-first) for click-to-walk and the compass.

import { shuffle } from './random.js';

export const TILE = { WALL: 0, FLOOR: 1, DOOR: 2 };

export function generateMaze(rng, cols, rows) {
  const width = cols % 2 === 0 ? cols + 1 : cols;
  const height = rows % 2 === 0 ? rows + 1 : rows;
  const grid = Array.from({ length: height }, () => new Array(width).fill(TILE.WALL));
  const stack = [[1, 1]];
  grid[1][1] = TILE.FLOOR;
  const dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1];
    const options = shuffle(rng, dirs).filter(([dx, dy]) => {
      const nx = x + dx;
      const ny = y + dy;
      return nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && grid[ny][nx] === TILE.WALL;
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const [dx, dy] = options[0];
    grid[y + dy / 2][x + dx / 2] = TILE.FLOOR;
    grid[y + dy][x + dx] = TILE.FLOOR;
    stack.push([x + dx, y + dy]);
  }
  // Knock through a handful of walls to make loops: shortcuts worth finding.
  const loops = Math.floor((width * height) / 90);
  for (let i = 0; i < loops; i += 1) {
    const x = 1 + Math.floor(rng() * (width - 2));
    const y = 1 + Math.floor(rng() * (height - 2));
    if (grid[y][x] !== TILE.WALL) continue;
    const horizontal = grid[y][x - 1] === TILE.FLOOR && grid[y][x + 1] === TILE.FLOOR;
    const vertical = grid[y - 1][x] === TILE.FLOOR && grid[y + 1][x] === TILE.FLOOR;
    if (horizontal || vertical) grid[y][x] = TILE.FLOOR;
  }
  return { grid, width, height };
}

export function floorTiles(maze) {
  const tiles = [];
  for (let y = 0; y < maze.height; y += 1) {
    for (let x = 0; x < maze.width; x += 1) {
      if (maze.grid[y][x] === TILE.FLOOR) tiles.push({ x, y });
    }
  }
  return tiles;
}

// Breadth-first distances from a tile; doors count as passable only with a key.
export function distanceField(maze, from, doorsOpen) {
  const dist = Array.from({ length: maze.height }, () => new Array(maze.width).fill(-1));
  const queue = [from];
  dist[from.y][from.x] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const { x, y } = queue[head];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.width || ny >= maze.height) continue;
      if (dist[ny][nx] !== -1) continue;
      const tile = maze.grid[ny][nx];
      if (tile === TILE.WALL) continue;
      if (tile === TILE.DOOR && !doorsOpen) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

export function findPath(maze, from, to, doorsOpen) {
  const dist = distanceField(maze, to, doorsOpen);
  if (dist[from.y][from.x] < 0) return null;
  const path = [];
  let current = { ...from };
  while (!(current.x === to.x && current.y === to.y)) {
    let best = null;
    let bestDist = dist[current.y][current.x];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = current.x + dx;
      const ny = current.y + dy;
      if (nx < 0 || ny < 0 || nx >= maze.width || ny >= maze.height) continue;
      if (dist[ny][nx] >= 0 && dist[ny][nx] < bestDist) {
        bestDist = dist[ny][nx];
        best = { x: nx, y: ny };
      }
    }
    if (!best) return null;
    path.push(best);
    current = best;
  }
  return path;
}

export function farthestTile(maze, from) {
  const dist = distanceField(maze, from, true);
  let best = from;
  let bestDist = -1;
  for (const tile of floorTiles(maze)) {
    if (dist[tile.y][tile.x] > bestDist) {
      bestDist = dist[tile.y][tile.x];
      best = tile;
    }
  }
  return { tile: best, distance: bestDist };
}
