import { JOBS } from '../data/world.js';
import { drawCar } from '../render/car.js';
import { drawPerson } from '../render/character.js';
import { box, circ, ell, line, poly, text, star, heart, sparkle, gradient, OUT } from '../render/paint.js';
import {
  workResult, wrapOrder, correctStep, spellOrder, paintOrder, mixPaint,
  toyGoal, windAmount, inRing, rustSpots, scrub, polished, wireBoard, wireStep, connected,
} from '../sim/minigames.js';
import { shopWall, counter, unit, hit, uiButton, bubble, randomLook } from './kit.js';

const colors = ['#ff6177', '#479df5', '#ffda42', '#63dfa8', '#c689ff'];
const paints = [...colors.slice(0, 3), '#ffffff'];

// Keep the completed work visible briefly before accepting another order.
function shift(g, id, duration, next) {
  let score = 0;
  let pause = 0;
  return {
    title: JOBS[id].name,
    howto: JOBS[id].howto,
    duration,
    hud: () => 'かんせい ' + score + 'こ',
    result: () => workResult(id, score),
    get pause() { return pause; },
    finish(ok = true) {
      if (pause) return;
      if (ok) {
        score++;
        g.burst(g.w / 2, g.area.y + g.area.h * 0.4);
      }
      g.sfx(ok ? 'coin' : 'bad');
      pause = 0.85;
    },
    update(dt) {
      if (!pause) return;
      pause = Math.max(0, pause - dt);
      if (!pause) next(score);
    },
  };
}

function layout(g) {
  const { y, h } = g.area;
  const step = Math.min(132, (g.w - 16) / 4);
  const height = Math.min(108, h * 0.21);
  const top = y + h * 0.81 - height / 2;
  const buttons = [0, 1, 2, 3].map(i => ({
    x: g.w / 2 + step * (i - 2) + 4, y: top, w: step - 8, h: height,
  }));
  return { buttons, top, x: g.w / 2, y, h, mid: y + h * 0.36 };
}

function choices(g, job, choose) {
  return {
    down(p) {
      const i = layout(g).buttons.findIndex(r => hit(p, r));
      if (!job.pause && i >= 0) choose(i);
    },
    key(e) {
      if (!job.pause && !e.repeat && /^[1-4]$/.test(e.key)) choose(Number(e.key) - 1);
    },
  };
}

function tray(ctx, g, hint, draw, selected, flash = -1) {
  const { x, top, buttons } = layout(g);
  text(ctx, hint, x, top - 25, { size: 19, stroke: '#fff' });
  buttons.forEach((r, i) => {
    const on = selected === i;
    if (flash === i) box(ctx, r.x - 5, r.y - 7, r.w + 10, r.h + 14, 21, '#fff980', '#ff9834', 4);
    uiButton(ctx, r, '', { on, fill: on ? '#ffe9a2' : '#fffaf0' });
    const cx = r.x + r.w / 2;
    draw(cx, r.y + r.h / 2, Math.min(r.w, r.h) * 0.32, i);
    text(ctx, String(i + 1), cx, r.y + r.h + 18, { size: 16, stroke: '#fff' });
  });
}

function gem(ctx, i, x, y, r) {
  const c = colors[i];
  if (i === 0) heart(ctx, x, y, r, c);
  if (i === 1) poly(ctx, [[x, y-r], [x+r*0.8, y], [x, y+r], [x-r*0.8, y]], c);
  if (i === 2) star(ctx, x, y, r, c);
  if (i === 3) circ(ctx, x, y, r * 0.83, c);
  circ(ctx, x - r * 0.23, y - r * 0.25, r * 0.13, '#fff', null);
}

