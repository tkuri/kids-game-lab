// Food shop jobs: bakery bagging, cafe drinks, konbini scanning, ice cream stacking.
import { drawPerson } from '../render/character.js';
import { box, circ, ell, line, poly, text, glow, heart, shade, OUT } from '../render/paint.js';
import { starsFromScore, judge, stackLands, breadOrder, BREADS } from '../sim/minigames.js';
import { pick } from '../sim/rng.js';
import { bg, hit, uiButton, bubble, emoji, randomLook, counter, unit } from './kit.js';

// ---------- bread pictures ----------
export function drawBread(ctx, kind, x, y, s) {
  switch (kind) {
    case 'croissant':
      for (let i = -2; i <= 2; i++) ell(ctx, x + i * 9 * s, y + Math.abs(i) * 5 * s, 10 * s, 14 * s - Math.abs(i) * 2 * s, i % 2 ? '#e9a54a' : '#f2b95e');
      break;
    case 'melon':
      circ(ctx, x, y, 22 * s, '#f3d36b');
      for (let i = -1; i <= 1; i++) {
        line(ctx, x + i * 9 * s - 12 * s, y - 14 * s, x + i * 9 * s + 12 * s, y + 14 * s, '#d9b24a', 2);
        line(ctx, x + i * 9 * s + 12 * s, y - 14 * s, x + i * 9 * s - 12 * s, y + 14 * s, '#d9b24a', 2);
      }
      break;
    case 'anpan':
      ell(ctx, x, y, 24 * s, 18 * s, '#c77a3a');
      for (let i = 0; i < 5; i++) ell(ctx, x - 8 * s + i * 4 * s, y - 8 * s + (i % 2) * 3 * s, 1.6 * s, 2.6 * s, '#fff6dc', null);
      break;
    case 'shokupan':
      box(ctx, x - 20 * s, y - 12 * s, 40 * s, 30 * s, 6 * s, '#f6dfb0');
      for (let i = 0; i < 2; i++) circ(ctx, x - 10 * s + i * 20 * s, y - 14 * s, 11 * s, '#c98d58');
      box(ctx, x - 20 * s, y - 12 * s, 40 * s, 30 * s, 6 * s, '#f6dfb0');
      box(ctx, x - 15 * s, y - 7 * s, 30 * s, 20 * s, 4 * s, '#fff6e0', null);
      break;
    case 'donut':
      circ(ctx, x, y, 22 * s, '#e0a060');
      circ(ctx, x, y - 2 * s, 19 * s, '#ff9cc0', null);
      circ(ctx, x, y, 7 * s, '#fff8ec');
      for (let i = 0; i < 6; i++) line(ctx, x + Math.cos(i) * 13 * s, y + Math.sin(i * 2) * 11 * s, x + Math.cos(i) * 13 * s + 3 * s, y + Math.sin(i * 2) * 11 * s + 2 * s, ['#fff', '#6cc3a0', '#ffd84a'][i % 3], 3);
      break;
    default: // cornet
      poly(ctx, [[x - 24 * s, y - 10 * s], [x + 22 * s, y + 14 * s], [x - 16 * s, y + 12 * s]], '#c98d58');
      for (let i = 0; i < 3; i++) line(ctx, x - 18 * s + i * 12 * s, y - 6 * s + i * 6 * s, x - 14 * s + i * 10 * s, y + 12 * s, '#a0703f', 2);
      ell(ctx, x - 22 * s, y + 1 * s, 7 * s, 11 * s, '#6b3f2a');
  }
}

const BREAD_NAMES = { croissant: 'クロワッサン', melon: 'メロンパン', anpan: 'あんパン', shokupan: 'しょくパン', donut: 'ドーナツ', cornet: 'コロネ' };

function customer(ctx, g, look, x, feetY, s, happy) {
  drawPerson(ctx, x, feetY, s, look, { t: g.t, facing: 1, action: happy ? 'cheer' : 'idle', blink: g.t % 3 < 0.12, reduced: g.reduced });
}

