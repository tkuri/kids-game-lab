
import test from 'node:test';
import assert from 'node:assert/strict';
import { ISLANDS, visitIsland, collectPuffs, FLIGHT_HEIGHT, skyPuffs, stepFlight, townNews } from '../src/sim/flight.js';
import { sleep } from '../src/sim/progress.js';
import { repairState } from '../src/sim/save.js';
import { expandSky } from '../src/sim/sky.js';
import { createState } from '../src/sim/state.js';
import { TOWN_W } from '../src/sim/town.js';

test('puffs stay put on a flight, are reproducible, and move after sleep', () => {
  const s = createState('normal', 11);
  s.sky.arrived = true;
  const puffs = skyPuffs(s);
  assert.deepEqual(puffs, skyPuffs(createState('normal', 11)));
  assert.equal(puffs.length, 16);
  assert.equal(puffs.filter((p) => p.amount === 3 && p.y >= 670).length, 2);
  assert.ok(puffs.filter((p) => Math.abs(p.x - s.sky.x) < 520 && p.y < 52).length >= 2);
  assert.ok(puffs.some((p) => p.x > TOWN_W * 0.85));
  const first = puffs[0];
  assert.deepEqual(collectPuffs(s, first.x - 15, first.y), [first]);
  assert.deepEqual(collectPuffs(s, first.x, first.y), []);
  assert.equal(s.sky.puffs, 3);
  s.sky.x = 1700;
  assert.deepEqual(skyPuffs(repairState(s)), puffs.slice(1));
  sleep(s);
  assert.deepEqual(s.daily.puffs, []);
  assert.equal(s.sky.puffs, 3);
  assert.equal(skyPuffs(s).length, 16);
  assert.notDeepEqual(skyPuffs(s).slice(2), puffs.slice(2));
});

test('older saves get daily puff fields, and a full first day can fund multiple rooms', () => {
  const s = createState('normal', 31);
  delete s.daily.puffs;
  delete s.daily.puffOrigin;
  const loaded = repairState(s);
  for (const p of skyPuffs(loaded)) collectPuffs(loaded, p.x, p.y);
  assert.equal(loaded.sky.puffs, 29);
  assert.equal(skyPuffs(loaded).length, 0);
  assert.equal(expandSky(loaded, 2, 4).ok, true);
  assert.equal(expandSky(loaded, 3, 4).ok, true);
  assert.equal(loaded.sky.puffs, 23);
});

test('flight accelerates, stops at the limits, and arrives under autopilot', () => {
  const start = { x: 260, y: 0 };
  const early = stepFlight(start, { x: 1, y: 1 }, 1 / 60);
  const later = stepFlight(early, { x: 1, y: 1 }, 1 / 60);
  assert.ok(later.vx > early.vx && early.vx > 0);
  assert.ok(later.vy > early.vy && early.vy > 0);
  assert.ok(stepFlight(later, {}, 1 / 60).vx < later.vx);
  let craft = start;
  const run = (input, frames) => {
    for (let i = 0; i < frames; i++) craft = stepFlight(craft, input, 1 / 60);
  };
  run({ x: -1, y: -1 }, 240);
  assert.deepEqual([craft.x, craft.y, craft.vx, craft.vy], [80, 0, 0, 0]);
  run({ y: 1 }, 240);
  assert.equal(craft.y, FLIGHT_HEIGHT);
  run({ x: 1, y: 1 }, 1000);
  assert.deepEqual([craft.x, craft.y, craft.vx, craft.vy], [TOWN_W - 80, FLIGHT_HEIGHT, 0, 0]);
  craft.target = { x: 1000, y: 72 };
  run({}, 1100);
  assert.deepEqual(craft, { x: 1000, y: 72, vx: 0, vy: 0, target: null });
  assert.equal(stepFlight({ ...craft, target: { x: 1500, y: 0 } }, { y: 1 }, 1 / 60).target, null);
});

test('town news lists visible requests, lights, the map mark and open jobs', () => {
  const s = createState('normal', 1);
  s.inv.map = { done: false };
  const news = townNews(s);
  assert.ok(news.every((row) => row.icon && row.text && Number.isFinite(row.x) && row.kind));
  assert.ok(news.some((row) => row.kind === 'request'));
  assert.ok(news.some((row) => row.kind === 'lost'));
  assert.equal(news.filter((row) => row.kind === 'park').length, 3);
  assert.ok(news.some((row) => row.kind === 'map' && row.text.includes('×')));
  assert.ok(news.some((row) => row.kind === 'shop' && row.text.includes('パン')));
  assert.ok(!news.some((row) => /たからばこ|ローズクォーツ/.test(row.text)));
  s.daily.park.push('park0');
  s.inv.map.done = true;
  assert.equal(townNews(s).filter((row) => row.kind === 'park').length, 2);
  assert.ok(!townNews(s).some((row) => row.kind === 'map'));
});

test('島の発見は残り、おくりものは島ごとに毎日一度', () => {
  const s = createState();
  assert.equal(townNews(s).filter((r) => r.text.startsWith('？？？')).length, 3);
  for (const i of ISLANDS) {
    assert.ok(visitIsland(s, i.x, i.y).first);
    assert.equal(visitIsland(s, i.x, i.y), null);
  }
  assert.equal(s.sky.puffs, 5);
  const loaded = repairState(s);
  for (const i of ISLANDS) assert.equal(visitIsland(loaded, i.x, i.y), null);
  sleep(loaded);
  for (const i of ISLANDS) assert.equal(visitIsland(loaded, i.x, i.y).first, false);
  assert.equal(loaded.sky.puffs, 10);
});
