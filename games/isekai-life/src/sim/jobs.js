import { JOBS } from '../data/content.js';
import { nextRandom } from './random.js';
import { setupPlanetJob, stepPlanetJob } from './planet-jobs.js';
import { setupOcean, stepOcean } from './ocean.js';
import { setupRainbow, stepRainbow } from './rainbow.js';

function roll(game, max) {
  const [seed, value] = nextRandom(game.seed);
  game.seed = seed;
  return Math.floor(value * max);
}

function order(game) {
  if (game.id === 'bakery') {
    game.order = Array.from({ length: 2 + Math.min(2, Math.floor(game.success / 3)) }, () => roll(game, 3));
    game.selection = [];
    game.bake = -1;
    game.deadline = 11 + game.help * 15;
  } else if (game.id === 'flowers') {
    game.order = [0, 0, 0];
    for (let i = 0; i < 3 + Math.min(2, Math.floor(game.success / 3)); i++) game.order[roll(game, 3)]++;
    game.selection = [0, 0, 0];
    game.deadline = 13;
  }
}

export function createJob(id, seed, help = 0, duration) {
  if (!JOBS[id]) throw new Error('Unknown job');
  const game = {
    id,
    seed,
    help,
    remaining: duration || JOBS[id].seconds,
    duration: duration || JOBS[id].seconds,
    time: 0,
    success: 0,
    mistakes: 0,
    combo: 0,
    bestCombo: 0,
    message: 'さあ、はじめよう！',
    plots: Array.from({ length: 6 }, (_, i) => ({ phase: 'empty', age: 0, kind: i % 2 })),
    ended: false,
  };
  order(game);
  setupPlanetJob(game);
  if (id === 'ocean') setupOcean(game);
  if (id === 'rainbow') setupRainbow(game);
  return game;
}

function success(game, message) {
  game.success++;
  game.combo++;
  game.bestCombo = Math.max(game.combo, game.bestCombo);
  game.message = message;
}

function mistake(game, message) {
  game.mistakes++;
  game.combo = 0;
  game.message = message;
}

// All job decisions and timing live here, independent of input devices and rendering.
export function stepJob(original, dt, action = {}) {
  const game = structuredClone(original);
  if (game.ended) return game;
  dt = Math.max(0, Math.min(game.remaining, Number.isFinite(dt) ? dt : 0));
  game.time += dt;
  game.remaining = Math.max(0, game.remaining - dt);
  if (game.id === 'bakery') {
    game.deadline -= dt;
    if (game.bake >= 0) game.bake += dt;
    if (action.type === 'choose' && game.bake < 0) {
      if (action.value === game.order[game.selection.length]) {
        game.selection.push(action.value);
        if (game.selection.length === game.order.length) game.bake = 0;
      } else mistake(game, 'あわてず、注文の左から選ぼう');
    }
    if (action.type === 'serve' && game.bake >= 0) {
      if (game.bake >= 0.8 && game.bake <= 2.5) success(game, 'いい焼き色！ お客さんもにっこり');
      else mistake(game, '緑の焼き色ゾーンで届けよう');
      order(game);
    }
    if (game.deadline <= 0 || game.bake > 3.6) {
      mistake(game, '次のお客さんでチャレンジ！');
      order(game);
    }
  } else if (game.id === 'flowers') {
    game.deadline -= dt;
    if (action.type === 'choose') game.selection[action.value] = Math.min(6, game.selection[action.value] + 1);
    if (action.type === 'remove') game.selection[action.value] = Math.max(0, game.selection[action.value] - 1);
    if (action.type === 'serve') {
      if (game.selection.every((count, i) => count === game.order[i])) {
        success(game, 'ぴったりの花束！ ありがとう');
        order(game);
      } else mistake(game, '色と本数をたしかめよう。花束から花を戻せるよ');
    }
    if (game.deadline <= 0) {
      mistake(game, '次の花束を作ってみよう！');
      order(game);
    }
  } else if (game.id === 'farm') {
    for (const plot of game.plots) {
      if (plot.phase !== 'empty') plot.age += dt;
      if (plot.phase === 'seed' && plot.age > 2) {
        plot.phase = 'thirsty';
        plot.age = 0;
      }
      if (plot.phase === 'growing' && plot.age > (plot.kind ? 5.5 : 4)) {
        plot.phase = 'ready';
        plot.age = 0;
      }
      if ((plot.phase === 'ready' && plot.age > 4 + game.help * 15) || (plot.phase === 'thirsty' && plot.age > 7)) {
        plot.phase = 'empty';
        mistake(game, '収穫や水やりのサインを見てね');
      }
    }
    if (action.type === 'plot') {
      const plot = game.plots[action.value];
      if (plot.phase === 'empty') {
        plot.phase = 'seed';
        plot.age = 0;
      } else if (plot.phase === 'thirsty') {
        plot.phase = 'growing';
        plot.age = 0;
      } else if (plot.phase === 'ready') {
        plot.phase = 'empty';
        plot.age = 0;
        success(game, '宇宙やさいを収穫！');
      } else game.message = 'まだ育っているよ。他の畑を見てみよう';
    }
  }
  if (['delivery', 'excavation', 'repair'].includes(game.id) && game.remaining > 0) stepPlanetJob(game, dt, action);
  if (game.id === 'ocean' && game.remaining > 0) stepOcean(game, dt, action);
  if (game.id === 'rainbow' && game.remaining > 0) stepRainbow(game, dt, action);
  game.ended = game.remaining <= 0;
  return game;
}

export function jobQuality(game) {
  return Math.min(1.2, Math.max(0.5, game.success / JOBS[game.id].target));
}
