// Seeded randomness: the same seed always builds the same vault, so a run
// can be replayed, raced against a friend, or framed for a screenshot.

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function rngInt(rng, low, high) {
  return low + Math.floor(rng() * (high - low + 1));
}

export function shuffle(rng, list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
