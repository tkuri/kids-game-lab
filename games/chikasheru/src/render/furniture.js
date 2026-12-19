// Furniture pictures. Each drawer gets the tile rectangle r = {x, y, w, h, b (bottom), cx}
// and a palette {main, light, dark}. Everything sits on the bottom edge like a dollhouse.
import { PALETTE } from '../data/catalog.js';
import { drawRock, drawCrystalCluster, drawVine } from './scenery.js';
import { gradient, OUT, shade, rr, paint, box, circ, ell, line, poly, heart, star, sparkle, glow, hueColor } from './paint.js';

const WOOD = PALETTE.wood;
const legs = (ctx, x0, x1, top, bottom, color = WOOD.dark) => {
  box(ctx, x0, top, 5, bottom - top, 2, color);
  box(ctx, x1 - 5, top, 5, bottom - top, 2, color);
};

function lampGlow(ctx, x, y, r, on, color = '#fff2b8') {
  if (!on) return;
  glow(ctx, x, y, r * 1.35, color, 0.38, 'screen');
  glow(ctx, x, y, r * 0.58, color, 0.75, 'screen');
}

function quilt(c, x, y, w, h, p) {
  c.save();
  rr(c, x, y, w, h, h * 0.43);
  paint(c, gradient(c, 0, y, 0, h, p.light, p.main, p.dark));
  c.clip();
  c.fillStyle = '#ffffff66';
  for (let u = x; u < x + w; u += 12) c.fillRect(u, y, 5, h);
  for (let v = y + 2; v < y + h; v += 10) c.fillRect(x, v, w, 4);
  c.restore();
  box(c, x, y, 9, h, 4, p.light, p.dark, 1);
  line(c, x + 4, y + 3, x + w - 7, y + 3, '#ffffffaa', 2);
}

function cushion(c, x, y, w, h, p) {
  box(c, x, y, w, h, 9, gradient(c, 0, y, 0, h, p.light, p.main, p.dark));
  line(c, x + 6, y + 3, x + w - 6, y + 3, '#ffffff90', 2);
  if (h > 15) {
    circ(c, x + w / 2, y + h / 2 + 1, 2, p.light, null);
    circ(c, x + w / 2, y + h / 2, 1.8, p.dark, null);
  }
}

function bookcase(c, r, p, full) {
  const colors = ['#de6770', '#768dda', '#ffbe58', '#70bb91', '#9972bd', '#f195b9'];
  const step = (r.h - 6) / 3;
  box(c, r.x + 4, r.y, r.w - 8, r.h, 4, p.main);
  for (let row = 0; row < 3; row++) {
    const y = r.y + 4 + (row + 1) * step;
    box(c, r.x + 8, y - step, r.w - 16, step - 3, 2,
      gradient(c, 0, y - step, 0, step, shade(p.dark, -0.65), p.dark), null);
    let x = r.x + 9;
    for (let i = row * 7; x < r.x + r.w - 13; i++) {
      const w = 5 + i * 3 % 7;
      if (x + w > r.x + r.w - 8 || (!full && i >= row * 7 + 2)) break;
      const h = step - 6 - i * 5 % 9;
      const top = y - h - 3;
      box(c, x, top, w, h, 1, colors[i % 6], OUT, 0.85);
      line(c, x + 1.5, top + 2, x + 1.5, y - 5, '#ffffff66', 1);
      for (const v of [top + 3, y - 6]) line(c, x + 1, v, x + w - 1, v, '#ffe5a1', 1);
      if (w > 7) star(c, x + w / 2, top + h / 2, 2, '#fff6bc', null);
      x += w + 0.5;
    }
    line(c, r.x + 6, y - 2, r.x + r.w - 6, y - 2, p.light, 1.5);
  }
}

function pot(c, x, y, p) {
  const clay = p === PALETTE.green ? WOOD : p;
  const fill = gradient(c, x - 11, 0, 22, 0, clay.main, clay.light, clay.main, clay.dark);
  box(c, x - 11, y - 17, 22, 17, 5, fill);
  box(c, x - 13, y - 19, 26, 6, 3, fill);
  line(c, x - 7, y - 10, x - 7, y - 6, '#fff9de', 2);
}

function leaves(c, x, y, scale) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  for (const a of [0, -0.65, 0.72, -1.22, 1.31, -0.22]) {
    c.save();
    c.rotate(a);
    const h = a === 0 ? 30 : Math.abs(a) < 0.3 ? 15 : 21;
    ell(c, 0, -h / 2, 6, h / 2, gradient(c, 0, -h, 0, h, '#cde868', '#67b451', '#29714d'), '#425630', 1);
    line(c, 0, -h + 4, 0, -1, '#e6fa9299', 1);
    for (const d of [-4, 4]) line(c, 0, -7, d, -11, '#e6fa9299', 0.8);
    c.restore();
  }
  c.restore();
}

function plushBody(c, x, b, size, p) {
  circ(c, x, b - size, size, p.main);
  ell(c, x, b - size * 0.84, size * 0.67, size * 0.78, p.light, null);
  c.save();
  c.setLineDash([2, 2]);
  ell(c, x, b - size * 0.84, size * 0.58, size * 0.68, null, p.dark, 0.85);
  c.restore();
  for (const d of [-1, 1]) {
    ell(c, x + d * size * 0.84, b - 5, 4, 5, p.main, OUT, 1);
    ell(c, x + d * size * 0.84, b - 4, 2.5, 3, p.light, null);
  }
}

function screenGlass(c, x, y, w, h, tint) {
  glow(c, x + w / 2, y + h / 2, w, tint, 0.28, 'screen');
  box(c, x, y, w, h, 3, gradient(c, x, y, w, h, '#183053', '#421e6c', '#135782'), tint, 1.5);
  poly(c, [[x + 2, y + 2], [x + w * 0.6, y + 2], [x + 2, y + h - 3]], '#ffffff26', null);
}

function ripples(c, x, y, w, h, t) {
  for (let i = 0; i < w / 10; i++) {
    const u = x + 6 + i * 37 % (w - 14);
    const v = y + 2 + (i * 7 % (h - 3)) + Math.sin(t * 2 + i);
    line(c, u - 3, v, u + 4, v, '#efffffbb', 1.6);
    if (i % 3 === 0) circ(c, u, v - 3, 1.8, '#ffffff40', '#ffffffcf', 0.8);
  }
}

function geode(c, r, p, size, t) {
  const y = r.b - size * 0.12;
  ell(c, r.cx, y, size * 0.52, size * 0.12, '#604675');
  ell(c, r.cx, y - 2, size * 0.48, size * 0.08, p.light, p.dark, 1);
  drawCrystalCluster(c, r.cx, y - 1, size, p.main);
  glow(c, r.cx, y, size * 0.56, p.light, 0.9, 'screen');
  sparkle(c, r.cx - size * 0.24, y - size * 0.4, 4 + Math.sin(t * 3));
}