function wrapping(ctx, part, i, x, y, r) {
  if (part === 2) return gem(ctx, i, x, y, r);
  if (part === 1) {
    for (const d of [-1, 1]) {
      ell(ctx, x + d * r * 0.55, y, r * 0.54, r * 0.55, colors[i]);
    }
    return circ(ctx, x, y, r * 0.34, colors[i]);
  }
  box(ctx, x-r, y-r*0.8, 2*r, 1.6*r, 5, colors[i]);
  for (let j = -1; j <= 1; j++) {
    const a = j * r * 0.56;
    if (i === 0) {
      for (const k of [-1, 1]) circ(ctx, x+a, y+k*r*0.32, r*0.15, '#fff', null);
    }
    if (i === 1) line(ctx, x+a, y-r*0.68, x+a, y+r*0.68, '#fff', r*0.2);
    if (i === 2) star(ctx, x+a, y, r*0.26, '#fff', null);
    if (i === 3) line(ctx, x-r*0.86, y+a, x+r*0.86, y+a, '#fff', r*0.16);
  }
}

function customer(ctx, g, look, done) {
  const { x, mid, h } = layout(g);
  const s = Math.min(1.9, h / 230, g.w / 320);
  drawPerson(ctx, x - Math.min(205, g.w * 0.34), mid + 42*s, s, look,
    { t: g.t, reduced: g.reduced, action: done ? 'cheer' : 'idle' });
}

function zakka(g) {
  let order = wrapOrder(g.rng, 0);
  let part = 0;
  let look = randomLook(g.rng);
  const job = shift(g, 'zakka', 45, score => {
    order = wrapOrder(g.rng, score, order);
    part = 0;
    look = randomLook(g.rng);
  });
  function choose(i) {
    if (!correctStep(order, part, i)) {
      g.sfx('bad');
      return g.pop('みほんを みてね', g.w / 2, layout(g).top - 66);
    }
    part++;
    if (part === 3) job.finish();
    else g.sfx('place');
  }
  return {
    ...job,
    ...choices(g, job, choose),
    draw(ctx) {
      const { x, mid, top, h } = layout(g);
      shopWall(ctx, g, 'zakka', '#ffe6ec', '#ffbfd6');
      customer(ctx, g, look, job.pause);
      counter(ctx, g.w, top - 57);
      const r = Math.min(39, g.w / 15, h / 13);
      const cx = x + r;
      const cy = mid - r * 0.9;
      bubble(ctx, cx-4.7*r, cy-1.7*r, 9.4*r, 3.4*r);
      if (job.pause) {
        const scale = g.reduced ? 1 : 1 + Math.sin(job.pause / 0.85 * Math.PI) * 0.22;
        wrapping(ctx, 0, order[0], cx, cy + 6, r * 1.3 * scale);
        line(ctx, cx, cy-r+6, cx, cy+r+6, colors[order[1]], r*0.45);
        wrapping(ctx, 1, order[1], cx, cy-r, r*0.7);
        wrapping(ctx, 2, order[2], cx, cy+7, r*0.52);
      } else {
        order.forEach((value, i) => {
          const px = cx + (i - 1) * r * 3;
          if (i <= part) box(ctx, px-1.32*r, cy-1.35*r, r*2.64, r*2.7, 12,
            i === part ? '#fff4ba' : '#ccf8dd', i === part ? '#ec892a' : '#5eb680');
          wrapping(ctx, i, value, px, cy, r);
        });
      }
      tray(ctx, g, ['かみを えらぼう', 'りぼんは どれ？', 'しーるを はろう', 'つつめたよ！'][part],
        (a, b, size, i) => wrapping(ctx, part % 3, i, a, b, size));
    },
  };
}

