// The town above: a sunny street of shops, a park, friends walking around, and the hatch home.
import { TREASURES, JOBS } from '../data/world.js';
import { isNight, shopOpen, earn } from '../sim/progress.js';
import { addToCollection } from '../sim/state.js';
import { rngFor } from '../sim/rng.js';
import { drawPerson, drawPet } from '../render/character.js';
import { drawSkyHouse, SKY_HOUSE_LADDERS } from '../render/sky-house.js';
import { SKY_LADDERS } from '../sim/sky.js';
import { noticeSky } from './activities.js';
import { drawTownSky, drawTownFar, drawTownGround } from '../render/town-view.js';
import { PLACES, TOWN_W, clampTownX, placeAt, doorX, townPeople, townSparkles, stepTownPeople } from '../sim/town.js';
import { sfx } from '../audio.js';
import { $, el, toast, panelOpen, openPanel, closePanel, button } from '../ui.js';
import { openShop, openTalk } from '../panels/shop.js';

export { PLACES, TOWN_W } from '../sim/town.js';

export function townScene(app) {
  const player = { x: 260, facing: 1, action: 'idle', phase: 0, target: null, then: null };
  let camX = 0;
  let scale = 1;
  let groundY = 0;
  let people = [];
  let pointer = null;
  let sparkles = [];
  let skyApproach = null;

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
    player.target = Math.max(80, Math.min(TOWN_W - 80, x));
    player.then = then;
  }

  const houseScale = 0.76;
  const houseY = () => -Math.max(135, (groundY - 104) / scale - 92 * houseScale);

  function climbToSky(ladder = SKY_LADDERS[1]) {
    app.go('sky', { from: 'town', ladder });
  }

  function callSkyHouse() {
    const s = S();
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

  function enterPlace(p) {
    if (p.kind === 'hatch') {
      S().player.where = 'base';
      app.save(true);
      app.go('base', { from: 'town' });
      return;
    }
    if (p.kind === 'shop') {
      if (!shopOpen(S(), p.shop.id)) {
        toast(`「${p.shop.name}」は きちレベル${p.shop.lv}で ひらくよ…なにか ふしぎな けはい`);
        return;
      }
      sfx('door');
      openShop(app, p.shop);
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
    if (p && (p.kind === 'shop' || p.kind === 'hatch') && wy < -20) {
      walkTo(doorX(p), () => enterPlace(p));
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

  return {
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
      makeSparkles();
      const bar = $('#bar');
      const b = (ico, label, fn, cls = '', action = label) => el('button', { type: 'button', class: cls, onclick: fn, 'data-action': action }, el('span', { class: 'ico' }, ico), label);
      bar.replaceChildren(
        b('🏠', 'きちへ', () => walkTo(doorX(PLACES[0]), () => enterPlace(PLACES[0])), 'main', 'home'),
        ...(s.sky.arrived ? [b('☁', 'そらへ', callSkyHouse, '', 'sky')] : []),
        b('🗺', 'まちの ちず', () => openMap(), '', 'map'),
        b('🎒', 'もちもの', () => import('../panels/menu.js').then((m) => m.openBag(app)), '', 'bag'),
      );
      $('#where').textContent = s.mode === 'creator' ? '🏙 まち（じゆうモード）' : '🏙 まち';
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
      if ((left || right) && !panelOpen()) {
        player.target = null;
        player.then = null;
        const dir = right ? 1 : -1;
        player.x = Math.max(80, Math.min(TOWN_W - 80, player.x + dir * dt * 320));
        player.facing = dir;
        player.action = 'walk';
        player.phase += dt * 12;
      } else if (player.target !== null) {
        const d = player.target - player.x;
        if (Math.abs(d) < 4) {
          player.target = null;
          player.action = 'idle';
          const fn = player.then;
          player.then = null;
          fn?.();
        } else {
          player.facing = Math.sign(d);
          player.x += Math.sign(d) * Math.min(Math.abs(d), dt * 300);
          player.action = 'walk';
          player.phase += dt * 12;
        }
      } else player.action = 'idle';
      stepTownPeople(people, dt);
      const k = app.settings.reduced ? 1 : Math.min(1, dt * 4);
      camX += (player.x - camX) * k;
      camX = Math.max(app.w / 2 / scale, Math.min(TOWN_W - app.w / 2 / scale, camX));
      const near = placeAt(player.x);
      if (near?.kind === 'shop') $('#where').textContent = `${near.shop.icon} ${near.shop.name}の まえ`;
      else if (near?.kind === 'park') $('#where').textContent = '🌳 こうえん';
      else if (near?.kind === 'hatch') $('#where').textContent = '🏠 ひみつきちの いりぐち';
      s.player.townX = Math.round(player.x);
    },
    draw(ctx) {
      const s = S();
      const t = app.t;
      const view = { camX, scale, groundY, width: app.w, height: app.h };
      drawTownSky(ctx, s, view);
      drawTownFar(ctx, s, view);
      drawTownGround(ctx, s, view, {
        t, reduced: app.settings.reduced, people, sparkles,
        behindPeople: (ctx) => {
          if (s.sky.arrived) drawSkyHouse(ctx, skyApproach?.x ?? s.sky.x, houseY(), houseScale, {
            groundY: 0, night: isNight(s), t, reduced: app.settings.reduced,
          });
        },
        foreground: (ctx) => {
          drawPerson(ctx, player.x, 0, 1.05, s.player.look, { t, facing: player.facing, action: player.action, phase: player.phase, blink: t % 3.1 < 0.12, reduced: app.settings.reduced });
          // A following pet trots behind.
          const pet = s.pets.find((p) => p.follow && !p.egg);
          if (pet) drawPet(ctx, player.x - player.facing * 56, 0, 1.1, pet.kind, { t, facing: player.facing, action: player.action === 'walk' ? 'walk' : 'idle' });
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
      if (k === ' ' || k === 'enter' || k === 'arrowup' || k === 'w') {
        const p = placeAt(player.x);
        const n = people.find((o) => Math.abs(o.x - player.x) < 60);
        if (n) openTalk(app, n.res, () => makeSparkles());
        else if (p && (p.kind === 'shop' || p.kind === 'hatch')) enterPlace(p);
        const sp = sparkles.find((o) => Math.abs(o.x - player.x) < 50);
        if (sp) pickSparkle(sp);
      }
    },
    debug: { player, get people() { return people; }, walkTo, enterPlace, places: PLACES, get sparkles() { return sparkles; }, pickSparkle },
  };

  // Quick travel: hop next to the chosen place, then walk the last few steps.
  function openMap() {
    openPanel('まちの ちず', (body) => {
      body.append(el('p', {}, 'いきたい ところを えらぶと すぐ いけるよ。'));
      const grid = el('div', { class: 'grid' });
      if (S().sky.arrived) {
        grid.append(button('☁ そらの ひみつきち', () => {
          closePanel();
          callSkyHouse();
        }, 'btn'));
      }
      for (const p of PLACES) {
        if (p.kind === 'end') continue;
        const label = p.kind === 'shop' ? `${p.shop.icon} ${p.shop.name}` : p.kind === 'park' ? '🌳 こうえん' : '🏠 ひみつきち';
        const job = p.kind === 'shop' && JOBS[p.shop.id] ? '（おしごと）' : '';
        grid.append(button(`${label}${job}`, () => {
          closePanel();
          player.x = Math.max(80, doorX(p) - 120);
          camX = player.x;
          walkTo(doorX(p), () => (p.kind === 'park' ? null : enterPlace(p)));
        }, 'btn'));
      }
      body.append(grid);
    });
  }
}
