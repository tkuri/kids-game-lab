// Characters: the heroine (ponytail + big smile from the child's drawing), shopkeepers with hats,
// town friends and pets. Everything is drawn from shapes so outfits and colours can change.
import { OUT, gradient, shade, circ, ell, box, line, poly, heart, star, sparkle, glow, paint } from './paint.js';

const SKIN = '#ffe0c8';

function legs(ctx, pose, look) {
  const swing = pose.action === 'walk' ? Math.sin(pose.phase) * 7 : 0;
  const shoe = { sneakers: '#f26d7d', boots: '#8a5a3c', ribbon: '#f6a5c0', rocket: '#8cc8f2' }[look.shoes] || '#f26d7d';
  const sock = look.outfit === 'swim' ? SKIN : '#fff8ee';
  for (const [dx, sw] of [[-7, swing], [7, -swing]]) {
    box(ctx, dx - 4 + sw * 0.4, -20, 8, 16, 3, sock);
    const x = dx + sw * 0.6;
    if (look.shoes === 'boots') box(ctx, x - 5, -12, 10, 10, 3, shoe);
    box(ctx, x - 6, -7, 14, 8, 4, shoe);
    line(ctx, x - 4, -1, x + 5, -1, '#fff5d9', 1.6);
    line(ctx, x + 1, -5, x + 3, -5, '#ffffffbb', 1.5);
    if (look.shoes === 'ribbon') heart(ctx, dx + sw * 0.6, -5, 2.4, '#fff', null);
    if (look.shoes === 'rocket') glow(ctx, dx + sw * 0.6, 2, 8, '#8cf6ff', 0.6);
  }
}

// Only constant paths are cached. Pose and colour stay independent.
const silhouettes = new Map();

function shape(ctx, d, fill, stroke = OUT, width = 1.8) {
  if (!silhouettes.has(d)) silhouettes.set(d, new Path2D(d));
  const path = silhouettes.get(d);
  ctx.fillStyle = fill;
  ctx.fill(path);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
}

// Keep the hue and deepen saturation in the shadow of pastel hair.
function hairShadow(color) {
  const rgb = color.slice(1).match(/../g).map(v => parseInt(v, 16));
  const low = Math.min(...rgb);
  const high = Math.max(...rgb);
  const offset = Math.min(low * 0.38, (high - low) * 0.45);
  return 'rgb(' + rgb.map(v => Math.round(v * 0.92 - offset)).join(',') + ')';
}

function hairPaint(ctx, c) {
  return gradient(ctx, 0, -98, 0, 52, shade(c, 0.16), c, hairShadow(c));
}