function kuruma(g) {
  let order = paintOrder(g.rng);
  let look = randomLook(g.rng);
  let first = -1;
  let paint;
  const job = shift(g, 'kuruma', 50, () => {
    order = paintOrder(g.rng, order);
    look = randomLook(g.rng);
    paint = null;
  });
  function choose(i) {
    if (first < 0 || first === i) {
      first = first === i ? -1 : i;
      g.sfx('place');
      return;
    }
    paint = mixPaint(first, i);
    first = -1;
    if (paint === order) job.finish();
    else g.sfx('bad');
  }
  return {
    ...job,
    ...choices(g, job, choose),
    draw(ctx) {
      const { x, y, h, top } = layout(g);
      shopWall(ctx, g, 'kuruma', '#bcefff', '#98d0df');
      customer(ctx, g, look, job.pause);
      counter(ctx, g.w, top - 56, '#a1c5ce');
      const by = y + Math.max(10, h*0.13 - 38);
      bubble(ctx, x-95, by, 224, 51);
      circ(ctx, x-68, by+25, 16, order.color);
      text(ctx, order.name + 'に してね', x+34, by+25, { size: 17 });
      const drive = job.pause && !g.reduced ? (1 - job.pause / 0.85) ** 2 : 0;
      const scale = Math.min(2.5, g.w / 590 + 0.78, (top-by-120)/96);
      drawCar(ctx, x+30+drive*g.w, top-62, { id: 'mini', color: paint?.color || '#dadbe5' },
        { scale, reduced: g.reduced, t: g.t, velocity: drive*850, angle: drive * 20 });
      if (paint && paint !== order) {
        const cx = x + 30 - 4*scale;
        const cy = top - 62 - 57*scale;
        for (const d of [-1, 1]) {
          line(ctx, cx+d*11*scale, cy, cx+d*17*scale, cy-6*scale, OUT, 3);
          line(ctx, cx+d*17*scale, cy-6*scale, cx+d*23*scale, cy, OUT, 3);
        }
        ell(ctx, cx, cy+6*scale, 6*scale, 4*scale, colors[0]);
      }
      const hint = job.pause ? 'いってらっしゃい！' : first >= 0 ? 'もう ひといろ！'
        : paint ? 'あれれ？ ぬりなおそう' : 'ふたいろ まぜよう';
      tray(ctx, g, hint, (a, b, r, i) => {
        box(ctx, a-r, b-r*0.75, 2*r, 1.5*r, 9, paints[i]);
        ell(ctx, a, b-r*0.62, r, r*0.35, paints[i]);
        text(ctx, ['あか', 'あお', 'きいろ', 'しろ'][i], a, b+5, { size: 15, stroke: '#fff' });
      }, first);
    },
  };
}

function himitsu(g) {
  let misses = 0;
  let order = spellOrder(g.rng, 0);
  let time = -0.45;
  let index = 0;
  let last = -1;
  let glow = 0;
  const job = shift(g, 'himitsu', 60, score => {
    if (misses === 3) return g.end();
    order = spellOrder(g.rng, score, order);
    index = 0;
    last = -1;
    time = -0.35;
  });
  const showing = () => time < order.length * 0.85;
  function choose(i) {
    if (showing()) return;
    last = i;
    glow = 0.28;
    if (!correctStep(order, index, i)) {
      misses++;
      job.finish(false);
    } else {
      index++;
      if (index === order.length) job.finish();
      else g.sfx('place');
    }
  }
  return {
    ...job,
    ...choices(g, job, choose),
    hud: () => job.hud() + '　あと ' + (3 - misses) + 'かい',
    update(dt) {
      glow = Math.max(0, glow - dt);
      if (showing()) {
        const step = Math.floor(time / 0.85);
        time += dt;
        if (showing() && Math.floor(time / 0.85) !== step) g.sfx('place');
      }
      job.update(dt);
    },
    draw(ctx) {
      const { x, mid, h } = layout(g);
      shopWall(ctx, g, 'himitsu', '#c5b4fb', '#947ad6');
      counter(ctx, g.w, mid + h*0.1, '#a391c5');
      const flash = showing() && time >= 0 && time % 0.85 < 0.57 ? order[Math.floor(time / 0.85)] : -1;
      const lit = showing() ? flash : glow ? last : -1;
      const r = Math.min(116, h * 0.19);
      const c = colors[showing() ? flash : last] || '#bc96f6';
      for (const d of [-1, 1]) circ(ctx, x+d*r, mid, r*0.24, '#ffc867');
      ell(ctx, x, mid, r, r*0.67, '#49366a');
      ell(ctx, x, mid-r*0.35, r, r*0.35, c, '#ffe08a', 5);
      star(ctx, x, mid+r*0.29, r*0.26, '#ffe478');
      for (let j = 0; j < 5; j++) {
        const rise = g.reduced ? 0 : Math.sin(g.t*3+j)*0.1;
        circ(ctx, x+(j-2)*r*0.31, mid-r*(0.7+j%2*0.25+rise), r*0.09, c, '#fff');
      }
      if (lit >= 0) {
        circ(ctx, x, mid-r*1.13, r*0.49, '#fffbd4', '#ffb54a', 4);
        gem(ctx, lit, x, mid-r*1.13, r*0.39);
      }
      const hint = job.pause ? index === order.length ? 'だいせいこう！' : 'おしい！'
        : showing() ? 'よく みてね　' + order.length + 'こ' : 'おしてね　' + index + ' / ' + order.length;
      tray(ctx, g, hint, (a, b, size, i) => gem(ctx, i, a, b, size), lit, lit);
    },
  };
}

