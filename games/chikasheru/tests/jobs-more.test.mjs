import test from 'node:test';
import assert from 'node:assert/strict';
import { JOBS, SHOPS } from '../src/data/world.js';
import { JOB_GAMES } from '../src/games/jobs.js';
import { mulberry32 } from '../src/sim/rng.js';
import {
  workResult, wrapOrder, correctStep, spellOrder, paintOrder, mixPaint,
  toyGoal, windAmount, inRing, rustSpots, scrub, polished, wireBoard, wireStep, connected,
} from '../src/sim/minigames.js';

test('all shops have playable jobs and toy keeps its adventure', () => {
  assert.equal(SHOPS.length, 15);
  assert.ok(SHOPS.find(s => s.id === 'toy').adventure);
  for (const shop of SHOPS) {
    assert.equal(shop.job, shop.id);
    assert.ok(JOBS[shop.job]);
    assert.equal(typeof JOB_GAMES[shop.job], 'function');
  }
  for (const id of ['zakka', 'techno', 'dougu', 'himitsu', 'toy', 'kuruma']) {
    assert.equal(workResult(id, 0).stars, 0);
    assert.equal(workResult(id, 10).stars, 3);
  }
});

test('wrapping samples become similar but never identical', () => {
  const rng = mulberry32(45);
  let order = wrapOrder(rng, 0);
  for (let score = 1; score < 20; score++) {
    const next = wrapOrder(rng, score, order);
    assert.equal(next.filter((v, i) => v !== order[i]).length, score < 3 ? 3 : score < 6 ? 2 : 1);
    next.forEach((v, i) => {
      assert.ok(correctStep(next, i, v));
      assert.ok(!correctStep(next, i, (v + 1) % 4));
    });
    order = next;
  }
});

test('every generated board has a playable solution through the actual step rules', () => {
  for (let seed = 0; seed < 500; seed++) {
    for (const score of [0, 2, 4, 10]) {
      const board = wireBoard(mulberry32(seed), score);
      const wires = [];
      assert.equal(board.size, Math.min(5, 3 + score / 2));
      assert.equal(board.ends.length, board.size);
      board.solution.forEach(([start, ...steps], color) => {
        let path = [start];
        for (const cell of steps) {
          path = wireStep(board, wires, color, path, cell);
          assert.equal(path?.at(-1), cell);
        }
        assert.ok(connected(board, color, path));
        wires.push(path);
      });
    }
  }
});

test('crossing a cable or another terminal fails, backing up is allowed', () => {
  const board = { size: 3, ends: [[1, 7], [3, 5]] };
  assert.equal(wireStep(board, [[1, 4, 7]], 1, [3], 4), null);
  assert.equal(wireStep(board, [], 1, [3, 0], 1), null);
  assert.deepEqual(wireStep(board, [], 1, [3, 4], 3), [3]);
});

test('spell retries change the sequence and only successes increase length', () => {
  const rng = mulberry32(7);
  for (let score = 0; score < 10; score++) {
    const order = spellOrder(rng, score);
    assert.equal(order.length, score + 2);
    assert.ok(order.every(i => i >= 0 && i <= 3));
    const retry = spellOrder(rng, score, order);
    assert.equal(retry.length, order.length);
    assert.notDeepEqual(retry, order);
  }
  assert.notDeepEqual(spellOrder(() => 0, 0, [0, 0]), [0, 0]);
});

test('all six paint orders can be filled in either order', () => {
  const names = ['むらさき', 'オレンジ', 'ピンク', 'みどり', 'みずいろ', 'クリーム'];
  for (let a = 0; a < 4; a++) {
    assert.equal(mixPaint(a, a), undefined);
    for (let b = a + 1; b < 4; b++) {
      assert.equal(mixPaint(a, b).name, names.shift());
      assert.equal(mixPaint(b, a), mixPaint(a, b));
    }
  }
  const rng = mulberry32(34);
  const orders = Array.from({ length: 100 }, () => paintOrder(rng));
  assert.equal(new Set(orders).size, 6);
  for (const order of orders) assert.equal(mixPaint(...order.pair), order);
});

test('a quick swipe removes rust along the entire stroke, completion at 90%', () => {
  assert.ok(polished(10, 100));
  assert.ok(!polished(11, 100));
  for (const pickaxe of [true, false]) {
    let spots = rustSpots(mulberry32(42), pickaxe);
    assert.ok(spots.length);
    for (const y of [-30, 0, 30]) spots = scrub(spots, { x: -120, y }, { x: 120, y });
    assert.equal(spots.length, 0);
  }
});

test('winding crosses the angle boundary and all goals are reachable', () => {
  assert.equal(windAmount(2, -1.5 * Math.PI).toFixed(1), '3.0');
  const rng = mulberry32(5);
  for (let i = 0; i < 100; i++) {
    const goal = toyGoal(rng);
    assert.ok(goal >= 3 && goal <= 9);
    assert.ok(inRing(goal + 0.6, goal));
    assert.ok(!inRing(goal - 0.7, goal));
  }
});
