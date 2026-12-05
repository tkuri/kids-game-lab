export function seededRandom(seed = 1) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const wrap = (value, length) => ((value % length) + length) % length;
export const angleDiff = (a, b) => wrap(a - b + Math.PI, Math.PI * 2) - Math.PI;
export const lerp = (a, b, t) => a + (b - a) * t;
