import { createLife, transact, canPlace } from './sim/life.js';
import { MATERIALS, PETS } from './data/content.js';

// Explicit view=stress only: a disposable fixture, never written to player storage.
export function stressTown(large = true) {
  let state = createLife(42);
  state.money = 10000000;
  state.earned = large ? 30000000 : 10000000;
  state.jobs = 40;
  state.collection.push('job:farm');
  state.land = [0, 18].flatMap((offset) => Array.from({ length: 120 }, (_, i) => `${i % 12},${offset + Math.floor(i / 12)}`));
  state.chest = Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, 5000]));
  for (const offset of large ? [0] : [0, 18]) {
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        const custom = col % 2 === 0;
        const style = ['normal', 'japanese', 'castle', 'space'][(row + col) % 4];
        const floors = Array.from({ length: 1 + (row + col) % 3 }, (_, i) => ({ wall: ['brick', 'wood', 'glass'][i], windows: 2 }));
        state = transact(state, { type: 'build', recipe: custom ? 'custom' : 'cafe', options: { w: 2, h: 2, style, floors }, x: 1 + col * 2, y: offset + row * 2 });
      }
    }
    for (let i = 0; i < 20; i++) {
      state = transact(state, { type: 'build', recipe: ['tree', 'flower', 'lamp', 'seaLight'][i % 4], x: i % 10, y: offset + 8 + Math.floor(i / 10) });
    }
  }
  if (large) {
    for (const [recipe, x, y] of [['station', 9, 19], ['mansion', 1, 20], ['aquarium', 5, 20], ['amusementPark', 1, 24], ['castle', 7, 24]]) {
      state = transact(state, { type: 'build', recipe, x, y });
    }
    for (let i = 0; i < 120 && state.buildings.length < 80; i++) {
      const recipe = ['tree', 'flower', 'lamp', 'seaLight'][i % 4];
      const x = i % 12;
      const y = 18 + Math.floor(i / 12);
      if (!canPlace(state, { x, y, w: 1, h: 1, rotation: 0 })) continue;
      state = transact(state, { type: 'build', recipe, x, y });
    }
  }
  state.pets = PETS.map((species) => ({ id: state.nextId++, species: species.id, name: species.name, xp: 12 }));
  state.activePet = state.pets[0].id;
  return state;
}
