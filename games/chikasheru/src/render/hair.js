// Hair: every style is a back part, a fringe and an optional part that falls in front of the body.
// The head's centre is about (0, -70); eyes sit at y -71..-57 and must stay visible.
import { OUT, gradient, shade, shape, circ, ell, box } from './paint.js';

// Keep the hue and deepen saturation in the shadow of pastel hair.
function hairShadow(color) {
  const rgb = color.slice(1).match(/../g).map((v) => parseInt(v, 16));
  const low = Math.min(...rgb);
  const high = Math.max(...rgb);
  const offset = Math.min(low * 0.38, (high - low) * 0.45);
  return `rgb(${rgb.map((v) => Math.round(v * 0.92 - offset)).join(',')})`;
}

function hairPaint(ctx, c, top = -98, height = 52) {
  return gradient(ctx, 0, top, 0, height, shade(c, 0.16), c, hairShadow(c));
}

const SHINE = '#ffffff40';
const FRINGES = {
  straight: 'M-27 -64 C-34 -106 28 -111 28 -67 Q24 -70 20 -80 L21 -74 Q16 -73 11 -74 L9 -83 L8 -74 Q2 -73 -4 -74 L-3 -82 L-7 -74 Q-11 -74 -15 -76 L-21 -62Z',
  swept: 'M-27 -60 C-35 -107 29 -112 28 -63 Q27 -72 20 -80 Q9 -73 -3 -83 Q-8 -75 -18 -71 Q-22 -67 -22 -58Z',
  center: 'M-27 -58 C-35 -107 29 -112 28 -60 Q28 -73 17 -80 Q8 -84 4 -92 Q0 -83 -9 -79 Q-20 -73 -21 -57Z',
  blunt: 'M-27 -62 C-34 -107 29 -112 28 -66 L25 -74 L-19 -74 L-21 -60Z',
  bowl: 'M-28 -57 C-38 -110 33 -114 30 -60 Q29 -72 22 -74 Q3 -70 -15 -73 Q-22 -72 -23 -56Z',
  spiky: 'M-28 -61 C-35 -106 29 -111 28 -65 L22 -80 L18 -71 L13 -82 L7 -71 L2 -83 L-4 -71 L-9 -82 L-15 -70 L-19 -78 L-22 -60Z',
};

// Which parts each style uses. `lock` is the strand in front of the ear.
export const STYLES = {
  pony: { fringe: 'straight', lock: 'curl' },
  twin: { fringe: 'straight', lock: 'curl' },
  short: { fringe: 'straight', lock: 'short' },
  bun: { fringe: 'straight', lock: 'curl' },
  long: { fringe: 'straight', lock: 'curl' },
  side: { fringe: 'straight', lock: 'curl' },
  longpony: { fringe: 'swept', lock: 'curl' },
  lowtwin: { fringe: 'straight', lock: 'curl' },
  braids: { fringe: 'center' },
  sidebraid: { fringe: 'swept' },
  twinbun: { fringe: 'straight', lock: 'curl' },
  halfup: { fringe: 'swept', lock: 'curl' },
  bob: { fringe: 'straight', lock: 'bob' },
  wave: { fringe: 'center', lock: 'curl' },
  hime: { fringe: 'blunt', lock: 'hime' },
  drill: { fringe: 'swept', lock: 'curl' },
  sprout: { fringe: 'swept', lock: 'short' },
  mash: { fringe: 'bowl' },
  wolf: { fringe: 'spiky', lock: 'wolf' },
  spiky: { fringe: 'spiky', lock: 'short' },
  afro: { fringe: 'none' },
};

const styleOf = (look) => STYLES[look.hair] || STYLES.pony;
const tie = (look, usual = '#ffcd54') => (look.acc === 'ribbon' ? '#f26d9a' : usual);

