import { createLife, transact } from '../src/sim/life.js';
import { MATERIALS } from '../src/data/content.js';

// Loaded before play; live progress and rewards are always driven through controls.
export function festivalTown(jobs = 7) {
  let state = createLife(42);
  state.jobs = jobs;
  state.land = Array.from({ length: 120 }, (_, i) => `${i % 12},${Math.floor(i / 12)}`);
  state.chest = Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, 200]));
  for (const [recipe, x, y] of [
    ['house', 1, 1], ['cafe', 4, 1], ['flower', 1, 4], ['flower', 2, 4],
    ['pond', 4, 4], ['lamp', 6, 4], ['tree', 8, 1], ['tree', 9, 1],
    ['bench', 8, 3], ['bench', 9, 3],
  ]) state = transact(state, { type: 'build', recipe, x, y });
  return state;
}