// ---------- パンや ----------
export function panGame(g) {
  let order = [];
  let bag = [];
  let served = 0;
  let look = null;
  let happy = 0;
  const next = () => {
    order = breadOrder(g.rng, Math.min(5, 2 + Math.floor(served / 2)));
    bag = [];
    look = randomLook(g.rng);
  };
  next();

  const layout = () => {
    const a = g.area;
    const u = unit(g);
    const counterY = a.y + a.h * 0.5;
    const cols = g.w < 560 ? 3 : 6;
    const bw = Math.min(170, (g.w - 30) / cols - 10);
    const bh = Math.min(bw * 0.82, (a.y + a.h - counterY - 60) / (6 / cols) - 10);
    const x0 = (g.w - cols * (bw + 10) + 10) / 2;
    const shelf = BREADS.map((id, i) => ({ id, x: x0 + (i % cols) * (bw + 10), y: counterY + 48 + Math.floor(i / cols) * (bh + 10), w: bw, h: bh }));
    return { a, u, counterY, shelf };
  };

  function choose(id, at) {
    if (happy > 0) return;
    const need = order.filter((o) => o === id).length;
    const have = bag.filter((o) => o === id).length;
    if (have >= need) {
      g.pop('それは ちがうよ', at.x, at.y, '#8a6bbf');
      g.sfx('bad');
      return;
    }
    bag.push(id);
    g.sfx('place');
    g.pop('ぽん！', at.x, at.y);
    if (bag.length === order.length) {
      served += 1;
      happy = 0.9;
      g.sfx('coin');
      g.burst(g.w * 0.62, layout().counterY - 30);
      g.pop('ありがとう！', g.w * 0.3, layout().counterY - 140, '#e0457b');
    }
  }

  return {
    title: '🍞 パンを ふくろに つめよう',
    howto: 'おきゃくさんの ちゅうもんした パンを、たなから タップして ふくろに いれてね。',
    duration: 45,
    hud: () => `おきゃくさん ${served}にん`,
    update(dt) {
      if (happy > 0) {
        happy -= dt;
        if (happy <= 0) next();
      }
    },
    draw(ctx) {
      const { a, u, counterY, shelf } = layout();
      bg(ctx, g.w, g.h, '#fff1d6', '#f9dcb4');
      // Back wall with bread racks
      for (let i = 0; i < 4; i++) box(ctx, 20 + i * (g.w / 4), a.y + 20, g.w / 4 - 40, 8, 4, '#c98d58', null);
      const cx = Math.max(70 * u, g.w * 0.16);
      customer(ctx, g, look, cx, counterY + 34 * u, 2 * u, happy > 0);
      counter(ctx, g.w, counterY, '#e7b77d');
      // Order bubble
      const bwid = Math.min(g.w - cx - 70 * u, order.length * 64 * u + 30);
      const by = Math.max(a.y + 6, counterY - 250 * u);
      bubble(ctx, cx + 50 * u, by, bwid, 70 * u);
      const counts = {};
      order.forEach((id, i) => {
        counts[id] = (counts[id] || 0) + 1;
        const done = bag.filter((b) => b === id).length >= counts[id];
        const x = cx + 50 * u + 32 + i * ((bwid - 30) / order.length);
        drawBread(ctx, id, x, by + 35 * u, 0.9 * u);
        if (done) text(ctx, '✔', x + 16 * u, by + 18 * u, { size: 22 * u, color: '#3db48a', stroke: '#fff' });
      });
      // Paper bag on the counter
      const bx = g.w * 0.62;
      poly(ctx, [[bx - 50 * u, counterY + 4], [bx + 50 * u, counterY + 4], [bx + 44 * u, counterY - 90 * u], [bx - 44 * u, counterY - 90 * u]], '#e2c08f');
      bag.forEach((id, i) => drawBread(ctx, id, bx - 30 * u + (i % 3) * 30 * u, counterY - 96 * u - Math.floor(i / 3) * 14 * u, 0.75 * u));
      line(ctx, bx - 40 * u, counterY - 60 * u, bx + 40 * u, counterY - 60 * u, '#c9a274', 3);
      for (const b of shelf) {
        box(ctx, b.x, b.y + 4, b.w, b.h, 16, '#d6b07c', null);
        box(ctx, b.x, b.y, b.w, b.h, 16, '#fff8ec');
        drawBread(ctx, b.id, b.x + b.w / 2, b.y + b.h * 0.42, Math.min(1.5, b.w / 70));
        text(ctx, BREAD_NAMES[b.id], b.x + b.w / 2, b.y + b.h - 13, { size: Math.min(15, b.w / 7.5) });
      }
    },
    down(p) {
      const b = layout().shelf.find((s) => hit(p, s));
      if (b) choose(b.id, p);
    },
    key(e) {
      const i = Number(e.key) - 1;
      if (i >= 0 && i < BREADS.length) choose(BREADS[i], { x: g.w / 2, y: g.h / 2 });
    },
    result: () => ({ score: served, stars: starsFromScore(served, [2, 5, 8]), label: `${served}にんに パンを わたしたよ` }),
  };
}