// A fluffy silhouette: outlines first, then fills, so the lobes read as one mass.
function fluff(ctx, lobes, fill) {
  for (const [x, y, r] of lobes) circ(ctx, x, y, r, null, OUT, 3.4);
  for (const [x, y, r] of lobes) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

function ponytail(ctx, look, side, sway, small) {
  const c = look.hairColor;
  ctx.save();
  ctx.scale(side, 1);
  ctx.translate(-16, small ? -80 : -87);
  ctx.rotate(sway * side);
  if (small) ctx.scale(0.79, 0.78);
  shape(ctx, 'M5 4 C-4 -18 -32 -8 -29 19 C-27 31 -14 37 -25 48 Q-30 52 -34 47 Q-31 60 -18 53 Q-20 60 -28 61 C-9 68 -4 47 -10 32 Q-19 8 5 4Z',
    gradient(ctx, -29, 2, 15, 44, shade(c, 0.18), c, hairShadow(c)));
  shape(ctx, 'M-28 18 Q-30 -7 -10 -5 Q-22 -2 -24 15Z', '#ffcf9e88', null);
  shape(ctx, 'M-22 23 Q-4 42 -20 51 Q-11 42 -22 23', SHINE, null);
  ell(ctx, -2, 0, 5, 7, tie(look));
  ctx.restore();
}

// A plait of overlapping lozenges, thinner towards the tip.
function braid(ctx, look, x, y, count, width, lean) {
  const c = look.hairColor;
  for (let i = 0; i < count; i++) {
    const w = width * (1 - i * 0.07);
    const px = x + lean * i;
    const py = y + i * 7;
    ell(ctx, px, py, w, 5.6, gradient(ctx, px - w, 0, w * 2, 0, shade(c, 0.14), c, hairShadow(c)), OUT, 1.5);
    shape(ctx, `M${px - w * 0.6} ${py - 2.6} Q${px} ${py + 1} ${px + w * 0.5} ${py - 2.4}`, null, shade(c, -0.25), 1);
  }
  const ex = x + lean * count;
  const ey = y + count * 7;
  shape(ctx, `M${ex - 4} ${ey} Q${ex - 7} ${ey + 10} ${ex} ${ey + 12} Q${ex + 7} ${ey + 10} ${ex + 4} ${ey}Z`, c, OUT, 1.4);
  box(ctx, ex - 5, ey - 4, 10, 5, 2.4, tie(look, '#ff8fb0'), OUT, 1.2);
}

export const BACKS = {
  pony: (ctx, look, sway) => ponytail(ctx, look, 1, sway),
  side: (ctx, look, sway) => ponytail(ctx, look, -1, sway),
  twin(ctx, look, sway) {
    for (const side of [-1, 1]) ponytail(ctx, look, side, sway, true);
  },
  longpony(ctx, look, sway, fill) {
    ctx.save();
    ctx.translate(-13, -92);
    ctx.rotate(sway * 0.7);
    shape(ctx, 'M6 2 C-4 -16 -30 -10 -30 16 C-30 44 -17 52 -27 80 Q-18 84 -14 74 Q-13 82 -18 88 C-2 80 0 58 -7 36 Q-13 16 6 2Z', fill);
    shape(ctx, 'M-26 18 Q-26 -4 -9 -4 Q-20 0 -21 18Z', '#ffffff66', null);
    shape(ctx, 'M-18 28 Q-8 52 -17 72 Q-13 50 -18 28', SHINE, null);
    ell(ctx, 0, 0, 5, 7, tie(look));
    ctx.restore();
  },
  lowtwin(ctx, look, sway, fill) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.translate(-23, -50);
      ctx.rotate(sway * side * 0.7);
      shape(ctx, 'M5 -5 C-13 -8 -18 10 -13 22 Q-12 32 -17 35 Q-4 38 0 24 Q4 9 5 -5Z', fill);
      shape(ctx, 'M-9 4 Q-13 16 -7 26 Q-8 14 -9 4', '#ffffff55', null);
      ell(ctx, 0, -2, 5.5, 4.5, tie(look, '#7cc4f2'), OUT, 1.4);
      ctx.restore();
    }
  },
  long(ctx, look, sway, fill) {
    shape(ctx, 'M-27 -70 Q0 -112 27 -70 Q26 -40 34 -28 Q24 -20 19 -26 Q0 -17 -19 -26 Q-31 -21 -34 -30 Q-27 -36 -27 -70Z', fill);
  },
  halfup(ctx, look, sway, fill) {
    BACKS.long(ctx, look, sway, fill);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(-8, -98);
      ctx.scale(side, 1);
      shape(ctx, 'M0 0 Q14 -14 17 -2 Q16 9 0 2Z', tie(look, '#ff8fb0'), OUT, 1.6);
      ctx.restore();
    }
    circ(ctx, -8, -97, 4, shade(tie(look, '#ff8fb0'), 0.25), OUT, 1.4);
  },
  wave(ctx, look, sway, fill) {
    const lobes = [];
    for (const side of [-1, 1]) {
      for (const [x, y, r] of [[21, -78, 12], [26, -64, 11], [28, -50, 11], [28, -36, 11], [24, -23, 10], [12, -22, 10]]) lobes.push([x * side, y, r]);
    }
    lobes.push([0, -74, 20], [0, -50, 26], [0, -28, 12]);
    fluff(ctx, lobes, fill);
    for (const side of [-1, 1]) {
      for (const y of [-56, -42, -29]) shape(ctx, `M${side * 34} ${y} Q${side * 25} ${y + 6} ${side * 20} ${y - 2}`, null, shade(look.hairColor, -0.22), 1.4);
    }
  },
  hime(ctx, look, sway, fill) {
    shape(ctx, 'M-28 -68 Q0 -114 28 -68 L31 -13 Q0 -8 -31 -13Z', fill);
    for (const x of [-22, 22]) shape(ctx, `M${x} -52 L${x * 1.08} -16`, null, SHINE, 3);
  },
  drill(ctx, look, sway) {
    const c = look.hairColor;
    for (const side of [-1, 1]) {
      for (let i = 6; i >= 0; i--) {
        const x = side * (30 + Math.sin(i * 1.2) * 1.5) + sway * i * 3;
        const w = 11 - i * 1.15;
        ell(ctx, x, -66 + i * 8, w, 6.6, gradient(ctx, x - w, 0, w * 2, 0, shade(c, 0.24), c, hairShadow(c)), OUT, 1.6);
      }
      ell(ctx, side * 26, -76, 6, 5, tie(look, '#f26d9a'), OUT, 1.4);
    }
  },
  bun(ctx, look) {
    ell(ctx, -5, -96, 14, 12, hairPaint(ctx, look.hairColor));
    shape(ctx, 'M-16 -98 Q-13 -108 -1 -106 Q-11 -102 -16 -98', '#ffdeb57a', null);
  },
  twinbun(ctx, look) {
    for (const x of [-20, 20]) {
      circ(ctx, x, -97, 11.5, hairPaint(ctx, look.hairColor, -108, 26));
      shape(ctx, `M${x - 6} -95 Q${x} -106 ${x + 6} -97 Q${x + 2} -89 ${x - 3} -95`, null, shade(look.hairColor, -0.24), 1.4);
      ell(ctx, x * 0.86, -88, 6, 3, tie(look, '#ff7a6b'), OUT, 1.2);
    }
  },
  sprout(ctx, look, sway, fill) {
    ctx.save();
    ctx.translate(0, -98);
    ctx.rotate(sway);
    shape(ctx, 'M-3 4 Q-17 0 -16 -14 Q-9 -10 -6 -6 Q-6 -16 0 -21 Q6 -16 6 -6 Q9 -10 16 -14 Q17 0 3 4Z', fill);
    box(ctx, -5, 0, 10, 5, 2, tie(look, '#ff8d34'), OUT, 1.3);
    ctx.restore();
  },
  bob(ctx, look, sway, fill) {
    shape(ctx, 'M-28 -70 Q-29 -96 0 -96 Q30 -96 29 -70 Q35 -50 30 -40 Q22 -35 14 -39 Q0 -34 -14 -39 Q-23 -35 -31 -40 Q-35 -52 -28 -70Z', fill);
  },
  mash(ctx, look, sway, fill) {
    shape(ctx, 'M-30 -68 Q-29 -97 0 -97 Q31 -97 31 -68 Q32 -52 24 -48 L-24 -48 Q-32 -52 -30 -68Z', fill);
  },
  wolf(ctx, look, sway, fill) {
    shape(ctx, 'M-27 -78 L-35 -74 L-29 -66 L-38 -56 L-28 -54 L-36 -38 L-22 -42 L-20 -30 L-8 -40 L0 -30 L8 -40 L20 -30 L22 -42 L36 -38 L29 -54 L38 -56 L30 -66 L35 -74 L27 -78 Q0 -112 -27 -78Z', fill);
  },
  spiky(ctx, look, sway, fill) {
    shape(ctx, 'M-26 -58 L-38 -62 L-31 -70 L-42 -82 L-29 -84 L-34 -100 L-19 -96 L-15 -112 L-3 -100 L7 -115 L13 -99 L28 -106 L27 -90 L41 -88 L31 -75 L39 -65 L27 -60Z', fill);
  },
  afro(ctx, look, sway, fill) {
    const lobes = [[0, -80, 28]];
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (0.78 + (i / 10) * 1.44);
      lobes.push([Math.cos(a) * 30, -78 + Math.sin(a) * 27, 11.5]);
    }
    fluff(ctx, lobes, fill);
  },
};

