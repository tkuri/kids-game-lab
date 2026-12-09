// Games played at home with furniture, plus the toy-robot treasure adventure in town.
import { FURNITURE } from '../data/catalog.js';
import { drawPerson } from '../render/character.js';
import { box, circ, ell, line, poly, text, glow, sparkle, star, heart, gemIcon, hueColor, OUT } from '../render/paint.js';
import { starsFromScore, judge, danceChart, heistCreate, heistStep } from '../sim/minigames.js';
import { earn } from '../sim/progress.js';
import { addToCollection } from '../sim/state.js';
import { pick } from '../sim/rng.js';
import { bg, hit, uiButton, emoji, unit } from './kit.js';

// ---------- ゲームき: crystal catch ----------
function arcadeGame(g) {
  let x = g.w / 2;
  let drops = [];
  let spawn = 0;
  let score = 0;
  let time = 0;
  const target = { x: null };
  const layout = () => {
    const a = g.area;
    const u = unit(g);
    return { a, u, y: a.y + a.h - 50 * u, bw: 110 * u };
  };
  return {
    title: '🕹 クリスタル キャッチ',
    howto: 'ゆびで バスケットを うごかして、おちてくる クリスタルを キャッチ！ にじいろは 5てん！',
    duration: 30,
    hud: () => `${score}てん`,
    update(dt) {
      time += dt;
      const { a, u, y, bw } = layout();
      const kx = (g.app.keys.has('arrowright') || g.app.keys.has('d') ? 1 : 0) - (g.app.keys.has('arrowleft') || g.app.keys.has('a') ? 1 : 0);
      if (kx) x += kx * 520 * u * dt;
      else if (target.x !== null) x += (target.x - x) * Math.min(1, dt * 14);
      x = Math.max(bw / 2, Math.min(g.w - bw / 2, x));
      spawn -= dt;
      if (spawn <= 0) {
        const r = g.rng();
        drops.push({ x: 30 + g.rng() * (g.w - 60), y: a.y - 20, kind: r < 0.08 ? 'rainbow' : r < 0.25 ? 'rock' : 'gem', color: pick(g.rng, ['#ff9cc0', '#8cc8f2', '#b9a3ef', '#8fdcc0', '#ffd84a']), v: (180 + time * 5 + g.rng() * 60) * u });
        spawn = Math.max(0.28, 0.65 - time * 0.01);
      }
      for (const d of drops) {
        d.y += d.v * dt;
        if (!d.done && d.y > y - 20 && d.y < y + 20 && Math.abs(d.x - x) < bw / 2) {
          d.done = true;
          if (d.kind === 'rock') {
            g.pop('ゴツン', d.x, y - 50, '#8a7f99');
            g.sfx('bad');
          } else {
            const pts = d.kind === 'rainbow' ? 5 : 1;
            score += pts;
            g.pop(`+${pts}`, d.x, y - 50, d.kind === 'rainbow' ? '#ff5fa8' : '#3db48a');
            g.sfx('note', d.kind === 'rainbow' ? 1400 : 900 + (score % 5) * 80);
            if (d.kind === 'rainbow') g.burst(d.x, y - 30);
          }
        }
      }
      drops = drops.filter((d) => !d.done && d.y < g.h + 40);
    },
    draw(ctx) {
      const { a, u, y, bw } = layout();
      bg(ctx, g.w, g.h, '#1d1b3f', '#3a2b6b');
      for (let i = 0; i < 40; i++) sparkle(ctx, (i * 113) % g.w, a.y + (i * 71) % a.h, 2 + (i % 3), 'rgba(255,255,255,.6)');
      for (const d of drops) {
        if (d.kind === 'rock') ell(ctx, d.x, d.y, 18 * u, 15 * u, '#8a7f99');
        else gemIcon(ctx, d.x, d.y, (d.kind === 'rainbow' ? 22 : 16) * u, d.kind === 'rainbow' ? 'rainbow' : d.color, g.t);
      }
      box(ctx, x - bw / 2, y - 14 * u, bw, 40 * u, 12, '#ffb347');
      for (let i = 1; i < 5; i++) line(ctx, x - bw / 2 + (bw / 5) * i, y - 12 * u, x - bw / 2 + (bw / 5) * i, y + 24 * u, '#d9862a', 2);
    },
    down(p) {
      target.x = p.x;
    },
    move(p) {
      target.x = p.x;
    },
    result() {
      const s = g.state;
      const best = score > (s.stats.gameBest || 0);
      if (best) s.stats.gameBest = score;
      return { score, stars: starsFromScore(score, [12, 25, 40]), label: `${score}てん${best ? '　じこベスト！' : ''}` };
    },
  };
}

