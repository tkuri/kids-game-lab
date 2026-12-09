import test from 'node:test';
import assert from 'node:assert/strict';
import { starsFromScore, judge, stackLands, breadOrder, bouquetOrder, bouquetDone, outfitScore, heistCreate, heistStep, danceChart } from '../src/sim/minigames.js';
import { rngFor } from '../src/sim/rng.js';

test('stars and timing judgement are forgiving and ordered', () => {
  assert.equal(starsFromScore(0, [2, 5, 8]), 0);
  assert.equal(starsFromScore(2, [2, 5, 8]), 1);
  assert.equal(starsFromScore(9, [2, 5, 8]), 3);
  assert.equal(judge(0.05), 'perfect');
  assert.equal(judge(-0.15), 'good');
  assert.equal(judge(0.5), 'miss');
  assert.ok(stackLands(10, 60));
  assert.ok(!stackLands(50, 60));
});

test('orders are reproducible from the seed and always completable', () => {
  assert.deepEqual(breadOrder(rngFor(1, 2), 4), breadOrder(rngFor(1, 2), 4));
  for (let i = 0; i < 50; i++) {
    const order = bouquetOrder(rngFor(i), i % 5);
    const got = { ...order };
    assert.ok(bouquetDone(order, got));
    assert.ok(!bouquetDone(order, { ...got, extra: 1 }));
  }
  assert.equal(outfitScore('cute', [{ tags: ['cute'] }, { tags: ['cool'] }, { tags: ['cute', 'natural'] }]), 2);
});

test('the toy robot heist: moving while watched slides you back, never to zero progress forever', () => {
  const h = heistCreate(3);
  let won = false;
  let caught = 0;
  // A careful player who only moves while the robot looks away always wins.
  for (let t = 0; t < 120 && !won; t += 0.05) {
    const ev = heistStep(h, 0.05, h.phase === 'away');
    if (ev === 'win') won = true;
    if (ev === 'caught') caught++;
  }
  assert.ok(won);
  assert.equal(caught, 0);
  // A reckless player gets caught but keeps some progress.
  const r = heistCreate(3);
  for (let t = 0; t < 8; t += 0.05) heistStep(r, 0.05, true);
  assert.ok(r.caught >= 1);
  assert.ok(r.pos >= 0);
});

test('dance charts are deterministic with notes in all lanes', () => {
  const a = danceChart(9);
  assert.deepEqual(a, danceChart(9));
  assert.ok(a.length > 20);
  assert.deepEqual([...new Set(a.map((n) => n.lane))].sort(), [0, 1, 2, 3]);
});
