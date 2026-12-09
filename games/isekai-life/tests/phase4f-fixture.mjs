import { createLife, transact } from '../src/sim/life.js';
import { MATERIALS } from '../src/data/content.js';

// A complete, valid save before the player places the requested bench.
export function socialTown(seed = 42) {
  let state = createLife(seed);
  state.jobs = 8;
  state.earned = 30000000;
  state.money = 1000000;
  state.land = Array.from({ length: 120 }, (_, i) => `${i % 12},${Math.floor(i / 12)}`);
  state.chest = Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, 1000]));
  for (const [recipe, x, y] of [
    ['house', 1, 1], ['house', 4, 1], ['house', 7, 1],
    ['house', 1, 6], ['house', 4, 6], ['cafe', 10, 1],
    ['bookstore', 7, 4], ['flower', 1, 4], ['flower', 2, 4],
    ['flower', 3, 4], ['tree', 9, 4], ['tree', 10, 4],
    ['pond', 5, 4], ['lamp', 11, 4],
  ]) state = transact(state, { type: 'build', recipe, x, y });
  return state;
}