// ---------- カフェ ----------
const DRINKS = [
  { id: 'latte', name: 'カフェラテ', color: '#c99b6d' },
  { id: 'cocoa', name: 'ココア', color: '#8a5a3c' },
  { id: 'berry', name: 'いちごミルク', color: '#ffb3c9' },
  { id: 'melon', name: 'メロンソーダ', color: '#8fe08a' },
];
const TOPPINGS = [['cream', 'クリーム'], ['heart', 'ハート'], ['cherry', 'さくらんぼ'], ['none', 'なし']];

function drawTopping(ctx, id, x, y, s) {
  if (id === 'cream') {
    for (let i = 0; i < 3; i++) circ(ctx, x - 12 * s + i * 12 * s, y, 11 * s, '#fffaf0');
    circ(ctx, x, y - 10 * s, 10 * s, '#fffaf0');
  }
  if (id === 'heart') heart(ctx, x, y - 4 * s, 12 * s, '#ff5f8f');
  if (id === 'cherry') {
    line(ctx, x, y - 4 * s, x + 8 * s, y - 22 * s, '#4f8a45', 2);
    circ(ctx, x, y, 9 * s, '#e5485f');
  }
  if (id === 'none') text(ctx, '－', x, y, { size: 22 * s });
}

export function cafeGame(g) {
  let order = null;
  let level = 0;
  let step = 'pour';
  let pouring = false;
  let score = 0;
  let served = 0;
  let look = null;
  let wait = 0;
  let lastJudge = '';
  const next = () => {
    order = { drink: pick(g.rng, DRINKS), target: 0.55 + g.rng() * 0.3, topping: pick(g.rng, TOPPINGS)[0] };
    level = 0;
    step = 'pour';
    look = randomLook(g.rng);
  };
  next();

  const layout = () => {
    const a = g.area;
    const u = unit(g);
    const counterY = a.y + a.h * 0.56;
    const cup = { x: g.w * 0.5 - 55 * u, y: counterY - 160 * u, w: 110 * u, h: 150 * u };
    const pour = { x: g.w / 2 - 130, y: counterY + 50, w: 260, h: 84 };
    const tw = Math.min(150, (g.w - 40) / 4 - 10);
    const tops = TOPPINGS.map(([id, name], i) => ({ id, name, x: (g.w - 4 * (tw + 10) + 10) / 2 + i * (tw + 10), y: counterY + 50, w: tw, h: 84 }));
    return { a, u, counterY, cup, pour, tops };
  };

  function stopPour() {
    if (!pouring) return;
    pouring = false;
    const j = level > 1 ? 'over' : judge(level - order.target, 0.045, 0.11);
    lastJudge = j;
    const pts = { perfect: 3, good: 2, miss: 1, over: 1 }[j];
    score += pts;
    const L = layout();
    g.pop({ perfect: 'ぴったり！', good: 'いいかんじ！', miss: 'まあまあ！', over: 'あふれた〜！' }[j], L.cup.x + L.cup.w / 2, L.cup.y - 20, j === 'perfect' ? '#ff5fa8' : '#8a6bbf');
    g.sfx(j === 'perfect' ? 'great' : 'good');
    level = Math.min(1, level);
    step = 'topping';
  }

  function chooseTopping(id) {
    if (step !== 'topping') return;
    const L = layout();
    if (id !== order.topping) {
      g.pop('ちがう トッピング みたい', L.cup.x + L.cup.w / 2, L.cup.y - 30, '#8a6bbf');
      g.sfx('bad');
      return;
    }
    score += 1;
    served += 1;
    step = 'serve';
    wait = 0.9;
    g.sfx('coin');
    g.burst(L.cup.x + L.cup.w / 2, L.cup.y);
  }

  return {
    title: '☕ ドリンクを つくろう',
    howto: '「そそぐ」を おしている あいだ ドリンクが はいるよ。せんの ところで はなして、トッピングを えらんでね。',
    duration: 50,
    hud: () => `${served}はい　ポイント ${score}`,
    update(dt) {
      if (pouring) level += dt * 0.42;
      if (pouring && level > 1.08) stopPour();
      if (step === 'serve') {
        wait -= dt;
        if (wait <= 0) next();
      }
    },
    draw(ctx) {
      const { u, counterY, cup, pour, tops } = layout();
      bg(ctx, g.w, g.h, '#f6e3d3', '#e9c9ae');
      for (let i = 0; i < g.w; i += 60) box(ctx, i + 10, g.area.y + 20, 40, 30, 8, i % 120 ? '#d99b84' : '#f0c0a8', null);
      const cx = Math.max(70 * u, g.w * 0.14);
      customer(ctx, g, look, cx, counterY + 34 * u, 2 * u, step === 'serve');
      counter(ctx, g.w, counterY, '#a8705a');
      // Order bubble: small cup + topping
      const oy = counterY - 270 * u;
      bubble(ctx, cx + 50 * u, oy, 170 * u, 84 * u);
      box(ctx, cx + 72 * u, oy + 12 * u, 38 * u, 50 * u, 6, order.drink.color);
      drawTopping(ctx, order.topping, cx + 158 * u, oy + 40 * u, 1.2 * u);
      text(ctx, order.drink.name, cx + 135 * u, oy + 72 * u, { size: 13 * u });
      // Glass with level and target line
      box(ctx, cup.x, cup.y, cup.w, cup.h, 14, 'rgba(255,255,255,.55)');
      const fillH = Math.min(1.08, level) * (cup.h - 8);
      if (fillH > 0) box(ctx, cup.x + 4, cup.y + cup.h - 4 - fillH, cup.w - 8, fillH, 10, order.drink.color, null);
      const ty = cup.y + cup.h - 4 - order.target * (cup.h - 8);
      ctx.setLineDash([8, 6]);
      line(ctx, cup.x - 16, ty, cup.x + cup.w + 16, ty, '#ff5fa8', 3);
      ctx.setLineDash([]);
      text(ctx, 'ここまで', cup.x + cup.w + 50, ty, { size: 14, color: '#ff5fa8' });
      if (step !== 'pour') drawTopping(ctx, step === 'serve' ? order.topping : 'none', cup.x + cup.w / 2, cup.y - 4, 1.3 * u);
      if (pouring && !g.reduced) line(ctx, cup.x + cup.w / 2, cup.y - 60, cup.x + cup.w / 2, cup.y + cup.h - fillH, order.drink.color, 8);
      box(ctx, cup.x + cup.w / 2 - 22, cup.y - 76, 44, 18, 6, '#6b4a35');
      if (step === 'pour') uiButton(ctx, pour, pouring ? 'そそいでる…' : 'そそぐ（ながおし）', { fill: '#ffd25e', size: 17, on: pouring });
      if (step === 'topping') {
        for (const t of tops) {
          uiButton(ctx, t, '', { fill: '#fff8ec' });
          drawTopping(ctx, t.id, t.x + t.w / 2, t.y + 28, 1);
          text(ctx, t.name, t.x + t.w / 2, t.y + t.h - 12, { size: 13 });
        }
      }
    },
    down(p) {
      const L = layout();
      if (step === 'pour' && (hit(p, L.pour) || hit(p, L.cup))) pouring = true;
      if (step === 'topping') {
        const t = L.tops.find((o) => hit(p, o));
        if (t) chooseTopping(t.id);
      }
    },
    up() {
      stopPour();
    },
    key(e) {
      if (e.key === ' ' && step === 'pour' && !e.repeat) pouring = true;
      const i = Number(e.key) - 1;
      if (i >= 0 && i < 4) chooseTopping(TOPPINGS[i][0]);
    },
    keyUp(e) {
      if (e.key === ' ') stopPour();
    },
    result: () => ({ score, stars: starsFromScore(score, [4, 11, 18]), label: `${served}はいの ドリンクを だしたよ` }),
    get lastJudge() { return lastJudge; },
  };
}

