// Furniture pictures. Each drawer gets the tile rectangle r = {x, y, w, h, b (bottom), cx}
// and a palette {main, light, dark}. Everything sits on the bottom edge like a dollhouse.
import { PALETTE } from '../data/catalog.js';
import { OUT, shade, rr, paint, box, circ, ell, line, poly, heart, star, sparkle, glow, hueColor } from './paint.js';

const WOOD = PALETTE.wood;
const legs = (ctx, x0, x1, top, bottom, color = WOOD.dark) => {
  box(ctx, x0, top, 5, bottom - top, 2, color);
  box(ctx, x1 - 5, top, 5, bottom - top, 2, color);
};

function lampGlow(ctx, x, y, r, on, color = '#fff2b8') {
  if (on) glow(ctx, x, y, r, color, 0.55);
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
    box(ctx, head, r.b - 40, 9, 40, 4, p.dark);
    box(ctx, r.x + r.w - 12, r.b - 28, 8, 28, 3, p.dark);
    box(ctx, r.x + 8, r.b - 22, r.w - 16, 14, 4, WOOD.main);
    box(ctx, r.x + 10, r.b - 30, r.w - 20, 12, 6, '#fffaf2');
    box(ctx, r.x + 14, r.b - 36, 26, 10, 5, '#ffffff');
    // Blanket with a check pattern
    rr(ctx, r.x + 34, r.b - 32, r.w - 44, 16, 6);
    paint(ctx, p.main);
    ctx.save();
    rr(ctx, r.x + 34, r.b - 32, r.w - 44, 16, 6);
    ctx.clip();
    ctx.fillStyle = p.light;
    for (let i = r.x + 36; i < r.x + r.w; i += 12) ctx.fillRect(i, r.b - 32, 5, 16);
    ctx.restore();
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
    }
    for (let i = 0; i < 4; i++) line(ctx, r.x + r.w - 16, r.y + 30 + i * 12, r.x + r.w - 8, r.y + 30 + i * 12, WOOD.dark, 2);
  },
  sofa(ctx, r, p) {
    box(ctx, r.x + 4, r.b - 36, r.w - 8, 22, 10, p.main);
    box(ctx, r.x + 2, r.b - 24, 12, 18, 6, p.dark);
    box(ctx, r.x + r.w - 14, r.b - 24, 12, 18, 6, p.dark);
    box(ctx, r.x + 12, r.b - 20, r.w - 24, 12, 5, p.light);
    line(ctx, r.cx, r.b - 20, r.cx, r.b - 9, p.dark, 1.5);
    legs(ctx, r.x + 8, r.x + r.w - 8, r.b - 7, r.b, WOOD.dark);
  },
  sofa_heart(ctx, r, p) {
    heart(ctx, r.cx, r.b - 30, 26, p.main, OUT, 2);
    box(ctx, r.x + 8, r.b - 18, r.w - 16, 12, 6, p.light);
    legs(ctx, r.x + 14, r.x + r.w - 14, r.b - 7, r.b, '#e6c160');
  },
  chair(ctx, r, p) {
    box(ctx, r.x + 10, r.b - 44, 8, 28, 3, p.main);
    box(ctx, r.x + 8, r.b - 22, r.w - 16, 7, 3, p.main);
    legs(ctx, r.x + 10, r.x + r.w - 10, r.b - 16, r.b, p.dark);
  },
  table(ctx, r, p) {
    box(ctx, r.x + 2, r.b - r.h, r.w - 4, 8, 3, p.main);
    box(ctx, r.x + 6, r.b - r.h + 6, r.w - 12, 4, 2, p.dark);
    legs(ctx, r.x + 8, r.x + r.w - 8, r.b - r.h + 8, r.b, p.dark);
  },
  desk(ctx, r, p) {
    box(ctx, r.x + 2, r.b - r.h, r.w - 4, 8, 3, p.main);
    box(ctx, r.x + r.w - 32, r.b - r.h + 8, 28, r.h - 8, 3, p.light);
    line(ctx, r.x + r.w - 30, r.b - r.h + 24, r.x + r.w - 6, r.b - r.h + 24, p.dark, 1.5);
    circ(ctx, r.x + r.w - 18, r.b - r.h + 16, 2, OUT, null);
    circ(ctx, r.x + r.w - 18, r.b - r.h + 32, 2, OUT, null);
    box(ctx, r.x + 6, r.b - r.h + 8, 5, r.h - 8, 2, p.dark);
  },
  shelf(ctx, r, p) {
    box(ctx, r.x + 4, r.y, r.w - 8, r.h, 3, p.main);
    for (const yy of [r.y + r.h * 0.33, r.y + r.h * 0.66]) line(ctx, r.x + 6, yy, r.x + r.w - 6, yy, p.dark, 3);
    box(ctx, r.x + 10, r.y + r.h * 0.33 - 14, 7, 12, 2, '#ec6f6f', OUT, 1);
    box(ctx, r.x + 18, r.y + r.h * 0.33 - 16, 7, 14, 2, '#5b7fe0', OUT, 1);
    circ(ctx, r.x + r.w / 2 + 4, r.y + r.h * 0.66 - 8, 6, '#8fdcc0', OUT, 1);
  },
  bookshelf(ctx, r, p, o) {
    box(ctx, r.x + 3, r.y + 2, r.w - 6, r.h - 2, 4, p.main);
    const colors = ['#ec6f6f', '#5b7fe0', '#f7d56b', '#7cc46a', '#b9a3ef', '#f6a5c0'];
    for (let row = 0; row < 3; row++) {
      const yy = r.y + 8 + row * (r.h / 3);
      line(ctx, r.x + 6, yy + r.h / 3 - 6, r.x + r.w - 6, yy + r.h / 3 - 6, p.dark, 3);
      let bx = r.x + 9;
      let i = row * 2;
      while (bx < r.x + r.w - 14) {
        const bw = 6 + ((i * 7) % 5);
        const bh = r.h / 3 - 12 - ((i * 3) % 6);
        box(ctx, bx, yy + r.h / 3 - 8 - bh, bw, bh, 1.5, colors[i % colors.length], OUT, 1);
        bx += bw + 1;
        i++;
      }
    }
    if (o.secret) sparkle(ctx, r.x + r.w - 10, r.y + 10, 6, '#ffe27a');
  },
  wardrobe(ctx, r, p) {
    box(ctx, r.x + 3, r.y + 4, r.w - 6, r.h - 6, 6, p.main);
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
    circ(ctx, r.x + 18, r.b - r.h - 1, 7, '#3c3f58', OUT, 1.5);
    circ(ctx, r.x + 38, r.b - r.h - 1, 7, '#3c3f58', OUT, 1.5);
    box(ctx, r.x + 10, r.b - r.h + 16, 30, 22, 4, '#2d2f45');
    box(ctx, r.x + 13, r.b - r.h + 19, 24, 14, 3, '#ffb36b', null);
    line(ctx, r.x + r.w / 2 + 12, r.b - r.h + 16, r.x + r.w / 2 + 12, r.b - 6, p.dark, 1.5);
    circ(ctx, r.x + r.w - 14, r.b - r.h + 26, 2.5, OUT, null);
  },
  fridge(ctx, r, p) {
    box(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 6, 8, p.main);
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
    for (let i = 0; i < 7; i++) circ(ctx, r.x + 8 + i * (r.w - 16) / 6, r.b - 8, 10, ['#b6a58f', '#9e8c76', '#c3b39c'][i % 3]);
    ell(ctx, r.cx, r.b - 14, r.w / 2 - 10, 10, '#7fd6e8');
    ell(ctx, r.cx, r.b - 16, r.w / 2 - 22, 4, '#c8f3ff', null);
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
  },
  lamp_table(ctx, r, p, o) {
    lampGlow(ctx, r.cx, r.b - 26, 44, o.on !== false);
    line(ctx, r.cx, r.b - 20, r.cx, r.b - 4, OUT, 2.5);
    ell(ctx, r.cx, r.b - 3, 9, 3, p.dark);
    poly(ctx, [[r.cx - 8, r.b - 34], [r.cx + 8, r.b - 34], [r.cx + 12, r.b - 20], [r.cx - 12, r.b - 20]], o.on === false ? p.main : shade(p.main, 0.5));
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
    line(ctx, r.x + 2, r.y + 6, r.x + r.w - 2, r.y + 6, WOOD.dark, 4);
    for (const side of [0, 1]) {
      const x0 = side ? r.x + r.w - 26 : r.x + 4;
      ctx.beginPath();
      ctx.moveTo(x0, r.y + 6);
      ctx.lineTo(x0 + 22, r.y + 6);
      ctx.quadraticCurveTo(x0 + (side ? 0 : 22), r.y + r.h * 0.5, x0 + (side ? 6 : 16), r.b - 8);
      ctx.lineTo(x0 + (side ? 22 : 0), r.b - 8);
      ctx.closePath();
      paint(ctx, p.main);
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
    box(ctx, r.x + 4, r.b - 14, r.w - 8, 6, 2, p.main);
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
    const motif = { neon: 'game', pink: 'heart', lavender: 'cat', yellow: 'star', red: 'heart' }[o.color];
    ctx.lineWidth = 3;
    ctx.strokeStyle = c;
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
      const yy = r.y + 4 + 4 * tt * (1 - tt) * 26;
      const on = Math.floor((o.t || 0) * 2 + i) % 2 === 0 || o.reduced;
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
    line(ctx, r.cx, r.y, r.cx, r.y + 12, OUT, 1.5);
    box(ctx, r.cx - 10, r.y + 12, 20, 12, 4, p === PALETTE.green ? '#c9935e' : p.main);
    for (let i = -2; i <= 2; i++) ell(ctx, r.cx + i * 6, r.y + 28 + Math.abs(i) * 4, 4, 8, '#7cc46a', OUT, 1);
  },
  plush_bear(ctx, r, p) {
    const cx = r.cx;
    const b = r.b;
    circ(ctx, cx, b - 12, 12, p.main);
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
    circ(ctx, cx, b - 11, 11, p.main);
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
    circ(ctx, cx, b - 16, 16, p.main);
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
    line(ctx, r.x + 4, r.b - r.h + 6, r.x + r.w - 4, r.b - r.h + 6, '#5ef0ff', 2);
    legs(ctx, r.x + 6, r.x + r.w - 6, r.b - r.h + 7, r.b, shade(p.main, -0.25));
    box(ctx, r.x + r.w - 30, r.b - r.h + 12, 22, r.h - 12, 3, shade(p.main, -0.15));
  },
  pc(ctx, r, p, o) {
    const c = p === PALETTE.neon ? '#5ef0ff' : p.main;
    glow(ctx, r.cx, r.b - 22, 36, c, 0.35);
    box(ctx, r.x + 4, r.b - 38, r.w - 8, 26, 3, '#2d2f45');
    box(ctx, r.x + 7, r.b - 35, r.w - 14, 20, 2, '#1b1d30', null);
    for (let i = 0; i < 3; i++) line(ctx, r.x + 10, r.b - 31 + i * 6, r.x + 10 + ((i * 13 + Math.floor((o.t || 0) * 4)) % (r.w - 20)), r.b - 31 + i * 6, c, 2);
    line(ctx, r.cx, r.b - 12, r.cx, r.b - 4, OUT, 2.5);
    box(ctx, r.cx - 10, r.b - 4, 20, 4, 2, '#3c3f58');
  },
  gaming_chair(ctx, r, p) {
    box(ctx, r.x + 12, r.b - 58, 22, 38, 8, p.main);
    line(ctx, r.x + 23, r.b - 54, r.x + 23, r.b - 26, '#fff', 2);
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
    box(ctx, r.x + 8, r.y + 22, r.w - 16, 28, 3, '#1b1d30');
    const t = o.t || 0;
    star(ctx, r.x + 14 + ((t * 20) % (r.w - 28)), r.y + 36, 5, '#ffd84a', null);
    box(ctx, r.x + 6, r.y + 6, r.w - 12, 12, 3, '#ffd84a');
    box(ctx, r.x + 4, r.y + 56, r.w - 8, 10, 3, shade(p.main, -0.2));
    circ(ctx, r.x + 16, r.y + 60, 3.5, '#ff5fa8');
    circ(ctx, r.x + 30, r.y + 60, 3.5, '#5ef0ff');
  },
  monitor_wall(ctx, r, p, o) {
    const c = p === PALETTE.neon ? '#5ef0ff' : p.main;
    glow(ctx, r.cx, r.y + r.h / 2, r.w * 0.7, c, 0.25);
    box(ctx, r.x + 4, r.y + 6, r.w - 8, r.h - 12, 4, '#2d2f45');
    box(ctx, r.x + 8, r.y + 10, r.w - 16, r.h - 20, 2, '#10203a', null);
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
    if (!o.reduced) circ(ctx, r.cx + 6, r.b - 16 - ((o.t || 0) * 20) % (r.h - 30), 2, '#fff', null);
  },
  speaker(ctx, r, p, o) {
    box(ctx, r.x + 8, r.b - 42, r.w - 16, 42, 5, p.main);
    const pulse = o.reduced ? 0 : Math.abs(Math.sin((o.t || 0) * 8)) * 2;
    circ(ctx, r.cx, r.b - 14, 9 + pulse, '#2d2f45');
    circ(ctx, r.cx, r.b - 32, 5, '#2d2f45');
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
    box(ctx, r.cx - 11, r.b - 18, 22, 18, 5, p === PALETTE.green ? '#c9935e' : p.main);
    for (const [dx, dy, a] of [[-8, -30, -0.6], [8, -32, 0.6], [0, -38, 0], [-4, -24, -1.1], [6, -24, 1.1]]) {
      ctx.save();
      ctx.translate(r.cx + dx, r.b + dy);
      ctx.rotate(a);
      ell(ctx, 0, 0, 6, 11, '#6fbf5e', OUT, 1.5);
      ctx.restore();
    }
  },
  plant_big(ctx, r, p) {
    box(ctx, r.cx - 13, r.b - 22, 26, 22, 6, p === PALETTE.green ? '#c9935e' : p.main);
    line(ctx, r.cx, r.b - 22, r.cx, r.y + 30, '#8a5a3c', 4);
    for (const [dx, dy, s] of [[0, 16, 18], [-14, 30, 14], [14, 28, 14], [-8, 44, 12], [10, 46, 12]]) circ(ctx, r.cx + dx, r.y + dy, s, '#79c96a', OUT, 1.5);
    circ(ctx, r.cx - 5, r.y + 12, 5, '#a8e39a', null);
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
    for (let i = 0; i < 3; i++) {
      const fx = r.x + 14 + ((t * (10 + i * 6) + i * 30) % (r.w - 28));
      ell(ctx, fx, r.b - 34 + i * 9, 6, 3.5, ['#ffb347', '#ff7aa6', '#ffe27a'][i], OUT, 1);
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
    for (let i = 0; i < 3; i++) box(ctx, r.x + 10 + i * ((r.w - 20) / 3), r.b - r.h + 16, (r.w - 40) / 3, r.h - 26, 3, shade(p.main, 0.15), OUT, 1);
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
    paint(ctx, p.main);
    ctx.beginPath();
    ctx.arc(r.cx, r.b - 24, 22, Math.PI, 0);
    ctx.lineTo(r.cx + 22, r.b - 4);
    ctx.lineTo(r.cx - 22, r.b - 4);
    ctx.closePath();
    paint(ctx, '#2d2020');
    glow(ctx, r.cx, r.b - 14, 26, '#ffb36b', 0.5 + 0.2 * Math.sin((o.t || 0) * 5));
    box(ctx, r.cx - 8, r.y + 6, 16, 12, 2, '#8a8a8a');
  },
  pool(ctx, r, p, o) {
    box(ctx, r.x + 2, r.b - 22, r.w - 4, 22, 5, '#e8eef4');
    const t = o.t || 0;
    rr(ctx, r.x + 8, r.b - 18, r.w - 16, 14, 4);
    paint(ctx, p.main, OUT, 1.5);
    ctx.save();
    ctx.globalAlpha = 0.6;
    for (let i = 0; i < 5; i++) line(ctx, r.x + 14 + i * ((r.w - 30) / 4), r.b - 12 + Math.sin(t * 2 + i) * 2, r.x + 26 + i * ((r.w - 30) / 4), r.b - 12 + Math.sin(t * 2 + i) * 2, '#fff', 2);
    ctx.restore();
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
    glow(ctx, r.cx, r.b - 18, 34, p.light, 0.5);
    poly(ctx, [[r.cx - 4, r.b], [r.cx - 12, r.b - 22], [r.cx - 4, r.b - 36], [r.cx + 4, r.b - 22]], p.main);
    poly(ctx, [[r.cx + 2, r.b], [r.cx + 6, r.b - 26], [r.cx + 14, r.b - 18], [r.cx + 12, r.b]], p.light);
    sparkle(ctx, r.cx - 4, r.b - 26, 3 + Math.sin((o.t || 0) * 3) * 1.5);
  },
  crystal_big(ctx, r, p, o) {
    glow(ctx, r.cx, r.y + r.h / 2, r.w * 0.8, p.light, 0.55);
    const shards = [[-30, 40, 0.8], [-12, 70, 1], [10, 86, 1.2], [30, 50, 0.9]];
    for (const [dx, hgt, wd] of shards) {
      poly(ctx, [[r.cx + dx - 10 * wd, r.b], [r.cx + dx - 6 * wd, r.b - hgt * 0.7], [r.cx + dx, r.b - hgt], [r.cx + dx + 6 * wd, r.b - hgt * 0.7], [r.cx + dx + 10 * wd, r.b]], dx > 0 ? p.main : p.light);
      line(ctx, r.cx + dx, r.b - hgt, r.cx + dx, r.b - 4, shade(p.main, 0.4), 1.5);
    }
    for (let i = 0; i < 3; i++) sparkle(ctx, r.cx - 20 + i * 20, r.b - 40 - i * 10, 3 + Math.sin((o.t || 0) * 3 + i) * 2);
  },
  crystal_lamp(ctx, r, p, o) {
    lampGlow(ctx, r.cx, r.b - 20, 40, o.on !== false, p.light);
    box(ctx, r.cx - 9, r.b - 6, 18, 6, 2, '#3c3f58');
    poly(ctx, [[r.cx, r.b - 36], [r.cx + 9, r.b - 18], [r.cx, r.b - 6], [r.cx - 9, r.b - 18]], p.main);
    sparkle(ctx, r.cx - 2, r.b - 24, 3);
  },
  magic_mirror(ctx, r, p, o) {
    ell(ctx, r.cx, r.y + r.h / 2, r.w / 2 - 6, r.h / 2 - 6, p.main);
    ell(ctx, r.cx, r.y + r.h / 2, r.w / 2 - 11, r.h / 2 - 11, hueColor((o.t || 0) * 20, 60, 86), OUT, 1.5);
    star(ctx, r.cx, r.y + 8, 6, '#ffe27a', OUT, 1);
    sparkle(ctx, r.cx - 6, r.y + r.h / 2 - 10, 5);
  },
  throne(ctx, r, p) {
    box(ctx, r.x + 8, r.y + 8, r.w - 16, r.h - 30, 10, p.main);
    box(ctx, r.x + 4, r.b - 30, r.w - 8, 12, 5, p.dark);
    legs(ctx, r.x + 8, r.x + r.w - 8, r.b - 18, r.b, '#e6c160');
    poly(ctx, [[r.cx - 12, r.y + 10], [r.cx - 12, r.y], [r.cx - 6, r.y + 6], [r.cx, r.y - 4], [r.cx + 6, r.y + 6], [r.cx + 12, r.y], [r.cx + 12, r.y + 10]], '#ffd23f');
  },
  dragon_statue(ctx, r, p) {
    box(ctx, r.x + 10, r.b - 14, r.w - 20, 14, 4, '#b6a58f');
    ell(ctx, r.cx, r.b - 32, 28, 18, p.main);
    circ(ctx, r.cx + 26, r.y + 26, 16, p.main);
    poly(ctx, [[r.cx - 6, r.b - 46], [r.cx - 30, r.y + 4], [r.cx + 6, r.b - 50]], p.light);
    poly(ctx, [[r.cx + 20, r.y + 12], [r.cx + 22, r.y], [r.cx + 28, r.y + 12]], '#ffe27a');
    circ(ctx, r.cx + 30, r.y + 24, 3, '#ff5f5f', null);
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
    ell(ctx, r.cx, r.b - 10, r.w / 2 - 6, 10, '#c9c2ff');
    ell(ctx, r.cx, r.b - 13, r.w / 2 - 14, 4, '#8fd8ff', null);
    line(ctx, r.cx, r.b - 14, r.cx, r.b - 32, '#c9c2ff', 6);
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
    paint(ctx, p.main);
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
  if (fn) fn(ctx, r, pal, { ...opts, color });
  else box(ctx, x + 4, y + 4, w - 8, h - 8, 6, pal.main);
  ctx.restore();
}

export function hasDrawer(def) {
  return !!(D[def.draw] || D[def.id]);
}