export function drawBackHair(ctx, look, pose) {
  if (look.hair === 'bald') return;
  const sway = Math.sin(pose.t * 3 + (pose.action === 'walk' ? pose.phase : 0)) * 0.09;
  const fill = hairPaint(ctx, look.hairColor);
  BACKS[look.hair]?.(ctx, look, sway, fill);
  ell(ctx, -1, -70, 28, 27, fill);
}

const LOCKS = {
  short: (ctx, fill) => shape(ctx, 'M-23 -79 Q-24 -69 -17 -60 Q-12 -69 -14 -82', fill, null),
  curl: (ctx, fill) => shape(ctx, 'M-16 -81 C-14 -64 -26 -52 -14 -45 C-22 -56 -10 -63 -16 -81', fill, OUT, 1),
  bob(ctx, fill) {
    shape(ctx, 'M-27 -76 Q-34 -54 -27 -42 Q-19 -39 -17 -47 Q-22 -60 -17 -79Z', fill, OUT, 1.3);
    shape(ctx, 'M26 -76 Q35 -54 29 -43 Q22 -41 23 -50 Q26 -62 22 -78Z', fill, OUT, 1.3);
  },
  hime(ctx, fill) {
    shape(ctx, 'M-28 -78 L-17 -77 L-16 -45 L-29 -45Z', fill, OUT, 1.4);
    shape(ctx, 'M22 -77 L29 -78 L31 -46 L23 -46Z', fill, OUT, 1.4);
  },
  wolf(ctx, fill) {
    shape(ctx, 'M-25 -79 L-29 -58 L-22 -62 L-20 -47 L-14 -80Z', fill, OUT, 1.2);
    shape(ctx, 'M23 -78 L30 -58 L26 -61 L28 -48 L20 -66Z', fill, OUT, 1.2);
  },
};

