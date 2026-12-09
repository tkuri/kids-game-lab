import { festivalTown } from './festival-fixture.mjs';
import { transact } from '../src/sim/life.js';
import { PETS } from '../src/data/content.js';

// A valid town loaded before play, with room for all five landmarks in the south.
export function landmarkTown(landmarks = false) {
  let state = festivalTown();
  state.earned = 30000000;
  state.money = 5000000;
  state.land.push(...Array.from({ length: 120 }, (_, i) => `${i % 12},${18 + Math.floor(i / 12)}`));
  state.pets = PETS.slice(0, 3).map((pet) => ({ id: state.nextId++, species: pet.id, name: pet.name, xp: 12 }));
  state.activePet = state.pets[0].id;
  for (const [recipe, x, y] of [['observatory', 7, 5], ['petHouse', 10, 3]]) {
    state = transact(state, { type: 'build', recipe, x, y });
  }
  if (landmarks) {
    for (const [recipe, x, y, color] of [
      ['station', 9, 19, '#699eaf'],
      ['mansion', 1, 20, '#9c86b5'],
      ['aquarium', 5, 20, '#66b5c4'],
      ['amusementPark', 1, 24, '#d29daf'],
      ['castle', 7, 24, '#6b94bc'],
    ]) state = transact(state, { type: 'build', recipe, x, y, color });
  }
  return state;
}
