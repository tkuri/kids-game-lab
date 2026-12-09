import { townRoute, routePosition } from './town-paths.js';
import { walkPoint } from './land.js';
import { RESIDENTS } from './residents.js';

export const friendshipLevel = (pet) => 1 + Math.floor(pet.xp / 3);

export function petReaction(pet, action) {
  const level = friendshipLevel(pet);
  const reactions = {
    stroke: ['目をほそめて、うれしそう。', 'すりすり。手にほっぺをよせた！', 'だいすき！ ひざの上でころん。'],
    feed: ['もぐもぐ。おいしいね！', 'おれいに、手をぺろり。', '半分どうぞ、ととなりにすわった！'],
    toy: ['ボールをじっと見ている。', 'ぽんっ！ ボールを追いかけた！', 'キャッチ！ あなたに持ってきた！'],
  };
  return reactions[action]?.[level >= 5 ? 2 : level >= 3 ? 1 : 0] || '';
}

export function petScene(state, time, player, moving = false, festivalElapsed = null) {
  const facilities = state.buildings.filter((b) => ['petLand', 'park', 'petHouse', 'flower'].includes(b.recipe));
  return state.pets.map((pet, index) => {
    if (festivalElapsed !== null) {
      const angle = index * Math.PI * 2 / state.pets.length;
      const target = [16.5 + Math.cos(angle) * 1.2, 9.3 + Math.sin(angle) * .4];
      const journey = Math.min(1, Math.max(0, festivalElapsed) / 6);
      const route = townRoute(state, RESIDENTS.map((resident) => resident.home), [player.x, player.y], target);
      const position = routePosition(route, journey);
      if (journey === 1) {
        position.x += Math.sin(time * 2 + index) * .18;
        position.y += Math.cos(time * 2 + index) * .1;
      }
      return { ...pet, ...position, activity: '広場でみんなとあそぶ', celebrating: true };
    }
    const active = pet.id === state.activePet;
    const phase = (time + index * 5) % 24;
    if (active && (moving || phase < 6)) return { ...pet, ...walkPoint({ x: player.x - .7, y: player.y + .4 }), activity: 'いっしょにおさんぽ' };
    const facility = facilities[index % Math.max(1, facilities.length)];
    const center = facility ? { x: 8 + facility.x + .5, y: 10 + facility.y + .5 } : player;
    const start = { x: player.x - .7, y: player.y + .4 };
    const travel = active ? Math.max(0, Math.min(1, (phase - 6) / 4, (24 - phase) / 4)) : 1;
    const angle = time * .8 + index * 2;
    const crossing = Math.min(start.y, center.y) < 28 && Math.max(start.y, center.y) >= 26;
    const position = crossing && travel > 0 && travel < 1 ? routePosition(townRoute(state, RESIDENTS.map((resident) => resident.home), [start.x, start.y], [center.x, center.y]), travel) : {
      x: start.x + (center.x - start.x + Math.cos(angle) * .6) * travel,
      y: start.y + (center.y - start.y + Math.sin(angle) * .4) * travel,
    };
    return {
      ...pet,
      ...walkPoint(position),
      activity: facility?.recipe === 'petHouse' ? 'おうちでのんびり' : facility ? 'おにわでボールあそび' : 'ひなたであそぶ',
      visiting: facility && travel === 1 ? facility.id : null,
    };
  });
}
