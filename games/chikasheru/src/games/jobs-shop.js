// Shop jobs: bouquets, pet care, styling, furniture assembly, prize sorting.
import { drawPerson, drawPet } from '../render/character.js';
import { gradient, box, circ, ell, line, poly, text, heart, shade, OUT } from '../render/paint.js';
import { starsFromScore, bouquetOrder, bouquetDone, FLOWER_COLORS, outfitScore } from '../sim/minigames.js';
import { pick, shuffle } from '../sim/rng.js';
import { shopWall, hit, uiButton, bubble, emoji, randomLook, counter, unit } from './kit.js';

// ---------- おはなや ----------
const FLOWER_HEX = { pink: '#ff9cc0', yellow: '#ffd84a', white: '#ffffff', blue: '#8cc8f2', red: '#ef4f64' };
const FLOWER_NAME = { pink: 'ピンク', yellow: 'きいろ', white: 'しろ', blue: 'あお', red: 'あか' };

function drawFlower(ctx, x, y, s, color, stem = 0) {
  if (stem) line(ctx, x, y, x, y + stem, '#5fae5a', 3 * s);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    circ(ctx, x + Math.cos(a) * 8 * s, y + Math.sin(a) * 8 * s, 7 * s, FLOWER_HEX[color], OUT, 1.4);
  }
  circ(ctx, x, y, 5 * s, '#ffb347', OUT, 1.2);
}

export function hanaGame(g) {
  let order = {};
  let got = {};
  let served = 0;
  let look = null;
  let wrap = 0;
  const next = () => {
    order = bouquetOrder(g.rng, served);
    got = {};
    look = randomLook(g.rng);
  };
  next();
  const layout = () => {
    const a = g.area;
    const u = unit(g);
    const counterY = a.y + a.h * 0.52;
    const bw = Math.min(160, (g.w - 30) / 5 - 10);
    const buckets = FLOWER_COLORS.map((c, i) => ({ c, x: (g.w - 5 * (bw + 10) + 10) / 2 + i * (bw + 10), y: counterY + 50, w: bw, h: Math.min(bw * 1.1, a.y + a.h - counterY - 60) }));
    return { a, u, counterY, buckets };
  };

  function add(c, at) {
    if (wrap > 0) return;
    if (!order[c] || (got[c] || 0) >= order[c]) {
      g.pop(order[c] ? 'もう じゅうぶん！' : 'その いろじゃ ないよ', at.x, at.y, '#8a6bbf');
      g.sfx('bad');
      return;
    }
    got[c] = (got[c] || 0) + 1;
    g.sfx('place');
    if (bouquetDone(order, got)) {
      served += 1;
      wrap = 1;
      g.sfx('coin');
      g.burst(g.w * 0.6, layout().counterY - 60);
      g.pop('すてきな はなたば！', g.w * 0.6, layout().counterY - 150, '#e0457b');
    }
  }

  return {
    title: '🌸 はなたばを つくろう',
    howto: 'ふきだしの はなを、おなじ いろの バケツから かずの ぶんだけ タップしてね。',
    duration: 45,
    hud: () => `はなたば ${served}こ`,
    update(dt) {
      if (wrap > 0) {
        wrap -= dt;
        if (wrap <= 0) next();
      }
    },
    draw(ctx) {
      const { u, counterY, buckets } = layout();
      shopWall(ctx, g, 'hana', '#fff0f5', '#fbe3ea');
      const cx = Math.max(70 * u, g.w * 0.15);
      drawPerson(ctx, cx, counterY + 34 * u, 2 * u, look, { t: g.t, action: wrap > 0 ? 'cheer' : 'idle', blink: g.t % 3 < 0.12, reduced: g.reduced });
      counter(ctx, g.w, counterY, '#9fd59a');
      const entries = Object.entries(order);
      const bw = entries.length * 110 * u + 30;
      bubble(ctx, cx + 50 * u, counterY - 260 * u, bw, 74 * u);
      entries.forEach(([c, n], i) => {
        const x = cx + 50 * u + 40 * u + i * 110 * u;
        drawFlower(ctx, x, counterY - 224 * u, 1.3 * u, c);
        text(ctx, `×${n}`, x + 44 * u, counterY - 224 * u, { size: 24 * u, color: (got[c] || 0) >= n ? '#3db48a' : OUT });
      });
      // Bouquet in progress
      const bx = g.w * 0.6;
      const all = Object.entries(got).flatMap(([c, n]) => Array(n).fill(c));
      all.forEach((c, i) => {
        const a = (i - (all.length - 1) / 2) * 0.28;
        drawFlower(ctx, bx + Math.sin(a) * 60 * u, counterY - 70 * u - Math.cos(a) * 40 * u, 1.3 * u, c, 50 * u);
      });
      poly(ctx, [[bx - 36 * u, counterY - 40 * u], [bx + 36 * u, counterY - 40 * u], [bx + 10 * u, counterY + 10], [bx - 10 * u, counterY + 10]], wrap > 0 ? '#ffd9e6' : '#f3ead9');
      if (wrap > 0) heart(ctx, bx, counterY - 22 * u, 10 * u, '#ff5f8f');
      for (const b of buckets) {
        box(ctx, b.x, b.y, b.w, b.h, 16, '#fff8ec');
        for (let k = 0; k < 3; k++) drawFlower(ctx, b.x + b.w * (0.28 + k * 0.22), b.y + b.h * 0.32 - (k % 2) * 8, Math.min(1.4, b.w / 80), b.c, 20);
        box(ctx, b.x + b.w * 0.18, b.y + b.h * 0.5, b.w * 0.64, b.h * 0.3, 8, '#a8b8c8');
        text(ctx, FLOWER_NAME[b.c], b.x + b.w / 2, b.y + b.h - 12, { size: Math.min(15, b.w / 6) });
      }
    },
    down(p) {
      const b = layout().buckets.find((o) => hit(p, o));
      if (b) add(b.c, p);
    },
    key(e) {
      const i = Number(e.key) - 1;
      if (i >= 0 && i < 5) add(FLOWER_COLORS[i], { x: g.w / 2, y: g.h / 2 });
    },
    result: () => ({ score: served, stars: starsFromScore(served, [2, 4, 7]), label: `はなたばを ${served}こ つくったよ` }),
  };
}

