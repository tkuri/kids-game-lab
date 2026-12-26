// The town above: a sunny street of shops, a park, friends walking around, and the hatch home.
import { carById, DRIVE_GOAL, WALK_SPEED } from '../data/cars.js';
import { drawCar } from '../render/car.js';
import { carList } from '../panels/cars.js';
import { TREASURES, JOBS } from '../data/world.js';
import { isNight, shopOpen, earn } from '../sim/progress.js';
import { addToCollection } from '../sim/state.js';
import { rngFor } from '../sim/rng.js';
import { drawPerson, drawPet } from '../render/character.js';
import { drawSkyHouse, SKY_HOUSE_LADDERS } from '../render/sky-house.js';
import { SKY_LADDERS } from '../sim/sky.js';
import { noticeSky } from './activities.js';
import { drawTown } from '../render/town-view.js';
import { driveStep, PLACES, TOWN_W, clampTownX, placeAt, doorX, townPeople, townSparkles, stepTownPeople } from '../sim/town.js';
import { sfx } from '../audio.js';
import { $, el, toast, panelOpen, openPanel, closePanel, barButton, tile } from '../ui.js';
import { openBag } from '../panels/menu.js';
import { openShop, openTalk } from '../panels/shop.js';
import { openLot, openOwnShopPanel } from '../panels/own-shop.js';
import { artThumb } from '../render/art.js';
import { VISIT_TIME } from '../render/own-shop-view.js';
import { randomLook } from '../games/kit.js';

export { PLACES, TOWN_W } from '../sim/town.js';

