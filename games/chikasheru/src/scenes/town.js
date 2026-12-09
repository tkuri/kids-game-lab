// The town above: a sunny street of shops, a park, friends walking around, and the hatch home.
import { SHOPS, RESIDENTS, TREASURES, JOBS } from '../data/world.js';
import { FURNITURE } from '../data/catalog.js';
import { requestFor, isNight, shopOpen, earn } from '../sim/progress.js';
import { addToCollection } from '../sim/state.js';
import { rngFor } from '../sim/rng.js';
import { drawPerson, drawPet } from '../render/character.js';
import { drawItem } from '../render/furniture.js';
import { OUT, shade, box, circ, ell, line, poly, rr, paint, text, glow, sparkle } from '../render/paint.js';
import { sfx } from '../audio.js';
import { $, el, toast, panelOpen, openPanel, closePanel, button } from '../ui.js';
import { openShop, openTalk } from '../panels/shop.js';

const SHOP_W = 300;
const PARK_W = 560;
// Layout: hatch, 4 shops, the park, then the rest of the shops.
export const PLACES = (() => {
  const out = [{ kind: 'hatch', x: 60, w: 300 }];
  let x = 380;
  SHOPS.forEach((shop, i) => {
    if (i === 4) {
      out.push({ kind: 'park', x, w: PARK_W });
      x += PARK_W;
    }
    out.push({ kind: 'shop', shop, x, w: SHOP_W });
    x += SHOP_W;
  });
  out.push({ kind: 'end', x, w: 200 });
  return out;
})();
export const TOWN_W = PLACES.at(-1).x + 200;
const park = PLACES.find((p) => p.kind === 'park');

const doorX = (p) => p.x + p.w / 2;