// ---------- ペットや ----------
const NEEDS = [['food', '🍖', 'ごはん'], ['water', '💧', 'みず'], ['ball', '🎾', 'あそぶ'], ['bath', '🫧', 'おふろ']];

export function petGame(g) {
  const kinds = ['dog', 'cat', 'rabbit'];
  const animals = kinds.map((kind, i) => ({ kind, need: null, wait: 0.6 + i * 0.9, happy: 0 }));
  let tool = null;
  let score = 0;
  const layout = () => {
    const a = g.area;
    const u = unit(g);
    const y = a.y + a.h * 0.6;
    const spots = animals.map((an, i) => ({ an, x: g.w * (0.2 + i * 0.3), y, r: { x: g.w * (0.2 + i * 0.3) - 80 * u, y: y - 200 * u, w: 160 * u, h: 220 * u } }));
    const tw = Math.min(130, (g.w - 30) / 4 - 10);
    const tools = NEEDS.map(([id, ico, name], i) => ({ id, ico, name, x: (g.w - 4 * (tw + 10) + 10) / 2 + i * (tw + 10), y: Math.min(a.y + a.h - 96, y + 56), w: tw, h: 90 }));
    return { a, u, spots, tools };
  };

  function serve(an) {
    if (!an.need || !tool) return;
    const L = layout();
    const spot = L.spots.find((s) => s.an === an);
    if (tool !== an.need) {
      g.pop('ちがうみたい？', spot.x, spot.y - 150 * L.u, '#8a6bbf');
      g.sfx('bad');
      return;
    }
    an.need = null;
    an.happy = 1;
    an.wait = 0.8 + g.rng() * 1.6;
    score += 1;
    tool = null;
    g.sfx('good');
    g.burst(spot.x, spot.y - 60 * L.u, '#ffc2da');
    g.pop('♥ うれしい！', spot.x, spot.y - 150 * L.u);
  }

  return {
    title: '🐾 どうぶつの おせわ',
    howto: 'ふきだしを みて、したの どうぐを えらんでから どうぶつを タップしてね。',
    duration: 45,
    hud: () => `おせわ ${score}かい`,
    update(dt) {
      for (const an of animals) {
        if (an.happy > 0) an.happy -= dt;
        if (!an.need) {
          an.wait -= dt;
          if (an.wait <= 0) an.need = pick(g.rng, NEEDS)[0];
        }
      }
    },
    draw(ctx) {
      const { u, spots, tools } = layout();
      shopWall(ctx, g, 'pet', '#e8fbfa', '#fff3df');
      ctx.fillStyle = gradient(ctx, 0, spots[0].y - 10, 0, 100, '#d19b70', '#ffe6c2');
      ctx.fillRect(0, spots[0].y - 10, g.w, g.h);
      for (const s of spots) {
        ell(ctx, s.x, s.y + 6, 90 * u, 20 * u, '#f6cf9a', null);
        drawPet(ctx, s.x, s.y, 3.2 * u, s.an.kind, { t: g.t, action: s.an.happy > 0 ? 'happy' : 'idle', reduced: g.reduced });
        if (s.an.need) {
          bubble(ctx, s.x - 40 * u, s.y - 230 * u, 80 * u, 66 * u);
          emoji(ctx, NEEDS.find((n) => n[0] === s.an.need)[1], s.x, s.y - 197 * u, 38 * u);
        }
        if (s.an.happy > 0) heart(ctx, s.x + 40 * u, s.y - 110 * u - (1 - s.an.happy) * 30, 10 * u, '#ff5f8f');
      }
      for (const t of tools) {
        uiButton(ctx, t, '', { fill: tool === t.id ? '#8fe0c4' : '#fff8ec', on: tool === t.id });
        emoji(ctx, t.ico, t.x + t.w / 2, t.y + 32, 32);
        text(ctx, t.name, t.x + t.w / 2, t.y + t.h - 14, { size: 14 });
      }
    },
    down(p) {
      const L = layout();
      const t = L.tools.find((o) => hit(p, o));
      if (t) {
        tool = tool === t.id ? null : t.id;
        g.sfx('pick');
        // With only one animal asking for it, help right away.
        const askers = animals.filter((an) => an.need === tool);
        if (askers.length === 1) serve(askers[0]);
        return;
      }
      const s = L.spots.find((o) => hit(p, o.r));
      if (s) {
        if (!tool) g.pop('したの どうぐを えらんでね', s.x, s.y - 150 * L.u, '#8a6bbf');
        serve(s.an);
      }
    },
    key(e) {
      const i = Number(e.key) - 1;
      if (i >= 0 && i < 4) {
        tool = NEEDS[i][0];
        const askers = animals.filter((an) => an.need === tool);
        if (askers.length) serve(askers[0]);
      }
    },
    result: () => ({ score, stars: starsFromScore(score, [5, 11, 17]), label: `${score}かい おせわ したよ` }),
  };
}

