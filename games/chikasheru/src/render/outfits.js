// Clothes: each garment draws on a body that spans x -15..15 and y -46 (neck) to -14 (hem).
// `back` is drawn behind the body (capes, wings), `body` over it, and the rest tells the limbs what to wear.
import { OUT, shade, shape, circ, ell, box, line, poly, heart, star, sparkle, glow, gradient } from './paint.js';

const WHITE = '#fffaf0';
const GOLD = '#ffd35a';
const DENIM = '#5b7fc0';

function shorts(ctx, color) {
  for (const x of [-14, 0]) {
    box(ctx, x, -25, 14, 12, 3, color);
    line(ctx, x + 2, -16, x + 12, -16, shade(color, 0.3), 1.5);
  }
}

function top(ctx, color, radius = 8) {
  box(ctx, -15, -46, 30, 26, radius, color);
}

// A pleated or gathered skirt from the waist to the hem.
function skirt(ctx, color, { waist = 13, hem = 21, y0 = -28, y1 = -13, pleats = 5, stroke = shade(color, -0.24) } = {}) {
  shape(ctx, `M${-waist} ${y0} L${waist} ${y0} L${hem} ${y1} Q0 ${y1 + 4} ${-hem} ${y1}Z`, gradient(ctx, 0, y0, 0, y1 - y0, shade(color, 0.12), color, shade(color, -0.12)));
  for (let i = 1; i < pleats; i++) {
    const k = (i / pleats) * 2 - 1;
    line(ctx, waist * k, y0 + 3, hem * k, y1 + 1, stroke, 1.3);
  }
}

function ruffle(ctx, y, half, color, r = 4) {
  const n = Math.round(half / r);
  for (let i = -n; i <= n; i++) circ(ctx, (i / n) * half, y, r, color, OUT, 1.1);
  box(ctx, -half - 1, y - r - 2, half * 2 + 2, r + 1, 2, color, null);
}

function bow(ctx, x, y, s, color) {
  for (const d of [-1, 1]) shape(ctx, `M${x} ${y} L${x + d * s} ${y - s * 0.7} L${x + d * s} ${y + s * 0.7}Z`, color, OUT, 1.2);
  circ(ctx, x, y, s * 0.34, shade(color, 0.25), OUT, 1);
}

function cape(ctx, color, lining) {
  shape(ctx, 'M-13 -46 Q-30 -26 -29 -5 Q-14 1 0 -3 Q14 1 29 -5 Q30 -26 13 -46Z', gradient(ctx, 0, -46, 0, 44, color, shade(color, -0.22)));
  shape(ctx, 'M-9 -44 Q-20 -24 -19 -4 M9 -44 Q20 -24 19 -4', null, lining, 1.6);
}

function wings(ctx, pose) {
  const beat = 0.92 + 0.08 * Math.sin(pose.t * 9);
  for (const d of [-1, 1]) {
    ctx.save();
    ctx.scale(d * beat, 1);
    shape(ctx, 'M6 -36 C20 -66 46 -62 40 -42 C38 -32 20 -30 6 -34Z', '#d9f7ffcc', '#7cc4e8', 1.8);
    shape(ctx, 'M6 -34 C24 -34 36 -22 27 -13 C18 -8 8 -20 6 -32Z', '#ffe1f3cc', '#d992c4', 1.8);
    shape(ctx, 'M10 -38 Q26 -52 35 -46 M10 -31 Q20 -26 25 -18', null, '#ffffff', 1.4);
    ctx.restore();
  }
}

function pawPrint(ctx, x, y, s, color) {
  ell(ctx, x, y, s, s * 0.8, color, null);
  for (const d of [-1, 0, 1]) circ(ctx, x + d * s * 0.9, y - s * (d ? 0.9 : 1.3), s * 0.38, color, null);
}