export function townScene(app) {
  const player = { x: 260, facing: 1, action: 'idle', phase: 0, target: null, then: null };
  let camX = 0;
  let scale = 1;
  let groundY = 0;
  let people = [];
  let pointer = null;
  let sparkles = [];

  const S = () => app.state;

  function layout() {
    // Fit the street to both height and width so phones in portrait still see a few shops.
    scale = Math.max(0.55, Math.min(1.25, app.h / 600, app.w / 520));
    const portrait = app.h > app.w * 1.2;
    groundY = app.h - Math.max(96, app.h * (portrait ? 0.24 : 0.17));
  }

  const toWorldX = (sx) => (sx - app.w / 2) / scale + camX;

  function makeSparkles() {
    const s = S();
    const rng = rngFor(s.seed, s.day, 404);
    sparkles = [];
    for (let i = 0; i < 3; i++) {
      const id = `park${i}`;
      if (!s.daily.park.includes(id)) sparkles.push({ id, x: park.x + 60 + rng() * (park.w - 120), kind: 'park' });
    }
    if (s.inv.map && !s.inv.map.done) sparkles.push({ id: 'map', x: park.x + park.w - 90, kind: 'map' });
    for (const r of RESIDENTS) {
      const req = requestFor(s, r.id);
      if (req?.kind === 'lost' && !s.daily.park.includes(`lost:${r.id}`)) sparkles.push({ id: `lost:${r.id}`, x: req.x, kind: 'lost', owner: r.id });
    }
  }

  function spawnPeople() {
    const s = S();
    const rng = rngFor(s.seed, s.day, 99);
    people = RESIDENTS.map((r, i) => ({ res: r, x: 500 + i * 760 + rng() * 300, target: null, wait: rng() * 3, facing: 1, phase: 0, t: rng() * 10 }));
  }

  function walkTo(x, then = null) {
    player.target = Math.max(80, Math.min(TOWN_W - 80, x));
    player.then = then;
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

  function placeAt(x) {
    return PLACES.find((p) => x >= p.x && x < p.x + p.w);
  }

  function tap(sx, sy) {
    const s = S();
    const wx = toWorldX(sx);
    const wy = (sy - groundY) / scale;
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
    void s;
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

  // ---------- drawing ----------
  function drawSky(ctx) {
    const s = S();
    const night = isNight(s);
    const evening = s.hour >= 16 && s.hour < 18;
    const g = ctx.createLinearGradient(0, 0, 0, groundY);
    g.addColorStop(0, night ? '#2a3170' : evening ? '#ffb38a' : '#8fd2ff');
    g.addColorStop(1, night ? '#6a5aa8' : evening ? '#ffe0b0' : '#e3f6ff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, app.w, groundY + 4);
    if (night) {
      for (let i = 0; i < 40; i++) sparkle(ctx, (i * 137) % app.w, (i * 71) % (groundY * 0.6), 2 + (i % 3));
      circ(ctx, app.w - 90, 80, 30, '#fff3b0', null);
    } else {
      circ(ctx, app.w - 90, 80, 34, evening ? '#ff8a5a' : '#fff1a8', null);
      glow(ctx, app.w - 90, 80, 90, '#fff6c8', 0.5);
    }
  }

  function drawFar(ctx) {
    const s = S();
    const night = isNight(s);
    // Parallax hills and far houses.
    ctx.save();
    ctx.translate(-camX * scale * 0.3, 0);
    for (let i = -2; i < 40; i++) {
      const x = i * 220;
      ctx.fillStyle = night ? '#3f4a8a' : '#a8dd96';
      ctx.beginPath();
      ctx.arc(x, groundY - 120 * scale, 160 * scale, Math.PI, 0);
      ctx.fill();
    }
    for (let i = -2; i < 60; i++) {
      const x = i * 140;
      const h = (60 + ((i * 37) % 50)) * scale;
      box(ctx, x, groundY - 150 * scale - h, 90 * scale, h + 40, 8, night ? '#4b4785' : ['#f9d1df', '#d2e6f8', '#fbe6b8', '#ddd2f7'][((i % 4) + 4) % 4], null);
      ctx.fillStyle = night ? '#ffe38a' : '#ffffff';
      for (let k = 0; k < 2; k++) ctx.fillRect(x + 16 * scale + k * 36 * scale, groundY - 140 * scale - h + 10, 14 * scale, 14 * scale);
    }
    ctx.restore();
  }

  function drawShop(ctx, p, t) {
    const s = S();
    const shop = p.shop;
    const night = isNight(s);
    const x = p.x + 14;
    const w = p.w - 28;
    const hgt = 250;
    const locked = !shopOpen(s, shop.id);
    box(ctx, x, -hgt, w, hgt, 10, locked ? '#8a83a6' : shop.wall);
    // roof / cornice
    box(ctx, x - 8, -hgt - 16, w + 16, 22, 8, shade(shop.awning[0], -0.25));
    // windows upstairs
    for (let i = 0; i < 2; i++) {
      box(ctx, x + 30 + i * (w - 100), -hgt + 30, 40, 40, 6, night ? '#ffe9a0' : '#cfeaff');
      line(ctx, x + 50 + i * (w - 100), -hgt + 30, x + 50 + i * (w - 100), -hgt + 70, '#fff', 2);
      box(ctx, x + 26 + i * (w - 100), -hgt + 68, 48, 8, 3, shade(shop.wall, -0.15));
      for (let k = 0; k < 3; k++) circ(ctx, x + 34 + i * (w - 100) + k * 12, -hgt + 66, 5, ['#ff9cc0', '#ffe27a', '#ffffff'][k], OUT, 1);
    }
    // Sign with icon
    const signY = -hgt + 92;
    box(ctx, x + w / 2 - 90, signY, 180, 44, 18, '#fff8ec', shade(shop.awning[0], -0.35), 3);
    text(ctx, `${shop.icon} ${shop.name}`, x + w / 2, signY + 23, { size: shop.name.length > 6 ? 17 : 22, color: '#6b4a35' });
    // Striped awning
    const ay = -hgt + 146;
    ctx.save();
    rr(ctx, x - 4, ay, w + 8, 30, 8);
    ctx.clip();
    for (let i = 0; i < w + 8; i += 24) {
      ctx.fillStyle = (i / 24) % 2 ? shop.awning[1] : shop.awning[0];
      ctx.fillRect(x - 4 + i, ay, 24, 30);
    }
    ctx.restore();
    for (let i = 0; i < w + 8; i += 24) {
      ctx.beginPath();
      ctx.arc(x + 8 + i, ay + 30, 12, 0, Math.PI);
      ctx.fillStyle = (i / 24) % 2 ? shop.awning[1] : shop.awning[0];
      ctx.fill();
    }
    // Display window with goods drawn from the catalogue
    const winX = x + 16;
    const winY = ay + 46;
    box(ctx, winX, winY, w * 0.52, 74, 8, night ? '#fff2c0' : '#e8f6ff');
    const goods = Object.values(FURNITURE).filter((f) => f.shop === shop.id && f.layer === 'main').slice(0, 2);
    goods.forEach((def, i) => {
      ctx.save();
      const sc = Math.min(0.7, 62 / (def.h * 48), 70 / (def.w * 48));
      ctx.translate(winX + 12 + i * 76, winY + 70 - def.h * 48 * sc);
      ctx.scale(sc, sc);
      drawItem(ctx, def, def.colors[0], 0, 0, def.w * 48, def.h * 48, { t, reduced: app.settings.reduced });
      ctx.restore();
    });
    if (shop.id === 'toy') {
      ctx.save();
      ctx.translate(winX + 50, winY + 70);
      drawPerson(ctx, 0, 0, 0.6, { hat: 'robot' }, { t });
      ctx.restore();
    }
    // Door
    const dx = x + w * 0.62;
    box(ctx, dx, winY - 6, w * 0.3, 92, 10, shade(shop.awning[0], -0.3));
    box(ctx, dx + 8, winY + 4, w * 0.3 - 16, 40, 6, night ? '#ffe9a0' : '#cfeaff');
    circ(ctx, dx + w * 0.3 - 12, winY + 54, 4, '#ffd84a');
    if (locked) {
      text(ctx, '🔒 ？？？', x + w / 2, -40, { size: 20, color: '#fff', stroke: '#4b3b7c' });
    }
    // Flower pots beside the door
    for (const fx of [x + 6, x + w - 18]) {
      box(ctx, fx, -22, 18, 22, 4, '#c98d58');
      for (let k = 0; k < 3; k++) circ(ctx, fx + 4 + k * 5, -26 - (k % 2) * 5, 5, ['#ff9cc0', '#ffe27a', '#b9a3ef'][k], OUT, 1);
    }
    if (night && !locked) glow(ctx, dx + w * 0.15, winY + 20, 70, '#ffe9a0', 0.35);
  }

  function drawPark(ctx, p, t) {
    const cx = p.x + p.w / 2;
    // Trees
    for (const tx of [p.x + 50, p.x + p.w - 50]) {
      box(ctx, tx - 8, -150, 16, 150, 5, '#a0703f');
      circ(ctx, tx, -170, 50, '#79c96a');
      circ(ctx, tx - 34, -140, 34, '#8fd47a');
      circ(ctx, tx + 34, -146, 34, '#6fbf5e');
    }
    // Fountain
    ell(ctx, cx, -10, 120, 22, '#cfd8e6');
    ell(ctx, cx, -16, 100, 14, '#8fd8ff');
    box(ctx, cx - 14, -90, 28, 76, 8, '#e8eef4');
    ell(ctx, cx, -92, 44, 10, '#cfd8e6');
    if (!app.settings.reduced) {
      for (let i = 0; i < 6; i++) {
        const k = ((t * 0.8 + i / 6) % 1);
        circ(ctx, cx + Math.cos(i) * 40 * k, -110 - Math.sin(k * Math.PI) * 50 + k * 60, 4, 'rgba(180,230,255,.9)', null);
      }
    }
    // Benches and flowerbeds
    for (const bx of [p.x + 110, p.x + p.w - 190]) {
      box(ctx, bx, -40, 80, 10, 4, '#c98d58');
      box(ctx, bx, -64, 80, 10, 4, '#c98d58');
      line(ctx, bx + 8, -30, bx + 8, 0, '#6b4a35', 4);
      line(ctx, bx + 72, -30, bx + 72, 0, '#6b4a35', 4);
    }
    for (let i = 0; i < 10; i++) circ(ctx, p.x + 30 + i * (p.w - 60) / 9, -8, 7, ['#ff9cc0', '#ffe27a', '#b9a3ef', '#ffffff'][i % 4], OUT, 1);
    box(ctx, cx - 60, -228, 120, 34, 14, '#fff8ec', '#6fbf5e', 3);
    text(ctx, '🌳 こうえん', cx, -211, { size: 18, color: '#4f8a45' });
  }

  function drawHatch(ctx, p, t) {
    const cx = p.x + p.w / 2;
    // A little stone arch leading down, like the concept art.
    box(ctx, cx - 110, -170, 220, 170, 40, '#b8a58a');
    ctx.beginPath();
    ctx.arc(cx, -90, 80, Math.PI, 0);
    ctx.lineTo(cx + 80, 0);
    ctx.lineTo(cx - 80, 0);
    ctx.closePath();
    paint(ctx, '#4a3324');
    glow(ctx, cx, -40, 90, '#ffd27a', 0.55);
    for (let i = 0; i < 4; i++) box(ctx, cx - 60 + i * 6, -50 + i * 12, 120 - i * 12, 10, 3, '#d2b48c');
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + (i * Math.PI) / 4;
      box(ctx, cx + Math.cos(a) * 96 - 14, -90 + Math.sin(a) * 96 - 10, 28, 20, 6, '#cbb79a');
    }
    const bob = app.settings.reduced ? 0 : Math.sin(t * 4) * 5;
    poly(ctx, [[cx - 16, -150 + bob], [cx + 16, -150 + bob], [cx + 16, -130 + bob], [cx + 28, -130 + bob], [cx, -104 + bob], [cx - 28, -130 + bob], [cx - 16, -130 + bob]], '#ffd84a');
    box(ctx, cx + 100, -150, 130, 60, 12, '#fff8ec', '#8a5a3c', 3);
    text(ctx, 'ひみつきち', cx + 165, -128, { size: 19, color: '#8a5a3c' });
    text(ctx, '（ちか）', cx + 165, -106, { size: 13, color: '#8a5a3c' });
    // Crystals at the entrance
    for (const [dx, c] of [[-120, '#c8b6ff'], [-104, '#9fe7ff'], [118, '#ffb3e0']]) poly(ctx, [[cx + dx - 8, 0], [cx + dx, -34], [cx + dx + 8, 0]], c);
  }

  function drawStreet(ctx) {
    const s = S();
    ctx.fillStyle = isNight(s) ? '#8a7fa8' : '#eadcc8';
    ctx.fillRect(0, groundY, app.w, app.h - groundY);
    ctx.save();
    ctx.translate(app.w / 2 - camX * scale, groundY);
    ctx.scale(scale, scale);
    const left = camX - app.w / 2 / scale - 40;
    const right = camX + app.w / 2 / scale + 40;
    for (let x = Math.floor(left / 40) * 40; x < right; x += 40) {
      for (let row = 0; row < 3; row++) box(ctx, x + (row % 2) * 20, 8 + row * 26, 36, 22, 8, row % 2 ? '#e2d2bb' : '#f0e4d2', 'rgba(150,120,90,.35)', 1);
    }
    // street lamps
    for (let x = Math.floor(left / 380) * 380 + 190; x < right; x += 380) {
      line(ctx, x, 0, x, -170, '#3c3f58', 5);
      circ(ctx, x, -176, 12, isNight(s) ? '#ffe9a0' : '#fff6dc');
      if (isNight(s)) glow(ctx, x, -170, 80, '#ffe9a0', 0.4);
    }
    ctx.restore();
  }

  return {
    enter(params = {}) {
      layout();
      const s = S();
      s.player.where = 'town';
      player.x = params.from === 'base' ? PLACES[0].x + PLACES[0].w / 2 + 40 : s.player.townX || 260;
      player.target = null;
      camX = player.x;
      spawnPeople();
      makeSparkles();
      const bar = $('#bar');
      const b = (ico, label, fn, cls = '', action = label) => el('button', { type: 'button', class: cls, onclick: fn, 'data-action': action }, el('span', { class: 'ico' }, ico), label);
      bar.replaceChildren(
        b('🏠', 'きちへ', () => walkTo(doorX(PLACES[0]), () => enterPlace(PLACES[0])), 'main', 'home'),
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
      for (const n of people) {
        n.t += dt;
        if (n.wait > 0) {
          n.wait -= dt;
          continue;
        }
        if (n.target === null) n.target = Math.max(200, Math.min(TOWN_W - 200, n.x + (Math.random() - 0.5) * 700));
        const d = n.target - n.x;
        if (Math.abs(d) < 3) {
          n.target = null;
          n.wait = 2 + Math.random() * 4;
        } else {
          n.facing = Math.sign(d);
          n.x += Math.sign(d) * dt * 70;
          n.phase += dt * 9;
        }
      }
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
      drawSky(ctx);
      drawFar(ctx);
      drawStreet(ctx);
      ctx.save();
      ctx.translate(app.w / 2 - camX * scale, groundY);
      ctx.scale(scale, scale);
      const left = camX - app.w / 2 / scale - SHOP_W;
      const right = camX + app.w / 2 / scale + SHOP_W;
      for (const p of PLACES) {
        if (p.x + p.w < left || p.x > right) continue;
        if (p.kind === 'shop') drawShop(ctx, p, t);
        if (p.kind === 'park') drawPark(ctx, p, t);
        if (p.kind === 'hatch') drawHatch(ctx, p, t);
      }
      // Shopkeepers wave in their doorways.
      for (const p of PLACES) {
        if (p.kind !== 'shop' || p.x + p.w < left || p.x > right || !shopOpen(s, p.shop.id)) continue;
        const k = p.shop.keeper;
        const keeperLook = { hair: 'short', hairColor: k.hair, outfit: 'apron', apron: k.apron, outfitColor: '#fff', hat: k.hat, hatColor: k.hatColor, shoes: 'sneakers' };
        const wave = Math.sin(t * 0.7 + p.x) > 0.85;
        drawPerson(ctx, p.x + p.w * 0.36, 0, 0.95, keeperLook, { t: t + p.x, facing: 1, action: wave ? 'cheer' : 'idle', blink: (t + p.x) % 3.3 < 0.12, reduced: app.settings.reduced });
      }
      for (const sp of sparkles) {
        const a = app.settings.reduced ? 1 : 0.6 + 0.4 * Math.sin(t * 5 + sp.x);
        ctx.globalAlpha = a;
        glow(ctx, sp.x, -18, 30, sp.kind === 'map' ? '#ffb347' : '#fff6b0', 0.8);
        if (sp.kind === 'map') text(ctx, '✕', sp.x, -16, { size: 28, color: '#e5485f', stroke: '#fff' });
        else sparkle(ctx, sp.x, -18, 12, '#fff');
        ctx.globalAlpha = 1;
      }
      for (const n of people) {
        const req = requestFor(s, n.res.id);
        const look = { ...n.res.look, outfit: 'hoodie', outfitColor: n.res.look.top, shoes: 'sneakers', acc: 'none' };
        const walking = n.target !== null && n.wait <= 0;
        drawPerson(ctx, n.x, 0, 0.95, look, { t: n.t, facing: n.facing, action: walking ? 'walk' : 'idle', phase: n.phase, blink: n.t % 3.7 < 0.12, reduced: app.settings.reduced });
        if (req) {
          box(ctx, n.x - 13, -118, 26, 28, 10, '#ffd84a', OUT, 2);
          text(ctx, '！', n.x, -104, { size: 18, color: '#6b4a35' });
        }
        text(ctx, n.res.name, n.x, 18, { size: 13, color: '#6b4a35', stroke: '#fff8ec' });
      }
      drawPerson(ctx, player.x, 0, 1.05, s.player.look, { t, facing: player.facing, action: player.action, phase: player.phase, blink: t % 3.1 < 0.12, reduced: app.settings.reduced });
      // A following pet trots behind.
      const pet = s.pets.find((p) => p.follow && !p.egg);
      if (pet) drawPet(ctx, player.x - player.facing * 56, 0, 1.1, pet.kind, { t, facing: player.facing, action: player.action === 'walk' ? 'walk' : 'idle' });
      ctx.restore();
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