// ---------- ふくや ----------
const WISHES = { cute: 'かわいい', cool: 'かっこいい', natural: 'ナチュラル', sporty: 'スポーティー' };
const SLOTS = [
  ['acc', 'アクセ', [['ribbon', 'リボン', ['cute']], ['cat_ears', 'ねこみみ', ['cute']], ['goggles', 'ゴーグル', ['cool']], ['headphones', 'ヘッドホン', ['cool']], ['flower', 'はなかざり', ['natural']], ['cap', 'ぼうし', ['sporty']]]],
  ['outfit', 'ふく', [['dress', 'ワンピース', ['cute']], ['jacket', 'ジャケット', ['cool']], ['future', 'みらいスーツ', ['cool']], ['overall', 'オーバーオール', ['natural']], ['hoodie', 'パーカー', ['sporty']]]],
  ['outfitColor', 'いろ', [['#f6a5c0', 'ピンク', ['cute']], ['#3c3f58', 'くろ', ['cool']], ['#8fd47a', 'みどり', ['natural']], ['#f7d56b', 'きいろ', ['natural', 'sporty']], ['#8cc8f2', 'みずいろ', ['sporty']]]],
];

export function fukuGame(g) {
  let wish = 'cute';
  let options = [];
  let chosen = [];
  let look = null;
  let score = 0;
  let served = 0;
  let react = 0;
  let lastPts = 0;
  const next = () => {
    wish = pick(g.rng, Object.keys(WISHES));
    look = { ...randomLook(g.rng), outfit: 'hoodie', outfitColor: '#fff4e6', acc: 'none' };
    // Three choices per slot, always including at least one that fits the wish.
    options = SLOTS.map(([, , list]) => {
      const good = list.filter((o) => o[2].includes(wish));
      const first = pick(g.rng, good);
      const rest = shuffle(g.rng, list.filter((o) => o !== first)).slice(0, 2);
      return shuffle(g.rng, [first, ...rest]);
    });
    chosen = [null, null, null];
  };
  next();
  const layout = () => {
    const a = g.area;
    const u = unit(g);
    const wide = g.w >= 700;
    const px = wide ? g.w * 0.26 : g.w * 0.5;
    const py = wide ? a.y + a.h * 0.8 : a.y + a.h * 0.42;
    const gx = wide ? g.w * 0.48 : 14;
    const gw = wide ? g.w * 0.5 : g.w - 28;
    const gy = wide ? a.y + 20 : py + 16;
    const rowH = Math.min(80, (a.y + a.h - gy - 80) / 3);
    const bw = (gw - 80) / 3 - 8;
    const rows = options.map((opts, r) => opts.map((o, i) => ({ r, i, o, x: gx + 80 + i * (bw + 8), y: gy + r * (rowH + 8), w: bw, h: rowH })));
    const done = { x: gx + gw / 2 - 90, y: gy + 3 * (rowH + 8) + 4, w: 180, h: 60 };
    return { a, u, px, py, gx, gy, rowH, rows, done };
  };

  function submit() {
    if (react > 0) return;
    if (chosen.some((c) => c === null)) {
      g.pop('ぜんぶ えらんでね', g.w / 2, g.h / 2, '#8a6bbf');
      g.sfx('bad');
      return;
    }
    const pts = outfitScore(wish, chosen.map((c, r) => ({ tags: options[r][c][2] })));
    lastPts = pts;
    score += pts;
    served += 1;
    react = 1.2;
    const L = layout();
    g.pop(['うーん、これも いいかも！', 'なかなか いいね！', 'すてき！', 'さいこうの コーデ！'][pts], L.px, L.py - 220 * L.u, '#e0457b');
    g.sfx(pts >= 2 ? 'great' : 'good');
    if (pts === 3) g.burst(L.px, L.py - 100 * L.u);
  }

  return {
    title: '👗 にあう ふくを えらぼう',
    howto: 'おきゃくさんの「すきな ふんいき」に あう アクセ・ふく・いろを えらんで「できた！」',
    duration: 60,
    hud: () => `おきゃくさん ${served}にん　ポイント ${score}`,
    update(dt) {
      if (react > 0) {
        react -= dt;
        if (react <= 0) next();
      }
    },
    draw(ctx) {
      const { u, px, py, gx, rowH, rows, done } = layout();
      shopWall(ctx, g, 'fuku', '#f8f3ff', '#ebe3ff');
      ell(ctx, px, py + 6, 110 * u, 22 * u, '#d9ccf5', null);
      const shown = { ...look };
      chosen.forEach((c, r) => {
        if (c !== null) shown[SLOTS[r][0]] = options[r][c][0];
      });
      drawPerson(ctx, px, py, 2.6 * u, shown, { t: g.t, action: react > 0 && lastPts >= 2 ? 'cheer' : 'idle', blink: g.t % 3 < 0.12, reduced: g.reduced });
      bubble(ctx, px + 10 * u, py - 330 * u, 200 * u, 58 * u);
      text(ctx, `${WISHES[wish]}のが いいな`, px + 110 * u, py - 301 * u, { size: 18 * u, color: '#c2457e' });
      rows.forEach((row, r) => {
        text(ctx, SLOTS[r][1], gx + 36, row[0].y + rowH / 2, { size: 17 });
        for (const b of row) {
          const on = chosen[r] === b.i;
          uiButton(ctx, b, '', { fill: on ? '#ffb3cf' : '#fff8ec', on });
          if (SLOTS[r][0] === 'outfitColor') circ(ctx, b.x + b.w / 2, b.y + b.h * 0.38, Math.min(16, b.h * 0.22), b.o[0]);
          text(ctx, b.o[1], b.x + b.w / 2, b.y + (SLOTS[r][0] === 'outfitColor' ? b.h * 0.78 : b.h / 2), { size: Math.min(15, b.w / 6.5) });
        }
      });
      uiButton(ctx, done, 'できた！', { fill: '#ffd25e', size: 22 });
    },
    down(p) {
      const L = layout();
      for (const row of L.rows) {
        for (const b of row) {
          if (hit(p, b) && react <= 0) {
            chosen[b.r] = b.i;
            g.sfx('pick');
            return;
          }
        }
      }
      if (hit(p, L.done)) submit();
    },
    key(e) {
      if (e.key === 'Enter') submit();
    },
    result: () => ({ score, stars: starsFromScore(score, [5, 10, 15]), label: `${served}にんを コーデしたよ` }),
  };
}