// ---------- コンビニ ----------
const GOODS = ['🍙', '🥤', '🍫', '🥛', '🍱', '🍬', '🍞', '🧃', '🍮', '🍪'];

export function konbiniGame(g) {
  let items = [];
  let spawn = 0.5;
  let score = 0;
  let combo = 0;
  let best = 0;
  let time = 0;
  let flash = 0;
  const layout = () => {
    const a = g.area;
    const u = unit(g);
    return { a, u, beltY: a.y + a.h * 0.55, cx: g.w / 2, zone: 46 * u };
  };

  function scan() {
    const { cx, zone, beltY } = layout();
    const target = items.filter((it) => !it.done).sort((x, y) => Math.abs(x.x - cx) - Math.abs(y.x - cx))[0];
    if (!target || Math.abs(target.x - cx) > zone) {
      g.pop('まだだよ〜', cx, beltY - 90, '#8a6bbf');
      return;
    }
    const perfect = Math.abs(target.x - cx) <= zone * 0.35;
    target.done = true;
    target.fly = 0;
    combo += 1;
    best = Math.max(best, combo);
    score += perfect ? 2 : 1;
    flash = 0.15;
    g.sfx('note', perfect ? 1320 : 990);
    g.pop(perfect ? 'ピッ！ ぴったり' : 'ピッ！', cx, beltY - 90, perfect ? '#ff5fa8' : '#3db48a');
  }

  return {
    title: '🏪 レジで ピッ！',
    howto: 'しょうひんが まんなかの ひかる わに きたら タップ（スペース）！',
    duration: 40,
    hud: () => `ピッ ${score}　れんぞく ${combo}`,
    update(dt) {
      time += dt;
      const { u, cx, zone } = layout();
      const speed = (170 + time * 4) * u;
      spawn -= dt;
      if (spawn <= 0) {
        items.push({ x: -40, e: pick(g.rng, GOODS), done: false });
        spawn = Math.max(0.62, 1.35 - time * 0.018) * (0.8 + g.rng() * 0.5);
      }
      for (const it of items) {
        if (it.done) it.fly += dt * 2.2;
        else it.x += speed * dt;
        if (!it.done && !it.missed && it.x > cx + zone) {
          it.missed = true;
          combo = 0;
        }
      }
      items = items.filter((it) => it.x < g.w + 60 && (!it.done || it.fly < 1));
      flash = Math.max(0, flash - dt);
    },
    draw(ctx) {
      const { a, u, beltY, cx, zone } = layout();
      bg(ctx, g.w, g.h, '#e9fff5', '#cdeee0');
      for (let i = 0; i < g.w; i += 140) box(ctx, i + 20, a.y + 16, 100, a.h * 0.25, 10, '#fff', '#a8d8c4', 3);
      // Belt
      box(ctx, -10, beltY - 6, g.w + 20, 50 * u, 10, '#5b6c88');
      ctx.fillStyle = '#7d8ca6';
      const off = g.reduced ? 0 : (time * 170 * u) % 40;
      for (let x = -40 + off; x < g.w; x += 40) ctx.fillRect(x, beltY, 18, 40 * u - 8);
      // Scanner ring
      glow(ctx, cx, beltY - 22 * u, zone * 1.6, flash > 0 ? '#ff7bb5' : '#9ff0ff', flash > 0 ? 0.9 : 0.5);
      ctx.lineWidth = 5;
      ctx.strokeStyle = flash > 0 ? '#ff5fa8' : '#3db4e8';
      ctx.beginPath();
      ctx.ellipse(cx, beltY - 18 * u, zone, zone * 0.9, 0, 0, Math.PI * 2);
      ctx.stroke();
      box(ctx, cx - 40 * u, beltY + 46 * u, 80 * u, 60 * u, 10, '#3c3f58');
      text(ctx, 'ピッ', cx, beltY + 76 * u, { size: 20 * u, color: '#9ff0ff' });
      for (const it of items) {
        const y = beltY - 26 * u - (it.done ? Math.sin(it.fly * Math.PI) * 120 * u : 0);
        const x = it.done ? it.x + it.fly * (g.w - it.x) * 0.8 : it.x;
        ctx.globalAlpha = it.done ? 1 - it.fly * 0.6 : 1;
        emoji(ctx, it.e, x, y, 46 * u);
        ctx.globalAlpha = 1;
      }
      // Shopping basket
      box(ctx, g.w - 120 * u, a.y + a.h * 0.78, 100 * u, 70 * u, 14, '#ffb347');
      text(ctx, `${score}`, g.w - 70 * u, a.y + a.h * 0.78 + 35 * u, { size: 24 * u, color: '#fff', stroke: '#c46a1a' });
      if (best >= 5) text(ctx, `さいこう ${best}れんぞく！`, g.w / 2, a.y + a.h * 0.9, { size: 18 * u, color: '#3db48a' });
    },
    down: () => scan(),
    key(e) {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) scan();
    },
    result: () => ({ score, stars: starsFromScore(score, [10, 24, 38]), label: `ピッ ${score}ポイント（さいこう ${best}れんぞく）` }),
  };
}