// ---------- ダンス: four-lane rhythm ----------
const LANES = [['←', '#ff9cc0', 'arrowleft'], ['↓', '#8cc8f2', 'arrowdown'], ['↑', '#8fdcc0', 'arrowup'], ['→', '#ffd84a', 'arrowright']];

function danceGame(g) {
  const chart = danceChart(g.state.seed + g.state.day, 30);
  let time = 0;
  let score = 0;
  let combo = 0;
  let flash = [0, 0, 0, 0];
  const layout = () => {
    const a = g.area;
    const lw = Math.min(110, (g.w - 40) / 4);
    const x0 = g.w / 2 - lw * 2;
    const hitY = a.y + a.h - 70;
    return { a, lw, x0, hitY, speed: (a.h - 100) / 1.6 };
  };
  function press(lane) {
    const note = chart.filter((n) => !n.done && n.lane === lane).sort((x, y) => Math.abs(x.t - time) - Math.abs(y.t - time))[0];
    flash[lane] = 0.15;
    if (!note) return;
    const j = judge(note.t - time, 0.09, 0.2);
    const { lw, x0, hitY } = layout();
    if (j === 'miss') return;
    note.done = true;
    combo += 1;
    score += j === 'perfect' ? 3 : 2;
    g.pop(j === 'perfect' ? 'パーフェクト！' : 'グッド！', x0 + lw * lane + lw / 2, hitY - 40, j === 'perfect' ? '#ff5fa8' : '#3db48a');
    g.sfx('note', [523, 659, 784, 1047][lane]);
  }
  return {
    title: '💃 ダンスフロア',
    howto: 'やじるしが したの わに かさなったら タップ！ キーボードの やじるしキーでも おどれるよ。',
    duration: 31,
    hud: () => `${score}てん　コンボ ${combo}`,
    update(dt) {
      time += dt;
      flash = flash.map((f) => Math.max(0, f - dt));
      for (const n of chart) {
        if (!n.done && !n.missed && time - n.t > 0.22) {
          n.missed = true;
          combo = 0;
        }
      }
    },
    draw(ctx) {
      const { a, lw, x0, hitY, speed } = layout();
      bg(ctx, g.w, g.h, '#2b1f4f', '#5b3d8a');
      if (!g.reduced) for (let i = 0; i < 6; i++) glow(ctx, (i * 211 + time * 60) % g.w, a.y + 60 + (i % 3) * 60, 90, hueColor(time * 40 + i * 60), 0.25);
      drawPerson(ctx, Math.max(70, x0 - 70), a.y + a.h - 10, 1.3, g.state.player.look, { t: g.t, action: 'dance', reduced: g.reduced });
      for (let l = 0; l < 4; l++) {
        const x = x0 + lw * l;
        box(ctx, x + 4, a.y, lw - 8, a.h, 12, 'rgba(255,255,255,.08)', null);
        circ(ctx, x + lw / 2, hitY, lw * 0.36, flash[l] > 0 ? LANES[l][1] : 'rgba(255,255,255,.18)', '#fff', 3);
        text(ctx, LANES[l][0], x + lw / 2, hitY, { size: 26, color: '#fff' });
      }
      for (const n of chart) {
        if (n.done || n.missed) continue;
        const y = hitY - (n.t - time) * speed;
        if (y < a.y - 30 || y > g.h) continue;
        circ(ctx, x0 + lw * n.lane + lw / 2, y, lw * 0.3, LANES[n.lane][1]);
        text(ctx, LANES[n.lane][0], x0 + lw * n.lane + lw / 2, y, { size: 22, color: OUT });
      }
    },
    down(p) {
      const { lw, x0 } = layout();
      const lane = Math.floor((p.x - x0) / lw);
      if (lane >= 0 && lane < 4) press(lane);
    },
    key(e) {
      const lane = LANES.findIndex((l) => l[2] === e.key.toLowerCase());
      const alt = ['a', 's', 'w', 'd'].indexOf(e.key.toLowerCase());
      if (!e.repeat && (lane >= 0 || alt >= 0)) press(lane >= 0 ? lane : alt);
    },
    result() {
      const s = g.state;
      const best = score > (s.stats.danceBest || 0);
      if (best) s.stats.danceBest = score;
      return { score, stars: starsFromScore(score, [20, 45, 70]), label: `${score}てん${best ? '　じこベスト！' : ''}` };
    },
  };
}