const D = {
  helm(ctx, r, p) {
    const x = r.x + 31;
    const y = r.y + 21;
    box(ctx, r.x + 6, r.b - 19, r.w - 12, 18, 5, p.main, p.dark, 2);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      line(ctx, x, y, x + Math.cos(a) * 19, y + Math.sin(a) * 19, p.dark, 3);
    }
    circ(ctx, x, y, 14, null, p.main, 5);
    circ(ctx, x, y, 4, '#efc978', p.dark, 1.5);
    line(ctx, r.x + r.w - 22, r.b - 17, r.x + r.w - 15, r.b - 34, '#6b5668', 4);
    circ(ctx, r.x + r.w - 15, r.b - 34, 5, '#e8879f', p.dark, 1.5);
  },
  job_board(ctx, r, p) {
    box(ctx, r.x + 4, r.y + 2, r.w - 8, r.h - 5, 5, p.main, p.dark, 2);
    const notes = ['#fff4cf', '#ffd7db', '#d7f3e8'];
    notes.forEach((color, i) => {
      const x = r.x + 11 + i * ((r.w - 22) / 3);
      const y = r.y + 9 + (i % 2) * 5;
      box(ctx, x, y, 19, 23, 2, color);
      circ(ctx, x + 9, y + 3, 2, '#ba6d77');
      for (let j = 0; j < 3; j++) line(ctx, x + 4, y + 9 + j * 4, x + 15 - j, y + 9 + j * 4, '#ab8580', 1);
    });
  },
  bed(ctx, r, p, o) {
    const head = r.x + 4;
    box(ctx, head, r.b - 40, 9, 40, 4, WOOD.main);
    circ(ctx, head + 4, r.b - 40, 4, '#ffcc70');
    line(ctx, head + 3, r.b - 34, head + 3, r.b - 14, WOOD.light, 2);
    box(ctx, r.x + r.w - 12, r.b - 28, 8, 28, 3, p.dark);
    box(ctx, r.x + 8, r.b - 22, r.w - 16, 14, 4, WOOD.main);
    box(ctx, r.x + 10, r.b - 30, r.w - 20, 12, 6, '#fffaf2');
    ell(ctx, r.x + 26, r.b - 32, 13, 6, '#fffaf1');
    ell(ctx, r.x + 25, r.b - 34, 9, 2, '#ffffff', null);
    quilt(ctx, r.x + 33, r.b - 34, r.w - 44, 18, p);
    legs(ctx, r.x + 8, r.x + r.w - 8, r.b - 9, r.b);
  },
  bed_princess(ctx, r, p) {
    D.bed(ctx, { ...r, y: r.y + r.h / 2, h: r.h / 2 }, p);
    line(ctx, r.x + 6, r.b - 40, r.x + 6, r.y + 10, '#e6c160', 4);
    line(ctx, r.x + r.w - 6, r.b - 30, r.x + r.w - 6, r.y + 10, '#e6c160', 4);
    poly(ctx, [[r.x, r.y + 12], [r.x + r.w, r.y + 12], [r.x + r.w - 10, r.y + 2], [r.x + 10, r.y + 2]], p.main);
    ctx.save();
    ctx.globalAlpha = 0.7;
    poly(ctx, [[r.x + 4, r.y + 12], [r.x + 26, r.y + 12], [r.x + 10, r.b - 36]], p.light, null);
    poly(ctx, [[r.x + r.w - 4, r.y + 12], [r.x + r.w - 26, r.y + 12], [r.x + r.w - 10, r.b - 30]], p.light, null);
    ctx.restore();
    heart(ctx, r.cx, r.y + 8, 5, '#ffd84a', OUT, 1.2);
  },
  bed_capsule(ctx, r, p, o) {
    box(ctx, r.x + 2, r.b - 42, r.w - 4, 38, 18, p.main);
    box(ctx, r.x + 12, r.b - 34, r.w - 24, 22, 10, 'rgba(140,220,255,.55)', OUT, 1.5);
    box(ctx, r.x + 18, r.b - 22, r.w - 40, 8, 4, '#fff');
    ell(ctx, r.x + 26, r.b - 23, 8, 4, '#fffaf5', OUT, 1);
    quilt(ctx, r.x + 33, r.b - 23, r.w - 53, 10, p);
    line(ctx, r.x + 14, r.b - 8, r.x + r.w - 14, r.b - 8, '#5ef0ff', 3);
    glow(ctx, r.cx, r.b - 8, 30, '#5ef0ff', 0.3 + 0.15 * Math.sin((o.t || 0) * 3));
  },
  bed_bunk(ctx, r, p) {
    line(ctx, r.x + 5, r.y + 4, r.x + 5, r.b, WOOD.dark, 6);
    line(ctx, r.x + r.w - 5, r.y + 4, r.x + r.w - 5, r.b, WOOD.dark, 6);
    for (const yy of [r.y + 26, r.b - 18]) {
      box(ctx, r.x + 6, yy, r.w - 12, 10, 3, WOOD.main);
      box(ctx, r.x + 10, yy - 8, r.w - 20, 9, 4, p.main);
      box(ctx, r.x + 12, yy - 12, 18, 7, 3, '#fff');
      quilt(ctx, r.x + 30, yy - 12, r.w - 40, 14, p);
    }
    for (let i = 0; i < 4; i++) line(ctx, r.x + r.w - 16, r.y + 30 + i * 12, r.x + r.w - 8, r.y + 30 + i * 12, WOOD.dark, 2);
  },
  sofa(ctx, r, p) {
    legs(ctx, r.x + 8, r.x + r.w - 8, r.b - 7, r.b);
    for (const x of [r.x + 7, r.cx]) {
      cushion(ctx, x, r.b - 36, r.w / 2 - 7, 23, p);
      cushion(ctx, x, r.b - 19, r.w / 2 - 7, 13, p);
    }
    for (const x of [r.x + 2, r.x + r.w - 14]) cushion(ctx, x, r.b - 25, 12, 20, p);
  },
  sofa_heart(ctx, r, p) {
    heart(ctx, r.cx, r.b - 30, 26, p.main, OUT, 2);
    cushion(ctx, r.x + 8, r.b - 18, r.w - 16, 12, p);
    line(ctx, r.cx, r.b - 17, r.cx, r.b - 7, p.dark, 1.5);
    legs(ctx, r.x + 14, r.x + r.w - 14, r.b - 7, r.b, '#e6c160');
  },
  chair(ctx, r, p) {
    legs(ctx, r.x + 10, r.x + r.w - 10, r.b - 16, r.b, p.dark);
    cushion(ctx, r.x + 10, r.b - 44, r.w - 20, 28, p);
    cushion(ctx, r.x + 8, r.b - 22, r.w - 16, 8, p);
  },
  table(ctx, r, p) {
    box(ctx, r.x + 2, r.b - r.h, r.w - 4, 8, 3, p.main);
    line(ctx, r.x + 5, r.y + 2, r.x + r.w - 6, r.y + 2, '#fff9dbbb', 1.5);
    box(ctx, r.x + 6, r.b - r.h + 6, r.w - 12, 4, 2, p.dark);
    legs(ctx, r.x + 8, r.x + r.w - 8, r.b - r.h + 8, r.b, p.dark);
  },
  desk(ctx, r, p) {
    box(ctx, r.x + 2, r.b - r.h, r.w - 4, 8, 3, p.main);
    line(ctx, r.x + 5, r.y + 2, r.x + r.w - 6, r.y + 2, '#fff9dbbb', 1.5);
    box(ctx, r.x + r.w - 32, r.b - r.h + 8, 28, r.h - 8, 3, p.light);
    line(ctx, r.x + r.w - 30, r.b - r.h + 24, r.x + r.w - 6, r.b - r.h + 24, p.dark, 1.5);
    circ(ctx, r.x + r.w - 18, r.b - r.h + 16, 2, OUT, null);
    circ(ctx, r.x + r.w - 18, r.b - r.h + 32, 2, OUT, null);
    box(ctx, r.x + 6, r.b - r.h + 8, 5, r.h - 8, 2, p.dark);
  },
  shelf(ctx, r, p) {
    bookcase(ctx, r, p, false);
  },
  bookshelf(ctx, r, p, o) {
    bookcase(ctx, r, p, true);
    if (o.secret) sparkle(ctx, r.x + r.w - 10, r.y + 10, 6, '#ffe27a');
  },
  wardrobe(ctx, r, p) {
    box(ctx, r.x + 3, r.y + 4, r.w - 6, r.h - 6, 6, p.main);
    for (const x of [r.x + 8, r.cx + 4]) {
      box(ctx, x, r.y + 11, r.w / 2 - 12, r.h - 19, 5, p.main, p.dark, 1.5);
      line(ctx, x + 4, r.y + 17, x + 4, r.b - 15, '#fff3c865', 2);
    }
    line(ctx, r.cx, r.y + 8, r.cx, r.b - 6, p.dark, 2);
    circ(ctx, r.cx - 6, r.y + r.h / 2, 3, '#ffd84a', OUT, 1);
    circ(ctx, r.cx + 6, r.y + r.h / 2, 3, '#ffd84a', OUT, 1);
    box(ctx, r.x + 10, r.y - 2, r.w - 20, 8, 3, p.dark);
    heart(ctx, r.cx - 20, r.y + 22, 5, p.light, null);
    star(ctx, r.cx + 20, r.y + 22, 6, p.light, null);
  },
  dresser(ctx, r, p) {
    box(ctx, r.x + 4, r.b - 40, r.w - 8, 40, 5, p.main);
    line(ctx, r.x + 6, r.b - 22, r.x + r.w - 6, r.b - 22, p.dark, 1.5);
    circ(ctx, r.cx, r.b - 30, 2.5, '#ffd84a', OUT, 1);
    circ(ctx, r.cx, r.b - 12, 2.5, '#ffd84a', OUT, 1);
    ell(ctx, r.cx, r.y + 26, r.w / 2 - 8, 24, '#e6c160');
    ell(ctx, r.cx, r.y + 26, r.w / 2 - 13, 19, '#d8f0ff');
    sparkle(ctx, r.cx - 6, r.y + 18, 5);
  },
  chest(ctx, r, p) {
    box(ctx, r.x + 5, r.b - 30, r.w - 10, 30, 5, p.main);
    ctx.beginPath();
    ctx.moveTo(r.x + 5, r.b - 28);
    ctx.quadraticCurveTo(r.cx, r.b - 46, r.x + r.w - 5, r.b - 28);
    ctx.closePath();
    paint(ctx, p.light);
    line(ctx, r.x + 5, r.b - 22, r.x + r.w - 5, r.b - 22, '#e6c160', 4);
    box(ctx, r.cx - 4, r.b - 26, 8, 10, 2, '#ffd84a');
  },
  old_chest(ctx, r, p, o) {
    D.chest(ctx, r, PALETTE.wood);
    line(ctx, r.x + 12, r.b - 30, r.x + 12, r.b, '#e6c160', 4);
    line(ctx, r.x + r.w - 12, r.b - 30, r.x + r.w - 12, r.b, '#e6c160', 4);
    sparkle(ctx, r.x + r.w - 8, r.b - 40, 5 + Math.sin((o.t || 0) * 4) * 2, '#ffe27a');
  },
  kitchen(ctx, r, p) {
    box(ctx, r.x + 2, r.b - r.h + 6, r.w - 4, r.h - 6, 4, p.main);
    box(ctx, r.x, r.b - r.h, r.w, 8, 3, '#e9e4dc');
    line(ctx, r.x + 5, r.y + 2, r.x + r.w - 6, r.y + 2, '#fff9dbbb', 1.5);
    circ(ctx, r.x + 18, r.b - r.h - 1, 7, '#3c3f58', OUT, 1.5);
    circ(ctx, r.x + 38, r.b - r.h - 1, 7, '#3c3f58', OUT, 1.5);
    box(ctx, r.x + 10, r.b - r.h + 16, 30, 22, 4, '#2d2f45');
    box(ctx, r.x + 13, r.b - r.h + 19, 24, 14, 3, '#ffb36b', null);
    line(ctx, r.x + r.w / 2 + 12, r.b - r.h + 16, r.x + r.w / 2 + 12, r.b - 6, p.dark, 1.5);
    box(ctx, r.cx + 15, r.y + 13, r.w / 2 - 22, r.h - 18, 3, p.main, p.dark, 1);
    box(ctx, r.cx + 19, r.y + 17, 13, 3, 1, '#fff3cc', OUT, 1);
    line(ctx, r.x + 14, r.y + 31, r.x + 24, r.y + 20, '#ffffff80', 3);
    circ(ctx, r.x + r.w - 14, r.b - r.h + 26, 2.5, OUT, null);
  },
  fridge(ctx, r, p) {
    box(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 6, 8, p.main);
    line(ctx, r.x + 10, r.y + 14, r.x + 10, r.b - 10, '#ffffff88', 2);
    line(ctx, r.x + 14, r.y + 10, r.cx + 6, r.y + 10, '#ffffffbb', 2);
    line(ctx, r.x + 6, r.y + 36, r.x + r.w - 6, r.y + 36, p.dark, 2);
    box(ctx, r.x + r.w - 14, r.y + 14, 4, 14, 2, '#cfd8e6', OUT, 1);
    box(ctx, r.x + r.w - 14, r.y + 44, 4, 20, 2, '#cfd8e6', OUT, 1);
    heart(ctx, r.x + 16, r.y + 20, 4, '#f26d9a', null);
    star(ctx, r.x + 18, r.y + 52, 4, '#ffd84a', null);
  },
  bath(ctx, r, p, o) {
    box(ctx, r.x + 4, r.b - 30, r.w - 8, 26, 12, p.main);
    box(ctx, r.x + 9, r.b - 30, r.w - 18, 8, 4, '#9fe3ff', null);
    for (let i = 0; i < 4; i++) circ(ctx, r.x + 18 + i * 16, r.b - 32 - ((i % 2) * 4), 6, '#fff', OUT, 1);
    legs(ctx, r.x + 12, r.x + r.w - 12, r.b - 6, r.b, '#e6c160');
    if (!o.reduced) for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      circ(ctx, r.x + 20 + i * 22, r.b - 44 - ((o.t || 0) * 12 + i * 8) % 20, 4, '#fff', null);
      ctx.restore();
    }
  },
  hot_spring(ctx, r, p, o) {
    ell(ctx, r.cx, r.b - 16, r.w / 2 - 2, 14, p.dark);
    ell(ctx, r.cx, r.b - 16, r.w / 2 - 7, 11,
      gradient(ctx, 0, r.b - 27, 0, 22, '#2c8899', '#80dbe2', '#cbffff'), p.light);
    ripples(ctx, r.x + 20, r.b - 24, r.w - 40, 16, o.t);
    for (let i = 0; i < 10; i++) {
      const x = r.x + 10 + i * (r.w - 20) / 9;
      drawRock(ctx, x, r.b - 7 - Math.abs(i - 4.5), r.w / 18, 6, i % 2 ? '#c49f88' : '#948591', i);
    }
    if (!o.reduced) {
      ctx.save();
      ctx.globalAlpha = 0.4;
      for (let i = 0; i < 4; i++) {
        const sx = r.x + 30 + i * (r.w - 60) / 3;
        const yy = r.b - 30 - ((o.t || 0) * 14 + i * 9) % 26;
        ctx.beginPath();
        ctx.moveTo(sx, yy + 12);
        ctx.quadraticCurveTo(sx - 6, yy + 6, sx, yy);
        ctx.quadraticCurveTo(sx + 6, yy - 6, sx, yy - 12);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.restore();
    }
  },
  workbench(ctx, r, p) {
    box(ctx, r.x + 2, r.b - r.h, r.w - 4, 10, 3, p.main);
    legs(ctx, r.x + 6, r.x + r.w - 6, r.b - r.h + 10, r.b, p.dark);
    line(ctx, r.x + 10, r.b - 16, r.x + r.w - 10, r.b - 16, p.dark, 3);
    line(ctx, r.x + 14, r.b - r.h - 2, r.x + 26, r.b - r.h - 12, '#8a5a3c', 3);
    poly(ctx, [[r.x + 22, r.b - r.h - 16], [r.x + 32, r.b - r.h - 10], [r.x + 28, r.b - r.h - 6]], '#cfd8e6', OUT, 1);
  },
  tv(ctx, r, p, o) {
    box(ctx, r.x + 4, r.b - 36, r.w - 8, 30, 5, p.main);
    box(ctx, r.x + 8, r.b - 32, r.w - 16, 22, 3, o.on === false ? '#2d2f45' : hueColor((o.t || 0) * 30, 60, 70));
    line(ctx, r.x + 12, r.b - 16, r.x + 24, r.b - 29, '#ffffff70', 4);
    line(ctx, r.cx - 6, r.b - 6, r.cx - 10, r.b, OUT, 2);
    line(ctx, r.cx + 6, r.b - 6, r.cx + 10, r.b, OUT, 2);
  },
  piano(ctx, r, p) {
    box(ctx, r.x + 4, r.b - 44, r.w - 8, 32, 6, p.main);
    box(ctx, r.x + 6, r.b - 22, r.w - 12, 8, 2, '#fff');
    for (let i = 0; i < 9; i++) line(ctx, r.x + 12 + i * ((r.w - 24) / 9), r.b - 22, r.x + 12 + i * ((r.w - 24) / 9), r.b - 14, OUT, 1);
    for (let i = 0; i < 6; i++) box(ctx, r.x + 15 + i * ((r.w - 30) / 6), r.b - 22, 4, 5, 1, '#222', null);
    legs(ctx, r.x + 8, r.x + r.w - 8, r.b - 14, r.b, p.dark);
    sparkle(ctx, r.x + r.w - 14, r.b - 36, 4);
  },
  lamp_floor(ctx, r, p, o) {
    lampGlow(ctx, r.cx, r.y + 18, 60, o.on !== false);
    line(ctx, r.cx, r.y + 26, r.cx, r.b - 4, OUT, 3);
    ell(ctx, r.cx, r.b - 3, 12, 4, p.dark);
    poly(ctx, [[r.cx - 10, r.y + 8], [r.cx + 10, r.y + 8], [r.cx + 16, r.y + 28], [r.cx - 16, r.y + 28]], o.on === false ? p.main : '#fff4c8');
    ell(ctx, r.cx, r.y + 28, 14, 2, o.on === false ? p.dark : '#fff8bf', p.dark, 1);
  },
  lamp_table(ctx, r, p, o) {
    lampGlow(ctx, r.cx, r.b - 26, 44, o.on !== false);
    line(ctx, r.cx, r.b - 20, r.cx, r.b - 4, OUT, 2.5);
    ell(ctx, r.cx, r.b - 3, 9, 3, p.dark);
    poly(ctx, [[r.cx - 8, r.b - 34], [r.cx + 8, r.b - 34], [r.cx + 12, r.b - 20], [r.cx - 12, r.b - 20]], o.on === false ? p.main : shade(p.main, 0.5));
    ell(ctx, r.cx, r.b - 20, 10, 2, o.on === false ? p.dark : '#fff8bf', p.dark, 1);
  },
  clock(ctx, r, p, o) {
    circ(ctx, r.cx, r.y + r.h / 2, 16, p.main);
    circ(ctx, r.cx, r.y + r.h / 2, 12, '#fffaf0', OUT, 1.5);
    const a = (o.t || 0) * 0.5;
    line(ctx, r.cx, r.y + r.h / 2, r.cx + Math.cos(a) * 8, r.y + r.h / 2 + Math.sin(a) * 8, OUT, 2);
    line(ctx, r.cx, r.y + r.h / 2, r.cx, r.y + r.h / 2 - 6, OUT, 2);
  },
  window(ctx, r, p, o) {
    // Artificial window: the colour picks the view.
    box(ctx, r.x + 4, r.y + 6, r.w - 8, r.h - 10, 6, '#fffaf0');
    const view = { sky: ['#9fd8ff', '#dff3ff'], black: ['#1d2250', '#3a3f86'], blue: ['#2b7fd6', '#7fd6ff'], green: ['#8fd88a', '#dff7c8'], peach: ['#ffb38a', '#ffe0b0'] }[o.color] || ['#9fd8ff', '#dff3ff'];
    const g = ctx.createLinearGradient(0, r.y + 10, 0, r.b - 8);
    g.addColorStop(0, view[0]);
    g.addColorStop(1, view[1]);
    box(ctx, r.x + 8, r.y + 10, r.w - 16, r.h - 18, 4, g, OUT, 1.5);
    if (o.color === 'black') for (let i = 0; i < 4; i++) sparkle(ctx, r.x + 12 + i * 7, r.y + 16 + (i % 2) * 8, 2.5);
    else if (o.color === 'blue') {
      ell(ctx, r.cx + Math.sin((o.t || 0)) * 6, r.y + r.h / 2, 5, 3, '#ffb347', OUT, 1);
    } else if (o.color === 'green') {
      circ(ctx, r.cx, r.b - 14, 7, '#5fb35a', null);
    } else {
      circ(ctx, r.x + 14 + ((o.t || 0) * 3) % 20, r.y + 18, 4, '#fff', null);
    }
    line(ctx, r.cx, r.y + 10, r.cx, r.b - 8, '#fffaf0', 2.5);
  },
  curtain(ctx, r, p) {
    line(ctx, r.x + 3, r.y + 5, r.x + r.w - 3, r.y + 5, WOOD.dark, 5);
    line(ctx, r.x + 3, r.y + 4, r.x + r.w - 3, r.y + 4, WOOD.light, 1);
    for (const side of [1, -1]) {
      ctx.save();
      ctx.translate(r.cx - side * r.w / 2, r.y);
      ctx.scale(side, 1);
      circ(ctx, 4, 5, 4, '#f8c451');
      // Each pleat gathers at the same tie and fans out below it.
      for (let i = 3; i >= 0; i--) {
        const x = 5 + i * 10;
        const waist = 4 + i * 3;
        const hem = 3 + i * 6;
        ctx.beginPath();
        ctx.moveTo(x, 7);
        ctx.lineTo(x + 12, 7);
        ctx.quadraticCurveTo(x + 9, 36, waist + 6, 56);
        ctx.quadraticCurveTo(hem + 10, 72, hem + 9, 88);
        ctx.quadraticCurveTo(hem + 4, 94, hem, 89);
        ctx.quadraticCurveTo(hem, 73, waist, 56);
        ctx.quadraticCurveTo(x, 32, x, 7);
        paint(ctx, gradient(ctx, 0, 7, 0, 85, p.main, p.light, p.dark, p.light, p.main), shade(p.dark, -0.22), 1.2);
        line(ctx, x + 3, 10, x + 2, 23, '#ffffff88', 2);
        box(ctx, x + 2, 3, 4, 7, 2, p.light, OUT, 1);
      }
      box(ctx, 3, 53, 17, 6, 3, '#ffd568', OUT, 1);
      line(ctx, 17, 57, 23, 66, '#ac6631', 2);
      ell(ctx, 23, 67, 3, 5, '#ffcf58', OUT, 1);
      ctx.restore();
    }
  },
  poster(ctx, r, p, o) {
    box(ctx, r.x + 8, r.y + 4, r.w - 16, r.h - 8, 3, p.light);
    const motif = { pink: 'heart', blue: 'planet', neon: 'game', yellow: 'star', mint: 'cat', lavender: 'moon' }[o.color];
    const cx = r.cx;
    const cy = r.y + r.h / 2;
    if (motif === 'heart') heart(ctx, cx, cy, 9, p.dark);
    if (motif === 'planet') {
      circ(ctx, cx, cy, 8, p.main);
      ell(ctx, cx, cy, 14, 4, null, OUT, 1.5);
    }
    if (motif === 'game') {
      box(ctx, cx - 11, cy - 6, 22, 12, 6, '#3c3f58');
      circ(ctx, cx + 5, cy, 2, '#ff5fa8', null);
    }
    if (motif === 'star') star(ctx, cx, cy, 10, p.dark);
    if (motif === 'cat') {
      circ(ctx, cx, cy + 2, 8, '#f7b874');
      poly(ctx, [[cx - 7, cy - 3], [cx - 5, cy - 11], [cx - 1, cy - 5]], '#f7b874');
      poly(ctx, [[cx + 7, cy - 3], [cx + 5, cy - 11], [cx + 1, cy - 5]], '#f7b874');
    }
    if (motif === 'moon') {
      circ(ctx, cx, cy, 9, '#ffe27a');
      circ(ctx, cx + 4, cy - 3, 7, p.light, null);
    }
  },
  wall_shelf(ctx, r, p) {
    for (const dx of [-30, 30]) {
      line(ctx, r.cx + dx, r.b - 10, r.cx + dx, r.b - 2, p.dark, 4);
    }
    box(ctx, r.x + 4, r.b - 14, r.w - 8, 6, 2, p.main);
    line(ctx, r.x + 6, r.b - 12, r.x + r.w - 7, r.b - 12, p.light, 1.5);
    box(ctx, r.x + 12, r.b - 30, 10, 16, 3, '#8fdcc0', OUT, 1.2);
    circ(ctx, r.cx, r.b - 22, 7, '#f6a5c0', OUT, 1.2);
    box(ctx, r.x + r.w - 26, r.b - 32, 12, 18, 2, '#f7d56b', OUT, 1.2);
  },
  neon(ctx, r, p, o) {
    const c = o.color === 'neon' ? '#5ef0ff' : p.main;
    glow(ctx, r.cx, r.y + r.h / 2, r.w * 0.6, c, 0.35 + 0.1 * Math.sin((o.t || 0) * 4));
    ctx.save();
    ctx.shadowColor = c;
    ctx.shadowBlur = 10;
    glow(ctx, r.cx, r.y + r.h / 2, 36, c, 0.4, 'screen');
    const motif = { neon: 'game', pink: 'heart', lavender: 'cat', yellow: 'star', red: 'heart' }[o.color];
    ctx.lineWidth = 3;
    ctx.strokeStyle = shade(c, 0.48);
    ctx.beginPath();
    if (motif === 'heart') {
      heart(ctx, r.cx, r.y + r.h / 2, 12, null, c, 3);
    } else if (motif === 'star') {
      star(ctx, r.cx, r.y + r.h / 2, 14, null, c, 3);
    } else if (motif === 'cat') {
      ctx.arc(r.cx, r.y + r.h / 2 + 3, 12, 0, Math.PI * 2);
      ctx.moveTo(r.cx - 10, r.y + r.h / 2 - 4);
      ctx.lineTo(r.cx - 8, r.y + r.h / 2 - 16);
      ctx.lineTo(r.cx - 2, r.y + r.h / 2 - 9);
      ctx.moveTo(r.cx + 10, r.y + r.h / 2 - 4);
      ctx.lineTo(r.cx + 8, r.y + r.h / 2 - 16);
      ctx.lineTo(r.cx + 2, r.y + r.h / 2 - 9);
      ctx.stroke();
    } else {
      rr(ctx, r.cx - 22, r.y + r.h / 2 - 11, 44, 22, 11);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r.cx - 14, r.y + r.h / 2);
      ctx.lineTo(r.cx - 6, r.y + r.h / 2);
      ctx.moveTo(r.cx - 10, r.y + r.h / 2 - 4);
      ctx.lineTo(r.cx - 10, r.y + r.h / 2 + 4);
      ctx.stroke();
      circ(ctx, r.cx + 10, r.y + r.h / 2, 2.5, c, null);
    }
    ctx.restore();
  },
  rug_round(ctx, r, p) {
    ell(ctx, r.cx, r.b - 3, r.w / 2 - 2, 5, p.main);
    ell(ctx, r.cx, r.b - 3, r.w / 2 - 12, 2.5, p.light, null);
  },
  rug_long(ctx, r, p) {
    box(ctx, r.x + 2, r.b - 6, r.w - 4, 6, 3, p.main);
    for (let i = r.x + 8; i < r.x + r.w - 6; i += 10) line(ctx, i, r.b - 5, i + 4, r.b - 1, p.light, 2);
  },
  donut_rug(ctx, r, p) {
    ell(ctx, r.cx, r.b - 3, r.w / 2 - 2, 6, '#e0a86a');
    ell(ctx, r.cx, r.b - 4, r.w / 2 - 6, 4, p.main, null);
    for (let i = 0; i < 6; i++) line(ctx, r.x + 14 + i * 12, r.b - 5, r.x + 17 + i * 12, r.b - 3, ['#fff', '#5ef0ff', '#ffd84a'][i % 3], 2);
  },
  dance_floor(ctx, r, p, o) {
    const n = Math.floor(r.w / 16);
    for (let i = 0; i < n; i++) {
      const lit = Math.floor((o.t || 0) * 4 + i) % 3 === 0;
      box(ctx, r.x + 2 + i * 16, r.b - 6, 14, 6, 2, lit ? hueColor(i * 50 + (o.t || 0) * 80) : '#3c3f58', OUT, 1);
    }
  },
  lamp_pendant(ctx, r, p, o) {
    line(ctx, r.cx, r.y, r.cx, r.y + 14, OUT, 1.5);
    lampGlow(ctx, r.cx, r.y + 26, 46, o.on !== false);
    ctx.beginPath();
    ctx.arc(r.cx, r.y + 26, 12, Math.PI, 0);
    ctx.closePath();
    paint(ctx, p.main);
    circ(ctx, r.cx, r.y + 27, 4, '#fff6c0', null);
    ell(ctx, r.cx, r.y + 26, 10, 2, o.on === false ? p.dark : '#fff8bf', p.dark, 1);
  },
  chandelier(ctx, r, p, o) {
    line(ctx, r.cx, r.y, r.cx, r.y + 10, OUT, 2);
    lampGlow(ctx, r.cx, r.y + 24, 60, true, '#fff2c8');
    ell(ctx, r.cx, r.y + 20, r.w / 2 - 10, 6, p.main);
    for (let i = 0; i < 5; i++) {
      const xx = r.x + 16 + i * ((r.w - 32) / 4);
      line(ctx, xx, r.y + 20, xx, r.y + 30, '#e6c160', 1.5);
      poly(ctx, [[xx, r.y + 30], [xx + 3, r.y + 36], [xx, r.y + 42], [xx - 3, r.y + 36]], '#dff6ff', OUT, 1);
      circ(ctx, xx, r.y + 16, 2.5, '#fff6c0', null);
    }
    sparkle(ctx, r.cx + 8, r.y + 36, 3 + Math.sin((o.t || 0) * 5) * 1.5);
  },
  gem_chandelier(ctx, r, p, o) {
    D.chandelier(ctx, r, p, o);
    for (const [dx, c] of [[-14, '#e5485f'], [0, '#4e7fe6'], [14, '#43c68a']]) poly(ctx, [[r.cx + dx, r.y + 28], [r.cx + dx + 4, r.y + 34], [r.cx + dx, r.y + 40], [r.cx + dx - 4, r.y + 34]], c, OUT, 1);
  },
  fairy_lights(ctx, r, p, o) {
    ctx.beginPath();
    ctx.moveTo(r.x + 2, r.y + 4);
    ctx.quadraticCurveTo(r.cx, r.y + 30, r.x + r.w - 2, r.y + 4);
    ctx.strokeStyle = '#6b8a5a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    for (let i = 1; i < 10; i++) {
      const tt = i / 10;
      const xx = r.x + 2 + tt * (r.w - 4);
      const yy = r.y + 4 + 2 * tt * (1 - tt) * 26;
      const on = Math.floor((o.t || 0) * 2 + i) % 2 === 0 || o.reduced;
      line(ctx, xx, yy, xx, yy + 4, '#6b623f', 1.5);
      if (on) glow(ctx, xx, yy + 5, 10, p.main, 0.6);
      circ(ctx, xx, yy + 5, 3.2, on ? p.light : p.main, OUT, 1);
    }
  },
  disco(ctx, r, p, o) {
    line(ctx, r.cx, r.y, r.cx, r.y + 10, OUT, 1.5);
    circ(ctx, r.cx, r.y + 24, 13, '#dfe6f2');
    for (let i = 0; i < 6; i++) {
      const a = (o.t || 0) * 2 + i;
      box(ctx, r.cx + Math.cos(a) * 7 - 3, r.y + 20 + Math.sin(i) * 6, 5, 5, 1, hueColor(i * 60 + (o.t || 0) * 90), null);
    }
    if (!o.reduced) for (let i = 0; i < 5; i++) sparkle(ctx, r.cx + Math.cos((o.t || 0) * 1.5 + i * 1.3) * 40, r.y + 50 + Math.sin(i * 2) * 20, 3, hueColor(i * 70));
  },
  hanging_plant(ctx, r, p) {
    for (const d of [-11, 11]) line(ctx, r.cx, r.y, r.cx + d, r.y + 14, WOOD.dark, 1.5);
    pot(ctx, r.cx, r.y + 30, p);
    for (const d of [-11, 0, 11]) drawVine(ctx, r.cx + d, r.y + 12, d ? 5 : 3);
  },
  plush_bear(ctx, r, p) {
    const cx = r.cx;
    const b = r.b;
    plushBody(ctx, cx, b, 12, p);
    circ(ctx, cx, b - 30, 11, p.main);
    circ(ctx, cx - 9, b - 38, 5, p.main);
    circ(ctx, cx + 9, b - 38, 5, p.main);
    ell(ctx, cx, b - 27, 5, 3.5, p.light, null);
    circ(ctx, cx - 4, b - 32, 1.8, OUT, null);
    circ(ctx, cx + 4, b - 32, 1.8, OUT, null);
    heart(ctx, cx, b - 12, 4, '#f26d9a', null);
  },
  plush_bunny(ctx, r, p) {
    const cx = r.cx;
    const b = r.b;
    plushBody(ctx, cx, b, 11, p);
    circ(ctx, cx, b - 27, 10, p.main);
    ell(ctx, cx - 5, b - 42, 3.5, 9, p.main);
    ell(ctx, cx + 5, b - 42, 3.5, 9, p.main);
    circ(ctx, cx - 3.5, b - 28, 1.6, OUT, null);
    circ(ctx, cx + 3.5, b - 28, 1.6, OUT, null);
    circ(ctx, cx, b - 24, 1.5, '#f58ba0', null);
  },
  plush_big(ctx, r, p) {
    const cx = r.cx;
    const b = r.b;
    plushBody(ctx, cx, b, 16, p);
    circ(ctx, cx, b - 38, 14, p.main);
    circ(ctx, cx - 12, b - 49, 6, p.main);
    circ(ctx, cx + 12, b - 49, 6, p.main);
    ell(ctx, cx, b - 34, 6, 4.5, p.light, null);
    circ(ctx, cx - 5, b - 40, 2.2, OUT, null);
    circ(ctx, cx + 5, b - 40, 2.2, OUT, null);
    poly(ctx, [[cx, b - 26], [cx - 9, b - 31], [cx - 9, b - 21]], '#f26d9a', OUT, 1);
    poly(ctx, [[cx, b - 26], [cx + 9, b - 31], [cx + 9, b - 21]], '#f26d9a', OUT, 1);
  },
  ribbon(ctx, r, p) {
    const cy = r.y + r.h / 2;
    poly(ctx, [[r.cx, cy], [r.cx - 16, cy - 10], [r.cx - 16, cy + 10]], p.main);
    poly(ctx, [[r.cx, cy], [r.cx + 16, cy - 10], [r.cx + 16, cy + 10]], p.main);
    line(ctx, r.cx - 2, cy + 2, r.cx - 8, cy + 18, p.dark, 4);
    line(ctx, r.cx + 2, cy + 2, r.cx + 8, cy + 18, p.dark, 4);
    circ(ctx, r.cx, cy, 5, p.light);
  },
  heart_mirror(ctx, r, p) {
    heart(ctx, r.cx, r.y + r.h / 2 + 2, 18, p.main, OUT, 2);
    heart(ctx, r.cx, r.y + r.h / 2 + 1, 12, '#dff3ff', OUT, 1);
    sparkle(ctx, r.cx - 5, r.y + r.h / 2 - 4, 4);
  },
  cake_stand(ctx, r, p) {
    line(ctx, r.cx, r.b - 2, r.cx, r.b - 30, '#e6c160', 2);
    ell(ctx, r.cx, r.b - 4, 14, 3, '#fff', OUT, 1.5);
    ell(ctx, r.cx, r.b - 20, 11, 3, '#fff', OUT, 1.5);
    box(ctx, r.cx - 8, r.b - 30, 16, 9, 3, p.main, OUT, 1.5);
    circ(ctx, r.cx, r.b - 32, 3, '#ec4f64', OUT, 1);
    box(ctx, r.cx - 11, r.b - 13, 9, 8, 2, '#f7d56b', OUT, 1);
    box(ctx, r.cx + 2, r.b - 13, 9, 8, 2, p.light, OUT, 1);
  },
  teaset(ctx, r, p) {
    ell(ctx, r.cx - 4, r.b - 12, 11, 10, p.main);
    line(ctx, r.cx + 6, r.b - 16, r.cx + 14, r.b - 22, OUT, 2);
    circ(ctx, r.cx - 4, r.b - 23, 3, p.dark);
    box(ctx, r.cx + 8, r.b - 8, 10, 7, 3, p.light, OUT, 1.2);
  },
  vase(ctx, r, p) {
    ell(ctx, r.cx, r.b - 9, 8, 9, p.main);
    for (const [dx, c] of [[-6, '#f26d9a'], [0, '#ffd84a'], [6, '#b9a3ef']]) {
      line(ctx, r.cx + dx / 2, r.b - 16, r.cx + dx, r.b - 30, '#5fa35a', 2);
      circ(ctx, r.cx + dx, r.b - 32, 4, c, OUT, 1);
    }
  },
  star_lamp(ctx, r, p, o) {
    lampGlow(ctx, r.cx, r.b - 18, 40, o.on !== false, p.light);
    star(ctx, r.cx, r.b - 18, 14, o.on === false ? p.main : p.light, OUT, 2);
    box(ctx, r.cx - 8, r.b - 5, 16, 5, 2, p.dark);
  },
  cushion(ctx, r, p) {
    box(ctx, r.cx - 14, r.b - 16, 28, 16, 8, p.main);
    circ(ctx, r.cx, r.b - 8, 2, p.dark, null);
  },
  photo_frame(ctx, r, p, o) {
    box(ctx, r.cx - 12, r.b - 30, 24, 28, 3, p.main);
    box(ctx, r.cx - 8, r.b - 26, 16, 20, 2, '#cfe8fb', OUT, 1);
    circ(ctx, r.cx, r.b - 18, 4, '#ffe0c8', OUT, 1);
    ell(ctx, r.cx - 5, r.b - 20, 4, 3, '#6b4128', null);
  },
  pc_desk(ctx, r, p) {
    box(ctx, r.x + 2, r.b - r.h, r.w - 4, 7, 3, p.main);
    line(ctx, r.x + 5, r.y + 2, r.x + r.w - 6, r.y + 2, '#fff9dbbb', 1.5);
    line(ctx, r.x + 4, r.b - r.h + 6, r.x + r.w - 4, r.b - r.h + 6, '#5ef0ff', 2);
    legs(ctx, r.x + 6, r.x + r.w - 6, r.b - r.h + 7, r.b, shade(p.main, -0.25));
    box(ctx, r.x + r.w - 30, r.b - r.h + 12, 22, r.h - 12, 3, shade(p.main, -0.15));
    for (const dy of [21, 37]) {
      circ(ctx, r.x + r.w - 19, r.y + dy, 6, '#393357', '#73faff', 1.5);
      circ(ctx, r.x + r.w - 19, r.y + dy, 2, '#ff90ef', null);
    }
  },
  pc(ctx, r, p, o) {
    const c = p === PALETTE.neon ? '#5ef0ff' : p.main;
    glow(ctx, r.cx, r.b - 22, 36, c, 0.35);
    box(ctx, r.x + 4, r.b - 38, r.w - 8, 26, 3, '#2d2f45');
    screenGlass(ctx, r.x + 7, r.b - 35, r.w - 14, 20, c);
    for (let i = 0; i < 3; i++) line(ctx, r.x + 10, r.b - 31 + i * 6, r.x + 10 + ((i * 13 + Math.floor((o.t || 0) * 4)) % (r.w - 20)), r.b - 31 + i * 6, c, 2);
    line(ctx, r.cx, r.b - 12, r.cx, r.b - 4, OUT, 2.5);
    box(ctx, r.cx - 10, r.b - 4, 20, 4, 2, '#3c3f58');
  },
  gaming_chair(ctx, r, p) {
    box(ctx, r.x + 12, r.b - 58, 22, 38, 8, p.main);
    box(ctx, r.x + 16, r.b - 51, 14, 25, 6, p.dark, p.light, 1.5);
    box(ctx, r.x + 15, r.b - 52, 16, 8, 3, p.main, p.light, 1);
    line(ctx, r.x + 20, r.b - 49, r.x + 26, r.b - 49, '#fff', 2);
    box(ctx, r.x + 8, r.b - 24, r.w - 16, 8, 4, p.dark);
    line(ctx, r.cx, r.b - 16, r.cx, r.b - 6, OUT, 3);
    line(ctx, r.cx - 12, r.b - 3, r.cx + 12, r.b - 3, OUT, 3);
    circ(ctx, r.cx - 12, r.b - 2, 2.5, '#3c3f58', null);
    circ(ctx, r.cx + 12, r.b - 2, 2.5, '#3c3f58', null);
  },
  game_console(ctx, r, p, o) {
    box(ctx, r.cx - 16, r.b - 14, 32, 12, 6, p.main);
    circ(ctx, r.cx - 9, r.b - 8, 3, '#3c3f58', null);
    circ(ctx, r.cx + 8, r.b - 10, 2, '#ff5fa8', null);
    circ(ctx, r.cx + 12, r.b - 6, 2, '#5ef0ff', null);
    box(ctx, r.cx - 10, r.b - 34, 20, 18, 4, '#3c3f58');
    box(ctx, r.cx - 7, r.b - 31, 14, 12, 2, hueColor((o.t || 0) * 40, 70, 72), null);
  },
  arcade(ctx, r, p, o) {
    box(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 4, 6, p.main);
    screenGlass(ctx, r.x + 8, r.y + 22, r.w - 16, 28, '#71ffff');
    const t = o.t || 0;
    star(ctx, r.x + 14 + ((t * 20) % (r.w - 28)), r.y + 36, 5, '#ffd84a', null);
    box(ctx, r.x + 6, r.y + 6, r.w - 12, 12, 3, '#ffd84a');
    for (const dx of [-10, 0, 10]) star(ctx, r.cx + dx, r.y + 12, 4, '#fff9ba', '#bc683e', 0.7);
    box(ctx, r.cx - 10, r.b - 23, 20, 19, 3, p.dark, OUT, 1);
    line(ctx, r.cx - 4, r.b - 18, r.cx + 4, r.b - 18, '#94faff', 2);
    box(ctx, r.x + 4, r.y + 56, r.w - 8, 10, 3, shade(p.main, -0.2));
    circ(ctx, r.x + 16, r.y + 60, 3.5, '#ff5fa8');
    circ(ctx, r.x + 30, r.y + 60, 3.5, '#5ef0ff');
  },
  monitor_wall(ctx, r, p, o) {
    const c = p === PALETTE.neon ? '#5ef0ff' : p.main;
    glow(ctx, r.cx, r.y + r.h / 2, r.w * 0.7, c, 0.25);
    box(ctx, r.x + 4, r.y + 6, r.w - 8, r.h - 12, 4, '#2d2f45');
    screenGlass(ctx, r.x + 8, r.y + 10, r.w - 16, r.h - 20, c);
    ctx.save();
    ctx.strokeStyle = c;
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(r.cx, r.b - 10, 8 + i * 8, Math.PI, 0);
      ctx.stroke();
    }
    const a = Math.PI + ((o.t || 0) * 2) % Math.PI;
    line(ctx, r.cx, r.b - 10, r.cx + Math.cos(a) * 24, r.b - 10 + Math.sin(a) * 24, c, 2);
    ctx.restore();
  },
  command_desk(ctx, r, p, o) {
    box(ctx, r.x + 2, r.b - 30, r.w - 4, 30, 6, p.main);
    poly(ctx, [[r.x + 6, r.b - 30], [r.x + r.w - 6, r.b - 30], [r.x + r.w - 16, r.b - 42], [r.x + 16, r.b - 42]], shade(p.main, -0.15));
    const cols = ['#ff5fa8', '#5ef0ff', '#ffd84a', '#7cf28a'];
    for (let i = 0; i < 8; i++) {
      const on = Math.floor((o.t || 0) * 3 + i * 1.7) % 3 !== 0 || o.reduced;
      circ(ctx, r.x + 22 + i * ((r.w - 44) / 7), r.b - 36, 3.5, on ? cols[i % 4] : '#3c3f58', OUT, 1);
    }
    for (let i = 0; i < 3; i++) box(ctx, r.x + 14 + i * ((r.w - 28) / 3), r.b - 22, (r.w - 40) / 3, 12, 2, '#1b1d30');
    line(ctx, r.x + 18, r.b - 16, r.x + 30, r.b - 16, '#5ef0ff', 2);
  },
  robot_deco(ctx, r, p) {
    box(ctx, r.cx - 9, r.b - 18, 18, 16, 4, p.main);
    box(ctx, r.cx - 11, r.b - 34, 22, 16, 5, p.light);
    circ(ctx, r.cx - 5, r.b - 26, 2.5, '#5ef0ff', null);
    circ(ctx, r.cx + 5, r.b - 26, 2.5, '#5ef0ff', null);
    line(ctx, r.cx, r.b - 34, r.cx, r.b - 40);
    circ(ctx, r.cx, r.b - 41, 2.5, '#ff7b7b');
  },
  holo_globe(ctx, r, p, o) {
    box(ctx, r.cx - 12, r.b - 6, 24, 6, 3, '#3c3f58');
    glow(ctx, r.cx, r.b - 24, 26, '#5ef0ff', 0.4);
    ctx.save();
    ctx.globalAlpha = 0.85;
    circ(ctx, r.cx, r.b - 24, 14, 'rgba(94,240,255,.25)', '#5ef0ff', 1.5);
    const t = o.t || 0;
    ell(ctx, r.cx, r.b - 24, Math.abs(Math.cos(t)) * 14, 14, null, '#5ef0ff', 1);
    line(ctx, r.cx - 14, r.b - 24, r.cx + 14, r.b - 24, '#5ef0ff', 1);
    ctx.restore();
  },
  crystal_tank(ctx, r, p, o) {
    box(ctx, r.x + 10, r.b - 10, r.w - 20, 10, 3, '#3c3f58');
    box(ctx, r.x + 10, r.y + 2, r.w - 20, 10, 3, '#3c3f58');
    const c = p === PALETTE.neon ? '#5ef0ff' : p.main;
    glow(ctx, r.cx, r.y + r.h / 2, 40, c, 0.4);
    box(ctx, r.x + 12, r.y + 12, r.w - 24, r.h - 22, 4, 'rgba(180,230,255,.45)', OUT, 1.5);
    poly(ctx, [[r.cx, r.y + 30], [r.cx + 9, r.y + 50], [r.cx, r.b - 14], [r.cx - 9, r.y + 50]], c, OUT, 1.5);
    ctx.save();
    ctx.translate(r.cx, r.b - 13);
    ctx.scale(0.35, 1);
    drawCrystalCluster(ctx, 0, 0, 52, c);
    ctx.restore();
  },
  speaker(ctx, r, p, o) {
    box(ctx, r.x + 8, r.b - 42, r.w - 16, 42, 5, p.main);
    const pulse = o.reduced ? 0 : Math.abs(Math.sin((o.t || 0) * 8)) * 2;
    circ(ctx, r.cx, r.b - 14, 9 + pulse, '#2d2f45');
    circ(ctx, r.cx, r.b - 32, 5, '#2d2f45');
    for (const [y, radius] of [[r.b - 14, 8 + pulse], [r.b - 32, 4]]) {
      circ(ctx, r.cx, y, radius, null, '#7afaff', 1.5);
      circ(ctx, r.cx, y, radius / 2, p.dark, p.light, 1);
      glow(ctx, r.cx, y, 24, '#6ceaff', 0.36, 'screen');
    }
  },
  screen(ctx, r, p, o) {
    box(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 14, 4, '#fff');
    box(ctx, r.x + 2, r.y, r.w - 4, 8, 3, p.main);
    if (o.on !== false) {
      const t = o.t || 0;
      const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.b);
      g.addColorStop(0, '#a6d8ff');
      g.addColorStop(1, '#ffd1e8');
      box(ctx, r.x + 8, r.y + 10, r.w - 16, r.h - 24, 2, g, null);
      circ(ctx, r.x + 20 + ((t * 25) % (r.w - 40)), r.b - 30 - Math.abs(Math.sin(t * 4)) * 14, 8, '#9a7458');
    }
    for (const side of [r.x + 4, r.x + r.w - 14]) box(ctx, side, r.y + 6, 10, r.h - 12, 3, p.main);
  },
  theater_seat(ctx, r, p) {
    for (let i = 0; i < 2; i++) {
      const x0 = r.x + 4 + i * (r.w / 2);
      box(ctx, x0, r.b - 38, r.w / 2 - 8, 24, 8, p.main);
      box(ctx, x0 - 2, r.b - 18, r.w / 2 - 4, 10, 4, p.dark);
    }
    line(ctx, r.x + 6, r.b - 6, r.x + r.w - 6, r.b - 6, OUT, 3);
  },
  telescope(ctx, r, p) {
    line(ctx, r.cx, r.b - 34, r.cx - 12, r.b, OUT, 2.5);
    line(ctx, r.cx, r.b - 34, r.cx + 12, r.b, OUT, 2.5);
    line(ctx, r.cx, r.b - 34, r.cx, r.b, OUT, 2.5);
    ctx.save();
    ctx.translate(r.cx, r.b - 40);
    ctx.rotate(-0.6);
    box(ctx, -8, -7, 40, 14, 6, p.main);
    box(ctx, 28, -9, 8, 18, 3, p.dark);
    ctx.restore();
  },
  rocket(ctx, r, p) {
    poly(ctx, [[r.cx - 10, r.b - 18], [r.cx - 20, r.b - 4], [r.cx - 8, r.b - 8]], '#ec6f6f');
    poly(ctx, [[r.cx + 10, r.b - 18], [r.cx + 20, r.b - 4], [r.cx + 8, r.b - 8]], '#ec6f6f');
    ctx.beginPath();
    ctx.moveTo(r.cx, r.y + 4);
    ctx.quadraticCurveTo(r.cx + 16, r.y + 30, r.cx + 11, r.b - 8);
    ctx.lineTo(r.cx - 11, r.b - 8);
    ctx.quadraticCurveTo(r.cx - 16, r.y + 30, r.cx, r.y + 4);
    ctx.closePath();
    paint(ctx, p.main);
    circ(ctx, r.cx, r.y + 36, 6, '#8cd6ff');
  },
  plant(ctx, r, p) {
    pot(ctx, r.cx, r.b, p);
    leaves(ctx, r.cx, r.b - 17, 1);
  },
  plant_big(ctx, r, p) {
    pot(ctx, r.cx, r.b, p);
    line(ctx, r.cx, r.b - 19, r.cx, r.y + 29, WOOD.dark, 5);
    leaves(ctx, r.cx, r.y + 37, 1.2);
    leaves(ctx, r.cx, r.y + 54, 1.05);
    leaves(ctx, r.cx, r.y + 69, 0.8);
  },
  planter(ctx, r, p, o) {
    box(ctx, r.x + 6, r.b - 18, r.w - 12, 18, 4, p.main);
    box(ctx, r.x + 8, r.b - 20, r.w - 16, 5, 2, '#8a5a3c', null);
    drawGarden(ctx, r.cx, r.b - 18, o.garden, o.t || 0);
  },
  flowerbed(ctx, r, p, o) {
    box(ctx, r.x + 4, r.b - 16, r.w - 8, 16, 4, p.main);
    box(ctx, r.x + 6, r.b - 18, r.w - 12, 5, 2, '#8a5a3c', null);
    if (!o.garden) for (let i = 0; i < 4; i++) circ(ctx, r.x + 14 + i * ((r.w - 28) / 3), r.b - 22, 3, '#7cc46a', OUT, 1);
    drawGarden(ctx, r.cx - 14, r.b - 16, o.garden, o.t || 0);
    drawGarden(ctx, r.cx + 14, r.b - 16, o.garden, (o.t || 0) + 1);
  },
  aquarium(ctx, r, p, o) {
    box(ctx, r.x + 4, r.b - 8, r.w - 8, 8, 2, '#3c3f58');
    const g = ctx.createLinearGradient(0, r.b - 46, 0, r.b - 8);
    g.addColorStop(0, p.light);
    g.addColorStop(1, p.main);
    box(ctx, r.x + 4, r.b - 46, r.w - 8, 38, 4, g);
    const t = o.t || 0;
    ripples(ctx, r.x + 7, r.b - 45, r.w - 14, 7, t);
    line(ctx, r.x + 9, r.b - 39, r.x + 9, r.b - 15, '#ffffff99', 3);
    line(ctx, r.x + 8, r.b - 6, r.x + r.w - 8, r.b - 6, p.light, 1);
    for (let i = 0; i < 9; i++) {
      const x = r.x + 10 + i * (r.w - 20) / 8;
      ell(ctx, x, r.b - 10, 5, 2 + i % 2, i % 2 ? '#8176a7' : '#f7ce8a', null);
    }
    for (let i = 0; i < 3; i++) {
      const fx = r.x + 14 + ((t * (10 + i * 6) + i * 30) % (r.w - 28));
      const y = r.b - 34 + i * 9;
      const color = ['#ffb347', '#ff7aa6', '#ffe27a'][i];
      poly(ctx, [[fx - 4, y], [fx - 9, y - 3], [fx - 9, y + 3]], color, OUT, 0.8);
      ell(ctx, fx, y, 6, 3.5, color, OUT, 1);
      circ(ctx, fx + 3, y - 1, 1, OUT, null);
    }
    for (let i = 0; i < 3; i++) line(ctx, r.x + 14 + i * 26, r.b - 8, r.x + 12 + i * 26 + Math.sin(t * 2 + i) * 3, r.b - 24, '#4fa35a', 3);
    if (!o.reduced) circ(ctx, r.x + r.w - 16, r.b - 12 - (t * 14) % 30, 2, '#fff', null);
  },
  mushroom_lamp(ctx, r, p, o) {
    lampGlow(ctx, r.cx, r.b - 20, 36, o.on !== false, p.light);
    box(ctx, r.cx - 4, r.b - 16, 8, 16, 3, '#fff3d6');
    ctx.beginPath();
    ctx.arc(r.cx, r.b - 16, 14, Math.PI, 0);
    ctx.closePath();
    paint(ctx, p.main);
    circ(ctx, r.cx - 5, r.b - 22, 2.5, '#fff', null);
    circ(ctx, r.cx + 5, r.b - 25, 2, '#fff', null);
  },
  glow_mush(ctx, r, p, o) {
    const c = p === PALETTE.neon ? '#7cf2d6' : p.main;
    glow(ctx, r.cx, r.b - 14, 30, c, 0.45 + 0.15 * Math.sin((o.t || 0) * 2));
    for (const [dx, s] of [[-7, 0.7], [5, 1]]) {
      box(ctx, r.cx + dx - 2.5, r.b - 14 * s, 5, 14 * s, 2, '#e8f6ff', OUT, 1);
      ctx.beginPath();
      ctx.arc(r.cx + dx, r.b - 14 * s, 9 * s, Math.PI, 0);
      ctx.closePath();
      paint(ctx, c, OUT, 1.5);
    }
  },
  shell_deco(ctx, r, p) {
    ctx.beginPath();
    ctx.moveTo(r.cx, r.b - 10);
    ctx.arc(r.cx, r.b - 10, 16, Math.PI * 1.1, Math.PI * 1.9);
    ctx.closePath();
    paint(ctx, p.main);
    for (let i = -2; i <= 2; i++) line(ctx, r.cx, r.b - 10, r.cx + i * 6, r.b - 24, p.dark, 1);
  },
  pet_bed(ctx, r, p) {
    ell(ctx, r.cx, r.b - 9, r.w / 2 - 4, 10, p.main);
    ell(ctx, r.cx, r.b - 11, r.w / 2 - 12, 5, p.light, null);
  },
  cat_tower(ctx, r, p) {
    line(ctx, r.cx, r.y + 16, r.cx, r.b, '#e3cfa7', 8);
    for (const yy of [r.y + 14, r.y + 50]) box(ctx, r.x + 6, yy, r.w - 12, 8, 4, p.main);
    box(ctx, r.x + 4, r.b - 10, r.w - 8, 10, 4, p.main);
    circ(ctx, r.x + 12, r.y + 62, 4, '#ffd84a', OUT, 1);
  },
  pet_toy(ctx, r, p) {
    circ(ctx, r.cx, r.b - 8, 8, p.main);
    line(ctx, r.cx - 8, r.b - 8, r.cx + 8, r.b - 8, '#fff', 2);
  },
  pet_bowl(ctx, r, p) {
    ctx.beginPath();
    ctx.moveTo(r.cx - 13, r.b - 10);
    ctx.lineTo(r.cx + 13, r.b - 10);
    ctx.lineTo(r.cx + 9, r.b);
    ctx.lineTo(r.cx - 9, r.b);
    ctx.closePath();
    paint(ctx, p.main);
    ell(ctx, r.cx, r.b - 10, 11, 3, '#c98a5a', OUT, 1);
  },
  candy_lamp(ctx, r, p, o) {
    lampGlow(ctx, r.cx, r.y + 22, 50, o.on !== false, p.light);
    line(ctx, r.cx, r.y + 34, r.cx, r.b, '#fff', 6);
    line(ctx, r.cx, r.y + 34, r.cx, r.b, p.main, 2);
    circ(ctx, r.cx, r.y + 22, 16, p.main);
    ctx.save();
    ctx.beginPath();
    ctx.arc(r.cx, r.y + 22, 14, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(r.cx, r.y + 22, 4 + i * 4, 0, Math.PI);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  },
  ice_sofa(ctx, r, p) {
    box(ctx, r.x + 6, r.b - 22, r.w - 12, 16, 6, '#e0a86a');
    for (let i = 0; i < 3; i++) circ(ctx, r.x + 22 + i * ((r.w - 44) / 2), r.b - 30, 15, [p.main, '#fff4e8', '#ffb3c9'][i]);
    circ(ctx, r.cx, r.b - 46, 4, '#ec4f64');
    legs(ctx, r.x + 10, r.x + r.w - 10, r.b - 6, r.b, '#c98a5a');
  },
  cafe_counter(ctx, r, p, o) {
    box(ctx, r.x + 2, r.b - r.h + 6, r.w - 4, r.h - 6, 4, p.main);
    box(ctx, r.x, r.b - r.h, r.w, 8, 3, WOOD.dark);
    line(ctx, r.x + 5, r.y + 2, r.x + r.w - 6, r.y + 2, '#fff9dbbb', 1.5);
    for (let i = 0; i < 3; i++) box(ctx, r.x + 10 + i * ((r.w - 20) / 3), r.b - r.h + 16, (r.w - 40) / 3, r.h - 26, 3, shade(p.main, 0.15), OUT, 1);
    for (let i = 0; i < 3; i++) {
      const x = r.x + 10 + (i + 0.5) * (r.w - 20) / 3;
      line(ctx, x - 7, r.y + 20, x + 4, r.y + 20, WOOD.dark, 3);
      line(ctx, x - 7, r.y + 19, x + 4, r.y + 19, '#ffe5bb', 1);
    }
    star(ctx, r.cx, r.b - r.h / 2 + 2, 5, '#ffd84a', OUT, 1);
  },
  cafe_table(ctx, r, p) {
    ell(ctx, r.cx, r.b - r.h + 4, r.w / 2 - 4, 4, p.main);
    line(ctx, r.cx, r.b - r.h + 6, r.cx, r.b - 3, OUT, 3);
    ell(ctx, r.cx, r.b - 2, 10, 3, p.dark);
  },
  coffee_machine(ctx, r, p, o) {
    box(ctx, r.cx - 13, r.b - 36, 26, 36, 5, p.main);
    box(ctx, r.cx - 7, r.b - 20, 14, 10, 2, '#2d2f45');
    box(ctx, r.cx - 5, r.b - 12, 10, 10, 2, '#fff', OUT, 1);
    circ(ctx, r.cx + 7, r.b - 30, 2.5, '#ff7b7b', null);
    if (!o.reduced) circ(ctx, r.cx, r.b - 20 - ((o.t || 0) * 8) % 8, 1.5, '#fff', null);
  },
  cafe_sign(ctx, r, p) {
    box(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 4, p === PALETTE.wood ? '#3a4a3a' : p.main);
    box(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 4, null, WOOD.main, 3);
    line(ctx, r.x + 12, r.y + 18, r.x + r.w - 14, r.y + 18, '#fff', 1.5);
    line(ctx, r.x + 12, r.y + 26, r.x + r.w - 20, r.y + 26, '#fff', 1.5);
    circ(ctx, r.x + r.w - 15, r.y + 32, 3, '#ffd84a', null);
  },
  bread_basket(ctx, r, p) {
    ell(ctx, r.cx - 6, r.b - 14, 8, 5, '#e3a35b');
    ell(ctx, r.cx + 6, r.b - 15, 8, 5, '#d48d45');
    box(ctx, r.cx - 14, r.b - 12, 28, 12, 4, p.main);
    for (let i = -10; i <= 10; i += 5) line(ctx, r.cx + i, r.b - 11, r.cx + i, r.b - 1, p.dark, 1);
  },
  oven(ctx, r, p, o) {
    ctx.beginPath();
    ctx.moveTo(r.x + 6, r.b);
    ctx.lineTo(r.x + 6, r.y + 40);
    ctx.quadraticCurveTo(r.cx, r.y - 6, r.x + r.w - 6, r.y + 40);
    ctx.lineTo(r.x + r.w - 6, r.b);
    ctx.closePath();
    paint(ctx, gradient(ctx, r.x, 0, r.w, 0, p.dark, p.light, p.main, p.dark));
    ctx.beginPath();
    ctx.arc(r.cx, r.b - 24, 22, Math.PI, 0);
    ctx.lineTo(r.cx + 22, r.b - 4);
    ctx.lineTo(r.cx - 22, r.b - 4);
    ctx.closePath();
    paint(ctx, '#2d2020');
    glow(ctx, r.cx, r.b - 14, 26, '#ffb36b', 0.5 + 0.2 * Math.sin((o.t || 0) * 5));
    box(ctx, r.cx - 24, r.b - 10, 48, 6, 2, '#9b8392');
    line(ctx, r.cx - 19, r.b - 9, r.cx + 19, r.b - 9, '#fffdeb', 1);
    box(ctx, r.cx - 15, r.b - 36, 30, 4, 2, '#dec3a9', OUT, 1);
    box(ctx, r.cx - 8, r.y + 6, 16, 12, 2, '#8a8a8a');
  },
  pool(ctx, r, p, o) {
    const t = o.t;
    const water = gradient(ctx, 0, r.b - 34, 0, 28, '#186699', '#41bbdf', '#8af1ef', p.light);
    box(ctx, r.x + 2, r.b - 35, r.w - 4, 35, 16, p.dark);
    box(ctx, r.x + 2, r.b - 37, r.w - 4, 31, 15, '#fff6e5');
    for (let x = r.x + 16; x < r.x + r.w - 12; x += 14) {
      line(ctx, x, r.b - 36, x, r.b - 8, p.dark, 1);
      box(ctx, x, r.b - 8, 12, 6, 2, p.light, null);
    }
    box(ctx, r.x + 8, r.b - 33, r.w - 16, 23, 12, water, p.main, 2);
    ripples(ctx, r.x + 16, r.b - 31, r.w - 32, 19, t);
    // Float ring and a ladder
    ell(ctx, r.x + r.w * 0.65, r.b - 18 + Math.sin(t * 2) * 1.5, 13, 5, '#ff7aa6');
    ell(ctx, r.x + r.w * 0.65, r.b - 18 + Math.sin(t * 2) * 1.5, 6, 2, p.main, null);
    line(ctx, r.x + 14, r.b - 36, r.x + 14, r.b - 18, '#cfd8e6', 3);
    line(ctx, r.x + 24, r.b - 36, r.x + 24, r.b - 18, '#cfd8e6', 3);
    ctx.beginPath();
    ctx.arc(r.x + 19, r.b - 36, 5, Math.PI, 0);
    ctx.strokeStyle = '#cfd8e6';
    ctx.lineWidth = 3;
    ctx.stroke();
  },
  trampoline(ctx, r, p, o) {
    const sag = o.reduced ? 0 : Math.abs(Math.sin((o.t || 0) * 3)) * 3;
    ell(ctx, r.cx, r.b - 14, r.w / 2 - 6, 6 + sag, '#3c3f58');
    ell(ctx, r.cx, r.b - 16, r.w / 2 - 4, 4, null, p.main, 5);
    legs(ctx, r.x + 12, r.x + r.w - 12, r.b - 12, r.b, '#8a8a8a');
  },
  warp_gate(ctx, r, p, o) {
    const t = o.t || 0;
    glow(ctx, r.cx, r.y + r.h / 2, 44, p.light, 0.5);
    ell(ctx, r.cx, r.y + r.h / 2, r.w / 2 - 4, r.h / 2 - 4, null, p.dark, 6);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(r.cx, r.y + r.h / 2, r.w / 2 - 8, r.h / 2 - 8, 0, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(r.cx, r.y + r.h / 2, ((t * 14 + i * 9) % 40), 0, Math.PI * 2);
      ctx.strokeStyle = hueColor(i * 60 + t * 40, 80, 75);
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
    box(ctx, r.x + 6, r.b - 6, r.w - 12, 6, 3, '#3c3f58');
  },
  floating_sofa(ctx, r, p, o) {
    const up = o.reduced ? 6 : 8 + Math.sin((o.t || 0) * 2) * 4;
    ctx.save();
    ctx.translate(0, -up);
    D.sofa(ctx, r, p);
    ctx.restore();
    ell(ctx, r.cx, r.b - 2, r.w / 2 - 10, 3, 'rgba(140,100,220,.25)', null);
    sparkle(ctx, r.x + 8, r.b - 6, 4, '#e3d0ff');
    sparkle(ctx, r.x + r.w - 8, r.b - 10, 4, '#e3d0ff');
  },
  crystal(ctx, r, p, o) {
    geode(ctx, r, p, 32, o.t);
  },
  crystal_big(ctx, r, p, o) {
    geode(ctx, r, p, 76, o.t);
  },
  crystal_lamp(ctx, r, p, o) {
    lampGlow(ctx, r.cx, r.b - 20, 40, o.on !== false, p.light);
    box(ctx, r.cx - 9, r.b - 6, 18, 6, 2, '#3c3f58');
    drawCrystalCluster(ctx, r.cx, r.b - 6, 29, p.main);
    sparkle(ctx, r.cx - 2, r.b - 24, 3);
  },
  magic_mirror(ctx, r, p, o) {
    ell(ctx, r.cx, r.y + r.h / 2, r.w / 2 - 6, r.h / 2 - 6, p.main);
    ell(ctx, r.cx, r.y + r.h / 2, r.w / 2 - 11, r.h / 2 - 11, hueColor((o.t || 0) * 20, 60, 86), OUT, 1.5);
    star(ctx, r.cx, r.y + 8, 6, '#ffe27a', OUT, 1);
    sparkle(ctx, r.cx - 6, r.y + r.h / 2 - 10, 5);
  },
  throne(ctx, r, p) {
    cushion(ctx, r.x + 8, r.y + 8, r.w - 16, r.h - 30, p);
    box(ctx, r.x + 11, r.y + 12, r.w - 22, r.h - 45, 8, null, '#ffe890', 1.5);
    box(ctx, r.x + 4, r.b - 30, r.w - 8, 12, 5, p.dark);
    legs(ctx, r.x + 8, r.x + r.w - 8, r.b - 18, r.b, '#e6c160');
    poly(ctx, [[r.cx - 12, r.y + 10], [r.cx - 12, r.y], [r.cx - 6, r.y + 6], [r.cx, r.y - 4], [r.cx + 6, r.y + 6], [r.cx + 12, r.y], [r.cx + 12, r.y + 10]], '#ffd23f');
  },
  dragon_statue(ctx, r, p) {
    box(ctx, r.x + 10, r.b - 14, r.w - 20, 14, 4, '#b6a58f');
    line(ctx, r.cx + 12, r.b - 34, r.cx + 26, r.y + 28, OUT, 16);
    line(ctx, r.cx + 12, r.b - 34, r.cx + 26, r.y + 28, p.main, 12);
    ell(ctx, r.cx, r.b - 32, 28, 18, p.main);
    ell(ctx, r.cx + 7, r.b - 27, 16, 10, p.light, null);
    for (const dx of [-15, 15]) ell(ctx, r.cx + dx, r.b - 18, 8, 5, p.dark);
    circ(ctx, r.cx + 26, r.y + 26, 16, p.main);
    poly(ctx, [[r.cx - 6, r.b - 46], [r.cx - 30, r.y + 4], [r.cx + 6, r.b - 50]], p.light);
    poly(ctx, [[r.cx + 20, r.y + 12], [r.cx + 22, r.y], [r.cx + 28, r.y + 12]], '#ffe27a');
    circ(ctx, r.cx + 30, r.y + 24, 3, OUT, null);
    circ(ctx, r.cx + 29, r.y + 23, 1, '#ffffff', null);
    ell(ctx, r.cx + 36, r.y + 33, 9, 5, p.light, OUT, 1);
    circ(ctx, r.cx + 40, r.y + 32, 1, OUT, null);
    poly(ctx, [[r.cx - 26, r.b - 30], [r.cx - 46, r.b - 40], [r.cx - 30, r.b - 20]], p.main);
  },
  fossil_display(ctx, r, p) {
    box(ctx, r.x + 6, r.b - 10, r.w - 12, 10, 3, '#b6a58f');
    const bone = '#f4ecd8';
    line(ctx, r.x + 30, r.b - 40, r.x + r.w - 40, r.b - 44, bone, 7);
    for (let i = 0; i < 6; i++) {
      const xx = r.x + 40 + i * ((r.w - 90) / 5);
      line(ctx, xx, r.b - 42, xx - 4, r.b - 28, bone, 4);
    }
    line(ctx, r.x + 40, r.b - 40, r.x + 36, r.b - 10, bone, 5);
    line(ctx, r.x + r.w - 50, r.b - 44, r.x + r.w - 46, r.b - 10, bone, 5);
    ctx.beginPath();
    ctx.moveTo(r.x + r.w - 40, r.b - 44);
    ctx.quadraticCurveTo(r.x + r.w - 26, r.y + 20, r.x + r.w - 18, r.y + 12);
    ctx.strokeStyle = bone;
    ctx.lineWidth = 6;
    ctx.stroke();
    ell(ctx, r.x + r.w - 14, r.y + 12, 12, 8, bone);
    circ(ctx, r.x + r.w - 12, r.y + 10, 2, OUT, null);
    line(ctx, r.x + 30, r.b - 40, r.x + 8, r.b - 30, bone, 5);
  },
  fossil_frame(ctx, r, p) {
    box(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 3, p.main);
    box(ctx, r.x + 10, r.y + 10, r.w - 20, r.h - 20, 2, '#e9dcc0', OUT, 1);
    ctx.beginPath();
    for (let a = 0; a < 12; a += 0.3) {
      const rr2 = a * 0.9;
      ctx.lineTo(r.cx + Math.cos(a) * rr2, r.y + r.h / 2 + Math.sin(a) * rr2);
    }
    ctx.strokeStyle = '#a07850';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  },
  star_fountain(ctx, r, p, o) {
    const t = o.t || 0;
    glow(ctx, r.cx, r.b - 24, 50, '#fff3b0', 0.4);
    ell(ctx, r.cx, r.b - 10, r.w / 2 - 6, 10, p.dark);
    ell(ctx, r.cx, r.b - 13, r.w / 2 - 8, 8, '#56bfe7', p.light, 3);
    ripples(ctx, r.x + 17, r.b - 18, r.w - 34, 10, t);
    for (const d of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(r.cx, r.b - 35);
      ctx.quadraticCurveTo(r.cx + d * 22, r.b - 39, r.cx + d * 26, r.b - 14);
      paint(ctx, null, '#abedff', 3);
    }
    line(ctx, r.cx, r.b - 14, r.cx, r.b - 32, p.light, 6);
    star(ctx, r.cx, r.b - 40, 9, '#ffe27a', OUT, 1.5);
    if (!o.reduced) for (let i = 0; i < 4; i++) sparkle(ctx, r.cx + Math.sin(t * 2 + i * 1.6) * 22, r.b - 30 - ((t * 16 + i * 10) % 30), 3, '#fff6b0');
  },
  rainbow_sofa(ctx, r, p) {
    D.sofa(ctx, r, p);
    const cols = ['#ff8a8a', '#ffc36b', '#fff07a', '#8de08a', '#7fc8ff', '#b79cff'];
    cols.forEach((c, i) => line(ctx, r.x + 10, r.b - 33 + i * 2.6, r.x + r.w - 10, r.b - 33 + i * 2.6, c, 2.4));
  },
  mush_house(ctx, r, p) {
    box(ctx, r.cx - 22, r.b - 40, 44, 40, 8, '#fff3d6');
    box(ctx, r.cx - 8, r.b - 22, 16, 22, 8, '#c98a5a');
    circ(ctx, r.cx + 12, r.b - 30, 5, '#8cd6ff');
    ctx.beginPath();
    ctx.arc(r.cx, r.b - 40, r.w / 2 - 4, Math.PI, 0);
    ctx.closePath();
    paint(ctx, gradient(ctx, r.cx, r.b - 84, 0, 44, p.light, p.main, p.dark));
    ell(ctx, r.cx - 13, r.b - 73, 9, 3, '#ffffff88', null);
    line(ctx, r.cx - 34, r.b - 44, r.cx + 34, r.b - 44, p.light, 2);
    for (const [dx, dy] of [[-22, -50], [0, -64], [20, -52]]) circ(ctx, r.cx + dx, r.b + dy, 6, '#fff', null);
  },
  star_bed(ctx, r, p, o) {
    D.bed(ctx, r, p, o);
    for (let i = 0; i < 4; i++) star(ctx, r.x + 44 + i * ((r.w - 60) / 3), r.b - 24, 3.5, '#ffe27a', null);
  },
};

// Garden growth: 0 seed, 1 sprout, 2 bud, 3 flower.
function drawGarden(ctx, cx, top, g, t) {
  if (!g) return;
  if (g.stage === 0) {
    circ(ctx, cx, top - 2, 2.5, '#8a5a3c', null);
    return;
  }
  const h = [0, 8, 16, 22][g.stage];
  line(ctx, cx, top, cx, top - h, '#5fa35a', 2.5);
  ell(ctx, cx - 5, top - h / 2, 4, 2.5, '#7cc46a', OUT, 1);
  if (g.stage === 2) circ(ctx, cx, top - h, 4, '#a6d36b', OUT, 1);
  if (g.stage === 3) {
    const colors = { 'チューリップ': '#ff7a8a', 'ひまわり': '#ffd23f', 'あさがお': '#7fa6ff', 'バラ': '#e5485f', 'すずらん': '#ffffff', 'コスモス': '#ff9cd0', 'ほしのはな': '#ffe27a' };
    const c = colors[g.flower] || '#ff9cd0';
    if (g.flower === 'ほしのはな') {
      glow(ctx, cx, top - h, 16, '#fff3b0', 0.6);
      star(ctx, cx, top - h, 7, c, OUT, 1.2);
    } else {
      for (let i = 0; i < 5; i++) circ(ctx, cx + Math.cos(i * 1.26 + t * 0.2) * 4.5, top - h + Math.sin(i * 1.26 + t * 0.2) * 4.5, 3.6, c, OUT, 1);
      circ(ctx, cx, top - h, 2.6, '#ffd84a', OUT, 1);
    }
  }
}

/** Draws one furniture item into its tile rectangle (pixel units). */
export function drawItem(ctx, def, color, x, y, w, h, opts = {}) {
  const pal = PALETTE[color] || PALETTE[def.colors[0]];
  const r = { x, y, w, h, b: y + h, cx: x + w / 2 };
  const fn = D[def.draw] || D[def.id];
  ctx.save();
  ctx.lineJoin = 'round';
  if (opts.flip) {
    ctx.translate(x * 2 + w, 0);
    ctx.scale(-1, 1);
  }
  if (fn) fn(ctx, r, pal, { ...opts, color, t: opts.reduced ? 0 : opts.t || 0 });
  else box(ctx, x + 4, y + 4, w - 8, h - 8, 6, pal.main);
  ctx.restore();
}

export function hasDrawer(def) {
  return !!(D[def.draw] || D[def.id]);
}
