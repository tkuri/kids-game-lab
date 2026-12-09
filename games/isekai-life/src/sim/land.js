export const LAND_W = 12;
export const LAND_H = 10;
export const WORLD_W = 28;
export const WORLD_H = 40;
export const key = (x, y) => `${x},${y}`;

// Local coordinates keep the original north parcel and all old saves unchanged.
export const DISTRICTS = [
  { id: 'north', name: 'ほしあかりの街', y: 0, rank: 0, entrance: ['0,0'], surroundings: '広場・森・星のゲート。南には小川。' },
  { id: 'south', name: 'ほしぞらの丘', y: 18, rank: 3, entrance: ['5,18', '6,18'], surroundings: '小川の橋・花の丘。夜には星空がひろがるよ。' },
];

export function districtAt(x, y) {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= LAND_W) return null;
  return DISTRICTS.find((district) => y >= district.y && y < district.y + LAND_H) || null;
}

export const inLand = (x, y) => Boolean(districtAt(x, y));
export const districtForKey = (cell) => typeof cell === 'string' ? districtAt(...cell.split(',').map(Number)) : null;
export const districtCells = (state, district) => state.land.filter((cell) => districtForKey(cell) === district);

export function riverBlocked(x, y) {
  return y >= 26 && y < 28 && (x < 13 || x >= 15);
}

export function walkPoint(point) {
  const x = Math.max(.5, Math.min(WORLD_W - .5, point.x));
  const y = Math.max(.5, Math.min(WORLD_H - .5, point.y));
  return { x: y >= 26 && y < 28 ? Math.max(13.15, Math.min(14.85, x)) : x, y };
}