// ---------- かぐや ----------
// Blueprints in a 200x200 box. Parts with the same shape fit either matching slot.
const KAGU = [
  { name: 'いす', parts: [['post', 40, 10, 18, 90], ['plank', 40, 92, 110, 18], ['leg', 46, 110, 14, 70], ['leg', 132, 110, 14, 70]] },
  { name: 'つくえ', parts: [['top', 10, 60, 180, 20], ['tleg', 24, 80, 16, 100], ['tleg', 160, 80, 16, 100]] },
  { name: 'ほんだな', parts: [['side', 30, 10, 16, 175], ['side', 154, 10, 16, 175], ['board', 46, 50, 108, 12], ['board', 46, 110, 108, 12], ['board', 46, 168, 108, 12]] },
  { name: 'ベッド', parts: [['head', 10, 40, 24, 140], ['frame', 34, 130, 160, 40], ['mat', 34, 108, 160, 22], ['pillow', 44, 88, 50, 20]] },
];
const PART_COLOR = { mat: '#fff4e6', pillow: '#ffd9e6' };

export function kaguGame(g) {
  let idx = 0;
  let slots = [];
  let parts = [];
  let held = null;
  let done = 0;
  let placed = 0;
  let cheer = 0;
  const next = () => {
    const bp = KAGU[idx % KAGU.length];
    slots = bp.parts.map(([shape, x, y, w, h]) => ({ shape, x, y, w, h, filled: false }));
    parts = shuffle(g.rng, bp.parts.map(([shape, , , w, h], i) => ({ id: i, shape, w, h, placed: false })));
  };
  next();
  const layout = () => {
    const a = g.area;
    const s = Math.max(0.7, Math.min(1.5, (a.h * 0.5) / 200, (g.w * 0.6) / 200));
    const ox = g.w / 2 - 100 * s;
    const oy = a.y + 16;
    // Tray: lay loose parts in a row under the blueprint.
    const trayY = oy + 210 * s;
    const loose = parts.filter((p) => !p.placed && p !== held);
    const total = loose.reduce((n, p) => n + p.w * s + 24, 0);
    const k = Math.min(1, (g.w - 20) / Math.max(1, total));
    let x = Math.max(10, (g.w - total * k) / 2);
    for (const p of loose) {
      p.tx = x;
      p.ty = trayY + 24;
      p.ts = s * k;
      x += p.w * p.ts + 24 * k;
    }
    return { a, s, ox, oy, trayY };
  };

  function drawPart(ctx, p, x, y, sc) {
    const col = PART_COLOR[p.shape] || '#d9a35f';
    box(ctx, x, y, p.w * sc, p.h * sc, 6, col);
    if (!PART_COLOR[p.shape]) line(ctx, x + 6, y + 6, x + p.w * sc - 6, y + 6, shade(col, 0.25), 2);
  }

  return {
    title: '🛋️ かぐを くみたてよう',
    howto: 'したの パーツを ドラッグして、てんせんの ところに はめてね。',
    duration: 50,
    hud: () => `かんせい ${done}こ`,
    update(dt) {
      if (cheer > 0) {
        cheer -= dt;
        if (cheer <= 0) {
          idx += 1;
          next();
        }
      }
    },
    draw(ctx) {
      const { a, s, ox, oy, trayY } = layout();
      shopWall(ctx, g, 'kagu', '#eef6ff', '#dce9f6');
      box(ctx, ox - 16, oy - 8, 232 * s, 216 * s, 14, '#ffffff', '#9cb8d8', 3);
      text(ctx, `${KAGU[idx % KAGU.length].name}の せっけいず`, ox + 100 * s, oy + 8, { size: 14, color: '#5b7fa8' });
      for (const sl of slots) {
        if (sl.filled) continue;
        ctx.setLineDash([7, 5]);
        box(ctx, ox + sl.x * s, oy + sl.y * s, sl.w * s, sl.h * s, 6, 'rgba(124,176,232,.15)', '#7cb0e8', 2.5);
        ctx.setLineDash([]);
      }
      for (const sl of slots) if (sl.filled) drawPart(ctx, sl, ox + sl.x * s, oy + sl.y * s, s);
      const bench = gradient(ctx, 0, trayY, 0, 105, '#bc8551', '#f7d6a9', '#ffe5c3');
      box(ctx, 0, trayY, g.w, a.y + a.h - trayY, 0, bench, null);
      line(ctx, 0, trayY, g.w, trayY, '#fff7da', 4);
      for (const p of parts) if (!p.placed && p !== held) drawPart(ctx, p, p.tx, p.ty, p.ts);
      if (held) drawPart(ctx, held, held.x - (held.w * s) / 2, held.y - (held.h * s) / 2, s);
      if (cheer > 0) text(ctx, 'かんせい！', g.w / 2, oy + 100 * s, { size: 40, color: '#ff5fa8', stroke: '#fff' });
    },
    down(p) {
      if (cheer > 0) return;
      layout();
      const loose = parts.filter((o) => !o.placed);
      for (let i = loose.length - 1; i >= 0; i--) {
        const o = loose[i];
        if (hit(p, { x: o.tx - 10, y: o.ty - 10, w: o.w * o.ts + 20, h: o.h * o.ts + 20 })) {
          held = o;
          held.x = p.x;
          held.y = p.y;
          g.sfx('pick');
          return;
        }
      }
    },
    move(p) {
      if (!held) return;
      held.x = p.x;
      held.y = p.y;
    },
    up() {
      if (!held) return;
      const { s, ox, oy } = layout();
      const slot = slots
        .filter((sl) => !sl.filled && sl.shape === held.shape)
        .map((sl) => ({ sl, d: Math.hypot(ox + (sl.x + sl.w / 2) * s - held.x, oy + (sl.y + sl.h / 2) * s - held.y) }))
        .sort((x, y) => x.d - y.d)[0];
      if (slot && slot.d < 70 * s) {
        slot.sl.filled = true;
        held.placed = true;
        placed += 1;
        g.sfx('place');
        g.pop('カチッ！', held.x, held.y - 30);
        if (slots.every((sl) => sl.filled)) {
          done += 1;
          cheer = 1;
          g.sfx('great');
          g.burst(g.w / 2, oy + 100 * s);
        }
      } else g.sfx('pop');
      held = null;
    },
    result: () => ({ score: placed, stars: starsFromScore(done, [1, 3, 5]), label: `${done}この かぐを くみたてたよ` }),
  };
}