// ---------- えいが: a short animated film, popcorn optional ----------
function movieGame(g) {
  let time = 0;
  let pops = 0;
  const film = (ctx, x, y, w, h) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    bg(ctx, w, h, '#14163a', '#3a2b6b');
    ctx.translate(x, y);
    for (let i = 0; i < 30; i++) sparkle(ctx, ((i * 97) - time * 40 * (1 + (i % 3))) % w + (i * 97 < time * 40 ? w : 0), (i * 37) % h, 2 + (i % 3), '#fff');
    // A little rocket carries our heroine to a candy planet.
    const k = Math.min(1, time / 11);
    circ(ctx, w * 0.82, h * 0.55, h * 0.22 * (0.4 + k * 0.6), '#ffb3e0');
    ell(ctx, w * 0.82, h * 0.55, h * 0.34 * (0.4 + k * 0.6), h * 0.05, null, '#ffe27a', 4);
    const rx = w * (0.1 + k * 0.55);
    const ry = h * 0.55 + Math.sin(time * 3) * 12;
    poly(ctx, [[rx - 40, ry - 16], [rx + 30, ry - 16], [rx + 56, ry], [rx + 30, ry + 16], [rx - 40, ry + 16]], '#f2f4fa');
    circ(ctx, rx + 10, ry, 10, '#8cc8f2');
    poly(ctx, [[rx - 40, ry - 8], [rx - 60 - Math.sin(time * 30) * 8, ry], [rx - 40, ry + 8]], '#ffb347', null);
    if (time > 11) {
      drawPerson(ctx, w * 0.78, h * 0.36, 0.7, g.state.player.look, { t: g.t, action: 'cheer' });
      text(ctx, 'おしまい', w / 2, h * 0.2, { size: 28, color: '#fff' });
    }
    ctx.restore();
  };
  return {
    title: '🎬 えいがの じかん',
    howto: 'すきに みてね。ポップコーンを タップすると たべられるよ。',
    duration: 14,
    hud: () => `ポップコーン ${pops}こ`,
    update(dt) {
      time += dt;
    },
    draw(ctx) {
      const a = g.area;
      bg(ctx, g.w, g.h, '#1a1020', '#2a1830');
      const w = Math.min(g.w - 40, (a.h - 120) * 1.7);
      const h = w / 1.7;
      film(ctx, (g.w - w) / 2, a.y + 16, w, h);
      box(ctx, g.w / 2 - 60, a.y + a.h - 100, 120, 90, 14, '#e5485f');
      for (let i = 0; i < 4; i++) box(ctx, g.w / 2 - 60 + i * 30, a.y + a.h - 100, 15, 90, 0, '#fff', null);
      for (let i = 0; i < 9; i++) circ(ctx, g.w / 2 - 44 + (i % 5) * 22, a.y + a.h - 104 - Math.floor(i / 5) * 12, 11, '#fff6dc');
    },
    down(p) {
      if (p.y > g.area.y + g.area.h - 130) {
        pops += 1;
        g.sfx('pop');
        g.pop('もぐもぐ', p.x, p.y - 30);
      }
    },
    result: () => ({ score: pops, stars: 3, label: 'たのしい えいがだったね！' }),
  };
}

// ---------- ぼうえんきょう: connect the stars ----------
const CONSTELLATIONS = [
  { name: 'ハートざ', pts: [[0.5, 0.85], [0.2, 0.5], [0.25, 0.25], [0.4, 0.2], [0.5, 0.35], [0.6, 0.2], [0.75, 0.25], [0.8, 0.5]] },
  { name: 'ねこざ', pts: [[0.25, 0.8], [0.25, 0.35], [0.32, 0.15], [0.42, 0.3], [0.58, 0.3], [0.68, 0.15], [0.75, 0.35], [0.75, 0.8]] },
  { name: 'ロケットざ', pts: [[0.5, 0.1], [0.65, 0.35], [0.65, 0.7], [0.8, 0.88], [0.2, 0.88], [0.35, 0.7], [0.35, 0.35]] },
];