export function townScene(app) {
  const player = { velocity: 0, x: 260, facing: 1, action: 'idle', phase: 0, target: null, then: null };
  let carCount = 0;
  let camX = 0;
  let scale = 1;
  let groundY = 0;
  let people = [];
  let pointer = null;
  let sparkles = [];
  let skyApproach = null;
  let visits = []; // customers of the player's own shops, one for each automatic sale

  const S = () => app.state;

  function layout() {
    // Fit the street to both height and width so phones in portrait still see a few shops.
    scale = Math.max(0.55, Math.min(1.25, app.h / 600, app.w / 520));
    const portrait = app.h > app.w * 1.2;
    groundY = app.h - Math.max(96, app.h * (portrait ? 0.24 : 0.17));
  }

  const toWorldX = (sx) => (sx - app.w / 2) / scale + camX;

  function makeSparkles() {
    sparkles = townSparkles(S());
  }

  function walkTo(x, then = null) {
    player.target = clampTownX(x);
    player.then = then;
  }

  const houseScale = 0.76;
  const houseY = () => -Math.max(135, (groundY - 104) / scale - 92 * houseScale);

  function climbToSky(ladder = SKY_LADDERS[1]) {
    app.go('sky', { from: 'town', ladder });
  }

  function callSkyHouse() {
    const s = S();
    player.velocity = 0;
    player.target = null;
    player.then = null;
    if (app.settings.reduced || Math.abs(s.sky.x - player.x) < 2 && !skyApproach) {
      s.sky.x = Math.round(player.x);
      climbToSky();
      return;
    }
    skyApproach = {
      from: skyApproach?.x ?? s.sky.x,
      to: Math.round(player.x),
      x: skyApproach?.x ?? s.sky.x,
      time: 0,
      climb: true,
    };
  }

  function updateSkyHouse(dt) {
    if (!skyApproach) return false;
    const a = skyApproach;
    a.time = Math.min(1, a.time + dt / 1.15);
    const k = a.time * a.time * (3 - 2 * a.time);
    a.x = a.from + (a.to - a.from) * k;
    if (a.time < 1) return a.climb;
    skyApproach = null;
    if (a.climb) {
      S().sky.x = a.to;
      climbToSky();
    }
    return a.climb;
  }

  const canEnter = (p) => ['shop', 'hatch', 'lot'].includes(p?.kind);
  const ownShopAt = (p) => S().ownShops.find((shop) => shop.lot === p.lot.id);

  function enterPlace(p) {
    if (p.kind === 'lot') {
      const shop = ownShopAt(p);
      sfx('door');
      if (shop) openOwnShopPanel(app, shop);
      else openLot(app, p.lot);
      return;
    }
    if (p.kind === 'hatch') {
      S().player.where = 'base';
      app.save(true);
      app.go('base', { from: 'town' });
      return;
    }
    if (p.kind === 'shop') {
      if (!shopOpen(S(), p.shop.id)) {
        toast(`🔒 きちレベル${p.shop.lv}で ひらくよ`);
        return;
      }
      sfx('door');
      openShop(app, p.shop, ride);
    }
  }

  function tap(sx, sy) {
    const s = S();
    const wx = toWorldX(sx);
    const wy = (sy - groundY) / scale;
    if (s.sky.arrived && !skyApproach) {
      const offset = wx - s.sky.x;
      const ladder = SKY_HOUSE_LADDERS.findIndex((x) => Math.abs(x * houseScale - offset) < 11);
      const roof = wy >= houseY() - 95 * houseScale && wy <= houseY() + 23 * houseScale && Math.abs(offset) < 102 * houseScale;
      if (roof || ladder >= 0 && wy > houseY() && wy <= 5) {
        const index = ladder >= 0 ? ladder : 1;
        walkTo(s.sky.x + SKY_HOUSE_LADDERS[index] * houseScale, () => climbToSky(SKY_LADDERS[index]));
        return;
      }
    }
    if (skyApproach?.climb) return;
    // People
    for (const n of people) {
      if (Math.abs(n.x - wx) < 34 && wy > -110 && wy < 10) {
        walkTo(n.x - 50 * Math.sign(n.x - player.x || 1), () => {
          player.facing = Math.sign(n.x - player.x) || 1;
          n.wait = 6;
          openTalk(app, n.res, () => makeSparkles());
        });
        return;
      }
    }
    // Sparkles in the park or a lost item
    for (const sp of sparkles) {
      if (Math.abs(sp.x - wx) < 40 && wy > -60 && wy < 20) {
        walkTo(sp.x, () => pickSparkle(sp));
        return;
      }
    }
    const p = placeAt(wx);
    if (canEnter(p) && wy < -20) {
      walkTo(doorX(p), () => enterPlace(p));
      return;
    }
    if (s.garage.riding && Math.abs(wx - player.x) < 70 && wy > -68 && wy < 25) {
      horn();
      return;
    }
    walkTo(wx);
  }

  function pickSparkle(sp) {
    const s = S();
    s.daily.park.push(sp.id);
    sparkles = sparkles.filter((o) => o !== sp);
    sfx('find');
    if (sp.kind === 'map') {
      s.inv.map.done = true;
      s.inv.furniture.old_chest = (s.inv.furniture.old_chest || 0) + 1;
      addToCollection(s, 'furniture', 'old_chest');
      const m = earn(s, 2000);
      toast(`🗺 ちずの ×じるしに たからばこ！ むかしの たからばこと ${m}えん！`, 'good');
    } else if (sp.kind === 'lost') {
      toast('✨ おとしものを みつけた！ もちぬしに とどけよう', 'good');
      s.daily.lostFound = [...(s.daily.lostFound || []), sp.owner];
    } else {
      const rng = rngFor(s.seed, s.day, sp.x | 0);
      const r = rng();
      if (r < 0.4) {
        s.inv.seeds += 2;
        toast('🌱 はなの たねを 2こ みつけた！');
      } else if (r < 0.75) {
        toast(`🪙 ${earn(s, 120)}えん みつけた！`);
      } else {
        const t = ['rose_quartz', 'old_coin', 'glow_moss'][Math.floor(rng() * 3)];
        s.inv.treasures[t] = (s.inv.treasures[t] || 0) + 1;
        addToCollection(s, 'treasures', t);
        toast(`💎 ${TREASURES[t].name}を みつけた！`);
      }
    }
    app.after();
  }

  function horn() {
    sfx('horn');
    toast('プップー♪');
    for (const n of people) {
      if (Math.abs(n.x - player.x) < 320) n.cheer = 1.6;
    }
  }

  function ride(id) {
    const garage = S().garage;
    garage.riding = Boolean(id);
    if (id) garage.current = id;
    player.velocity = 0;
    player.target = null;
    player.then = null;
    buildBar();
    app.after();
    if (id) toast('🚗 くるまを タップで プップー♪');
  }

  function buildBar() {
    const s = S();
    const { cars, current, riding } = s.garage;
    carCount = cars.length;
    const bar = $('#bar');
    bar.replaceChildren(
      barButton('underground', 'きちへ', () => walkTo(doorX(PLACES[0]), () => enterPlace(PLACES[0])), 'main', 'home'),
      ...(s.sky.arrived ? [barButton('sky', 'そらへ', callSkyHouse, '', 'sky')] : []),
      carCount
        ? barButton(riding ? 'walk' : 'car', riding ? 'おりる' : 'のる', () => ride(riding ? null : current), '', 'car')
        : barButton('car', 'くるまや', () => travel(PLACES.find((p) => p.shop?.id === 'kuruma')), '', 'car'),
      ...(carCount > 1 ? [barButton('swap', 'のりかえ', () => openPanel('のりかえ', (body) => {
        body.append(carList(app, ride, true));
      }, { icon: 'car' }), '', 'switch-car')] : []),
      barButton('map', 'ちず', () => openMap(), '', 'map'),
      barButton('bag', 'もちもの', () => openBag(app), '', 'bag'),
    );
  }

  function drive(s, dir, dt) {
    const before = player.x;
    const car = carById(s.garage.current);
    Object.assign(player, driveStep(player, dir, car.speed, dt));
    camX += player.x - before;
    const distance = Math.abs(player.x - before);
    if (distance) {
      player.facing = Math.sign(player.x - before);
      const previous = s.stats.driveDistance;
      s.stats.driveDistance += distance;
      if (previous < DRIVE_GOAL && s.stats.driveDistance >= DRIVE_GOAL) app.after();
      for (const n of people) {
        if (Math.abs(n.x - player.x) < 195) n.cheer = 0.9;
      }
    }
  }

  return {
    showSale(sale) {
      const side = sale.count % 2 ? 1 : -1;
      visits.push({ ...sale, side, age: 0, look: randomLook(rngFor(sale.shopId, app.t * 1000)) });
    },
    showLot: (id) => travel(PLACES.find((p) => p.lot?.id === id), false),
    enter(params = {}) {
      layout();
      const s = S();
      s.player.where = 'town';
      player.x = params.from === 'sky' ? clampTownX(s.sky.x)
        : params.from === 'base' ? PLACES[0].x + PLACES[0].w / 2 + 40 : s.player.townX || 260;
      player.target = null;
      player.then = null;
      camX = player.x;
      const newArrival = noticeSky(app);
      if (newArrival) s.sky.x = Math.round(player.x);
      skyApproach = null;
      if (app.skyArrival === s) {
        app.skyArrival = null;
        if (!app.settings.reduced) {
          const from = camX + app.w / (2 * scale) + 115;
          skyApproach = { from, to: s.sky.x, x: from, time: 0, climb: false };
        }
      }
      people = townPeople(s);
      visits = [];
      makeSparkles();
      player.velocity = 0;
      buildBar();
      app.after();
    },
    exit() {
      S().player.townX = Math.round(player.x);
    },
    resize: layout,
    update(dt) {
      const s = S();
      if (updateSkyHouse(dt)) return;
      const left = app.keys.has('arrowleft') || app.keys.has('a');
      const right = app.keys.has('arrowright') || app.keys.has('d');
      if (carCount !== s.garage.cars.length) buildBar();
      const dir = panelOpen() ? 0 : right ? 1 : left ? -1 : 0;
      if (dir) {
        player.target = null;
        player.then = null;
      }
      if (s.garage.riding) {
        drive(s, dir, dt);
      } else {
        const delta = dir ? dir * dt * WALK_SPEED : (player.target ?? player.x) - player.x;
        player.action = delta ? 'walk' : 'idle';
        if (delta) {
          player.facing = Math.sign(delta);
          player.phase += dt * 12;
          player.x = !dir && Math.abs(delta) <= dt * WALK_SPEED
            ? player.target : clampTownX(player.x + player.facing * dt * WALK_SPEED);
        }
      }
      if (player.target === player.x) {
        const fn = player.then;
        player.target = null;
        player.then = null;
        player.action = 'idle';
        fn?.();
      }
      for (const n of people) n.cheer = Math.max(0, (n.cheer || 0) - dt);
      stepTownPeople(people, dt);
      for (const visit of visits) visit.age += dt;
      visits = visits.filter((visit) => visit.age < VISIT_TIME);
      const k = app.settings.reduced ? 1 : Math.min(1, dt * 4);
      if (s.garage.riding) {
        const lead = Math.min(130, app.w / scale * 0.18);
        const aim = player.x + lead * player.velocity / 1200;
        camX += (aim - camX) * (app.settings.reduced ? 1 : 1 - Math.exp(-dt * 15));
        camX = Math.max(player.x - lead, Math.min(player.x + lead, camX));
      } else camX += (player.x - camX) * k;
      camX = Math.max(app.w / 2 / scale, Math.min(TOWN_W - app.w / 2 / scale, camX));
      s.player.townX = Math.round(player.x);
    },
    draw(ctx) {
      const s = S();
      const t = app.t;
      const view = { camX, scale, groundY, width: app.w, height: app.h };
      drawTown(ctx, s, view, {
        t, reduced: app.settings.reduced, people, sparkles, visits,
        behindPeople: (ctx) => {
          if (s.sky.arrived) drawSkyHouse(ctx, skyApproach?.x ?? s.sky.x, houseY(), houseScale, {
            groundY: 0, night: isNight(s), t, reduced: app.settings.reduced,
          });
        },
        foreground: (ctx) => {
          const pet = s.pets.find((p) => p.follow && !p.egg);
          if (s.garage.riding) {
            const car = s.garage.cars.find((c) => c.id === s.garage.current);
            drawCar(ctx, player.x, 22, car, {
              t, facing: player.facing, angle: s.stats.driveDistance / 15, velocity: player.velocity,
              look: s.player.look, pet: pet?.kind, reduced: app.settings.reduced, night: isNight(s),
            });
            return;
          }
          drawPerson(ctx, player.x, 0, 1.05, s.player.look, { t, facing: player.facing, action: player.action, phase: player.phase, blink: t % 3.1 < 0.12, reduced: app.settings.reduced });
          if (pet) drawPet(ctx, player.x - player.facing * 56, 0, 1.1, pet.kind, { t, reduced: app.settings.reduced, facing: player.facing, action: player.action === 'walk' ? 'walk' : 'idle' });
        },
      });
    },
    pointerDown(p) {
      pointer = { x: p.x, y: p.y, cam: camX, moved: false };
    },
    pointerMove(p) {
      if (!pointer) return;
      if (Math.abs(p.x - pointer.x) > 10) pointer.moved = true;
      if (pointer.moved) {
        camX = pointer.cam - (p.x - pointer.x) / scale;
        player.target = null;
      }
    },
    pointerUp(p) {
      if (pointer && !pointer.moved) tap(p.x, p.y);
      if (pointer?.moved) {
        // After a swipe, walk toward the new view centre.
        walkTo(camX);
      }
      pointer = null;
    },
    key(e) {
      const k = e.key.toLowerCase();
      if (k === 'h' && !e.repeat && S().garage.riding) horn();
      if (k === ' ' || k === 'enter' || k === 'arrowup' || k === 'w') {
        const p = placeAt(player.x);
        const n = people.find((o) => Math.abs(o.x - player.x) < 60);
        if (n) openTalk(app, n.res, () => makeSparkles());
        else if (canEnter(p)) enterPlace(p);
        const sp = sparkles.find((o) => Math.abs(o.x - player.x) < 50);
        if (sp) pickSparkle(sp);
      }
    },
    debug: { player, get people() { return people; }, walkTo, enterPlace, places: PLACES, get sparkles() { return sparkles; }, pickSparkle },
  };

  // Quick travel: hop next to the chosen place, then walk the last few steps.
  function travel(p, enter = true) {
    player.velocity = 0;
    player.x = clampTownX(doorX(p) - 120);
    camX = player.x;
    walkTo(doorX(p), () => {
      if (enter && p.kind !== 'park') enterPlace(p);
    });
  }

  function openMap() {
    const s = S();
    const go = (action) => () => {
      closePanel();
      action();
    };
    openPanel('まちの ちず', (body) => {
      const tiles = el('div', { class: 'tiles' });
      if (s.sky.arrived) tiles.append(tile('sky', 'そらの きち', go(callSkyHouse)));
      for (const p of PLACES) {
        if (p.kind === 'end') continue;
        if (p.kind === 'lot') {
          const shop = ownShopAt(p);
          tiles.append(tile('new', shop ? shop.name : 'あきち', go(() => travel(p)), {
            pic: shop ? artThumb(shop.art, 'shop', 56, 46) : null,
            badge: shop?.applicant ? 'request' : null, cls: shop ? 'own' : 'lot', aria: `${p.lot.name}：${shop ? shop.name : 'あきち'}`,
            attrs: { 'data-lot': p.lot.id },
          }));
          continue;
        }
        if (p.kind !== 'shop') {
          tiles.append(p.kind === 'park' ? tile('park', 'こうえん', go(() => travel(p))) : tile('underground', 'ひみつきち', go(() => travel(p))));
          continue;
        }
        const { id, name } = p.shop;
        const open = shopOpen(s, id);
        const job = JOBS[id] && open;
        tiles.append(tile(`shop:${id}`, name, go(() => travel(p)), {
          badge: open ? job && 'work' : 'lock', cls: open ? '' : 'locked', aria: job ? `${name}（おしごと）` : name,
        }));
      }
      body.append(tiles, el('p', { class: 'note center' }, '💼 は おしごとが できる おみせ'));
    }, { icon: 'map' });
  }
}
