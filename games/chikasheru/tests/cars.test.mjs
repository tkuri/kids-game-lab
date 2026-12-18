import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS, CAR_COLORS, DRIVE_GOAL, WALK_SPEED } from '../src/data/cars.js';
import { createState } from '../src/sim/state.js';
import { buyCar, checkMissions } from '../src/sim/progress.js';
import { driveStep, TOWN_W } from '../src/sim/town.js';
import { exportText, importText, repairState } from '../src/sim/save.js';

test('six cars get faster with each price step', () => {
  assert.equal(CARS.length, 6);
  let previous = { price: 0, speed: WALK_SPEED };
  for (const car of CARS) {
    assert.ok(car.price > previous.price && car.speed > previous.speed);
    previous = car;
  }
});

test('buy once, refuse unknown cars and insufficient money, collect freely in creator', () => {
  const s = createState();
  assert.equal(buyCar(s, 'kart').ok, false);
  assert.equal(buyCar(s, 'missing').ok, false);
  assert.equal(s.money, 1000);
  s.money = 5000;
  assert.ok(buyCar(s, 'kart').ok);
  assert.equal(buyCar(s, 'kart').ok, false);
  assert.equal(s.money, 3500);
  assert.equal(s.garage.cars.length, 1);
  const free = createState('creator');
  for (const car of CARS) assert.ok(buyCar(free, car.id).ok);
  assert.equal(free.money, 0);
});

test('accelerate, cruise, brake exactly at the tap, faster cars arrive first', () => {
  for (const dt of [1 / 120, 0.041, 0.25]) {
    let last = Infinity;
    for (const { speed } of CARS) {
      const target = 3800;
      let car = { x: 300, velocity: 0 };
      let peak = 0;
      let time = 0;
      while (car.x < target && time < 12) {
        car = driveStep({ ...car, target }, 0, speed, dt);
        peak = Math.max(peak, car.velocity);
        time += dt;
      }
      assert.deepEqual(car, { x: target, velocity: 0 });
      assert.equal(peak, speed);
      assert.ok(time < last);
      last = time;
    }
  }
});

test('keyboard release coasts to rest and a long frame stops at either end', () => {
  const car = driveStep({ x: 1000, velocity: 0 }, 1, 1200, 0.25);
  assert.equal(car.velocity, 1200);
  const braking = driveStep(car, 0, 1200, 0.09);
  assert.ok(braking.velocity > 0 && braking.velocity < car.velocity);
  assert.equal(driveStep(braking, 0, 1200, 1).velocity, 0);
  assert.deepEqual(driveStep(car, -1, 1200, 20), { x: 80, velocity: 0 });
  assert.deepEqual(driveStep(car, 1, 1200, 20), { x: TOWN_W - 80, velocity: 0 });
  assert.deepEqual(driveStep({ ...car, target: car.x + 1 }, 0, 1200, 1), { x: car.x + 1, velocity: 0 });
});

test('save, upgrade an old save and repair broken garage data without changing other belongings', () => {
  const s = createState();
  s.money = 9000;
  buyCar(s, 'mini');
  s.garage.riding = true;
  s.garage.cars[0].color = CAR_COLORS[4];
  s.stats.driveDistance = 123.5;
  const saved = importText(exportText(s));
  assert.deepEqual(saved.garage, s.garage);
  assert.equal(saved.stats.driveDistance, 123.5);
  delete saved.garage;
  delete saved.stats.driveDistance;
  const old = repairState(saved);
  assert.deepEqual(old.garage, createState().garage);
  assert.equal(old.stats.driveDistance, 0);
  s.garage.cars.unshift(null, { id: 'bad' }, { id: 'mini', color: 'bad' });
  s.garage.current = 'rocket';
  s.stats.driveDistance = -5;
  const fixed = repairState(s);
  assert.deepEqual(fixed.garage, { cars: [{ id: 'mini', color: CARS[1].color }], current: 'mini', riding: false });
  assert.equal(fixed.stats.driveDistance, 0);
  assert.equal(fixed.money, 5000);
  assert.deepEqual(fixed.base.items, s.base.items);
});

test('car missions pay once and driving requires the full distance', () => {
  const s = createState();
  s.money = 1500;
  buyCar(s, 'kart');
  s.stats.driveDistance = DRIVE_GOAL - 1;
  assert.ok(checkMissions(s).some((m) => m.id === 'buy_car'));
  assert.equal(s.money, 300);
  s.stats.driveDistance++;
  assert.ok(checkMissions(s).some((m) => m.id === 'drive_car'));
  checkMissions(s);
  assert.equal(s.money, 800);
});
