import { MATERIALS } from '../data/content.js';

export const STYLES = {
  normal: { name: 'ふつう', hint: 'はじめから' },
  japanese: { name: 'わふう', hint: 'はじめから' },
  castle: { name: 'おしろふう', hint: 'シルバー（累計500万円）' },
  space: { name: 'うちゅうふう', hint: '火星のおしごとを1回' },
};

export function styleUnlocked(state, style = 'normal') {
  if (!Object.hasOwn(STYLES, style)) return false;
  if (style === 'castle') return state.earned >= 5000000;
  if (style === 'space') return state.collection.includes('job:farm');
  return true;
}

export function floorsOf(building) {
  return building.floors ?? [{ wall: building.wall ?? 'wood', windows: building.windows ?? 2 }];
}

export function validFloors(floors) {
  return Array.isArray(floors) && floors.length >= 1 && floors.length <= 3 && floors.every((floor) =>
    floor && typeof floor === 'object' && !Array.isArray(floor) && Object.hasOwn(MATERIALS, floor.wall) &&
    Number.isInteger(floor.windows) && floor.windows >= 0 && floor.windows <= 4 &&
    (floor.windowCost === undefined || Number.isInteger(floor.windowCost) && floor.windowCost >= 0 && floor.windowCost <= 4));
}

// Window fittings already paid for stay with that floor; changing the opening is free.
export function constructionCost(w, h, floors) {
  const cost = {};
  for (const floor of floors) {
    const amount = Math.max(2, w * h * (['crystal', 'rainbow', 'seaGlass'].includes(floor.wall) ? 1 : 8));
    cost[floor.wall] = (cost[floor.wall] || 0) + amount;
    const glass = floor.windowCost ?? floor.windows;
    if (glass) cost.glass = (cost.glass || 0) + glass;
  }
  return cost;
}

export function materialDelta(before, after) {
  return Object.fromEntries([...new Set([...Object.keys(before), ...Object.keys(after)])]
    .map((id) => [id, (after[id] || 0) - (before[id] || 0)])
    .filter(([, count]) => count !== 0));
}

export function architectureBonus(state) {
  const homes = state.buildings.filter((b) => b.recipe === 'custom');
  if (!homes.length) return 0;
  const styles = new Set(homes.map((b) => b.style ?? 'normal')).size;
  const heights = new Set(homes.map((b) => floorsOf(b).length)).size;
  return Math.min(6, (styles - 1) * 2 + heights - 1 + (homes.some((b) => floorsOf(b).length === 3) ? 1 : 0));
}
