// Serializable xorshift32. All randomness belongs to the game, never the clock.
export function createRng(seed = 1) {
  let value = typeof seed === "number" ? seed >>> 0 : 2166136261;
  if (typeof seed !== "number") {
    for (const letter of String(seed)) value = Math.imul(value ^ letter.charCodeAt(0), 16777619) >>> 0;
  }
  return { state: value || 0x9e3779b9 };
}

export function random(rng) {
  let n = rng.state;
  n ^= n << 13;
  n ^= n >>> 17;
  n ^= n << 5;
  rng.state = n >>> 0;
  return rng.state / 4294967296;
}

export function range(rng, low, high) {
  return low + random(rng) * (high - low);
}

export function choose(rng, values) {
  return values[Math.floor(random(rng) * values.length)];
}

export function weighted(rng, values) {
  let roll = random(rng) * values.reduce((sum, value) => sum + (value.weight ?? 1), 0);
  return values.find((value) => (roll -= value.weight ?? 1) < 0) ?? values.at(-1);
}