function starsGame(g) {
  let idx = 0;
  let step = 0;
  let shown = 0;
  let done = 0;
  const order = [0, 1, 2].sort(() => g.rng() - 0.5);
  const cur = () => CONSTELLATIONS[order[idx]];
  const layout = () => {
    const a = g.area;
    const s = Math.min(g.w - 40, a.h - 40);
    return { ox: (g.w - s) / 2, oy: a.y + 20, s };
  };
  const pos = (pt) => {
    const { ox, oy, s } = layout();
    return { x: ox + pt[0] * s, y: oy + pt[1] * s };
  };
  return {
    title: '🔭 ほしを つなごう',
    howto: '1から じゅんばんに ほしを タップして、せいざを つくろう！',
    duration: 0,
    hud: () => `せいざ ${done}/3`,
    update(dt) {
      if (shown > 0) {
        shown -= dt;
        if (shown <= 0) {
          idx += 1;
          step = 0;
          if (idx >= 3) g.end();
        }
      }
    },
    draw(ctx) {
      bg(ctx, g.w, g.h, '#0d1030', '#2b2d6b');
      for (let i = 0; i < 60; i++) sparkle(ctx, (i * 137) % g.w, g.area.y + (i * 89) % g.area.h, 1.5 + (i % 3), 'rgba(255,255,255,.5)');
      if (idx >= 3) return;
      const pts = cur().pts.map(pos);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffe27a';
      ctx.beginPath();
      for (let i = 0; i < step; i++) {
        if (i === 0) ctx.moveTo(pts[0].x, pts[0].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      if (shown > 0) ctx.closePath();
      ctx.stroke();
      pts.forEach((p, i) => {
        const next = i === step;
        if (next && !g.reduced) glow(ctx, p.x, p.y, 40, '#fff6b0', 0.6);
        star(ctx, p.x, p.y, next ? 16 : 11, i < step ? '#ffe27a' : '#ffffff', null);
        if (i >= step) text(ctx, `${i + 1}`, p.x, p.y + 26, { size: 16, color: '#cfd8ff' });
      });
      if (shown > 0) text(ctx, `「${cur().name}」が できた！`, g.w / 2, g.area.y + g.area.h - 30, { size: 26, color: '#ffe27a', stroke: '#2b2d6b' });
    },
    down(p) {
      if (shown > 0 || idx >= 3) return;
      const target = pos(cur().pts[step]);
      if (Math.hypot(p.x - target.x, p.y - target.y) < 44) {
        step += 1;
        g.sfx('note', 600 + step * 70);
        if (step === cur().pts.length) {
          done += 1;
          shown = 1.6;
          g.sfx('great');
          g.burst(g.w / 2, g.h / 2, '#ffe27a');
        }
      }
    },
    result: () => ({ score: done, stars: Math.max(1, done), label: `せいざを ${done}こ みつけたよ` }),
  };
}

// ---------- おもちゃのやかた: sneak up on the robot guard ----------
function heistGame(g) {
  const h = heistCreate(g.state.seed + g.state.day * 13);
  let holding = false;
  let won = false;
  let time = 0;
  const layout = () => {
    const a = g.area;
    const u = unit(g);
    return { a, u, floor: a.y + a.h * 0.78, x0: 90 * u, x1: g.w - 170 * u };
  };
  return {
    title: '🤖 ロボまるの たからばこ',
    howto: 'ロボまるが うしろを むいている あいだに おしっぱなしで すすもう！ こっちを みたら はなして ストップ！',
    duration: 45,
    hud: () => (h.phase === 'look' ? '🔴 ストップ！' : h.phase === 'turning' ? '🟡 そろそろ ふりむくよ…' : '🟢 いまだ！ すすめ〜'),
    update(dt) {
      time += dt;
      if (won) return;
      const ev = heistStep(h, dt, holding);
      if (ev === 'caught') {
        g.pop('みつかった〜！ ちょっと もどってね', g.w / 2, layout().a.y + 80, '#e0457b');
        g.sfx('bad');
      }
      if (ev === 'win') {
        won = true;
        g.sfx('great');
        g.burst(layout().x1, layout().floor - 60);
        setTimeout(() => g.end(), 700);
      }
    },
    draw(ctx) {
      const { a, u, floor, x0, x1 } = layout();
      bg(ctx, g.w, g.h, '#fff4e0', '#ffe2b8');
      // Toy shelves in the back
      for (let i = 0; i < g.w; i += 160 * u) {
        box(ctx, i + 10, a.y + 20, 140 * u, 12, 4, '#d9a35f', null);
        emoji(ctx, ['🧸', '🚂', '🪀', '🎲', '🪁'][Math.floor(i / (160 * u)) % 5], i + 70 * u, a.y + 4, 30 * u);
      }
      ctx.fillStyle = '#e8c49a';
      ctx.fillRect(0, floor, g.w, g.h - floor);
      for (let i = 0; i < g.w; i += 60) box(ctx, i, floor, 58, 10, 2, '#d9b088', null);
      // Treasure chest and the guard
      const cx = x1 + 80 * u;
      box(ctx, cx - 40 * u, floor - 56 * u, 80 * u, 56 * u, 10, won ? '#ffd84a' : '#c98d58');
      box(ctx, cx - 44 * u, floor - 70 * u, 88 * u, 22 * u, 10, '#e0a35f');
      if (won && !g.reduced) glow(ctx, cx, floor - 70 * u, 90 * u, '#fff6b0', 0.8);
      const gx = x1 + 10 * u;
      const looking = h.phase === 'look';
      ctx.save();
      ctx.translate(gx, floor);
      box(ctx, -30 * u, -110 * u, 60 * u, 70 * u, 14, '#cfd8e6');
      box(ctx, -26 * u, -170 * u, 52 * u, 54 * u, 14, '#dfe6f0');
      line(ctx, 0, -170 * u, 0, -188 * u, OUT, 3);
      circ(ctx, 0, -192 * u, 6 * u, looking ? '#ff5f5f' : h.phase === 'turning' ? '#ffd84a' : '#7fd8b0');
      if (looking) {
        circ(ctx, -10 * u, -144 * u, 7 * u, '#3c3f58');
        circ(ctx, 10 * u, -144 * u, 7 * u, '#3c3f58');
        ell(ctx, 0, -128 * u, 9 * u, 4 * u, '#ff9cc0', null);
      } else {
        box(ctx, -20 * u, -152 * u, 40 * u, 14 * u, 6, '#8aa0c0', null);
      }
      box(ctx, -26 * u, -40 * u, 18 * u, 40 * u, 6, '#8aa0c0');
      box(ctx, 8 * u, -40 * u, 18 * u, 40 * u, 6, '#8aa0c0');
      ctx.restore();
      if (looking) text(ctx, 'じーっ', gx - 60 * u, floor - 200 * u, { size: 22 * u, color: '#e0457b', stroke: '#fff' });
      // Our hero tiptoes along
      const px = x0 + (x1 - x0 - 60 * u) * h.pos;
      drawPerson(ctx, px, floor, 1.25 * u, g.state.player.look, { t: g.t, action: holding && h.phase !== 'look' ? 'walk' : 'idle', phase: time * 10, facing: 1, reduced: g.reduced });
      // Progress bar
      box(ctx, 20, a.y + a.h - 40, g.w - 40, 16, 8, '#efe4d6', null);
      box(ctx, 20, a.y + a.h - 40, Math.max(16, (g.w - 40) * h.pos), 16, 8, '#ff9f43', null);
      const btn = { x: 20, y: floor + 16, w: Math.min(260, g.w - 40), h: Math.min(70, g.h - floor - 70) };
      if (btn.h > 40) uiButton(ctx, btn, holding ? 'そろり そろり…' : 'おしっぱなしで すすむ', { fill: '#ffd25e', on: holding, size: 18 });
    },
    down() {
      holding = true;
    },
    up() {
      holding = false;
    },
    key(e) {
      if (e.key === ' ' || e.key.toLowerCase() === 'arrowright' || e.key.toLowerCase() === 'd') holding = true;
    },
    keyUp(e) {
      if (e.key === ' ' || e.key.toLowerCase() === 'arrowright' || e.key.toLowerCase() === 'd') holding = false;
    },
    result: () => ({
      score: won ? 3 : 0,
      stars: won ? Math.max(1, 3 - Math.floor(h.caught / 2)) : 0,
      label: won ? 'たからばこを いただいた！' : 'ロボまる「また チャレンジしてね！」',
      title: won ? 'だいせいこう！' : 'ざんねん…',
    }),
    reward(r) {
      const s = g.state;
      if (r.score < 3) {
        return ['ロボまるが あめを くれた🍬（なんどでも チャレンジできるよ）'];
      }
      s.daily.heist = true;
      s.stats.heists += 1;
      const toys = Object.values(FURNITURE).filter((f) => f.shop === 'toy' || ['robot_deco', 'plush_big', 'pet_toy', 'trampoline', 'plush_bunny'].includes(f.id));
      const gift = toys[(s.day + s.stats.heists) % toys.length];
      s.inv.furniture[gift.id] = (s.inv.furniture[gift.id] || 0) + 1;
      addToCollection(s, 'furniture', gift.id);
      const m = earn(s, 1000);
      return [`🎁 たからばこの なかみ: ${gift.name}と ${m}えん！`, 'ロボまる「やられた〜！ また あした あそぼうね」'];
    },
  };
}

export const PLAY_GAMES = {
  arcade: arcadeGame,
  dance: danceGame,
  movie: movieGame,
  stars: starsGame,
  heist: heistGame,
};

void hit;
void heart;
