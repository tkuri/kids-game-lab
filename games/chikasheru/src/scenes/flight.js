
import { FURNITURE } from '../data/catalog.js';
import { ISLANDS, visitIsland, collectPuffs, FLIGHT_HEIGHT, FLIGHT_SPEED, skyPuffs, stepFlight, townNews } from '../sim/flight.js';
import { isNight, shopOpen } from '../sim/progress.js';
import { TOWN_W, clampTownX, placeAt, stepTownPeople, townPeople, townSparkles } from '../sim/town.js';
import { drawAltitude, drawIslands, drawUpperSky } from '../render/flight-view.js';
import { drawSkyHouse } from '../render/sky-house.js';
import { drawTownFar, drawTownGround, drawTownSky } from '../render/town-view.js';
import { circ, ell, glow, star, sparkle, text } from '../render/paint.js';
import { sfx } from '../audio.js';
import { $, button, closePanel, el, openPanel, panelOpen, toast } from '../ui.js';

const MIN_FLIGHT = 65;
const LAND_TIME = 0.65;
const limit = (n, min, max) => Math.max(min, Math.min(max, n));

function pilotSpot(s) {
  const helm = s.sky.base.items.find((it) => it.id === 'helm');
  return helm ? { f: helm.f, x: helm.x + FURNITURE.helm.w / 2 } : { f: 3, x: 26.5 };
}