function dougu(g) {
  let pickaxe = false;
  let rust = rustSpots(g.rng, pickaxe);
  let total = rust.length;
  let prev;
  const job = shift(g, 'dougu', 45, score => {
    pickaxe = Boolean(score % 2);
    rust = rustSpots(g.rng, pickaxe);
    total = rust.length;
  });
  function tool() {
    const { x, y, h } = layout(g);
    return { x, y: y + h*0.39, s: Math.min(g.w / 260, (h-62) / 200, 3) };
  }
  function local(p) {
    const t = tool();
    return { x: (p.x-t.x)/t.s, y: (p.y-t.y)/t.s };
  }
  function rub(a, b) {
    const rest = scrub(rust, a, b);
    if (rest.length === rust.length) return;
    rust = rest;
    if (polished(rust.length, total)) {
      rust = [];
      prev = null;
      job.finish();
    } else g.sfx('place');
  }
  return {
    ...job,
    down(p) {
      if (!job.pause) prev = local(p);
    },
    move(p) {
      if (!prev || job.pause) return;
      const b = local(p);
      if (Math.hypot(b.x-prev.x, b.y-prev.y) < 2) return;
      const a = prev;
      prev = b;
      rub(a, b);
    },
    up() { prev = null; },
    key(e) {
      if (!job.pause && e.key === ' ') rub(rust[0], rust[0]);
    },
    draw(ctx) {
      const { x, y, s } = tool();
      shopWall(ctx, g, 'dougu', '#fff3c5', '#f5d8ae');
      counter(ctx, g.w, y - 78*s);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      box(ctx, -118, -67, 236, 192, 19, '#507478', '#fff4d2', 4);
      box(ctx, -10, 0, 20, 109, 7, '#dc9553');
      box(ctx, -23, 87, 46, 26, 9, '#ffbf3a');
      box(ctx, -14, 94, 28, 11, 4, '#507478');
      const metal = gradient(ctx, -65, -30, 135, 55, '#8299be', '#fff', '#9cb9ce');
      if (pickaxe) {
        poly(ctx, [[-110,35], [-73,-6], [-21,-24], [21,-24], [73,-6], [110,35],
          [62,18], [0,13], [-62,18]], metal);
        box(ctx, -24, -28, 48, 57, 7, metal);
      } else {
        poly(ctx, [[-76,-47], [76,-47], [76,15], [43,48], [0,58], [-43,48], [-76,15]], metal);
        line(ctx, 0, 7, 0, 48, '#8295b5', 9);
      }
      for (const p of rust) {
        circ(ctx, p.x, p.y, 8, '#994820', null);
        circ(ctx, p.x-2, p.y-1, 5, '#c46a34', null);
        circ(ctx, p.x+3, p.y+3, 2, '#773924', null);
      }
      if (prev) box(ctx, prev.x-20, prev.y-12, 40, 24, 7, '#ffe77e');
      if (job.pause) {
        for (const d of [-1, 1]) sparkle(ctx, d*53, d*14, 18, '#fff570');
      }
      ctx.restore();
      const percent = Math.floor(100*(1-rust.length/total));
      text(ctx, job.pause ? 'ぴかぴか！' : 'こすろう（スペース） ' + percent + '％', x, g.area.y+24, { size: 18, stroke: '#fff' });
    },
  };
}

