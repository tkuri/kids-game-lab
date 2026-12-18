import { box, circ, ell, line, poly, star, heart, glow, shade, OUT } from './paint.js';
import { drawPerson, drawPet } from './character.js';

const ink = '#403750';
const cream = '#fff6d9';
const glass = '#cff5ff';

function wheel(ctx, x, radius, angle, color) {
  ctx.save();
  ctx.translate(x, -radius);
  ctx.rotate(angle);
  circ(ctx, 0, 0, radius, ink);
  circ(ctx, 0, 0, radius * 0.71, cream, null);
  for (let i = 0; i < 3; i++) {
    ctx.rotate(2 * Math.PI / 3);
    line(ctx, 0, 0, 0, radius * 0.56, color, 4);
  }
  circ(ctx, 0, 0, 3, ink, null);
  ctx.restore();
}

function cabin(ctx, id, color) {
  if (id === 'kart') {
    line(ctx, -40, -32, -49, -89, OUT, 3);
    poly(ctx, [[-49, -89], [-73, -81], [-46, -72]], color);
  } else if (id === 'mini') {
    ell(ctx, -4, -56, 52, 35, color);
    ell(ctx, -4, -55, 45, 29, glass);
    circ(ctx, -36, -83, 10, color);
    circ(ctx, 28, -83, 10, color);
  } else if (id === 'wagon') {
    box(ctx, -71, -92, 131, 77, 19, color);
    box(ctx, -64, -84, 117, 49, 12, glass);
    line(ctx, -9, -83, -9, -37, color, 5);
    box(ctx, -65, -97, 119, 9, 5, cream);
  } else if (id === 'sun') {
    poly(ctx, [[40, -38], [36, -70], [43, -70], [59, -38]], glass);
    box(ctx, -72, -53, 35, 15, 7, cream);
  } else if (id === 'sport') {
    poly(ctx, [[-59, -29], [-31, -69], [22, -69], [56, -32]], glass);
    line(ctx, -57, -30, -69, -61, ink, 6);
    box(ctx, -79, -64, 32, 8, 3, color);
  } else {
    ell(ctx, -5, -55, 51, 38, glass);
    poly(ctx, [[-67, -24], [-79, -81], [-27, -39]], color);
    box(ctx, -78, -51, 18, 33, 5, ink);
    line(ctx, -76, -45, -76, -24, '#ffb353', 5);
  }
}

function body(ctx, id, color, w) {
  if (id === 'sport') {
    poly(ctx, [[-74, -44], [-46, -42], [20, -39], [67, -32], [78, -17], [73, -10], [-70, -10]], color);
    poly(ctx, [[-34, -35], [37, -29], [-22, -17]], cream, null);
  } else if (id === 'rocket') {
    ell(ctx, 0, -28, 77, 19, color);
    poly(ctx, [[53, -42], [79, -28], [53, -14]], cream);
    star(ctx, -8, -29, 15, '#ffe765');
  } else {
    box(ctx, -w, -45, w * 2, 34, id === 'wagon' ? 7 : 16, color);
    line(ctx, -w + 12, -40, w - 13, -40, shade(color, 0.6), 4);
    if (id === 'wagon') {
      box(ctx, -w, -40, 2 * w, 17, 5, cream);
      for (const x of [-24, 0, 24]) heart(ctx, x, -31, 7, color, null);
    } else if (id === 'sun') {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        circ(ctx, Math.cos(a) * 11, -30 + Math.sin(a) * 11, 5, cream, null);
      }
      circ(ctx, 0, -30, 8, '#ffac26');
    } else if (id === 'mini') {
      heart(ctx, 0, -30, 11, cream);
    } else {
      circ(ctx, 0, -30, 14, cream);
      star(ctx, 0, -30, 10, color);
    }
  }
}

export function drawCar(ctx, x, y, car, pose = {}) {
  const { id, color } = car;
  const { facing = 1, scale = 1, t = 0, velocity = 0, angle = 0, reduced, night, look, pet } = pose;
  const w = id === 'kart' ? 54 : id === 'mini' ? 61 : 73;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * facing, scale);
  ctx.lineJoin = 'round';
  ell(ctx, 0, -2, w, 6, '#52355338', null);
  if (!reduced && Math.abs(velocity) > 700) {
    for (let i = 0; i < 3; i++) {
      const offset = (t * 140 + i * 23) % 45;
      line(ctx, -85 - offset, -20 - i * 12, -115 - offset, -20 - i * 12, '#ffffffba', 4);
    }
  }
  if (id === 'rocket' && velocity && !reduced) {
    for (let i = 0; i < 6; i++) {
      const r = (t * 2 + i / 6) % 1;
      star(ctx, -82 - 95 * r, -34 + 19 * Math.sin(i * 5 + r), 11 - r * 8, i % 2 ? '#ffe457' : '#fff', '#ff9a44');
    }
  }
  cabin(ctx, id, color);
  if (look) drawPerson(ctx, 13, -19, 0.97, look, { t, reduced, blink: t % 3.1 < 0.1 });
  if (pet) drawPet(ctx, -37, -39, 1.16, pet, { t, reduced });
  line(ctx, 35, -40, 31, -53, ink, 4);
  line(ctx, 27, -50, 36, -55, ink, 4);
  body(ctx, id, color, w);
  const lamp = id === 'sport' ? 66 : w - 4;
  const ly = id === 'sport' ? -24 : -32;
  if (night) {
    poly(ctx, [[lamp, ly], [lamp + 105, ly - 24], [lamp + 105, 0]], '#fff79955', null);
    glow(ctx, lamp, ly, 40, '#fff09a');
  }
  circ(ctx, lamp, ly, 6, night ? '#fff' : '#ffeb91');
  for (const side of [-1, 1]) wheel(ctx, side * (w - 21), id === 'kart' ? 18 : 15, angle, color);
  ctx.restore();
}