export function flightScene(app) {
  let craft;
  let people;
  let sparkles;
  let puffs;
  let pointer;
  let bubble;
  let bubbleUntil;
  let counter;
  let landing;
  let leaving;
  let launch;
  let measured;
  let saveAt;
  let effects;
  let airTop;
  let barHeight;

  const S = () => app.state;

  function resize() {
    airTop = $('#where').getBoundingClientRect().bottom + 9;
    barHeight = $('#bar').offsetHeight;
  }

  function layout() {
    const { w: width, h: height } = app;
    const scale = limit((height - 100) / 1100, 0.24, 0.49);
    const street = height - Math.max(barHeight + 38, height * 0.19);
    const edge = width * 0.28 / scale;
    const camX = limit(craft.x, edge, TOWN_W - edge);
    const townTop = street - 270 * scale;
    const houseScale = Math.min(1.34, width / 270, Math.max(0.3, (townTop - airTop) / 172));
    const high = airTop + 101 * houseScale;
    const low = Math.max(high, townTop - 48 * houseScale);
    // Follow vertically once the house reaches the middle of the flight area.
    const vertical = Math.max(scale, (height - barHeight) / FLIGHT_HEIGHT);
    const shift = Math.max(0, craft.y * vertical - (low - high) / 2);
    return { width, height, groundY: street + shift, scale, camX, houseScale, low: low + shift, vertical };
  }

  const screenX = (x, v) => v.width / 2 + (x - v.camX) * v.scale;
  const screenY = (y, v) => v.low - y * v.vertical;

  function updateCounter() {
    counter.textContent = '☁ かけら ' + S().sky.puffs + 'こ ／ きょう あと ' + puffs.length + 'こ';
  }

  function groundInfo(p, v) {
    const inRange = (x, y, radius) => Math.hypot(screenX(x, v) - p.x, v.groundY + y * v.scale - p.y) <= radius;
    const sp = sparkles.find((item) => inRange(item.x, -18, 19));
    if (sp) return sp.kind === 'map' ? '🗺 ちずの ×じるしだ！' : '✨ なにか ひかってるよ！';
    const n = people.find((person) => inRange(person.x, -66, 23) || inRange(person.x, -105, 18));
    if (n) {
      const req = townNews(S(), [n], []).find((row) => row.kind === 'request');
      return req ? req.icon + ' ' + req.text : n.res.name + '：こんにちは！';
    }
    if (p.y < v.groundY - 270 * v.scale || p.y > v.groundY + 10) return null;
    const place = placeAt((p.x - v.width / 2) / v.scale + v.camX);
    if (place?.kind !== 'shop') return null;
    const ready = townNews(S(), [], []).find((row) => row.kind === 'shop' && placeAt(row.x) === place);
    if (ready) return ready.icon + ' ' + ready.text;
    return place.shop.icon + ' ' + place.shop.name + (shopOpen(S(), place.shop.id) ? '' : '：まだ しまってるよ');
  }

  function say(message, p) {
    bubble.textContent = message;
    bubble.hidden = false;
    const half = bubble.offsetWidth / 2;
    bubble.style.left = limit(p.x, half + 6, app.w - half - 6) + 'px';
    bubble.style.top = Math.max(98 + bubble.offsetHeight, p.y - 20) + 'px';
    bubbleUntil = app.t + 4;
  }

  function returnInside() {
    if (landing || leaving) return;
    leaving = true;
    app.go('sky', { from: 'flight', landing: pilotSpot(S()) });
  }

  function land() {
    if (landing || leaving) return;
    pointer = null;
    Object.assign(craft, { target: null, vx: 0, vy: 0 });
    bubble.hidden = true;
    landing = { elapsed: 0 };
    sfx('door');
  }

  function openNews() {
    if (landing || leaving) return;
    pointer = null;
    bubble.hidden = true;
    openPanel('まちの ようす', (body) => {
      body.append(el('p', {}, 'みたい ところを えらぶと、うえまで とんでいくよ。'));
      body.append(el('h3', {}, 'そらの しま'));
      let list = el('ul', { class: 'flight-news' });
      let inIslands = true;
      for (const row of townNews(S(), people, sparkles)) {
        if (inIslands && row.kind !== 'island') {
          body.append(list, el('h3', {}, 'まち'));
          list = el('ul', { class: 'flight-news' });
          inIslands = false;
        }
        list.append(el('li', {}, button(row.icon + ' ' + row.text, () => {
          craft.target = { x: row.x, y: row.y ?? 30 };
          closePanel();
          $('#bar [data-action="news"]').focus();
        })));
      }
      body.append(list);
    }, { onClose: () => $('#bar [data-action="news"]')?.focus() });
  }

  function readInput(dt, v) {
    const keys = app.keys;
    const held = (a, b) => Number(keys.has(a) || keys.has(b));
    const x = held('arrowright', 'd') - held('arrowleft', 'a');
    const y = held('arrowup', 'w') - held('arrowdown', 's');
    if (x || y) return { x, y };
    if (!pointer) return { x: 0, y: 0 };
    pointer.time += dt;
    if (pointer.time < 0.18 && !pointer.dragged) return { x: 0, y: 0 };
    craft.target = null;
    return {
      x: limit((pointer.x - screenX(craft.x, v)) / 90, -1, 1),
      y: limit((screenY(craft.y, v) - pointer.y) / 45, -1, 1),
    };
  }

  return {
    enter() {
      const s = S();
      s.player.where = 'sky';
      s.sky.arrived = true;
      const spot = pilotSpot(s);
      s.sky.f = spot.f;
      s.sky.playerX = spot.x;
      s.daily.puffOrigin ??= s.sky.x;
      craft = { x: clampTownX(s.sky.x), y: s.sky.y, vx: 0, vy: 0, target: null };
      launch = { x: craft.x, y: craft.y };
      people = townPeople(s);
      sparkles = townSparkles(s);
      puffs = skyPuffs(s);
      pointer = null;
      landing = null;
      leaving = false;
      measured = false;
      effects = [];
      saveAt = app.t + 1.2;
      const bar = $('#bar');
      const control = (action, icon, label, fn, cls = '') =>
        button([el('span', { class: 'ico', 'aria-hidden': 'true' }, icon), label], fn, cls, { 'data-action': action });
      bar.replaceChildren(
        control('land', '🪜', 'ここに おりる', land, 'main'),
        control('news', '👀', 'まちの ようす', openNews),
        control('inside', '🏠', 'へやに もどる', returnInside),
      );
      counter = $('#where');
      updateCounter();
      resize();
      bubbleUntil = 0;
      bubble = el('div', { class: 'flight-bubble', role: 'status', hidden: true });
      bar.before(bubble);
      if (!s.sky.flightHint) {
        s.sky.flightHint = true;
        toast('🧭 やじるしキーか、いきたい ほうを おして とぼう！', 'pink');
      }
      app.save();
    },

    exit() {
      bubble.remove();
      app.save(true);
    },

    resize,

    update(dt) {
      const s = S();
      if (!s || leaving) return;
      if (app.t > bubbleUntil) bubble.hidden = true;
      if (panelOpen()) {
        pointer = null;
        return;
      }
      stepTownPeople(people, dt);
      if (landing) {
        landing.elapsed += dt;
        if (app.settings.reduced || landing.elapsed >= LAND_TIME) {
          leaving = true;
          app.go('town', { from: 'sky' });
        }
        return;
      }
      const old = craft;
      craft = stepFlight(craft, readInput(dt, layout()), dt);
      s.sky.x = craft.x;
      s.sky.y = craft.y;
      const moved = old.x !== craft.x || old.y !== craft.y;
      if (!measured && Math.hypot(craft.x - launch.x, craft.y - launch.y) >= MIN_FLIGHT) {
        measured = true;
        s.stats.flights++;
        app.after();
      }
      const found = moved ? collectPuffs(s, craft.x, craft.y) : [];
      if (found.length) {
        effects.push(...found.map((p) => ({ ...p, time: app.t })));
        puffs = skyPuffs(s);
        updateCounter();
        sfx('find');
        if (!s.sky.expandHint && s.sky.puffs >= 3) {
          s.sky.expandHint = true;
          toast('☁ へやで くもを ひろげられるよ', 'good');
        }
        app.save();
      }
      const gift = visitIsland(s, craft.x, craft.y);
      if (gift) {
        const { island, first } = gift;
        const prize = island.coins ? island.coins + 'えん' : 'かけら ' + island.puffs + 'こ';
        toast(island.name + (first ? ' はっけん！' : ' から ') + ' 🎁 ' + prize, 'good');
        updateCounter();
        sfx('find');
        app.save();
      }
      if (moved && app.t >= saveAt) {
        saveAt = app.t + 1.2;
        app.save();
      }
      effects = effects.filter((fx) => app.t - fx.time < 0.95);
    },

    draw(ctx) {
      const s = S();
      if (!s) return;
      const t = app.t;
      const reduced = app.settings.reduced;
      const night = isNight(s);
      const v = layout();
      drawTownSky(ctx, s, v);
      drawUpperSky(ctx, v, craft.y, night);
      for (let i = 0; i < 10; i++) {
        const span = v.width + 160;
        const shift = i * 287 - v.camX * (0.06 + (i % 3) * 0.06) + (reduced ? 0 : t * (i % 2 ? 5 : 2));
        const cx = ((shift % span) + span) % span - 80;
        const cy = 45 + (i * 97) % Math.max(1, v.height - 120);
        const r = 13 + (i % 4) * 5;
        const color = night ? 'rgba(189,196,255,.19)' : 'rgba(255,255,255,.54)';
        ell(ctx, cx, cy + 7, r * 2.1, r * 0.56, color, null);
        circ(ctx, cx - r * 0.8, cy, r * 0.65, color, null);
        circ(ctx, cx + r * 0.38, cy - 4, r * 0.79, color, null);
      }
      if (v.groundY < v.height + 400 * v.scale) {
        drawTownFar(ctx, s, v);
        drawTownGround(ctx, s, v, { t, reduced, people, sparkles });
      }
      drawIslands(ctx, ISLANDS, craft, v, screenX, screenY);
      const puffScale = limit(v.houseScale, 0.72, 1.15);
      for (const p of puffs) {
        const x = screenX(p.x, v);
        if (x < -35 || x > v.width + 35) continue;
        const y = screenY(p.y, v);
        const rainbow = p.amount === 3;
        const shine = reduced ? 1 : 0.9 + 0.1 * Math.sin(t * 4 + p.x);
        glow(ctx, x, y, 31 * puffScale, rainbow ? '#ffd88c' : '#edfcff', 0.86);
        ell(ctx, x, y + 4, 15 * puffScale, 7 * puffScale, rainbow ? '#d99be8' : '#9cd5ee', null);
        for (const [dx, dy, r, color] of [[-9, 0, 7, '#ffa3ca'], [0, -4, 9, '#fff2a2'], [9, 0, 7, '#b3f4dc']]) {
          circ(ctx, x + dx * puffScale, y + dy * puffScale, r * puffScale, rainbow ? color : '#fff', null);
        }
        if (p.amount === 2) star(ctx, x, y, 7 * puffScale, '#ffe46a', '#b98b42');
        sparkle(ctx, x + 15 * puffScale, y - 11 * puffScale, 5 * shine, '#fff');
      }
      const houseX = screenX(craft.x, v);
      const houseY = screenY(craft.y, v);
      const reach = (v.groundY - houseY) / v.houseScale;
      const lowering = landing ? Math.min(1, landing.elapsed / LAND_TIME) : 0;
      drawSkyHouse(ctx, houseX, houseY, v.houseScale, {
        ladderLength: 39 + (reach - 39) * lowering, look: s.player.look,
        angle: craft.vx / FLIGHT_SPEED * 0.095, night, t, reduced,
      });
      drawAltitude(ctx, craft.y, airTop, v.height - barHeight);
      for (const fx of effects) {
        const age = t - fx.time;
        const x = screenX(fx.x, v);
        const y = screenY(fx.y, v) - 14 - (reduced ? 0 : age * 28);
        ctx.globalAlpha = Math.min(1, 2 * (1 - age));
        sparkle(ctx, x - 15, y + 11, 8, '#fff6a7');
        text(ctx, '+' + fx.amount, x, y, { color: '#6e4787', stroke: '#fff', size: 22 });
        ctx.globalAlpha = 1;
      }
    },

    pointerDown(p) {
      if (leaving || landing || pointer) return;
      pointer = { ...p, originX: p.x, originY: p.y, time: 0, dragged: false };
    },

    pointerMove(p) {
      if (pointer?.id !== p.id) return;
      pointer.x = p.x;
      pointer.y = p.y;
      pointer.dragged ||= Math.hypot(p.x - pointer.originX, p.y - pointer.originY) > 8;
    },

    pointerUp(p) {
      if (pointer?.id !== p.id) return;
      if (!p.cancelled && !pointer.dragged && pointer.time < 0.18) {
        const message = groundInfo(p, layout());
        if (message) say(message, p);
      }
      pointer = null;
    },

    debug: { get craft() { return craft; }, get puffs() { return puffs; }, layout },
  };
}