function toy(g) {
  let goal = toyGoal(g.rng);
  let amount = 0;
  let walked = 0;
  let walking = false;
  let angle = null;
  let held = false;
  const job = shift(g, 'toy', 45, () => {
    goal = toyGoal(g.rng);
    amount = 0;
    walked = 0;
  });
  function track() {
    const { x, y, h } = layout(g);
    const step = Math.min((g.w-88)/10, 80);
    return { x, y: y+h*0.69, road: y+h*0.27, r: Math.min(115, h*0.195), step, start: x-step*5 };
  }
  function release() {
    angle = null;
    held = false;
    if (amount && !job.pause) walking = true;
  }
  return {
    ...job,
    down(p) {
      const { x, y, r } = track();
      if (walking || held || job.pause || Math.hypot(p.x-x, p.y-y) > r*1.35) return;
      angle = Math.atan2(p.y-y, p.x-x);
    },
    move(p) {
      if (angle === null) return;
      const { x, y, r } = track();
      if (Math.hypot(p.x-x, p.y-y) < r*0.25) return;
      const a = Math.atan2(p.y-y, p.x-x);
      amount = windAmount(amount, a-angle);
      angle = a;
    },
    up() {
      if (angle !== null) release();
    },
    key(e) {
      if (!walking && !job.pause && angle === null && e.key === ' ' && !e.repeat) held = true;
    },
    keyUp(e) {
      if (held && e.key === ' ') release();
    },
    update(dt) {
      job.update(dt);
      if (held) amount = Math.min(10, amount + dt*3);
      if (!walking) return;
      walked = g.reduced ? amount : Math.min(amount, walked+dt*6);
      if (walked === amount) {
        walking = false;
        job.finish(inRing(amount, goal));
      }
    },
    draw(ctx) {
      const { x, y, road, r, start, step } = track();
      shopWall(ctx, g, 'toy', '#fff1bf', '#ffd79b');
      counter(ctx, g.w, road-17);
      const target = start+step*goal;
      ell(ctx, target, road, step*0.65, 14, '#d6ffca', '#248549', 5);
      const rx = start+step*walked;
      const bob = walking && !g.reduced ? Math.sin(walked*9)*4 : 0;
      for (const d of [-1, 1]) box(ctx, rx+d*11-8, road-13+d*bob, 16, 14, 5, colors[0]);
      box(ctx, rx-18, road-36, 36, 25, 6, colors[1]);
      box(ctx, rx-25, road-65+bob, 50, 33, 9, '#ffe071');
      for (const d of [-1, 1]) circ(ctx, rx+d*10, road-49+bob, 4, OUT);
      const bar = road+33;
      box(ctx, start-7, bar-10, step*10+14, 20, 10, '#fff3cf');
      box(ctx, start-5, bar-8, step*amount+10, 16, 8, '#66caff', null);
      box(ctx, target-step*0.65, bar-12, step*1.3, 24, 7, '#61ec8477', '#248549', 3);
      for (let i = 0; i <= 10; i++) line(ctx, start+i*step, bar-5, start+i*step, bar+5, OUT, 2);
      circ(ctx, x, y, r, '#fffbdb');
      circ(ctx, x, y, r*0.86, '#b3e9ef');
      ctx.save();
      ctx.translate(x, y);
      if (!g.reduced) ctx.rotate(amount*Math.PI/2);
      for (const d of [-1, 1]) {
        circ(ctx, d*r*0.42, 0, r*0.36, '#ffbe3e');
        circ(ctx, d*r*0.46, 0, r*0.18, '#b3e9ef');
      }
      circ(ctx, 0, 0, r*0.21, '#ffe897');
      ctx.restore();
      const hint = job.pause ? inRing(amount, goal) ? 'ぴったり！' : amount < goal ? 'もうすこし！' : 'まきすぎた！'
        : walking ? 'てくてく…' : 'ぐるぐる まこう（スペース ながおし）';
      text(ctx, hint, x, y+r+20, { size: 16, stroke: '#fff' });
    },
  };
}

