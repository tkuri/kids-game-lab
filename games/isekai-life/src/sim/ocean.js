import { nextRandom } from './random.js';

export const SEA_LIFE = [
  { name: 'さかな', color: '#efcb75', shape: 'fish' },
  { name: 'うみがめ', color: '#9acb9e', shape: 'turtle' },
  { name: 'くらげ', color: '#d9b3e7', shape: 'jelly' },
];

function roll(game, count) {
  const [seed, value] = nextRandom(game.seed);
  game.seed = seed;
  return Math.floor(value * count);
}

function populate(game) {
  game.creatures = Array.from({ length: 6 }, (_, i) => ({
    species: i % 3,
    x: 1.2 + i % 3 * 3 + roll(game, 5) / 10,
    y: 1.2 + Math.floor(i / 3) * 2.7 + roll(game, 5) / 10,
    recorded: false,
  }));
}

function nextTarget(game) {
  const remaining = game.creatures.filter((c) => !c.recorded);
  game.targetSpecies = remaining[roll(game, remaining.length)].species;
}

export function setupOcean(game) {
  game.diver = { x: 4.5, y: 2.8 };
  game.swimTarget = null;
  game.recordCooldown = 0;
  populate(game);
  nextTarget(game);
  game.message = '海をタップして泳ごう。指定の生き物の近くで「記録」！';
}

export function nearestCreature(game) {
  return game.creatures
    .map((creature, index) => ({ ...creature, index, distance: Math.hypot(creature.x - game.diver.x, creature.y - game.diver.y) }))
    .filter((c) => !c.recorded)
    .sort((a, b) => a.distance - b.distance)[0];
}

// Swimming, observation range and records are independent of presentation and input devices.
export function stepOcean(game, dt, action) {
  game.recordCooldown = Math.max(0, game.recordCooldown - dt);
  if (action.type === 'swimTo' && Number.isFinite(action.value?.x) && Number.isFinite(action.value?.y)) {
    game.swimTarget = { x: Math.max(.3, Math.min(9.7, action.value.x)), y: Math.max(.3, Math.min(5.7, action.value.y)) };
  }
  let dx = 0;
  let dy = 0;
  if (action.type === 'swim' && Number.isFinite(action.value?.x) && Number.isFinite(action.value?.y)) {
    game.swimTarget = null;
    dx = action.value.x;
    dy = action.value.y;
  } else if (game.swimTarget) {
    dx = game.swimTarget.x - game.diver.x;
    dy = game.swimTarget.y - game.diver.y;
  }
  const distance = Math.hypot(dx, dy);
  const step = Math.min(distance, (2.6 + game.help * 3) * dt);
  if (distance > 0) {
    game.diver.x = Math.max(.3, Math.min(9.7, game.diver.x + dx / distance * step));
    game.diver.y = Math.max(.3, Math.min(5.7, game.diver.y + dy / distance * step));
  }
  if (action.type !== 'record' || game.recordCooldown > 0) return;
  game.recordCooldown = .6;
  const creature = nearestCreature(game);
  const range = 1 + game.help * 2;
  if (!creature || creature.distance > range) {
    game.message = 'もう少し近くへ泳ごう。白いわっかが記録できるきょりだよ。';
  } else if (creature.species !== game.targetSpecies) {
    game.message = `これは${SEA_LIFE[creature.species].name}。いまは${SEA_LIFE[game.targetSpecies].name}をさがそう！`;
  } else {
    game.creatures[creature.index].recorded = true;
    game.success++;
    game.combo++;
    game.bestCombo = Math.max(game.bestCombo, game.combo);
    game.message = `${SEA_LIFE[creature.species].name}を記録！ つぎの生き物をさがそう。`;
    if (game.creatures.every((c) => c.recorded)) populate(game);
    nextTarget(game);
  }
}