const JOB_BADGE = {
  uniform_pan(ctx) {
    ell(ctx, 0, -28, 7, 4.6, '#eab060', OUT, 1.2);
    for (const x of [-3, 0, 3]) line(ctx, x - 1, -30, x + 1, -26.5, '#a86a2c', 1.1);
  },
  uniform_cafe(ctx) {
    box(ctx, -5, -32, 9, 8, 3, WHITE, OUT, 1.2);
    circ(ctx, 5, -28.5, 2.4, null, WHITE, 1.4);
    line(ctx, -1, -36, 0, -33.6, WHITE, 1.2);
  },
  uniform_hana(ctx) {
    for (let i = 0; i < 5; i++) circ(ctx, Math.cos(i * 1.257) * 4, -28 + Math.sin(i * 1.257) * 4, 2.8, '#ffb3c9', OUT, 0.9);
    circ(ctx, 0, -28, 2.2, GOLD, OUT, 0.9);
  },
  uniform_ice(ctx) {
    poly(ctx, [[-4, -28], [4, -28], [0, -20]], '#eab060', OUT, 1.1);
    circ(ctx, 0, -30.5, 4.4, WHITE, OUT, 1.1);
  },
};

/*
 * sleeve: colour of the arms ('skin' = bare). cuff: colour of the wrist band, null = none.
 * legs: colour of the socks or trousers. collar: draw the shared white collar.
 * wide: loose kimono-like sleeves. ears: a hood with ears, shown when no accessory is worn.
 */
