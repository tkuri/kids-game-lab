export function nextRandom(seed) {
  const value = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return [value, value / 4294967296];
}

export function randomSource(seed) {
  let current = seed >>> 0;
  return () => {
    const result = nextRandom(current);
    current = result[0];
    return result[1];
  };
}
