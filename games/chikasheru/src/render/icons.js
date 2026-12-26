// Picture icons for buttons. Drawn from shapes, so they look the same on every device (emoji do not).
// Each one fills a 40 × 40 box centred on (0, 0).
import {
  OUT, shape, circ, ell, box, line, poly, heart, star, sparkle, glow, gemIcon,
} from './paint.js';
import { shopEmblem } from './shop-front.js';

const WHITE = '#fffaf0';
const GOLD = '#ffcc3f';
const RED = '#f2647a';
const BLUE = '#5aa9ee';
const GREEN = '#69c779';
const WOOD = '#c98750';
const NIGHT = '#4a4a88';
const RAINBOW = ['#ff7d8e', '#ffc04d', '#7fdc8a', '#6bb8f5', '#b48cf2'];

function arrow(c, x0, y0, x1, y1, color, w = 5) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const head = w * 1.9;
  const pts = [
    [x0 - Math.sin(a) * w * 0.5, y0 + Math.cos(a) * w * 0.5],
    [x1 - Math.cos(a) * head - Math.sin(a) * w * 0.5, y1 - Math.sin(a) * head + Math.cos(a) * w * 0.5],
    [x1 - Math.cos(a) * head - Math.sin(a) * head * 0.8, y1 - Math.sin(a) * head + Math.cos(a) * head * 0.8],
    [x1, y1],
    [x1 - Math.cos(a) * head + Math.sin(a) * head * 0.8, y1 - Math.sin(a) * head - Math.cos(a) * head * 0.8],
    [x1 - Math.cos(a) * head + Math.sin(a) * w * 0.5, y1 - Math.sin(a) * head - Math.cos(a) * w * 0.5],
    [x0 + Math.sin(a) * w * 0.5, y0 - Math.cos(a) * w * 0.5],
  ];
  poly(c, pts, color, OUT, 1.8);
}

function house(c, x, y, s, wall, roof) {
  box(c, x - 9 * s, y - 8 * s, 18 * s, 16 * s, 2, wall, OUT, 1.8);
  poly(c, [[x - 13 * s, y - 7 * s], [x, y - 19 * s], [x + 13 * s, y - 7 * s]], roof, OUT, 1.8);
  box(c, x - 3.5 * s, y - 1 * s, 7 * s, 9 * s, 2, WOOD, OUT, 1.4);
}

function face(c, color, mouth) {
  circ(c, 0, 0, 17, color, OUT, 2.2);
  for (const x of [-6, 6]) ell(c, x, -4, 2, 3.4, OUT, null);
  shape(c, mouth, null, OUT, 2.6);
}

function cloud(c, x, y, s) {
  const lobes = [[-9, 2, 7], [0, -4, 9], [9, 1, 8], [0, 4, 8]];
  for (const [dx, dy, r] of lobes) circ(c, x + dx * s, y + dy * s, r * s, null, OUT, 3.4);
  for (const [dx, dy, r] of lobes) circ(c, x + dx * s, y + dy * s, r * s, WHITE, null);
  ell(c, x, y + 7 * s, 11 * s, 3 * s, '#bfe3f7', null);
}

// Crystal shard with all the colours of the rainbow; also used for the veins in the rock.
export function rainbowShard(c, x, y, r, t = 0) {
  c.save();
  c.translate(x, y);
  c.scale(r / 16, r / 16);
  const face = c.createLinearGradient(-11, -14, 11, 14);
  RAINBOW.forEach((color, i) => face.addColorStop(i / 4, color));
  poly(c, [[0, -17], [10, -7], [8, 10], [0, 17], [-8, 10], [-10, -7]], WHITE, OUT, 2.4);
  c.beginPath();
  c.moveTo(0, -15.4);
  for (const [px, py] of [[8.7, -6.6], [7, 9.4], [0, 15.4], [-7, 9.4], [-8.7, -6.6]]) c.lineTo(px, py);
  c.closePath();
  c.fillStyle = face;
  c.fill();
  shape(c, 'M0 -15 L-3 -5 L-1 15 M0 -15 L4 -4 L-1 15 M-9 -6.6 L-3 -5 L4 -4 L9 -6.6', null, '#ffffffb0', 1.2);
  shape(c, 'M-6.4 -6 L-2 -12 L-3.6 -4.6Z', '#ffffffcc', null);
  sparkle(c, 7, -11, 4.6 + Math.sin(t * 4) * 1.2, '#ffffff');
  c.restore();
}

