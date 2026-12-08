import { randomSource } from './random.js';

export const RESIDENTS = [
  { name: 'リラ', color: '#b786aa', home: [7, 23], interest: '花畑', pet: '#eadac5' },
  { name: 'ソラ', color: '#689ebc', home: [4, 11], interest: 'カフェ', pet: '#acbadb' },
  { name: 'モカ', color: '#c79d6c', home: [25, 20], interest: '公園', pet: '#e4c99d' },
];

export function residentLand(index, progress) {
  const [x, y] = RESIDENTS[index].home;
  const count = Math.min(6, 2 + Math.floor(progress / 3));
  return Array.from({ length: count }, (_, i) => [x + i % 3, y + Math.floor(i / 3)]);
}

export function residentScene(state, time) {
  const random = randomSource(state.seed + 17);
  return RESIDENTS.map((resident, index) => {
    const offset = random() * 20;
    const phase = Math.floor((time + offset) / 16) % 5;
    const target = phase === 0 ? resident.home : phase === 1 ? [15, 5] : phase === 2 ? [3, 5] : phase === 3 && state.buildings.length ? [9 + state.buildings[0].x, 10 + state.buildings[0].y] : [13, 7];
    const t = ((time + offset) % 16) / 16;
    const start = resident.home;
    const journey = Math.sin(t * Math.PI);
    return {
      ...resident,
      x: start[0] + (target[0] - start[0]) * journey,
      y: start[1] + (target[1] - start[1]) * journey,
      activity: ['おうちでペットと休けい', 'お店でおかいもの', '星へお仕事', `${resident.interest}を見にきたよ`, '広場をおさんぽ'][phase],
      land: residentLand(index, state.jobs + state.adventures),
    };
  });
}