export const GARMENTS = {
  hoodie: {
    cuff: () => '#ffcf62',
    body(ctx, col) {
      shorts(ctx, '#7d6aa8');
      top(ctx, col, 9);
      box(ctx, -14, -24, 28, 5, 2, '#ffd164', OUT, 1.3);
      shape(ctx, 'M-8 -31 H8 L11 -25 H-11Z', shade(col, -0.18), OUT, 1);
      star(ctx, -9, -34, 4.5, '#ffd84a', OUT, 1);
      for (const x of [-3, 3]) line(ctx, x, -39, x + Math.sign(x), -31, OUT, 1.4);
    },
  },
  tee: {
    sleeve: 'skin', cap: true,
    body(ctx, col) {
      shorts(ctx, DENIM);
      top(ctx, col);
      star(ctx, 0, -31, 7, GOLD, OUT, 1.3);
      line(ctx, -13, -22, 13, -22, shade(col, -0.2), 1.6);
    },
  },
  border: {
    body(ctx, col) {
      skirt(ctx, DENIM, { hem: 19, y0: -26, y1: -13 });
      top(ctx, WHITE);
      for (const y of [-38, -32, -26]) line(ctx, -13.4, y, 13.4, y, col, 3);
    },
    sleeve: () => WHITE, stripes: true,
  },
  dress: {
    sleeve: 'skin', collar: true,
    body(ctx, col) {
      skirt(ctx, col, { waist: 11, hem: 22, y0: -32, pleats: 4 });
      box(ctx, -12, -46, 24, 17, 6, col);
      line(ctx, -19, -18, 19, -18, WHITE, 3);
      box(ctx, -12, -31, 24, 4, 2, WHITE, OUT, 1);
      heart(ctx, 0, -37, 3.5, WHITE, null);
    },
  },
  overall: {
    sleeve: () => '#fff8ee', collar: true,
    body(ctx, col) {
      shorts(ctx, col);
      top(ctx, '#fff8ee');
      box(ctx, -11, -38, 22, 18, 4, col);
      for (const d of [-1, 1]) {
        line(ctx, d * 9, -46, d * 8, -38, OUT, 4);
        line(ctx, d * 9, -46, d * 8, -38, col, 2.4);
        circ(ctx, d * 7, -36, 1.8, '#ffd84a', null);
      }
      box(ctx, -6, -33, 12, 9, 3, shade(col, 0.14), OUT, 1);
      pawPrint(ctx, 0, -28, 2, WHITE);
    },
  },
  pajama: {
    collar: true, legs: (col) => col,
    body(ctx, col) {
      shorts(ctx, col);
      top(ctx, col, 10);
      line(ctx, 0, -38, 0, -21, shade(col, -0.2), 1.3);
      for (const [x, y] of [[-8, -36], [7, -30], [-7, -25]]) star(ctx, x, y, 3, '#fff7b0', null);
      for (const y of [-34, -28]) circ(ctx, 0, y, 1.5, WHITE, OUT, 0.8);
    },
  },
  jersey: {
    legs: (col) => col, cuff: () => WHITE,
    body(ctx, col) {
      shorts(ctx, col);
      top(ctx, col, 9);
      for (const d of [-1, 1]) {
        line(ctx, d * 12, -43, d * 12.5, -22, WHITE, 2.2);
        line(ctx, d * 12, -24, d * 12, -14, WHITE, 2);
      }
      line(ctx, 0, -40, 0, -22, '#ffffffcc', 1.6);
      box(ctx, -9, -47, 18, 6, 3, col, OUT, 1.4);
      circ(ctx, 0, -38, 1.8, GOLD, OUT, 0.8);
      star(ctx, 7, -34, 3, WHITE, null);
    },
  },
  soccer: {
    sleeve: 'skin', cap: true, legs: (col) => col,
    body(ctx, col) {
      shorts(ctx, WHITE);
      top(ctx, col);
      line(ctx, -8, -44, -8, -22, '#ffffff66', 3);
      line(ctx, 8, -44, 8, -22, '#ffffff66', 3);
      shape(ctx, 'M-3 -36 L2 -37 L2 -25 M-2 -25 L6 -25', null, WHITE, 3);
      shape(ctx, 'M-8 -46 L0 -39 L8 -46', null, WHITE, 2.4);
    },
  },
  sailor: {
    sleeve: () => WHITE, cuff: (col) => col,
    body(ctx, col) {
      skirt(ctx, col, { pleats: 7 });
      top(ctx, WHITE);
      shape(ctx, 'M-14 -45 L0 -31 L14 -45 L10 -46 L0 -38 L-10 -46Z', col, OUT, 1.3);
      shape(ctx, 'M-11 -43 L0 -33 L11 -43', null, WHITE, 1.1);
      bow(ctx, 0, -31, 6.5, '#e5485f');
      line(ctx, -13, -24, 13, -24, col, 1.5);
    },
  },
  blazer: {
    cuff: (col) => shade(col, -0.2),
    body(ctx, col) {
      const plaid = '#c2606c';
      skirt(ctx, plaid, { hem: 20, pleats: 6, stroke: '#8a3a4a' });
      line(ctx, -17, -19, 17, -19, '#ffe0b0', 1.5);
      top(ctx, col);
      shape(ctx, 'M-7 -46 L0 -30 L7 -46Z', WHITE, OUT, 1.2);
      shape(ctx, 'M-2 -43 L2 -43 L3 -33 L0 -29 L-3 -33Z', '#e5485f', OUT, 1);
      shape(ctx, 'M-8 -46 L-1 -28 M8 -46 L1 -28', null, shade(col, 0.25), 2);
      for (const y of [-27, -23]) circ(ctx, 3, y, 1.4, GOLD, null);
      poly(ctx, [[-11, -36], [-6, -36], [-6, -32], [-8.5, -30], [-11, -32]], GOLD, OUT, 0.9);
    },
  },
  jacket: {
    collar: true,
    body(ctx, col) {
      shorts(ctx, '#3c4a6b');
      top(ctx, WHITE);
      for (const d of [-1, 1]) {
        poly(ctx, [[d * 15, -44], [d * 3, -44], [d * 6, -20], [d * 15, -20]], col);
        line(ctx, d * 8, -30, d * 13, -30, shade(col, -0.25), 1.5);
        line(ctx, d * 5, -42, d * 7, -22, GOLD, 1.2);
      }
      star(ctx, 0, -31, 3.4, '#5b7fe0', null);
    },
  },
  strawberry: {
    sleeve: 'skin', cap: true,
    body(ctx, col) {
      shape(ctx, 'M-11 -42 Q-26 -30 -21 -15 Q0 -8 21 -15 Q26 -30 11 -42Z', gradient(ctx, 0, -42, 0, 30, shade(col, 0.18), col, shade(col, -0.14)));
      for (const [x, y] of [[-13, -30], [-4, -33], [6, -30], [14, -27], [-9, -21], [1, -23], [10, -18]]) ell(ctx, x, y, 1.1, 1.9, '#ffe9a0', null);
      shape(ctx, 'M0 -46 L-14 -45 L-11 -38 L-6 -41 L-3 -34 L0 -40 L3 -34 L6 -41 L11 -38 L14 -45Z', '#6cc06a', OUT, 1.3);
    },
  },
  frill: {
    sleeve: 'skin', cap: true,
    body(ctx, col) {
      skirt(ctx, col, { waist: 11, hem: 25, y0: -33, y1: -13, pleats: 1 });
      ruffle(ctx, -23, 16, WHITE, 3.4);
      ruffle(ctx, -14, 23, shade(col, 0.4), 4);
      box(ctx, -12, -46, 24, 16, 6, col);
      ruffle(ctx, -41, 10, WHITE, 3);
      bow(ctx, 0, -32, 7, shade(col, -0.25));
    },
  },
  yukata: {
    wide: true,
    body(ctx, col) {
      box(ctx, -15, -46, 30, 40, 7, col);
      shape(ctx, 'M-8 -46 L3 -30 L8 -46', null, WHITE, 3.4);
      shape(ctx, 'M3 -24 L1 -7', null, shade(col, -0.24), 1.6);
      for (const [x, y] of [[-9, -36], [9, -34], [-8, -14], [8, -12]]) {
        for (let i = 0; i < 5; i++) circ(ctx, x + Math.cos(i * 1.257) * 2.3, y + Math.sin(i * 1.257) * 2.3, 1.6, '#ffc3d6', null);
        circ(ctx, x, y, 1.2, GOLD, null);
      }
      box(ctx, -16, -30, 32, 9, 3, '#ffb347', OUT, 1.5);
      line(ctx, -14, -25.5, 14, -25.5, '#e5485f', 2);
    },
    back(ctx) {
      for (const d of [-1, 1]) shape(ctx, `M0 -27 L${d * 24} -37 L${d * 25} -20Z`, '#ffb347', OUT, 1.6);
    },
  },
  ballet: {
    sleeve: 'skin', legs: () => '#ffe3ee',
    body(ctx, col) {
      shape(ctx, 'M-11 -28 Q-34 -28 -31 -18 Q-20 -21 -14 -15 Q-7 -20 0 -14 Q7 -20 14 -15 Q20 -21 31 -18 Q34 -28 11 -28Z', shade(col, 0.45));
      shape(ctx, 'M-11 -30 Q-27 -30 -25 -23 Q-14 -25 -8 -20 Q0 -25 8 -20 Q14 -25 25 -23 Q27 -30 11 -30Z', shade(col, 0.2), OUT, 1.3);
      shape(ctx, 'M-11 -44 Q0 -37 11 -44 L11 -28 Q0 -25 -11 -28Z', col);
      for (const x of [-18, -8, 8, 18]) sparkle(ctx, x, -22, 3, '#ffffff');
      heart(ctx, 0, -33, 3.2, WHITE, null);
    },
  },
  gown: {
    collar: true,
    body(ctx, col) {
      shape(ctx, 'M-12 -34 Q-34 -26 -31 -12 Q0 -4 31 -12 Q34 -26 12 -34Z', gradient(ctx, 0, -34, 0, 26, shade(col, 0.24), col, shade(col, -0.12)));
      shape(ctx, 'M0 -32 Q-15 -26 -17 -10 Q0 -6 17 -10 Q15 -26 0 -32Z', shade(col, 0.5), OUT, 1.2);
      for (let i = -2; i <= 2; i++) circ(ctx, i * 13, -11, 5, shade(col, 0.42), OUT, 1.1);
      box(ctx, -12, -46, 24, 16, 6, col);
      star(ctx, 0, -35, 4.6, '#ffe27a', OUT, 1);
      for (const [x, y] of [[-22, -20], [22, -20], [-7, -17], [8, -19]]) sparkle(ctx, x, y, 3.4, '#fff');
    },
  },
  idol: {
    sleeve: 'skin', cuff: (col) => col,
    body(ctx, col) {
      skirt(ctx, shade(col, 0.45), { hem: 25, y0: -27, y1: -12, pleats: 6 });
      skirt(ctx, col, { hem: 22, y0: -28, y1: -17, pleats: 6 });
      box(ctx, -13, -46, 26, 20, 6, WHITE);
      for (const d of [-1, 1]) poly(ctx, [[d * 14, -45], [d * 4, -45], [d * 6, -27], [d * 14, -27]], col, OUT, 1.5);
      bow(ctx, 0, -39, 6.5, GOLD);
      for (const y of [-33, -29]) circ(ctx, 0, y, 1.3, GOLD, null);
      star(ctx, 10, -22, 3.6, GOLD, OUT, 0.9);
      for (const [x, y] of [[-15, -19], [2, -20]]) sparkle(ctx, x, y, 3.6, '#fff');
    },
  },
  swim: {
    sleeve: 'skin', legs: () => 'skin',
    body(ctx, col) {
      box(ctx, -13, -42, 26, 24, 8, col);
      for (let i = -1; i <= 1; i++) circ(ctx, i * 8, -30, 2.2, '#fff', null);
      ruffle(ctx, -20, 13, shade(col, 0.35), 3);
    },
  },
  kuma: {
    legs: (col) => col, cuff: () => null, round: true, ears: true,
    back(ctx, col) {
      circ(ctx, -17, -20, 6, shade(col, 0.1));
    },
    body(ctx, col) {
      shape(ctx, 'M-13 -46 Q-23 -28 -18 -14 Q0 -8 18 -14 Q23 -28 13 -46Z', gradient(ctx, 0, -46, 0, 34, shade(col, 0.14), col, shade(col, -0.14)));
      ell(ctx, 0, -24, 11.5, 10.5, shade(col, 0.55), null);
      shape(ctx, 'M0 -44 L0 -35', null, shade(col, -0.3), 1.6);
      bow(ctx, 0, -38, 7, '#ec6f6f');
    },
  },
  explorer: {
    collar: true,
    body(ctx, col) {
      shorts(ctx, '#a0855b');
      top(ctx, '#e9dcc0', 7);
      const vest = col === '#fff4e6' ? '#b48a55' : col;
      box(ctx, -13, -44, 26, 20, 5, vest);
      line(ctx, 0, -43, 0, -26, shade(vest, -0.3), 1.6);
      for (const x of [-10, 3]) {
        box(ctx, x, -36, 7, 7, 2, shade(vest, -0.16), OUT, 1);
        line(ctx, x + 1, -34, x + 6, -34, GOLD, 1.2);
      }
      line(ctx, -14, -24, 14, -24, '#6b4a2b', 3.6);
      box(ctx, -3, -26.5, 6, 5, 1, GOLD, OUT, 1);
      shape(ctx, 'M-14 -44 L12 -27', null, '#6b4a2b', 2.4);
    },
  },
  pirate: {
    cuff: () => GOLD,
    body(ctx, col) {
      shorts(ctx, '#3c3f58');
      top(ctx, WHITE);
      for (const y of [-38, -33, -28]) line(ctx, -8, y, 8, y, '#5a6aa8', 2.4);
      for (const d of [-1, 1]) {
        poly(ctx, [[d * 16, -45], [d * 6, -46], [d * 8, -13], [d * 18, -13]], col);
        line(ctx, d * 7, -44, d * 9, -15, GOLD, 1.8);
        for (const y of [-38, -31]) circ(ctx, d * 11, y, 1.6, GOLD, OUT, 0.8);
      }
      box(ctx, -9, -26, 18, 6, 2, '#5b3a26', OUT, 1.2);
      box(ctx, -4, -27, 8, 8, 1.5, GOLD, OUT, 1.2);
    },
  },
  ninja: {
    legs: (col) => col, cuff: (col) => shade(col, 0.3),
    back(ctx) {
      line(ctx, 18, -56, -16, -16, OUT, 6);
      line(ctx, 18, -56, -16, -16, '#8a5a3c', 3.4);
      box(ctx, 14, -60, 8, 8, 2, GOLD, OUT, 1.2);
    },
    body(ctx, col) {
      shorts(ctx, col);
      top(ctx, col);
      shape(ctx, 'M-8 -46 L0 -34 L8 -46Z', '#8b93b8', OUT, 1);
      for (const d of [-1, 1]) line(ctx, d * 5, -45, 0, -38, OUT, 0.8);
      shape(ctx, 'M-9 -46 L5 -26 M9 -46 L-1 -33', null, shade(col, 0.4), 2.4);
      box(ctx, -16, -27, 32, 6, 2.5, '#e5485f', OUT, 1.3);
      shape(ctx, 'M9 -22 L15 -12 L10 -12 L6 -21Z', '#e5485f', OUT, 1.1);
      star(ctx, -9, -31, 4.4, '#cfd8e6', OUT, 1, 4, 0.36);
    },
  },
  detective: {
    body(ctx, col) {
      shape(ctx, 'M-14 -46 L14 -46 L19 -10 Q0 -5 -19 -10Z', gradient(ctx, 0, -46, 0, 38, shade(col, 0.12), col, shade(col, -0.14)));
      line(ctx, 0, -28, 0, -8, shade(col, -0.35), 1.6);
      shape(ctx, 'M-13 -46 Q-23 -38 -21 -29 Q0 -23 21 -29 Q23 -38 13 -46Z', shade(col, 0.16));
      for (const x of [-12, 0, 12]) line(ctx, x * 0.7, -44, x * 1.25, -28, shade(col, -0.2), 1.3);
      line(ctx, -19, -34, 19, -34, shade(col, -0.2), 1.3);
      box(ctx, -15, -24, 30, 4.5, 2, '#6b4a2b', OUT, 1.1);
      bow(ctx, 0, -41, 5, '#c0394f');
      for (const y of [-18, -13]) circ(ctx, 4, y, 1.4, GOLD, null);
    },
  },
  future: {
    legs: () => '#2c3048', cuff: () => '#5ef0ff',
    body(ctx, col) {
      shorts(ctx, '#2c3048');
      const suit = col === '#fff4e6' ? '#e8eef8' : col;
      top(ctx, suit, 9);
      shape(ctx, 'M-15 -36 L-6 -30 L-6 -21 M15 -36 L6 -30 L6 -21', null, shade(suit, -0.3), 1.4);
      line(ctx, -10, -41, 0, -31, '#5ef0ff', 2.5);
      line(ctx, 0, -31, 10, -41, '#5ef0ff', 2.5);
      glow(ctx, 0, -35, 11, '#5ef0ff', 0.6);
      circ(ctx, 0, -35, 3.4, '#5ef0ff', OUT, 1);
    },
  },
  space: {
    legs: (col) => col, cuff: () => '#ff9f43', round: true,
    back(ctx) {
      box(ctx, -20, -45, 40, 28, 7, '#8fa0c4');
      for (const x of [-20, 14]) box(ctx, x, -49, 6, 12, 3, '#ff9f43', OUT, 1.4);
    },
    body(ctx, col) {
      shorts(ctx, col);
      box(ctx, -16, -46, 32, 28, 11, col);
      box(ctx, -10, -37, 20, 13, 4, '#cfd8e6', OUT, 1.3);
      for (const [x, c] of [[-6, '#ff6b6b'], [0, GOLD], [6, '#5ed08a']]) circ(ctx, x, -33, 2, c, OUT, 0.8);
      box(ctx, -7, -29, 14, 3, 1, '#5b7fe0', null);
      line(ctx, -14, -20.5, 14, -20.5, '#ff9f43', 3);
      box(ctx, -14, -49, 28, 7, 3.5, '#b9c6dc', OUT, 1.5);
    },
  },
  hero: {
    legs: (col) => shade(col, -0.05), cuff: () => GOLD,
    back: (ctx, col) => cape(ctx, '#3f6fe0', '#8fb4ff'),
    body(ctx, col) {
      shorts(ctx, '#3f6fe0');
      top(ctx, col, 9);
      poly(ctx, [[-9, -42], [9, -42], [0, -25]], GOLD, OUT, 1.4);
      star(ctx, 0, -36.5, 5, WHITE, OUT, 1);
      box(ctx, -15, -25, 30, 5, 2, GOLD, OUT, 1.2);
      box(ctx, -9, -48, 18, 6, 3, '#3f6fe0', OUT, 1.3);
    },
  },
  witch: {
    wide: true,
    back: (ctx, col) => cape(ctx, shade(col, -0.35), '#ffb347'),
    body(ctx, col) {
      shape(ctx, 'M-12 -46 L12 -46 L24 -11 L16 -14 L8 -9 L0 -13 L-8 -9 L-16 -14 L-24 -11Z', gradient(ctx, 0, -46, 0, 36, shade(col, 0.16), col, shade(col, -0.2)));
      box(ctx, -13, -31, 26, 5, 2, '#ffb347', OUT, 1.2);
      star(ctx, 0, -28.5, 5, '#fff2a0', OUT, 1);
      shape(ctx, 'M-9 -23 A5 5 0 1 0 -5 -15 A6 6 0 0 1 -9 -23Z', '#ffe27a', null);
      for (const [x, y] of [[9, -20], [2, -18], [-15, -18]]) sparkle(ctx, x, y, 3, '#fff6c0');
      bow(ctx, 0, -41, 6, '#ff8fb7');
    },
  },
  fairy: {
    sleeve: 'skin',
    back: (ctx, col, pose) => wings(ctx, pose),
    body(ctx, col) {
      for (const [d, tone] of [[1, 0.05], [0, 0.3]]) {
        for (let i = -2; i <= 2 - d; i++) {
          const x = (i + d / 2) * 9;
          shape(ctx, `M${x * 0.4} -32 Q${x - 8} -20 ${x * 1.15} -10 Q${x + 9} -20 ${x * 0.4} -32Z`, shade(col, tone), OUT, 1.2);
        }
      }
      box(ctx, -11, -44, 22, 15, 7, col);
      for (let i = -2; i <= 2; i++) circ(ctx, i * 5, -30, 2.4, ['#ffb3c9', '#fff2a0'][Math.abs(i) % 2], OUT, 0.8);
      for (const [x, y] of [[-15, -14], [14, -17], [2, -16]]) sparkle(ctx, x, y, 3.6, '#fff');
    },
  },
  knight: {
    legs: () => '#8fa0bd', cuff: () => GOLD,
    back: (ctx, col) => cape(ctx, '#c0394f', '#ffb0b0'),
    body(ctx, col) {
      for (const x of [-15, 0]) box(ctx, x, -26, 15, 13, 3, shade(col, -0.2));
      top(ctx, col, 7);
      shape(ctx, 'M-14 -44 L0 -38 L14 -44 M0 -38 L0 -24', null, shade(col, -0.35), 1.6);
      shape(ctx, 'M-11 -41 Q-6 -36 -9 -28', null, '#ffffffaa', 2.4);
      poly(ctx, [[-6, -36], [6, -36], [6, -29], [0, -23], [-6, -29]], '#4f7fe0', OUT, 1.3);
      line(ctx, 0, -35, 0, -26, GOLD, 1.8);
      line(ctx, -5, -32, 5, -32, GOLD, 1.8);
      box(ctx, -15, -24, 30, 4.5, 2, '#6b4a2b', OUT, 1.1);
      for (const d of [-1, 1]) ell(ctx, d * 15, -43, 6.5, 5, col);
    },
  },
  uniform_game: {
    cuff: () => '#5ef0ff',
    body(ctx, col) {
      shorts(ctx, '#2c2a4e');
      top(ctx, col, 9);
      line(ctx, 0, -42, 0, -22, '#ff7bd5', 2);
      for (const d of [-1, 1]) line(ctx, d * 12, -43, d * 12, -22, '#5ef0ff', 2);
      box(ctx, -11, -35, 9, 6, 2.5, '#2c2a4e', OUT, 1);
      circ(ctx, -8.5, -32, 1.1, '#5ef0ff', null);
      circ(ctx, -5, -32, 1.1, '#ff7bd5', null);
    },
  },
  // The keepers' aprons; every other shop uniform adds its own badge to this.
  apron: {
    sleeve: () => '#fff8ee', collar: true,
    body(ctx, col, pose, look) {
      shorts(ctx, '#7d6aa8');
      const apron = look.apron || col;
      top(ctx, look.outfit === 'apron' ? '#fff8ee' : '#fffdf6');
      box(ctx, -11, -40, 22, 26, 5, apron);
      line(ctx, -8, -46, -6, -40, apron, 3);
      line(ctx, 8, -46, 6, -40, apron, 3);
      box(ctx, -8, -22, 16, 5, 2, shade(apron, 0.18), OUT, 1);
      const badge = JOB_BADGE[look.outfit];
      if (badge) badge(ctx);
      else star(ctx, -4, -33, 3.5, '#ffd84a', OUT, 1);
    },
  },
};

export const garmentOf = (look) => GARMENTS[look.outfit] || GARMENTS.apron;
export const garmentColor = (look) => look.outfitColor || '#fff4e6';