export function drawFrontHair(ctx, look) {
  const c = look.hairColor;
  if (look.hair === 'bald') {
    for (const x of [-25, 25]) ell(ctx, x, -70, 4, 7, c);
    return;
  }
  const style = styleOf(look);
  const fill = hairPaint(ctx, c);
  if (style.fringe === 'none') {
    const lobes = [];
    for (let i = 0; i < 7; i++) lobes.push([-22 + i * 7.6, -84 - Math.sin((i / 6) * Math.PI) * 5, 8]);
    fluff(ctx, lobes, fill);
    for (const [x, y] of [[-14, -98], [2, -103], [16, -96]]) shape(ctx, `M${x - 5} ${y} Q${x} ${y - 7} ${x + 5} ${y}`, null, '#ffffff66', 2);
    return;
  }
  const fringe = FRINGES[style.fringe];
  ctx.save();
  ctx.translate(0, 2.3);
  shape(ctx, fringe, '#bf593642', null);
  ctx.restore();
  shape(ctx, fringe, fill);
  // A two-part band of light, as on a glossy doll.
  shape(ctx, 'M-23 -79 Q-13 -91 4 -90 L1 -86 L-9 -84 L-8 -87 L-13 -82Z M6 -90 L15 -87 L17 -84 L5 -86Z', '#ffcea65e', null);
  shape(ctx, 'M-24 -80 Q-14 -97 4 -95 Q-14 -93 -24 -80', '#ffeacd96', null);
  LOCKS[style.lock]?.(ctx, fill);
}

// Braids rest on the chest, so they are drawn after the clothes and the face.
export function drawHairOverBody(ctx, look) {
  if (look.hair === 'braids') {
    for (const side of [-1, 1]) braid(ctx, look, side * 22, -50, 4, 6.4, side * 0.6);
  }
  if (look.hair === 'sidebraid') braid(ctx, look, 19, -52, 5, 7.6, -0.9);
}