const ICONS = {
  town(c) {
    box(c, -18, -4, 15, 21, 2, '#ffd9a0', OUT, 1.8);
    poly(c, [[-20, -3], [-10.5, -13], [-1, -3]], RED, OUT, 1.8);
    box(c, -1, -10, 19, 27, 2, '#ffeccb', OUT, 1.8);
    box(c, -3, -14, 23, 7, 2, BLUE, OUT, 1.8);
    for (let i = 0; i < 4; i++) box(c, -2 + i * 5.4, 0, 5.4, 6, 2, i % 2 ? WHITE : RED, OUT, 1.1);
    box(c, 5, 8, 7, 9, 1, WOOD, OUT, 1.3);
    box(c, -14, 4, 7, 6, 1, '#9fe0ff', OUT, 1.3);
  },
  home: (c) => house(c, 0, 8, 1.35, '#ffe9c0', RED),
  underground(c) {
    box(c, -18, -16, 36, 33, 9, '#8b523a');
    box(c, -18, -16, 36, 8, 5, GREEN, OUT, 1.8);
    box(c, -12, -4, 24, 16, 6, '#ffe6b0', OUT, 1.8);
    for (const x of [-4, 3]) line(c, x, -14, x, 11, WOOD, 2);
    for (const y of [-10, -5, 0, 5]) line(c, -4, y, 3, y, WOOD, 2);
    box(c, 5, 5, 6, 6, 1, RED, OUT, 1);
  },
  sky(c) {
    house(c, 0, 2, 1.12, '#ffe9c0', RED);
    cloud(c, 0, 14, 0.95);
  },
  edit(c) {
    box(c, -13, -10, 26, 17, 6, '#ff9bbb');
    box(c, -18, -2, 8, 15, 4, RED);
    box(c, 10, -2, 8, 15, 4, RED);
    box(c, -11, 3, 22, 9, 3, '#ffc2d5');
    sparkle(c, 12, -14, 7, GOLD);
  },
  dig(c) {
    c.save();
    c.rotate(0.72);
    box(c, -2.6, -12, 5.2, 31, 2.4, WOOD);
    shape(c, 'M-19 -5 Q0 -23 19 -5 Q10 -10 4 -9 L-4 -9 Q-10 -10 -19 -5Z', '#a9bbd6');
    shape(c, 'M-12 -10 Q-4 -15 6 -14', null, '#fff', 1.6);
    c.restore();
  },
  cloudmore(c) {
    cloud(c, -2, 2, 1.45);
    circ(c, 12, -10, 7.5, GREEN);
    line(c, 8.5, -10, 15.5, -10, '#fff', 3);
    line(c, 12, -13.5, 12, -6.5, '#fff', 3);
  },
  map(c) {
    poly(c, [[-18, -11], [-6, -15], [6, -11], [18, -15], [18, 11], [6, 15], [-6, 11], [-18, 15]], '#ffeebd');
    poly(c, [[-6, -15], [6, -11], [6, 15], [-6, 11]], '#bfe9a4', null);
    line(c, -6, -14, -6, 11, '#c9a86a', 1.4);
    line(c, 6, -11, 6, 14, '#c9a86a', 1.4);
    shape(c, 'M4 -2 A7 7 0 1 1 16 -2 Q14 4 10 9 Q6 4 4 -2Z', RED, OUT, 1.8);
    circ(c, 10, -4, 2.6, WHITE, null);
  },
  overview(c) {
    box(c, -18, -15, 25, 25, 4, '#8b523a', OUT, 1.8);
    for (const [x, y, color] of [[-15, -12, '#ffd0dd'], [-4, -12, '#bfe6ff'], [-15, -1, '#d8c7ff'], [-4, -1, '#ffe6a8']]) box(c, x, y, 9, 8, 2, color, OUT, 1.1);
    line(c, 11, 9, 17, 16, OUT, 7);
    line(c, 11, 9, 17, 16, WOOD, 3.6);
    circ(c, 6, 4, 8.5, '#d9f4ffbb', OUT, 2.4);
  },
  closer(c) {
    line(c, 7, 7, 16, 16, OUT, 8);
    line(c, 7, 7, 16, 16, WOOD, 4.4);
    circ(c, -3, -3, 13, '#d3f2ff', OUT, 2.4);
    line(c, -9, -3, 3, -3, BLUE, 3.6);
    line(c, -3, -9, -3, 3, BLUE, 3.6);
  },
  pet(c) {
    ell(c, 0, 7, 10, 8.5, '#ff9bb8');
    for (const [x, y] of [[-13, -2], [-5, -10], [5, -10], [13, -2]]) ell(c, x, y, 4.2, 5.4, '#ff9bb8', OUT, 1.8);
  },
  photo(c) {
    box(c, -8, -14, 16, 8, 3, '#6a7a9c');
    box(c, -18, -9, 36, 24, 6, '#8fa6cf');
    box(c, -18, -1, 36, 7, 0, '#6a7fb0', null);
    circ(c, 0, 3, 9, WHITE);
    circ(c, 0, 3, 6, '#3f5488', OUT, 1.4);
    circ(c, -2, 1, 2, '#fff', null);
    circ(c, 13, -4, 2, GOLD, OUT, 1);
  },
  fly(c) {
    circ(c, 0, 0, 13, null, OUT, 7.6);
    circ(c, 0, 0, 13, null, WOOD, 4.4);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + Math.PI / 4;
      line(c, Math.cos(a) * 4, Math.sin(a) * 4, Math.cos(a) * 19, Math.sin(a) * 19, OUT, 6);
      line(c, Math.cos(a) * 4, Math.sin(a) * 4, Math.cos(a) * 18.5, Math.sin(a) * 18.5, '#e5a565', 3);
    }
    circ(c, 0, 0, 5, GOLD);
  },
  land(c) {
    cloud(c, 0, -11, 0.95);
    arrow(c, 0, -3, 0, 18, GOLD, 7);
  },
  look(c) {
    for (const x of [-9, 9]) {
      ell(c, x, 0, 8, 11, '#fff');
      circ(c, x + 2, 2, 4.4, '#4a3140', null);
      circ(c, x + 3.4, 0, 1.6, '#fff', null);
    }
  },
  car(c) {
    shape(c, 'M-18 7 L-18 -1 L-11 -3 L-6 -12 L8 -12 L13 -3 L18 0 L18 7Z', RED);
    shape(c, 'M-8 -3 L-4.6 -9.6 L0 -9.6 L0 -3Z M2.4 -3 L2.4 -9.6 L6.8 -9.6 L10 -3Z', '#c9f0ff', OUT, 1.3);
    for (const x of [-10, 10]) {
      circ(c, x, 8, 5.4, '#4b4a5e');
      circ(c, x, 8, 2.2, WHITE, null);
    }
    circ(c, 16, 1.6, 1.7, GOLD, null);
  },
  walk(c) {
    for (const [x, y, a] of [[-7, 6, -0.25], [8, -6, 0.15]]) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      ell(c, 0, -3, 6, 9, RED);
      ell(c, 0, 9, 4.4, 4, RED);
      c.restore();
    }
  },
  swap(c) {
    arrow(c, -15, -7, 16, -7, BLUE, 6);
    arrow(c, 15, 8, -16, 8, GOLD, 6);
  },
  bag(c) {
    shape(c, 'M-7 -12 Q0 -21 7 -12', null, OUT, 4);
    box(c, -13, -12, 26, 28, 9, RED);
    box(c, -9, 1, 18, 11, 4, '#ff9bab', OUT, 1.6);
    line(c, -13, -3, 13, -3, '#b93a54', 2);
    box(c, -3, -6, 6, 6, 2, GOLD, OUT, 1.3);
  },
  done(c) {
    shape(c, 'M-14 1 L-4 11 L15 -11', null, OUT, 11);
    shape(c, 'M-14 1 L-4 11 L15 -11', null, '#ffffff', 6);
  },
  undo(c) {
    shape(c, 'M-6 -4 L5 -4 Q15 -4 15 5 Q15 14 4 14 L-6 14', null, OUT, 9);
    shape(c, 'M-6 -4 L5 -4 Q15 -4 15 5 Q15 14 4 14 L-6 14', null, BLUE, 5);
    poly(c, [[-18, -4], [-5, -15], [-5, 7]], BLUE);
  },
  paint(c) {
    c.save();
    c.rotate(0.6);
    box(c, -3, 1, 6, 18, 3, WOOD);
    box(c, -8, -4, 16, 7, 2, '#cbd5e6');
    shape(c, 'M-8 -4 Q-9 -12 -3 -18 Q0 -12 4 -19 Q9 -12 8 -4Z', '#ff8fb7');
    c.restore();
    circ(c, 12, 12, 3.6, GOLD, OUT, 1.3);
  },
  pencil(c) {
    c.save();
    c.rotate(0.78);
    box(c, -5, -17, 10, 7, 3, '#ff9bb8');
    box(c, -5, -11, 10, 20, 1, GOLD);
    line(c, 0, -10, 0, 8, '#ffe9a0', 2);
    poly(c, [[-5, 9], [5, 9], [0, 19]], '#ffe3bd');
    poly(c, [[-1.8, 15], [1.8, 15], [0, 19]], '#4a3140', null);
    c.restore();
  },
  secret(c) {
    box(c, -14, -17, 28, 34, 3, WOOD);
    for (const y of [-14, -3, 8]) {
      ['#ff8fa3', '#7cc4f2', '#ffd35a', '#8fdcc0', '#b9a3ef'].forEach((color, i) => box(c, -11.5 + i * 4.6, y, 4.2, 8, 1, color, OUT, 0.8));
    }
    circ(c, 9, 1, 3, GOLD, OUT, 1.3);
  },
  target(c) {
    for (const [r, color] of [[16, RED], [11, WHITE], [6, RED]]) circ(c, -1, 1, r, color, r === 16 ? OUT : null);
    line(c, -1, 1, 13, -13, OUT, 5);
    line(c, -1, 1, 13, -13, GOLD, 2.4);
    poly(c, [[10, -10], [11, -18], [18, -17], [17, -11]], GOLD, OUT, 1.3);
  },
  menu(c) {
    for (const [x, y, color] of [[-9, -9, RED], [9, -9, GOLD], [-9, 9, BLUE], [9, 9, GREEN]]) box(c, x - 7, y - 7, 14, 14, 4, color, OUT, 1.8);
  },
  back: (c) => arrow(c, 16, 0, -17, 0, '#ffb347', 9),
  close(c) {
    for (const [color, w] of [[OUT, 9], ['#ff8a96', 5]]) {
      line(c, -11, -11, 11, 11, color, w);
      line(c, 11, -11, -11, 11, color, w);
    }
  },
  play: (c) => shape(c, 'M-10 -15 Q-10 -18 -7 -16 L16 -2 Q18 0 16 2 L-7 16 Q-10 18 -10 15Z', '#fff', OUT, 2.4),
  new(c) {
    shape(c, 'M0 4 Q-2 -6 1 -9', null, '#4f9a4a', 3.4);
    shape(c, 'M1 -7 Q-16 -4 -15 -16 Q-2 -18 1 -7Z', GREEN);
    shape(c, 'M1 -8 Q14 -4 16 -15 Q4 -19 1 -8Z', '#92dd7a');
    shape(c, 'M-15 13 Q-10 1 0 3 Q10 1 15 13 Q0 19 -15 13Z', '#9a6242');
  },
  free(c) {
    shape(c, 'M-17 0 Q-16 -16 2 -15 Q18 -14 18 -2 Q18 6 9 5 Q3 5 5 10 Q6 16 -3 16 Q-16 14 -17 0Z', '#ffe2b8');
    for (const [x, y, color] of [[-9, -3, RED], [-1, -9, GOLD], [9, -5, GREEN], [-9, 7, BLUE]]) circ(c, x, y, 3.4, color, OUT, 1.2);
  },
  book(c) {
    shape(c, 'M0 -10 Q-9 -16 -18 -12 L-18 12 Q-9 8 0 14 Q9 8 18 12 L18 -12 Q9 -16 0 -10Z', RED);
    shape(c, 'M0 -8 Q-8 -13 -15 -10 L-15 9 Q-7 6 0 11Z', WHITE, OUT, 1.3);
    shape(c, 'M0 -8 Q8 -13 15 -10 L15 9 Q7 6 0 11Z', '#fff2d2', OUT, 1.3);
    star(c, 7.5, -1, 4.6, GOLD, OUT, 1);
    heart(c, -7.5, -1, 4, '#ff8fb0', OUT, 1);
  },
  gear(c) {
    for (let i = 0; i < 8; i++) {
      c.save();
      c.rotate(i * Math.PI / 4);
      box(c, -4, -18, 8, 9, 2, '#a9b7d4');
      c.restore();
    }
    circ(c, 0, 0, 12.5, '#a9b7d4');
    circ(c, 0, 0, 5, WHITE);
  },
  star: (c) => star(c, 0, 1, 18, GOLD, OUT, 2.2),
  medal(c) {
    poly(c, [[-10, -18], [-1, -18], [5, -3], [-4, -1]], BLUE, OUT, 1.8);
    poly(c, [[10, -18], [1, -18], [-5, -3], [4, -1]], RED, OUT, 1.8);
    circ(c, 0, 7, 11, GOLD);
    star(c, 0, 7, 6.5, '#fff3b0', '#c98a1c', 1.2);
  },
  coin(c) {
    circ(c, 0, 0, 16, GOLD, OUT, 2.4);
    circ(c, 0, 0, 11.5, '#ffe27a', '#d99a24', 1.6);
    star(c, 0, 0.5, 7, '#fff6c4', '#d99a24', 1.4);
  },
  heart: (c) => heart(c, 0, 1, 16, '#ff7f9f', OUT, 2.2),
  heartoff: (c) => heart(c, 0, 1, 16, '#f0e2d2', '#c9ad95', 2.2),
  hair(c) {
    box(c, -15, -8, 30, 9, 4, '#ff9bbb');
    for (let i = 0; i < 7; i++) line(c, -12 + i * 4, 1, -12 + i * 4, 13, OUT, 3.4);
    for (let i = 0; i < 7; i++) line(c, -12 + i * 4, 1, -12 + i * 4, 12, '#ff9bbb', 1.6);
    sparkle(c, 12, -14, 6, GOLD);
  },
  clothes(c) {
    shape(c, 'M-7 -15 L-18 -8 L-14 2 L-9 -1 L-9 15 L9 15 L9 -1 L14 2 L18 -8 L7 -15 Q0 -8 -7 -15Z', '#8b9bf5');
    star(c, 0, 3, 6, GOLD, OUT, 1.2);
  },
  acc(c) {
    for (const d of [-1, 1]) {
      shape(c, `M0 0 Q${d * 12} -17 ${d * 18} -9 L${d * 18} 9 Q${d * 12} 15 0 0Z`, '#ff86ad');
      line(c, d * 5, -1, d * 12, -5, '#c4406f', 1.8);
    }
    circ(c, 0, 0, 5.4, '#ffb6d0');
  },
  shoes(c) {
    shape(c, 'M-16 -8 L-4 -10 Q0 0 11 1 Q18 3 17 10 L-16 10Z', RED);
    box(c, -17, 8, 35, 5, 2.4, WHITE, OUT, 1.6);
    for (const x of [-3, 2, 7]) line(c, x, -4 + (x + 3) * 0.5, x + 4, -7 + (x + 3) * 0.55, WHITE, 1.9);
  },
  work(c) {
    shape(c, 'M-6 -9 Q-6 -15 0 -15 Q6 -15 6 -9', null, OUT, 4);
    box(c, -17, -9, 34, 24, 5, WOOD);
    line(c, -16, 2, 16, 2, '#8a5532', 2.4);
    box(c, -4, -2, 8, 8, 2, GOLD, OUT, 1.6);
  },
  buy(c) {
    shape(c, 'M-18 -13 L-12 -13 L-7 7 L12 7', null, OUT, 4);
    shape(c, 'M-11 -8 L17 -8 L13 4 L-8 4Z', BLUE);
    for (const x of [-4, 10]) circ(c, x, 13, 3.6, GOLD);
    heart(c, 3, -2.4, 4, WHITE, null);
  },
  talk(c) {
    shape(c, 'M-17 -3 Q-17 -15 0 -15 Q17 -15 17 -3 Q17 9 2 9 L-8 16 L-7 8 Q-17 6 -17 -3Z', WHITE);
    for (const x of [-8, 0, 8]) circ(c, x, -3, 2.6, '#ff8fb0', null);
  },
  sneak(c) {
    shape(c, 'M-18 -7 Q-9 -12 0 -5 Q9 -12 18 -7 Q18 8 8 8 Q3 8 0 2 Q-3 8 -8 8 Q-18 8 -18 -7Z', NIGHT);
    for (const x of [-9, 9]) ell(c, x, -1, 4.6, 3.6, WHITE, OUT, 1.2);
    for (const x of [-8, 10]) circ(c, x, -1, 1.8, '#4a3140', null);
  },
  chest(c) {
    shape(c, 'M-16 -3 Q-16 -15 0 -15 Q16 -15 16 -3Z', '#e0a35f');
    box(c, -16, -3, 32, 17, 3, WOOD);
    box(c, -16, -4, 32, 4, 1, GOLD, OUT, 1.3);
    box(c, -4, -6, 8, 9, 2, GOLD, OUT, 1.6);
  },
  ladder(c) {
    for (const x of [-7, 7]) box(c, x - 2, -18, 4, 36, 2, WOOD, OUT, 1.6);
    for (const y of [-12, -4, 4, 12]) box(c, -9, y - 2, 18, 4, 2, '#e5a565', OUT, 1.4);
  },
  pole(c) {
    box(c, -2.5, -18, 5, 36, 2, '#cbd5e6');
    arrow(c, 10, -10, 10, 13, RED, 5);
    ell(c, 0, 16, 10, 3, '#8fa0c4', OUT, 1.4);
  },
  slide(c) {
    for (const x of [-14, -7]) line(c, x, -13, x, 16, WOOD, 3);
    for (const y of [-6, 2, 10]) line(c, -14, y, -7, y, WOOD, 2.4);
    shape(c, 'M-8 -13 Q0 -12 3 0 Q6 12 17 12', null, OUT, 9);
    shape(c, 'M-8 -13 Q0 -12 3 0 Q6 12 17 12', null, '#ff9f43', 5);
  },
  elevator(c, t, magic) {
    box(c, -14, -17, 28, 34, 4, magic ? '#9a7be8' : '#8fa6cf');
    box(c, -10, -12, 10, 27, 1, magic ? '#e3d3ff' : '#dfe9f8', OUT, 1.4);
    box(c, 0, -12, 10, 27, 1, magic ? '#e3d3ff' : '#dfe9f8', OUT, 1.4);
    poly(c, [[-7, 0], [-5, -5], [-3, 0]], RED, null);
    poly(c, [[3, 2], [5, 7], [7, 2]], BLUE, null);
    if (magic) for (const [x, y] of [[-13, -14], [13, 12], [12, -13]]) sparkle(c, x, y, 7, '#fff2a0');
  },
  magic_elevator: (c, t) => ICONS.elevator(c, t, true),
  color(c) {
    RAINBOW.forEach((color, i) => {
      const a = i * 1.257 - Math.PI / 2;
      circ(c, Math.cos(a) * 10, Math.sin(a) * 10, 7, color, OUT, 1.8);
    });
    circ(c, 0, 0, 5, WHITE, OUT, 1.4);
  },
  flip(c) {
    arrow(c, -2, 0, -18, 0, BLUE, 6);
    arrow(c, 2, 0, 18, 0, BLUE, 6);
  },
  store(c) {
    box(c, -15, -8, 30, 23, 3, '#dba468');
    poly(c, [[-15, -8], [-9, -16], [9, -16], [15, -8]], '#f0c48c');
    box(c, -4, -9, 8, 11, 1, '#fff0c9', OUT, 1.3);
  },
  up: (c) => arrow(c, 0, 16, 0, -17, GREEN, 8),
  down: (c) => arrow(c, 0, -16, 0, 17, BLUE, 8),
  shorter(c) {
    arrow(c, 0, -18, 0, -2, RED, 5);
    arrow(c, 0, 18, 0, 2, RED, 5);
  },
  save(c) {
    box(c, -15, -15, 30, 30, 4, BLUE);
    box(c, -8, -15, 16, 11, 1, WHITE, OUT, 1.6);
    box(c, -9, 1, 18, 14, 2, '#fff2d2', OUT, 1.6);
    box(c, 2, -13, 4, 7, 1, '#4a5f98', null);
  },
  load(c) {
    shape(c, 'M-17 13 L-17 -12 L-5 -12 L-1 -7 L14 -7 L14 13Z', '#f2b84c');
    shape(c, 'M-17 13 L-10 -2 L19 -2 L13 13Z', '#ffd98a');
  },
  music(c) {
    shape(c, 'M-6 11 L-6 -13 L12 -17 L12 7', null, OUT, 5);
    shape(c, 'M-6 -10 L12 -14', null, OUT, 7);
    ell(c, -9, 11, 6, 4.6, '#ff7f9f');
    ell(c, 9, 7, 6, 4.6, '#ff7f9f');
  },
  sound(c) {
    shape(c, 'M-16 -6 L-9 -6 L1 -14 L1 14 L-9 6 L-16 6Z', '#8fa6cf');
    for (const r of [7, 13]) {
      c.beginPath();
      c.arc(3, 0, r, -0.9, 0.9);
      c.strokeStyle = BLUE;
      c.lineWidth = 3.4;
      c.lineCap = 'round';
      c.stroke();
    }
  },
  calm(c) {
    shape(c, 'M4 -16 A17 17 0 1 0 17 5 A13 13 0 0 1 4 -16Z', '#ffe27a');
    star(c, 11, -9, 5, WHITE, OUT, 1.2);
  },
  sun(c) {
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      line(c, Math.cos(a) * 13, Math.sin(a) * 13, Math.cos(a) * 18, Math.sin(a) * 18, '#ff9f2e', 3.6);
    }
    circ(c, 0, 0, 11, '#ffc83a', '#c97a18', 2);
  },
  moon: (c) => shape(c, 'M4 -16 A17 17 0 1 0 17 5 A13 13 0 0 1 4 -16Z', '#ffe27a'),
  puff: (c) => cloud(c, 0, 0, 1.5),
  puffs(c) {
    cloud(c, 0, 1, 1.5);
    for (const [x, y, color] of [[-9, -1, '#ffb3d0'], [0, -6, '#fff0a0'], [9, -1, '#b3f0dc']]) circ(c, x, y, 5.6, color, null);
  },
  shard: (c, t) => rainbowShard(c, 0, 0, 18, t),
  gift(c) {
    box(c, -14, -4, 28, 19, 2, RED);
    box(c, -16, -10, 32, 9, 2, '#ff8fa0');
    box(c, -3, -10, 6, 25, 0, GOLD, OUT, 1.2);
    for (const d of [-1, 1]) shape(c, `M0 -10 Q${d * 4} -20 ${d * 11} -16 Q${d * 11} -10 0 -10Z`, GOLD, OUT, 1.6);
  },
  lock(c) {
    shape(c, 'M-8 -2 L-8 -8 Q-8 -17 0 -17 Q8 -17 8 -8 L8 -2', null, OUT, 6.6);
    shape(c, 'M-8 -2 L-8 -8 Q-8 -17 0 -17 Q8 -17 8 -8 L8 -2', null, '#cbd5e6', 3);
    box(c, -13, -3, 26, 20, 4, GOLD);
    circ(c, 0, 5, 3, OUT, null);
    line(c, 0, 5, 0, 11, OUT, 3);
  },
  trash(c) {
    shape(c, 'M-11 -8 L-9 16 L9 16 L11 -8Z', '#b9c6dc');
    box(c, -14, -12, 28, 6, 2, '#8fa0c4');
    box(c, -4, -17, 8, 6, 2, '#8fa0c4', OUT, 1.6);
    for (const x of [-4, 4]) line(c, x, -3, x * 0.85, 11, '#7486aa', 2.2);
  },
  park(c) {
    box(c, -3, 4, 6, 13, 2, WOOD);
    for (const [x, y, r] of [[-8, 0, 9], [8, 0, 9], [0, -8, 10]]) circ(c, x, y, r, GREEN);
    circ(c, 0, 0, 8, GREEN, null);
    for (const [x, y] of [[-7, -3], [6, -6], [3, 3]]) circ(c, x, y, 2, RED, null);
  },
  pickaxe: (c) => ICONS.dig(c),
  shovel(c) {
    c.save();
    c.rotate(0.6);
    box(c, -2.4, -13, 4.8, 20, 2, WOOD);
    box(c, -7, -18, 14, 6, 3, RED, OUT, 1.8);
    shape(c, 'M-8 5 L8 5 L7 13 Q4 19 0 20 Q-4 19 -7 13Z', '#a9bbd6');
    c.restore();
  },
  drillTool(c, t, rainbow) {
    c.save();
    c.rotate(-0.5);
    box(c, -17, -8, 19, 15, 5, rainbow ? '#b48cf2' : '#ff9f43');
    box(c, -12, 5, 7, 12, 3, rainbow ? '#8a62cc' : '#c96f24');
    if (rainbow) RAINBOW.forEach((color, i) => poly(c, [[2 + i * 3.4, -8 + i * 1.6], [5.4 + i * 3.4, -6.4 + i * 1.6], [5.4 + i * 3.4, 5.4 - i * 1.6], [2 + i * 3.4, 7 - i * 1.6]], color, OUT, 0.9));
    else {
      poly(c, [[2, -8], [20, 0], [2, 7]], '#cbd5e6');
      for (const x of [6, 11]) line(c, x, -5 + (x - 6) * 0.5, x + 3, 5 - (x - 4) * 0.55, '#7486aa', 1.6);
    }
    c.restore();
  },
  drill: (c, t) => ICONS.drillTool(c, t, false),
  rainbow_drill: (c, t) => ICONS.drillTool(c, t, true),
  magic_wand(c) {
    line(c, -13, 15, 5, -4, OUT, 6.4);
    line(c, -13, 15, 5, -4, '#b48cf2', 3.2);
    glow(c, 8, -8, 16, '#fff2a0', 0.7);
    star(c, 8, -8, 10.5, GOLD);
    sparkle(c, -8, -8, 5, '#ff9cc0');
  },
  seed(c) {
    box(c, -12, -14, 24, 30, 3, '#ffe9c0');
    box(c, -12, -14, 24, 7, 2, GREEN, OUT, 1.6);
    for (let i = 0; i < 5; i++) circ(c, Math.cos(i * 1.257) * 4.6, 5 + Math.sin(i * 1.257) * 4.6, 3.4, '#ff9cc0', OUT, 1);
    circ(c, 0, 5, 2.8, GOLD, OUT, 1);
  },
  rainbow(c) {
    RAINBOW.forEach((color, i) => {
      c.beginPath();
      c.arc(0, 9, 17 - i * 3, Math.PI, 0);
      c.strokeStyle = color;
      c.lineWidth = 3.4;
      c.stroke();
    });
    cloud(c, -12, 10, 0.55);
    cloud(c, 12, 10, 0.55);
  },
  whale(c) {
    shape(c, 'M-16 2 Q-14 -12 2 -11 Q13 -10 14 -2 L19 -9 L19 3 Q12 14 -4 13 Q-15 12 -16 2Z', '#72b5f5');
    ell(c, -5, 9, 9, 4, WHITE, null);
    circ(c, -9, 1, 1.8, OUT, null);
    shape(c, 'M-4 -12 Q-8 -20 -12 -15 M-4 -12 Q0 -20 4 -15', null, BLUE, 2.4);
  },
  mystery(c) {
    cloud(c, 0, 2, 1.45);
    shape(c, 'M-5 -5 Q-5 -11 0 -11 Q6 -11 5 -5 Q4 -1 0 0 L0 3', null, '#7a8fc0', 3.6);
    circ(c, 0, 8.5, 2.2, '#7a8fc0', null);
  },
  request(c) {
    circ(c, 0, 0, 16, GOLD, OUT, 2.2);
    line(c, 0, -8, 0, 2, OUT, 4.4);
    circ(c, 0, 8, 2.6, OUT, null);
  },
  sparkle(c) {
    glow(c, 0, 0, 20, '#ffd84a', 0.6);
    star(c, 0, 0, 17, GOLD, OUT, 1.8, 4, 0.36);
    sparkle(c, 12, -12, 6, '#fff');
  },
  cute: (c) => heart(c, 0, 1, 16, '#ff8fb0', OUT, 2.2),
  cool: (c) => poly(c, [[3, -18], [-12, 3], [-2, 3], [-5, 18], [12, -5], [2, -5]], '#5fb6ff'),
  chic: (c) => gemIcon(c, 0, 0, 16, '#c8a0ff', 0),
  cozy(c) {
    box(c, -12, -6, 20, 19, 6, '#ffb36b');
    circ(c, 11, 3, 5, null, OUT, 4);
    for (const x of [-7, 1]) shape(c, `M${x} -10 Q${x - 3} -13 ${x} -17`, null, '#c9a58a', 2.4);
  },
  fun(c) {
    circ(c, 0, 0, 15, WHITE);
    for (let i = 0; i < 6; i += 2) {
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 14, i * 1.047, (i + 1) * 1.047);
      c.closePath();
      c.fillStyle = [RED, GOLD, BLUE][i / 2];
      c.fill();
    }
    circ(c, 0, 0, 4, WHITE, OUT, 1.4);
  },
  rare: (c) => star(c, 0, 1, 17, '#ffe27a', OUT, 2.2, 8, 0.6),
  redo(c, t) {
    c.scale(-1, 1);
    ICONS.undo(c, t);
  },
  bucket(c) {
    c.save();
    c.rotate(-0.5);
    circ(c, 0, -8, 9, null, OUT, 2.4);
    poly(c, [[-13, -7], [13, -7], [10, 14], [-10, 14]], '#cbd5e6', OUT, 2);
    ell(c, 0, -7, 13, 4.5, '#ff8fb7', OUT, 2);
    c.restore();
    shape(c, 'M12 -4 Q19 6 14 13 Q8 8 12 -4Z', '#ff8fb7');
  },
  eraser(c) {
    c.save();
    c.rotate(-0.6);
    box(c, -17, -8, 34, 17, 4, '#ff9bb8', OUT, 2);
    box(c, -5, -8, 22, 17, 3, '#7fc0f2', OUT, 2);
    c.restore();
    line(c, -12, 17, 15, 17, '#cbb39a', 3);
  },
  stamp(c) {
    circ(c, 0, -12, 6.5, WOOD);
    poly(c, [[-4, -8], [4, -8], [7, 5], [-7, 5]], WOOD);
    box(c, -14, 4, 28, 8, 3, '#e0a066');
    heart(c, 0, 16, 3.6, RED, null);
  },
  happy: (c) => face(c, '#ffdf5c', 'M-8 4 Q0 13 8 4'),
  soso: (c) => face(c, '#ffeaa8', 'M-7 7 L7 7'),
  worry: (c) => face(c, '#bcdcf5', 'M-7 9 Q0 3 7 9'),
};

export const hasIcon = (name) => !!ICONS[name];

export function drawIcon(ctx, name, x, y, size, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 40, size / 40);
  ctx.lineJoin = 'round';
  if (name.startsWith('shop:')) {
    ctx.scale(1.12, 1.12);
    shopEmblem(ctx, name.slice(5), 0, 0, 1);
  } else ICONS[name]?.(ctx, t);
  ctx.restore();
}

export const ICON_NAMES = Object.keys(ICONS);
