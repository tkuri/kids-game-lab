// Digging: a few satisfying taps on the rock face, glowing cracks hit harder, then the reveal.
import { TREASURES, ROCKS } from '../data/world.js';
import { FURNITURE } from '../data/catalog.js';
import { canDig, digHits, dig, hintAt, rockAt, bestTool } from '../sim/base.js';
import { giveFind } from '../sim/progress.js';
import { drawPerson, drawPet } from '../render/character.js';
import { drawItem } from '../render/furniture.js';
import { box, circ, ell, line, poly, text, glow, sparkle, gemIcon, shade } from '../render/paint.js';
import { bg, hit, uiButton, unit } from './kit.js';

const ROCK_COLORS = { dirt: '#b98a5e', stone: '#9a9aa8', hard: '#6f6a86', rainbow: '#a58bd8' };

export function digGame(g) {
  const { f, b } = g.params;
  const s = g.state;
  const rock = rockAt(f);
  const total = digHits(s, f);
  const hint = hintAt(s, f, b);
  let hp = total;
  let cracks = [];
  let crit = null;
  let swing = 0;
  let debris = [];
  let reveal = null;
  let revealT = 0;
  let shake = 0;

  const layout = () => {
    const a = g.area;
    const u = unit(g);
    const size = Math.min(a.h * 0.62, g.w * 0.5, 340);
    const rx = g.w / 2 - size / 2 + 40 * u;
    const ry = a.y + (a.h - size) / 2 - 10;
    return { a, u, size, rx, ry };
  };

  function newCrit() {
    // A glowing crack appears somewhere on the rock: hitting it counts double.
    crit = { x: 0.2 + g.rng() * 0.6, y: 0.2 + g.rng() * 0.6, life: 2.2 };
  }
  newCrit();

  function strike(p) {
    if (reveal) {
      if (revealT > 0.6) finishDig();
      return;
    }
    const { rx, ry, size } = layout();
    if (!hit(p, { x: rx - 30, y: ry - 30, w: size + 60, h: size + 60 })) return;
    let power = 1;
    const cx = rx + crit.x * size;
    const cy = ry + crit.y * size;
    if (crit && crit.life > 0 && Math.hypot(p.x - cx, p.y - cy) < Math.max(40, size * 0.14)) {
      power = 2;
      g.pop('クリティカル！', cx, cy - 30, '#ff5fa8');
      g.sfx('crit');
      g.burst(cx, cy, '#fff6b0');
    } else g.sfx('dig');
    hp -= power;
    swing = 0.25;
    shake = 0.15;
    cracks.push({ x: (p.x - rx) / size, y: (p.y - ry) / size, a: g.rng() * Math.PI });
    for (let i = 0; i < 8; i++) debris.push({ x: p.x, y: p.y, vx: (g.rng() - 0.5) * 300, vy: -100 - g.rng() * 200, life: 0.6, c: ROCK_COLORS[rock.id] });
    newCrit();
    if (hp <= 0) open();
  }

  function open() {
    const check = canDig(s, f, b);
    if (!check.ok) {
      reveal = { lines: [{ icon: 'dirt', text: check.reason }] };
      return;
    }
    const r = dig(s, f, b);
    const lines = giveFind(s, f, r.content);
    s.stats.deepestDig = Math.max(s.stats.deepestDig || 0, f);
    reveal = { lines, content: r.content };
    revealT = 0;
    const big = lines.some((l) => ['treasure', 'chest', 'blueprint', 'cave', 'pet', 'map'].includes(l.icon));
    g.sfx(big ? 'find' : 'pop');
    const { rx, ry, size } = layout();
    if (big) g.burst(rx + size / 2, ry + size / 2, '#fff6b0');
    g.app.after();
  }

  function finishDig() {
    g.end();
  }

  function drawFind(ctx, l, x, y, sz) {
    if (l.icon === 'treasure') gemIcon(ctx, x, y, sz * 0.5, TREASURES[l.id].color, g.t);
    else if (l.icon === 'chest') {
      if (l.item) {
        const def = FURNITURE[l.item];
        const sc = Math.min(sz / (def.w * 48), sz / (def.h * 48));
        ctx.save();
        ctx.translate(x - (def.w * 48 * sc) / 2, y - (def.h * 48 * sc) / 2);
        ctx.scale(sc, sc);
        drawItem(ctx, def, def.colors[0], 0, 0, def.w * 48, def.h * 48, { t: g.t });
        ctx.restore();
      } else {
        box(ctx, x - sz * 0.45, y - sz * 0.2, sz * 0.9, sz * 0.5, 8, '#c98d58');
        box(ctx, x - sz * 0.48, y - sz * 0.38, sz * 0.96, sz * 0.22, 8, '#e0a35f');
        circ(ctx, x, y - sz * 0.15, sz * 0.07, '#ffd84a');
      }
    } else if (l.icon === 'blueprint') {
      box(ctx, x - sz * 0.45, y - sz * 0.35, sz * 0.9, sz * 0.7, 6, '#5b8fd8');
      for (let i = 1; i < 4; i++) line(ctx, x - sz * 0.4, y - sz * 0.35 + i * sz * 0.17, x + sz * 0.4, y - sz * 0.35 + i * sz * 0.17, 'rgba(255,255,255,.5)', 1.5);
      text(ctx, '★', x, y, { size: sz * 0.4, color: '#fff' });
    } else if (l.icon === 'coin') {
      circ(ctx, x, y, sz * 0.3, '#ffd84a');
      text(ctx, '¥', x, y, { size: sz * 0.3, color: '#c4881a' });
    } else if (l.icon === 'pet') drawPet(ctx, x, y + sz * 0.3, sz / 40, l.pet, { t: g.t, action: 'happy', egg: l.pet === 'dragon' });
    else if (l.icon === 'map') {
      box(ctx, x - sz * 0.4, y - sz * 0.3, sz * 0.8, sz * 0.6, 4, '#f3e3c3');
      text(ctx, '✕', x + sz * 0.1, y, { size: sz * 0.3, color: '#e5485f' });
    } else if (l.icon === 'cave') {
      glow(ctx, x, y, sz * 0.6, '#c9b4ff', 0.8);
      for (let i = 0; i < 5; i++) poly(ctx, [[x - sz * 0.4 + i * sz * 0.2, y + sz * 0.3], [x - sz * 0.33 + i * sz * 0.2, y - sz * 0.2 - (i % 2) * sz * 0.15], [x - sz * 0.26 + i * sz * 0.2, y + sz * 0.3]], ['#c8b6ff', '#9fe7ff', '#ffb3e0'][i % 3]);
    } else {
      ell(ctx, x, y + sz * 0.15, sz * 0.4, sz * 0.18, '#a77f5b');
    }
  }

  return {
    title: `⛏ ${rock.name}を ほる`,
    howto: '',
    autostart: true,
    noQuitResult: true,
    duration: 0,
    hud: () => (reveal ? 'みつけた！' : `のこり ${Math.max(0, hp)}かい`),
    update(dt) {
      swing = Math.max(0, swing - dt);
      shake = Math.max(0, shake - dt);
      if (crit) crit.life -= dt;
      if (crit && crit.life <= 0 && !reveal) newCrit();
      for (const d of debris) {
        d.life -= dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 900 * dt;
      }
      debris = debris.filter((d) => d.life > 0);
      if (reveal) revealT += dt;
    },
    draw(ctx) {
      const { a, u, size, rx, ry } = layout();
      bg(ctx, g.w, g.h, '#5a4232', '#2e2018');
      // Earth texture
      for (let i = 0; i < 40; i++) ell(ctx, (i * 151) % g.w, a.y + (i * 83) % a.h, 10 + (i % 4) * 6, 6 + (i % 3) * 3, 'rgba(255,255,255,.05)', null);
      const sx = shake > 0 && !g.reduced ? Math.sin(g.t * 80) * 6 : 0;
      if (!reveal) {
        const col = ROCK_COLORS[rock.id];
        box(ctx, rx + sx, ry, size, size, 30, col, shade(col, -0.4), 4);
        for (let i = 0; i < 9; i++) ell(ctx, rx + sx + ((i * 67) % (size - 40)) + 20, ry + ((i * 97) % (size - 40)) + 20, 14, 9, shade(col, i % 2 ? 0.12 : -0.12), null);
        if (rock.id === 'rainbow' && !g.reduced) glow(ctx, rx + size / 2, ry + size / 2, size * 0.6, '#ffc2f0', 0.3);
        // The hint glows through the rock when you can see it.
        if (hint && !g.reduced) glow(ctx, rx + size / 2, ry + size / 2, size * 0.4 * (1 - hp / total) + 30, hint.color || (hint.kind === 'blueprint' ? '#8cc8f2' : hint.kind === 'chest' ? '#ffd84a' : '#c9b4ff'), 0.55);
        ctx.lineWidth = 4;
        ctx.strokeStyle = shade(ROCK_COLORS[rock.id], -0.55);
        for (const c of cracks) {
          ctx.beginPath();
          ctx.moveTo(rx + c.x * size, ry + c.y * size);
          for (let k = 1; k <= 3; k++) ctx.lineTo(rx + c.x * size + Math.cos(c.a + k) * 22 * k, ry + c.y * size + Math.sin(c.a + k * 0.7) * 22 * k);
          ctx.stroke();
        }
        if (crit && crit.life > 0) {
          const cx = rx + crit.x * size;
          const cy = ry + crit.y * size;
          const pulse = g.reduced ? 1 : 0.7 + Math.sin(g.t * 10) * 0.3;
          glow(ctx, cx, cy, 46 * pulse, '#fff6b0', 0.9);
          sparkle(ctx, cx, cy, 14, '#ffffff');
        }
        // Progress pips
        for (let i = 0; i < total; i++) circ(ctx, g.w / 2 - (total - 1) * 14 + i * 28, ry + size + 30, 9, i < total - Math.max(0, hp) ? '#ffd84a' : 'rgba(255,255,255,.25)');
        text(ctx, `${bestTool(s).name}で タップ！ ひかる ところは 2ばい！`, g.w / 2, Math.min(a.y + a.h - 16, ry + size + 62), { size: Math.min(18, g.w / 26), color: '#fff6dc' });
      } else {
        glow(ctx, g.w / 2, ry + size * 0.4, size * 0.7, '#fff6b0', Math.min(0.8, revealT));
        const sz = Math.min(160, size * 0.55) * Math.min(1, 0.4 + revealT * 2);
        const main = reveal.lines[0];
        drawFind(ctx, main, g.w / 2, ry + size * 0.35, sz);
        reveal.lines.forEach((l, i) => text(ctx, l.text, g.w / 2, ry + size * 0.35 + sz * 0.75 + i * 30, { size: Math.min(20, g.w / 24), color: '#fff', stroke: '#3a2a20' }));
        if (revealT > 0.6) uiButton(ctx, { x: g.w / 2 - 100, y: Math.min(a.y + a.h - 70, ry + size + 20), w: 200, h: 60 }, 'やった！', { fill: '#ffd25e', size: 22 });
      }
      // Our digger
      const px = Math.max(60 * u, rx - 90 * u);
      drawPerson(ctx, px, ry + size, 1.5 * u, { ...s.player.look, acc: s.player.look.acc === 'none' ? 'helmet' : s.player.look.acc }, { t: g.t, facing: 1, action: swing > 0 ? 'dig' : reveal ? 'cheer' : 'idle', phase: swing, reduced: g.reduced });
      for (const d of debris) circ(ctx, d.x, d.y, 5, d.c, null);
    },
    down: (p) => strike(p),
    key(e) {
      if (e.key === ' ' || e.key === 'Enter') {
        const { rx, ry, size } = layout();
        const target = crit && crit.life > 0 ? { x: rx + crit.x * size, y: ry + crit.y * size } : { x: rx + size / 2, y: ry + size / 2 };
        strike(target);
      }
    },
    result: () => ({ score: 1, stars: 3 }),
    skipResult() {
      g.back({ dug: { f, b } });
    },
  };
}

void ROCKS;
