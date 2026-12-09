import { createLife, transact } from './sim/life.js';
import { MATERIALS, PETS } from './data/content.js';

// Explicit view=stress only: a disposable fixture, never written to player storage.
export function stressTown() {
  let state = createLife(42);
  state.money = 10000000;
  state.earned = 10000000;
  state.jobs = 40;
  state.land = [0, 18].flatMap((offset) => Array.from({ length: 120 }, (_, i) => `${i % 12},${offset + Math.floor(i / 12)}`));
  state.chest = Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, 5000]));
  for (const offset of [0, 18]) {
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        state = transact(state, { type: 'build', recipe: (row + col) % 2 ? 'cafe' : 'house', x: 1 + col * 2, y: offset + row * 2 });
      }
    }
    for (let i = 0; i < 20; i++) {
      state = transact(state, { type: 'build', recipe: ['tree', 'flower', 'lamp', 'seaLight'][i % 4], x: i % 10, y: offset + 8 + Math.floor(i / 10) });
    }
  }
  state.pets = PETS.map((species) => ({ id: state.nextId++, species: species.id, name: species.name, xp: 12 }));
  state.activePet = state.pets[0].id;
  return state;
}