function backHair(ctx, look, pose) {
  const c = look.hairColor;
  const fill = hairPaint(ctx, c);
  const twin = look.hair === 'twin';
  if (twin || look.hair === 'pony' || look.hair === 'side') {
    const sway = Math.sin(pose.t * 3 + (pose.action === 'walk' ? pose.phase : 0)) * 0.09;
    for (const side of twin ? [-1, 1] : [look.hair === 'side' ? -1 : 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.translate(-16, twin ? -80 : -87);
      ctx.rotate(sway * side);
      if (twin) ctx.scale(0.79, 0.78);
      shape(ctx, 'M5 4 C-4 -18 -32 -8 -29 19 C-27 31 -14 37 -25 48 Q-30 52 -34 47 Q-31 60 -18 53 Q-20 60 -28 61 C-9 68 -4 47 -10 32 Q-19 8 5 4Z',
        gradient(ctx, -29, 2, 15, 44, shade(c, 0.18), c, hairShadow(c)));
      shape(ctx, 'M-28 18 Q-30 -7 -10 -5 Q-22 -2 -24 15Z', '#ffcf9e88', null);
      shape(ctx, 'M-22 23 Q-4 42 -20 51 Q-11 42 -22 23', '#ffffff40', null);
      ell(ctx, -2, 0, 5, 7, look.acc === 'ribbon' ? '#f26d9a' : '#ffcd54');
      ctx.restore();
    }
  }
  if (look.hair === 'long') {
    shape(ctx, 'M-27 -70 Q0 -112 27 -70 Q26 -40 34 -28 Q24 -20 19 -26 Q0 -17 -19 -26 Q-31 -21 -34 -30 Q-27 -36 -27 -70Z', fill);
  }
  if (look.hair === 'bun') {
    ell(ctx, -5, -96, 14, 12, hairPaint(ctx, c));
    shape(ctx, 'M-16 -98 Q-13 -108 -1 -106 Q-11 -102 -16 -98', '#ffdeb57a', null);
  }
  if (look.hair !== 'bald') ell(ctx, -1, -70, 28, 27, fill);
}

function outfitBody(ctx, look, pose) {
  const col = look.outfitColor || '#fff4e6';
  const dark = shade(col, -0.18);
  const o = look.outfit;
  if (o === 'dress' || o === 'gown') {
    const wide = o === 'gown' ? 30 : 22;
    poly(ctx, [[-12, -44], [12, -44], [wide, -14], [-wide, -14]], col);
    if (o === 'gown') {
      for (let i = -2; i <= 2; i++) circ(ctx, i * 12, -14, 6, shade(col, 0.3), OUT, 1.2);
      star(ctx, 0, -38, 4, '#ffe27a', OUT, 1);
    } else {
      line(ctx, -18, -20, 18, -20, '#fff', 3);
      heart(ctx, 0, -36, 3.5, '#fff', null);
    }
    return;
  }
  if (o === 'swim') {
    box(ctx, -13, -42, 26, 24, 8, col);
    for (let i = -1; i <= 1; i++) circ(ctx, i * 8, -30, 2.2, '#fff', null);
    return;
  }
  // Tops with pants or shorts.
  const pants = { overall: col, explorer: '#a0855b', future: '#2c3048', pajama: col, jacket: '#3c4a6b' }[o] || '#7d6aa8';
  for (const x of [-14, 0]) {
    box(ctx, x, -25, 14, 12, 3, pants);
    line(ctx, x + 2, -16, x + 12, -16, shade(pants, 0.3), 1.5);
  }
  if (o === 'hoodie') {
    box(ctx, -15, -46, 30, 26, 9, col);
    box(ctx, -14, -24, 28, 5, 2, '#ffd164', OUT, 1.3);
    shape(ctx, 'M-8 -31 H8 L11 -25 H-11Z', dark, OUT, 1);
    star(ctx, -9, -34, 4.5, '#ffd84a', OUT, 1);
    for (const x of [-3, 3]) line(ctx, x, -39, x + Math.sign(x), -31, OUT, 1.4);
  } else if (o === 'overall') {
    box(ctx, -14, -46, 28, 26, 8, '#fff8ee');
    box(ctx, -11, -38, 22, 18, 4, col);
    line(ctx, -9, -46, -8, -38, OUT, 2.5);
    line(ctx, 9, -46, 8, -38, OUT, 2.5);
    circ(ctx, -7, -36, 1.8, '#ffd84a', null);
    circ(ctx, 7, -36, 1.8, '#ffd84a', null);
  } else if (o === 'pajama') {
    box(ctx, -15, -46, 30, 26, 10, col);
    for (const [sx, sy] of [[-7, -38], [6, -30], [-2, -26]]) star(ctx, sx, sy, 3, '#fff7b0', null);
  } else if (o === 'explorer') {
    box(ctx, -15, -46, 30, 26, 7, '#e9dcc0');
    box(ctx, -13, -44, 26, 20, 5, col === '#fff4e6' ? '#b48a55' : col);
    box(ctx, -10, -36, 7, 6, 2, shade('#b48a55', -0.2), OUT, 1);
    box(ctx, 3, -36, 7, 6, 2, shade('#b48a55', -0.2), OUT, 1);
    line(ctx, -14, -24, 14, -24, '#6b4a2b', 3);
  } else if (o === 'future') {
    box(ctx, -15, -46, 30, 26, 9, col === '#fff4e6' ? '#e8eef8' : col);
    line(ctx, -10, -40, 0, -30, '#5ef0ff', 2.5);
    line(ctx, 0, -30, 10, -40, '#5ef0ff', 2.5);
    circ(ctx, 0, -36, 3, '#5ef0ff', OUT, 1);
  } else if (o === 'jacket') {
    box(ctx, -15, -46, 30, 26, 8, '#fff8ee');
    poly(ctx, [[-15, -44], [-3, -44], [-6, -20], [-15, -20]], col);
    poly(ctx, [[15, -44], [3, -44], [6, -20], [15, -20]], col);
  } else {
    // Shop uniforms and the keepers' aprons share one shape with a star badge (from the concept art).
    const shirt = o === 'apron' ? '#fff8ee' : '#fffdf6';
    box(ctx, -15, -46, 30, 26, 8, shirt);
    const apron = look.apron || col;
    box(ctx, -11, -40, 22, 26, 5, apron);
    line(ctx, -8, -46, -6, -40, apron, 3);
    line(ctx, 8, -46, 6, -40, apron, 3);
    star(ctx, -4, -33, 3.5, '#ffd84a', OUT, 1);
  }
}

function arms(ctx, look, pose) {
  const sleeve = ['swim', 'dress'].includes(look.outfit) ? SKIN : look.outfit === 'apron' ? '#fff8ee' : look.outfitColor || '#fff4e6';
  const swing = pose.action === 'walk' ? Math.sin(pose.phase) * 0.6 : 0;
  let left = 0.35 + swing;
  let right = -0.35 - swing;
  if (pose.action === 'cheer') {
    left = 2.6 + Math.sin(pose.t * 10) * 0.2;
    right = -2.6 - Math.sin(pose.t * 10) * 0.2;
  }
  if (pose.action === 'wave') {
    left = 1.85;
    right = -2.12;
  }
  if (pose.action === 'dig') right = -1.2 - Math.abs(Math.sin(pose.t * 9)) * 1.2;
  if (pose.action === 'work' || pose.action === 'climb') {
    left = 2.1 + Math.sin(pose.t * 8) * 0.3;
    right = -2.1 - Math.cos(pose.t * 8) * 0.3;
  }
  if (pose.action === 'dance') {
    left = 1.5 + Math.sin(pose.t * 6) * 1.2;
    right = -1.5 + Math.sin(pose.t * 6 + 1) * 1.2;
  }
  for (const [sx, a] of [[-14, left], [14, right]]) {
    ctx.save();
    ctx.translate(sx, -42);
    ctx.rotate(a);
    box(ctx, -4.5, 0, 9, 18, 4.5, sleeve === SKIN ? look.skin || SKIN : sleeve);
    const skin = look.skin || SKIN;
    circ(ctx, 0, 20, 5.4, skin, OUT, 1.6);
    circ(ctx, sx < 0 ? 4 : -4, 19, 2.3, skin, null);
    if (sleeve !== SKIN) box(ctx, -5.5, 12, 11, 5, 2, look.outfit === 'hoodie' ? '#ffcf62' : shade(sleeve, -0.09), OUT, 1.4);
    if (pose.action === 'dig' && sx > 0) {
      // A little shovel that swings with the arm.
      line(ctx, 0, 18, 0, 40, '#8a5a3c', 3);
      poly(ctx, [[-6, 38], [6, 38], [4, 48], [-4, 48]], '#cfd8e6');
    }
    ctx.restore();
  }
}

function face(ctx, look, pose) {
  const skin = look.skin || SKIN;
  const fx = 4;
  shape(ctx, 'M-25 -67 C-25 -103 26 -104 27 -68 C30 -48 16 -41 4 -41 C-13 -41 -26 -50 -25 -67Z',
    gradient(ctx, 0, -80, 0, 40, shade(skin, -0.08), shade(skin, 0.21), skin));
  // Open ear contour blends into the cheek.
  shape(ctx, 'M-20 -63 C-31 -70 -35 -53 -20 -54', skin);
  shape(ctx, 'M-27 -58 Q-27 -63 -22 -60 Q-25 -60 -27 -58', '#d78668', null);
  const sleeping = pose.action === 'sleep';
  for (const side of [-1, 1]) {
    const x = fx + side * 10;
    if (sleeping || pose.blink) {
      ctx.beginPath();
      ctx.moveTo(x - 3.5, -63);
      ctx.quadraticCurveTo(x, -59, x + 3.5, -63);
      paint(ctx, null, OUT, 2.2);
    } else {
      ell(ctx, x, -64, 3.55, 7.2, gradient(ctx, 0, -70, 0, 13, '#25171f', '#41232a', '#8b4932'), '#39202a', 1);
      ell(ctx, x - 0.85, -67, 1.2, 1.8, '#fff', null);
      circ(ctx, x + 1, -60.8, 0.75, '#ffdfa7', null);
    }
    const cheek = fx + side * 15.5;
    ell(ctx, cheek, -55.8, 5.4, 3.6, '#ff899b60', null);
    for (const offset of [-2, 0, 2]) line(ctx, cheek + offset, -57, cheek + offset + 0.8, -54.6, '#ef8084', 0.8);
  }
  if (sleeping || pose.mouth === 'sleep') {
    line(ctx, 1, -51, 7, -51, OUT, 1.8);
  } else if (pose.mouth === 'o') {
    ell(ctx, fx, -51, 3.5, 4, '#c8475c');
  } else {
    shape(ctx, 'M-5 -56 Q4 -58 13 -56 C12 -41 -3 -39 -5 -56Z', '#ad394e', OUT, 1.5);
    shape(ctx, 'M-2.7 -51 Q4 -54 10.7 -51 C8 -44 1 -43 -2.7 -51', '#ff9296', null);
  }
}

function frontHair(ctx, look) {
  const c = look.hairColor;
  if (look.hair === 'bald') {
    for (const x of [-25, 25]) ell(ctx, x, -70, 4, 7, c);
    return;
  }
  const fill = hairPaint(ctx, c);
  const fringe = 'M-27 -64 C-34 -106 28 -111 28 -67 Q24 -70 20 -80 L21 -74 Q16 -73 11 -74 L9 -83 L8 -74 Q2 -73 -4 -74 L-3 -82 L-7 -74 Q-11 -74 -15 -76 L-21 -62Z';
  ctx.save();
  ctx.translate(0, 2.3);
  shape(ctx, fringe, '#bf593642', null);
  ctx.restore();
  shape(ctx, fringe, fill);
  shape(ctx, 'M-23 -79 Q-13 -91 4 -90 L1 -86 L-9 -84 L-8 -87 L-13 -82Z M6 -90 L15 -87 L17 -84 L5 -86Z', '#ffcea65e', null);
  shape(ctx, 'M-24 -80 Q-14 -97 4 -95 Q-14 -93 -24 -80', '#ffeacd96', null);
  if (look.hair === 'short') {
    shape(ctx, 'M-23 -79 Q-24 -69 -17 -60 Q-12 -69 -14 -82', fill, null);
  } else {
    shape(ctx, 'M-16 -81 C-14 -64 -26 -52 -14 -45 C-22 -56 -10 -63 -16 -81', fill, OUT, 1);
  }
}

function accessory(ctx, look, pose) {
  const a = look.acc;
  if (a === 'ribbon') {
    const cx = look.hair === 'pony' ? -14 : 14;
    poly(ctx, [[cx, -92], [cx - 13, -100], [cx - 13, -84]], '#f26d9a');
    poly(ctx, [[cx, -92], [cx + 13, -100], [cx + 13, -84]], '#f26d9a');
    circ(ctx, cx, -92, 4, '#ff9cc0');
  }
  if (a === 'cap') {
    ctx.beginPath();
    ctx.arc(0, -82, 25, Math.PI, 0);
    ctx.closePath();
    paint(ctx, '#ec6f6f');
    box(ctx, 4, -86, 34, 7, 4, shade('#ec6f6f', -0.15));
  }
  if (a === 'helmet') {
    ctx.beginPath();
    ctx.arc(0, -80, 29, Math.PI, 0);
    ctx.closePath();
    paint(ctx, '#f7c948');
    box(ctx, -32, -84, 64, 7, 3, '#e4ac2a');
    circ(ctx, 6, -98, 6, '#fffbe0');
    glow(ctx, 6, -98, 22, '#fff6b0', 0.5);
  }
  if (a === 'glasses') {
    circ(ctx, -6, -64, 8, 'rgba(200,230,255,.35)', OUT, 2);
    circ(ctx, 14, -64, 8, 'rgba(200,230,255,.35)', OUT, 2);
    line(ctx, 2, -64, 6, -64, OUT, 2);
  }
  if (a === 'goggles') {
    box(ctx, -26, -88, 52, 6, 3, '#3c3f58');
    circ(ctx, -8, -86, 8, '#7fe3ff');
    circ(ctx, 12, -86, 8, '#7fe3ff');
  }
  if (a === 'crown') {
    poly(ctx, [[-14, -90], [-14, -104], [-7, -96], [0, -108], [7, -96], [14, -104], [14, -90]], '#ffd23f');
    circ(ctx, 0, -98, 2.4, '#f26d9a', null);
  }
  if (a === 'headphones') {
    ctx.beginPath();
    ctx.arc(0, -70, 31, Math.PI * 1.05, Math.PI * 1.95);
    ctx.strokeStyle = '#3c3f58';
    ctx.lineWidth = 5;
    ctx.stroke();
    box(ctx, -36, -72, 11, 18, 5, '#b46cff');
    box(ctx, 25, -72, 11, 18, 5, '#b46cff');
  }
  if (a === 'cat_ears') {
    poly(ctx, [[-22, -84], [-16, -104], [-6, -90]], look.hairColor);
    poly(ctx, [[22, -84], [16, -104], [6, -90]], look.hairColor);
    poly(ctx, [[-18, -88], [-16, -98], [-11, -90]], '#f6a5c0', null);
    poly(ctx, [[18, -88], [16, -98], [11, -90]], '#f6a5c0', null);
  }
  if (a === 'flower') {
    for (let i = 0; i < 5; i++) circ(ctx, 18 + Math.cos(i * 1.26) * 5, -88 + Math.sin(i * 1.26) * 5, 4, '#ffb3c9', OUT, 1);
    circ(ctx, 18, -88, 3, '#ffd84a', OUT, 1);
  }
}

// Shopkeeper hats: the child's drawing has a round cap with a brim.
function keeperHat(ctx, hat, color) {
  const dark = shade(color, -0.2);
  switch (hat) {
    case 'cap':
      ell(ctx, 0, -86, 30, 14, color);
      box(ctx, -30, -84, 60, 7, 4, dark);
      circ(ctx, 0, -99, 3, dark);
      break;
    case 'beret':
      ell(ctx, -4, -88, 30, 11, color);
      circ(ctx, -4, -99, 3, dark);
      break;
    case 'straw':
      ell(ctx, 0, -84, 40, 8, color);
      ctx.beginPath();
      ctx.arc(0, -86, 22, Math.PI, 0);
      ctx.closePath();
      paint(ctx, color);
      line(ctx, -21, -88, 21, -88, '#f26d9a', 4);
      for (let i = 0; i < 5; i++) circ(ctx, 16 + Math.cos(i * 1.26) * 4, -92 + Math.sin(i * 1.26) * 4, 3.4, '#ffb3c9', OUT, 1);
      break;
    case 'sailor':
      box(ctx, -22, -100, 44, 16, 6, color);
      line(ctx, -22, -88, 22, -88, '#8cc8f2', 4);
      break;
    case 'ears':
      ell(ctx, 0, -86, 28, 13, color);
      ell(ctx, -22, -86, 7, 14, dark);
      ell(ctx, 22, -86, 7, 14, dark);
      box(ctx, -28, -84, 56, 6, 3, dark);
      break;
    case 'wide':
      ell(ctx, 0, -84, 44, 9, color);
      box(ctx, -20, -106, 40, 22, 8, color);
      line(ctx, -20, -90, 20, -90, '#c58be0', 4);
      break;
    case 'helmet':
    case 'miner':
      ctx.beginPath();
      ctx.arc(0, -82, 29, Math.PI, 0);
      ctx.closePath();
      paint(ctx, color);
      box(ctx, -33, -86, 66, 7, 3, dark);
      if (hat === 'miner') {
        circ(ctx, 0, -100, 6, '#fffbe0');
        glow(ctx, 0, -100, 20, '#fff6b0', 0.5);
      }
      break;
    case 'backcap':
      ell(ctx, 0, -86, 29, 13, color);
      box(ctx, -38, -86, 24, 6, 3, dark);
      break;
    case 'goggles':
      ell(ctx, 0, -86, 29, 13, color);
      box(ctx, -26, -88, 52, 6, 3, '#222');
      circ(ctx, -9, -86, 7, '#7fe3ff');
      circ(ctx, 11, -86, 7, '#7fe3ff');
      break;
    case 'wizard':
      ell(ctx, 0, -84, 38, 8, color);
      poly(ctx, [[-20, -86], [20, -86], [8, -128], [-2, -126]], color);
      star(ctx, 2, -104, 5, '#ffe27a', OUT, 1);
      break;
    default:
      break;
  }
}

function robotKeeper(ctx, pose) {
  const bob = Math.sin(pose.t * 4) * 2;
  box(ctx, -8, -58 + bob, 16, 18, 3, '#7593bd');
  box(ctx, -18, -44 + bob, 36, 30, 8, '#cfd8e6');
  circ(ctx, 0, -30 + bob, 5, '#ff7b7b');
  box(ctx, -24, -92 + bob, 48, 40, 12, '#e8eef8');
  box(ctx, -16, -82 + bob, 32, 18, 7, '#3c3f58');
  circ(ctx, -7, -73 + bob, 3.5, '#5ef0ff', null);
  circ(ctx, 7, -73 + bob, 3.5, '#5ef0ff', null);
  line(ctx, 0, -92 + bob, 0, -102 + bob);
  circ(ctx, 0, -104 + bob, 4, '#ff9f43');
  box(ctx, -14, -14, 10, 14, 4, '#8aa0c0');
  box(ctx, 4, -14, 10, 14, 4, '#8aa0c0');
}

/**
 * Draws a person with feet at (x, y). s=1 is about 1.6 tiles tall.
 * look: hair, hairColor, outfit, outfitColor, acc, shoes, (skin, apron, hat, hatColor)
 * pose: t, facing, action, phase, blink, mouth, reduced
 */
export function drawPerson(ctx, x, y, s, look, pose = {}) {
  const p = { t: 0, facing: 1, action: 'idle', phase: 0, ...pose };
  ctx.save();
  ctx.translate(x, y);
  if (p.reduced) {
    p.phase = 0;
    p.t = 0;
    p.blink = false;
  }
  const bounce = p.action === 'walk' ? -Math.abs(Math.sin(p.phase)) * 3 : p.action === 'cheer' || p.action === 'dance' ? -Math.abs(Math.sin(p.t * 8)) * 6 : 0;
  const k = s * 0.74;
  ctx.scale(p.facing < 0 ? -k : k, k);
  ctx.lineJoin = 'round';
  if (look.hat === 'robot') {
    robotKeeper(ctx, p);
    ctx.restore();
    return;
  }
  // Soft shadow
  if (p.action !== 'swim') ell(ctx, 0, 0, 20, 4, 'rgba(60,40,30,.18)', null);
  if (p.action === 'sleep') {
    ctx.rotate(-Math.PI / 2);
    ctx.translate(20, 20);
  }
  ctx.translate(0, bounce);
  if (p.action === 'sit') ctx.translate(0, 10);
  backHair(ctx, look, p);
  if (p.action !== 'swim' && p.action !== 'sit') legs(ctx, p, look);
  if (p.action === 'sit') {
    box(ctx, -14, -22, 12, 10, 4, '#fff8ee');
    box(ctx, 2, -22, 12, 10, 4, '#fff8ee');
  }
  outfitBody(ctx, look, p);
  arms(ctx, look, p);
  box(ctx, -6, -48, 12, 10, 4, look.skin || SKIN, OUT, 1.5);
  if (look.outfit === 'hoodie') {
    const cloth = look.outfitColor || '#fff4e6';
    shape(ctx, 'M0 -38 Q-17 -55 -20 -44 Q-20 -39 -1 -36 Q19 -39 19 -44 Q18 -54 0 -38Z', cloth);
  } else if (look.outfit !== 'swim') {
    for (const d of [-1, 1]) {
      poly(ctx, [[0, -39], [d * 10, -45], [d * 6, -36]], '#fff8ee', OUT, 1.1);
    }
  }
  ell(ctx, 1, -42, 14, 4, '#92362738', null);
  face(ctx, look, p);
  frontHair(ctx, look);
  if (look.hat) keeperHat(ctx, look.hat, look.hatColor || '#fff');
  else accessory(ctx, look, p);
  ctx.restore();
}

// ---------- pets ----------

export function drawPet(ctx, x, y, s, kind, pose = {}) {
  const p = { t: 0, facing: 1, action: 'idle', ...pose };
  ctx.save();
  ctx.translate(x, y);
  const k = s * 0.62;
  ctx.scale(p.facing < 0 ? -k : k, k);
  ctx.lineJoin = 'round';
  if (p.reduced) p.t = 0;
  const hop = p.action === 'walk' ? -Math.abs(Math.sin(p.t * 10)) * 5 : p.action === 'happy' ? -Math.abs(Math.sin(p.t * 12)) * 9 : 0;
  ell(ctx, 0, 0, 18, 4, 'rgba(60,40,30,.18)', null);
  ctx.translate(0, hop);
  const sleep = p.action === 'sleep';
  const eye = (ex, ey) => {
    if (sleep) line(ctx, ex - 3, ey, ex + 3, ey, OUT, 2);
    else {
      ell(ctx, ex, ey, 3.2, 3.9, '#342028', null);
      circ(ctx, ex - 1, ey + 1.7, 0.85, '#e19363', null);
      circ(ctx, ex + 1, ey - 1.2, 1.1, '#fff', null);
    }
  };
  function fur(color) {
    shape(ctx, 'M-19 -19 Q-16 -30 -5 -26 Q5 -30 13 -21 Q21 -20 17 -14 Q22 -9 15 -7 Q14 -2 6 -4 Q-3 1 -10 -4 Q-19 -2 -18 -9 Q-24 -12 -19 -19Z',
      gradient(ctx, 0, -27, 0, 25, shade(color, 0.32), color, shade(color, -0.17)));
    ell(ctx, 1, -10, 12, 6, '#fff6dc', null);
    for (const x of [-10, 10]) ell(ctx, x, -4, 5, 3.6, '#fff6dc', OUT, 1.4);
  }
  switch (kind) {
    case 'dog': {
      fur('#e0b07a');
      line(ctx, -20, -20, -28, -30 + Math.sin(p.t * 14) * 4, '#e0b07a', 5);
      circ(ctx, 14, -30, 14, '#f0c693');
      ell(ctx, 4, -34, 6, 11, '#9a6a3c');
      ell(ctx, 21, -25, 8, 5, '#fff6dc', null);
      ell(ctx, 13, -26, 3.4, 2, '#ff9999', null);
      eye(18, -32);
      circ(ctx, 27, -27, 3, '#3a2a2e', null);
      break;
    }
    case 'cat': {
      fur('#f3a65a');
      ctx.beginPath();
      ctx.moveTo(-18, -16);
      ctx.quadraticCurveTo(-34, -30, -26, -44 + Math.sin(p.t * 5) * 3);
      ctx.strokeStyle = '#f3a65a';
      ctx.lineWidth = 6;
      ctx.stroke();
      circ(ctx, 14, -28, 13, '#f7b874');
      poly(ctx, [[4, -38], [6, -50], [13, -40]], '#f7b874');
      poly(ctx, [[18, -40], [24, -50], [25, -36]], '#f7b874');
      ell(ctx, 16, -22, 8, 5, '#fff6dc', null);
      for (const x of [11, 16, 21]) line(ctx, x, -38, x, -35, '#c5783e', 2);
      eye(12, -28);
      eye(21, -28);
      line(ctx, 16, -22, 20, -22, OUT, 1.5);
      break;
    }
    case 'rabbit': {
      fur('#f6f0ea');
      circ(ctx, -16, -14, 6, '#fff');
      circ(ctx, 12, -28, 13, '#fbf7f2');
      ell(ctx, 6, -50, 5, 14, '#fbf7f2');
      ell(ctx, 16, -50, 5, 14, '#fbf7f2');
      ell(ctx, 6, -50, 2, 9, '#f6a5c0', null);
      ell(ctx, 16, -50, 2, 9, '#f6a5c0', null);
      ell(ctx, 10, -23, 4, 2.5, '#ffbbc7', null);
      eye(16, -28);
      circ(ctx, 23, -24, 2, '#f58ba0', null);
      break;
    }
    case 'hamster': {
      fur('#f0c48c');
      ell(ctx, 2, -9, 11, 8, '#fff6e6', null);
      circ(ctx, -9, -24, 5, '#f0c48c');
      circ(ctx, 9, -24, 5, '#f0c48c');
      eye(-5, -14);
      eye(7, -14);
      circ(ctx, 1, -9, 2, '#f58ba0', null);
      break;
    }
    case 'bird': {
      const flap = Math.sin(p.t * 16) * (p.action === 'walk' ? 8 : 2);
      ell(ctx, 0, -18, 14, 13, '#8fd3f0');
      poly(ctx, [[-4, -20], [-16, -28 - flap], [-14, -12]], '#6bbbe0');
      poly(ctx, [[12, -20], [20, -18], [12, -15]], '#ffb347');
      ell(ctx, 4, -12, 8, 6, '#fff6dc', null);
      eye(6, -22);
      break;
    }
    case 'robot': {
      box(ctx, -14, -26, 28, 22, 7, '#e8eef8');
      box(ctx, -10, -22, 20, 13, 6, '#fffdfa', '#a1b4df');
      heart(ctx, 0, -16, 4, '#ff7891', null);
      box(ctx, -16, -48, 32, 22, 9, '#cfd8e6');
      box(ctx, -11, -43, 22, 12, 5, '#3c3f58');
      circ(ctx, -5, -37, 2.5, '#5ef0ff', null);
      circ(ctx, 5, -37, 2.5, '#5ef0ff', null);
      line(ctx, 0, -48, 0, -56);
      circ(ctx, 0, -58, 3, '#ff7b7b');
      glow(ctx, 0, -2, 14, '#8cf6ff', 0.5);
      break;
    }
    case 'mole': {
      fur('#9a7458');
      ell(ctx, 10, -12, 10, 8, '#e8c3a5');
      circ(ctx, 19, -14, 3.5, '#f58ba0');
      eye(6, -20);
      eye(13, -20);
      // A tiny miner helmet: the mole from the concept art.
      ctx.beginPath();
      ctx.arc(4, -26, 12, Math.PI, 0);
      ctx.closePath();
      paint(ctx, '#f7c948');
      circ(ctx, 6, -34, 3, '#fffbe0');
      break;
    }
    case 'fuwamoko': {
      for (const outline of [true, false]) {
        for (let i = 0; i < 8; i++) {
          const y = -18 + Math.sin(i * 0.8) * 11;
          circ(ctx, Math.cos(i * 0.8) * 13, y, 9, y < -15 ? '#f7eaff' : '#cfb6fb', outline ? OUT : null);
        }
      }
      circ(ctx, 0, -18, 14, '#f3eaff', null);
      ell(ctx, 0, -10, 10, 6, '#fffaf7', null);
      eye(-5, -19);
      eye(6, -19);
      heart(ctx, 0, -12, 2.5, '#f6a5c0', null);
      glow(ctx, 0, -18, 30, '#e3d0ff', 0.13);
      break;
    }
    case 'dragon': {
      if (p.egg) {
        ell(ctx, 0, -18, 14, 18, '#fff3d6');
        for (let i = -1; i <= 1; i++) circ(ctx, i * 6, -20 + Math.abs(i) * 6, 3, '#8edb8a', null);
        break;
      }
      fur('#8edb8a');
      poly(ctx, [[-16, -14], [-30, -20], [-18, -6]], '#8edb8a');
      poly(ctx, [[-6, -24], [-16, -40 + Math.sin(p.t * 10) * 4], [2, -28]], '#c6f2b0');
      circ(ctx, 12, -28, 12, '#a3e69a');
      poly(ctx, [[8, -38], [10, -46], [14, -38]], '#ffe27a');
      eye(15, -29);
      ell(ctx, 6, -14, 7, 5, '#e9ffd6', null);
      break;
    }
    default:
      circ(ctx, 0, -14, 14, '#ccc');
  }
  if (p.action === 'happy' && !p.reduced) heart(ctx, 0, -60 - (p.t * 20) % 16, 5, '#ff7aa6', null);
  if (sleep) {
    ctx.save();
    ctx.scale(p.facing < 0 ? -1 : 1, 1);
    ctx.fillStyle = OUT;
    ctx.font = '800 14px sans-serif';
    ctx.fillText('z', 18, -40 - (p.t * 8) % 10);
    ctx.restore();
  }
  ctx.restore();
}

export function sparkleBurst(ctx, x, y, t, color = '#fff6b0') {
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + t;
    sparkle(ctx, x + Math.cos(a) * (14 + t * 20), y + Math.sin(a) * (14 + t * 20), 5 * (1 - Math.min(1, t)), color);
  }
}