function techno(g) {
  let board = wireBoard(g.rng, 0);
  let wires = [];
  let path = [];
  let color = -1;
  let cursor = 0;
  let keyboard = false;
  const job = shift(g, 'techno', 50, score => {
    board = wireBoard(g.rng, score);
    wires = [];
    cursor = 0;
  });
  function grid() {
    const { x, y, h } = layout(g);
    const n = board.size;
    const step = Math.min(100, (g.w-24)/n, (h-56)/n);
    const left = x - step*n/2;
    const top = y + (h-step*n)/2 - 17;
    return { n, step, left, top };
  }
  function cellAt(p) {
    const { n, step, left, top } = grid();
    const col = Math.floor((p.x-left)/step);
    const row = Math.floor((p.y-top)/step);
    return col < 0 || col >= n || row < 0 || row >= n ? -1 : row*n+col;
  }
  function cancel() {
    path = [];
    color = -1;
  }
  function begin(cell) {
    if (job.pause) return;
    color = board.ends.findIndex(pair => pair.includes(cell));
    if (color < 0) return;
    path = [cell];
    wires[color] = null;
    cursor = cell;
    g.sfx('place');
  }
  // Fill skipped cells on fast pointer moves, one orthogonal step at a time.
  function extend(cell) {
    if (cell < 0 || color < 0) return;
    const n = board.size;
    while (cursor !== cell) {
      const dx = cell%n - cursor%n;
      const dy = Math.floor(cell/n) - Math.floor(cursor/n);
      cursor += Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : n*Math.sign(dy);
      path = wireStep(board, wires, color, path, cursor);
      if (!path) {
        cancel();
        g.sfx('bad');
        return g.pop('まざっちゃう！', g.w/2, g.area.y+100);
      }
      if (connected(board, color, path)) {
        wires[color] = path;
        cancel();
        if (wires.filter(Boolean).length === n) job.finish();
        else g.sfx('place');
        return;
      }
    }
  }
  return {
    ...job,
    down(p) {
      keyboard = false;
      begin(cellAt(p));
    },
    move(p) {
      if (!keyboard) extend(cellAt(p));
    },
    up(p) {
      if (keyboard) return;
      extend(cellAt(p));
      cancel();
    },
    key(e) {
      if (job.pause) return;
      keyboard = true;
      if (e.key === ' ' || e.key === 'Enter') return color < 0 ? begin(cursor) : cancel();
      const n = board.size;
      const delta = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!delta || (delta === 1 && cursor%n === n-1) || (delta === -1 && cursor%n === 0)) return;
      const cell = cursor+delta;
      if (cell < 0 || cell >= n*n) return;
      if (color < 0) cursor = cell;
      else extend(cell);
    },
    draw(ctx) {
      shopWall(ctx, g, 'techno', '#bde8fd', '#8786ce');
      const { n, step, left, top } = grid();
      const center = i => [left+(i%n+0.5)*step, top+(Math.floor(i/n)+0.5)*step];
      box(ctx, left-7, top-7, n*step+14, n*step+14, 20, '#282d54');
      for (let i = 0; i < n*n; i++) {
        const [x, y] = center(i);
        box(ctx, x-step/2+2, y-step/2+2, step-4, step-4, 12, '#424b78', null);
        circ(ctx, x, y, 4, '#909ac0', null);
      }
      function cable(cells, i) {
        if (!cells) return;
        for (let j = 1; j < cells.length; j++) {
          line(ctx, ...center(cells[j-1]), ...center(cells[j]), colors[i], step*0.24);
        }
      }
      wires.forEach(cable);
      cable(path, color);
      board.ends.forEach((pair, i) => {
        for (const cell of pair) {
          const [x, y] = center(cell);
          circ(ctx, x, y, step*0.39, colors[i], wires[i] ? '#fff' : OUT, 3);
          text(ctx, String(i+1), x, y, { size: Math.round(step*0.36) });
        }
      });
      if (keyboard) {
        const [x, y] = center(cursor);
        box(ctx, x-step/2, y-step/2, step, step, 10, null, '#fff', 4);
      }
      text(ctx, job.pause ? 'つながった！' : 'なぞって つなごう（やじるしと スペース）',
        g.w/2, top+n*step+29, { size: Math.max(15, 18*unit(g)), stroke: '#fff' });
    },
  };
}

export const moreJobs = { zakka, techno, dougu, himitsu, toy, kuruma };