// ---------- アイスや ----------
const FLAVORS = ['#ffb3c9', '#fff3d0', '#8a5a3c', '#b8ecd9', '#c9b4ff', '#ffd27a'];

export function iceGame(g) {
  let stack = [];
  let drop = null;
  let served = 0;
  let placed = 0;
  let target = 3;
  let time = 0;
  let celebrate = 0;
  let falling = [];
  let look = randomLook(g.rng);
  const layout = () => {
    const a = g.area;
    const u = unit(g);
    const r = 34 * u;
    const coneY = a.y + a.h * 0.86;
    // Scroll the tower down when it grows tall.
    const lift = Math.max(0, stack.length * r * 1.25 - a.h * 0.42);
    return { a, u, r, cx: g.w / 2, coneY: coneY + lift, swingY: a.y + 50 * u };
  };
  const swingX = () => {
    const { cx, u } = layout();
    const amp = Math.min(g.w * 0.34, 260 * u);
    return cx + Math.sin(time * (1.6 + stack.length * 0.22)) * amp;
  };

  function release() {
    if (drop || celebrate > 0) return;
    const { swingY } = layout();
    drop = { x: swingX(), y: swingY, vy: 0, color: FLAVORS[(placed + served) % FLAVORS.length] };
    g.sfx('tap');
  }

  return {
    title: '🍦 アイスを もろう',
    howto: 'ゆれる アイスを タップで おとして、コーンの うえに つみあげてね。',
    duration: 45,
    hud: () => `のせた ${placed}こ　かんせい ${served}`,
    update(dt) {
      time += dt;
      const { r, cx, coneY } = layout();
      if (celebrate > 0) {
        celebrate -= dt;
        if (celebrate <= 0) {
          stack = [];
          look = randomLook(g.rng);
          target = Math.min(6, 3 + served);
        }
      }
      for (const f of falling) {
        f.vy += 1800 * dt;
        f.y += f.vy * dt;
        f.x += f.vx * dt;
      }
      falling = falling.filter((f) => f.y < g.h + 80);
      if (!drop) return;
      drop.vy += 1900 * dt;
      drop.y += drop.vy * dt;
      const topY = coneY - 70 * unit(g) - stack.length * r * 1.25;
      if (drop.y >= topY) {
        const under = stack.length ? cx + stack[stack.length - 1].dx : cx;
        const dx = drop.x - under;
        if (stackLands(dx, r * 2)) {
          stack.push({ dx: drop.x - cx, color: drop.color });
          placed += 1;
          g.sfx('place');
          g.pop(Math.abs(dx) < r * 0.3 ? 'ぴったり！' : 'のった！', drop.x, topY - 30);
          if (stack.length >= target) {
            served += 1;
            celebrate = 0.9;
            g.sfx('coin');
            g.burst(cx, topY);
            g.pop('おまちどうさま！', cx, topY - 70, '#e0457b');
          }
        } else {
          falling.push({ x: drop.x, y: drop.y, vx: Math.sign(dx) * 120, vy: -200, color: drop.color });
          g.pop('おっとっと', drop.x, topY - 30, '#8a6bbf');
          g.sfx('pop');
        }
        drop = null;
      }
    },
    draw(ctx) {
      const { a, u, r, cx, coneY, swingY } = layout();
      bg(ctx, g.w, g.h, '#e3f4ff', '#fde4ef');
      for (let i = 0; i < 8; i++) circ(ctx, (i * 173) % g.w, a.y + 40 + (i * 61) % (a.h * 0.5), 18 + (i % 3) * 8, 'rgba(255,255,255,.7)', null);
      drawPerson(ctx, Math.max(60 * u, g.w * 0.12), a.y + a.h * 0.95, 1.2 * u, look, { t: g.t, action: celebrate > 0 ? 'cheer' : 'idle', blink: g.t % 3 < 0.12, reduced: g.reduced });
      bubble(ctx, Math.max(60 * u, g.w * 0.12) + 20 * u, a.y + a.h * 0.95 - 230 * u, 120 * u, 56 * u);
      text(ctx, `${target}だん！`, Math.max(60 * u, g.w * 0.12) + 80 * u, a.y + a.h * 0.95 - 202 * u, { size: 22 * u, color: '#e0457b' });
      // Cone
      poly(ctx, [[cx - r * 1.1, coneY - 70 * u], [cx + r * 1.1, coneY - 70 * u], [cx, coneY + 40 * u]], '#e9b56a');
      for (let i = 0; i < 4; i++) line(ctx, cx - r + i * r * 0.6, coneY - 66 * u, cx - 4 + i * 3, coneY + 30 * u, '#c98d58', 2);
      stack.forEach((s, i) => {
        const y = coneY - 70 * u - i * r * 1.25 - r * 0.5;
        circ(ctx, cx + s.dx, y, r, s.color);
        ell(ctx, cx + s.dx - r * 0.3, y - r * 0.35, r * 0.28, r * 0.16, 'rgba(255,255,255,.7)', null);
      });
      for (const f of falling) circ(ctx, f.x, f.y, r, f.color);
      // Swinging scoop on the spoon
      if (!drop && celebrate <= 0) {
        const x = swingX();
        line(ctx, x, swingY - 60 * u, x, swingY - r, '#a0a8b8', 6);
        circ(ctx, x, swingY, r, FLAVORS[(placed + served) % FLAVORS.length]);
      }
      if (drop) circ(ctx, drop.x, drop.y, r, drop.color);
    },
    down: () => release(),
    key(e) {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) release();
    },
    result: () => {
      const score = placed + served * 2;
      return { score, stars: starsFromScore(score, [6, 14, 22]), label: `${served}この アイスが かんせい！` };
    },
  };
}

void shade;
void OUT;