// ---------- ゲームセンター ----------
const MACHINES = [['#ff8fb7', 'ピンク'], ['#7cc6f2', 'あお'], ['#ffd25e', 'きいろ'], ['#7fd8b0', 'みどり']];

export function gameCenterGame(g) {
  let prize = null;
  let score = 0;
  let combo = 0;
  let time = 0;
  let shake = [0, 0, 0, 0];
  let flying = [];
  const count = () => (score >= 10 ? 4 : 3);
  const layout = () => {
    const a = g.area;
    const u = unit(g);
    const n = count();
    const mw = Math.min(170, (g.w - 30) / n - 12);
    const mh = Math.min(150, a.h * 0.32);
    const machines = Array.from({ length: n }, (_, i) => ({ i, x: (g.w - n * (mw + 12) + 12) / 2 + i * (mw + 12), y: a.y + a.h - mh - 6, w: mw, h: mh }));
    return { a, u, machines, startY: a.y + 30 };
  };
  const newPrize = () => {
    const { startY } = layout();
    prize = { c: Math.floor(g.rng() * count()), y: startY, shape: pick(g.rng, ['bear', 'ball', 'star']) };
  };
  newPrize();

  function drawPrize(ctx, x, y, c, shape, s) {
    const col = MACHINES[c][0];
    if (shape === 'star') {
      ctx.save();
      ctx.translate(x, y);
      poly(ctx, Array.from({ length: 10 }, (_, k) => [Math.cos(-Math.PI / 2 + k * Math.PI / 5) * (k % 2 ? 14 : 30) * s, Math.sin(-Math.PI / 2 + k * Math.PI / 5) * (k % 2 ? 14 : 30) * s]), col);
      ctx.restore();
    } else if (shape === 'ball') {
      circ(ctx, x, y, 26 * s, col);
      ell(ctx, x - 8 * s, y - 9 * s, 8 * s, 5 * s, 'rgba(255,255,255,.7)', null);
    } else {
      circ(ctx, x - 18 * s, y - 18 * s, 10 * s, col);
      circ(ctx, x + 18 * s, y - 18 * s, 10 * s, col);
      circ(ctx, x, y, 26 * s, col);
      circ(ctx, x - 8 * s, y - 4 * s, 3 * s, OUT, null);
      circ(ctx, x + 8 * s, y - 4 * s, 3 * s, OUT, null);
      ell(ctx, x, y + 8 * s, 8 * s, 5 * s, '#fff8ec', OUT, 1.2);
    }
  }

  function sortInto(i) {
    if (!prize || i >= count()) return;
    const L = layout();
    const m = L.machines[i];
    if (prize.c !== i) {
      shake[i] = 0.3;
      combo = 0;
      g.pop('ちがうよ〜', m.x + m.w / 2, m.y - 20, '#8a6bbf');
      g.sfx('bad');
      return;
    }
    score += 1;
    combo += 1;
    flying.push({ ...prize, x: g.w / 2, tx: m.x + m.w / 2, ty: m.y + m.h * 0.4, k: 0 });
    g.sfx('note', 660 + Math.min(combo, 8) * 80);
    if (combo % 5 === 0) g.pop(`${combo}れんぞく！`, g.w / 2, L.startY + 60, '#ff5fa8');
    newPrize();
  }

  return {
    title: '🎮 けいひんを ならべよう',
    howto: 'おちてくる けいひんを、おなじ いろの マシンに タップで いれてね（1〜4キーでも OK）。',
    duration: 40,
    hud: () => `いれた ${score}こ　れんぞく ${combo}`,
    update(dt) {
      time += dt;
      const L = layout();
      if (prize) {
        prize.y += (40 + time * 2.2) * L.u * dt;
        if (prize.y > L.machines[0].y - 30) {
          combo = 0;
          g.pop('おっと！', g.w / 2, prize.y, '#8a6bbf');
          newPrize();
        }
      }
      for (const f of flying) f.k += dt * 3;
      flying = flying.filter((f) => f.k < 1);
      shake = shake.map((v) => Math.max(0, v - dt));
    },
    draw(ctx) {
      const { u, machines } = layout();
      shopWall(ctx, g, 'game', '#2e2a55', '#4b3b7c');
      for (let i = 0; i < 30; i++) circ(ctx, (i * 97) % g.w, g.area.y + (i * 53) % (g.area.h * 0.6), 2, ['#ff7bd5', '#5ef0ff', '#ffe27a'][i % 3], null);
      for (const m of machines) {
        const sx = !g.reduced && shake[m.i] > 0 ? Math.sin(time * 60) * 5 : 0;
        const col = MACHINES[m.i][0];
        box(ctx, m.x + sx, m.y, m.w, m.h, 16, col);
        box(ctx, m.x + 10 + sx, m.y + 12, m.w - 20, m.h * 0.5, 10, 'rgba(255,255,255,.6)');
        line(ctx, m.x + m.w / 2 + sx, m.y + 12, m.x + m.w / 2 + sx, m.y + 34, '#5b6c88', 3);
        text(ctx, `${m.i + 1} ${MACHINES[m.i][1]}`, m.x + m.w / 2 + sx, m.y + m.h - 22, { size: Math.min(18, m.w / 6), color: '#fff', stroke: shade(col, -0.35) });
      }
      if (prize) {
        ctx.setLineDash([6, 8]);
        line(ctx, g.w / 2, g.area.y, g.w / 2, prize.y - 30, 'rgba(255,255,255,.4)', 2);
        ctx.setLineDash([]);
        drawPrize(ctx, g.w / 2, prize.y, prize.c, prize.shape, 1.4 * u);
      }
      for (const f of flying) drawPrize(ctx, f.x + (f.tx - f.x) * f.k, f.y + (f.ty - f.y) * f.k - Math.sin(f.k * Math.PI) * 60, f.c, f.shape, (1.4 - f.k * 0.6) * u);
    },
    down(p) {
      const m = layout().machines.find((o) => hit(p, o));
      if (m) sortInto(m.i);
    },
    key(e) {
      const i = Number(e.key) - 1;
      if (i >= 0) sortInto(i);
    },
    result: () => ({ score, stars: starsFromScore(score, [10, 20, 30]), label: `けいひんを ${score}こ ならべたよ` }),
  };
}

void counter;
