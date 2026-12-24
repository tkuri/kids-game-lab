import { shade, oval, poly, stroke, roundBox, starPoints, fillShape } from './paint.js';

// Characters are painted in "units" with the origin at their feet. A person is
// about 56 units tall; callers pass the pixel size of one unit.

const INK = '#3d3142';
const LINE = 1.1;

export const HERO_LOOK = {
  skin: '#f7d6b8',
  hair: '#8b5a35',
  hairStyle: 'messy',
  shirt: '#f6f1e6',
  vest: '#3f6db4',
  pants: '#34476e',
  shoes: '#7a4c2e',
  scarf: '#e2463f',
  goggles: true,
  pack: true,
};

const HAIR_COLORS = ['#6d4530', '#2f2a3a', '#d08b3d', '#9c573b', '#e6c56f', '#61416a', '#40507a', '#b9654b'];
const HAIR_STYLES = ['bob', 'pony', 'short', 'bun', 'messy'];

// Residents are drawn from their clothing color, so the same person keeps the same hair.
export function lookFromColor(color) {
  let hash = 0;
  for (const char of color) hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  return {
    skin: hash % 4 === 3 ? '#eab996' : '#f7d8bb',
    hair: HAIR_COLORS[hash % HAIR_COLORS.length],
    hairStyle: HAIR_STYLES[(hash >> 2) % HAIR_STYLES.length],
    shirt: color,
    pants: shade(color, -.5),
    shoes: '#6f4c39',
    apron: hash % 3 === 0 ? '#fbf3e4' : null,
  };
}

function hairBack(ctx, look) {
  const { hair, hairStyle } = look;
  if (hairStyle === 'bob') roundBox(ctx, -14.6, -51, 29.2, 22, [9, 9, 5, 5], hair, INK, LINE);
  if (hairStyle === 'pony') {
    oval(ctx, 13.5, -35, 4.6, 8.5, hair, INK, LINE);
    oval(ctx, 12.2, -42.4, 2.4, 2, '#f08aa5', INK, LINE * .8);
  }
  if (hairStyle === 'bun') oval(ctx, 0, -54, 6.2, 5.4, hair, INK, LINE);
}

function hairFront(ctx, look) {
  const { hair, hairStyle } = look;
  fillShape(ctx, () => {
    ctx.moveTo(-13.8, -37.5);
    ctx.bezierCurveTo(-15.5, -58.5, 15.5, -58.5, 13.8, -37.5);
    if (hairStyle === 'short') {
      ctx.lineTo(12, -42);
      ctx.lineTo(-12, -42);
    } else {
      // Bangs: a soft zigzag fringe across the forehead.
      for (const [x, y] of [[11, -41.5], [8, -38.6], [4.8, -42.4], [1.4, -39.2], [-2.2, -42.6], [-5.6, -39], [-9, -42], [-11.6, -38.6]]) ctx.lineTo(x, y);
    }
    ctx.closePath();
  }, hair, INK, LINE);
  if (hairStyle === 'messy') {
    poly(ctx, [[-7, -50.5], [-4.5, -58], [-1, -52]], hair, INK, LINE);
    poly(ctx, [[0, -52.5], [4.5, -58.6], [6.5, -50.5]], hair, INK, LINE);
    poly(ctx, [[-12.8, -44], [-17.5, -46], [-13.6, -40]], hair, INK, LINE);
  }
  // A soft shine band reads as glossy hair at every size.
  stroke(ctx, [[-8, -49.5], [-2, -52], [5, -51]], shade(hair, .35), 1.6);
}

function face(ctx, look, blink) {
  if (blink) {
    stroke(ctx, [[-6.4, -38], [-3, -38]], '#2d2433', 1.2);
    stroke(ctx, [[3, -38], [6.4, -38]], '#2d2433', 1.2);
  } else {
    for (const ex of [-4.7, 4.7]) {
      oval(ctx, ex, -38.4, 2.1, 2.9, '#2d2433');
      oval(ctx, ex + .6, -39.5, .85, .95, '#ffffff');
      oval(ctx, ex - .5, -37.2, .45, .45, '#ffffffaa');
    }
  }
  oval(ctx, -8.3, -34.4, 2.4, 1.3, '#f3949488');
  oval(ctx, 8.3, -34.4, 2.4, 1.3, '#f3949488');
  ctx.beginPath();
  ctx.arc(0, -34.6, 1.8, .2, Math.PI - .2);
  ctx.strokeStyle = '#8a4a4a';
  ctx.lineWidth = .9;
  ctx.stroke();
}

// pose: { time, walking, facing (1 | -1) }
export function paintPerson(ctx, x, y, s, look, pose = {}) {
  const time = pose.time ?? 0;
  const step = pose.walking ? Math.sin(time * 11) : 0;
  const bob = pose.walking ? Math.abs(Math.cos(time * 11)) * 1.5 : Math.sin(time * 2.4) * .5;
  const blink = !pose.still && (time * .7) % 4 > 3.88;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * (pose.facing ?? 1), s);
  oval(ctx, 0, .6, 11.5, 3.9, '#2d40302e');
  ctx.translate(0, -bob);
  if (look.pack) {
    roundBox(ctx, -13.5, -29, 9, 14, 3.5, '#a06e40', INK, LINE);
    stroke(ctx, [[-13, -22], [-5, -22]], '#7b5131', 1.2);
    oval(ctx, -13.2, -15.5, 3.4, 2.8, '#e6d3a3', INK, LINE);
  }
  hairBack(ctx, look);
  // Legs swing in opposite directions while walking.
  for (const side of [-1, 1]) {
    const swing = side * step;
    const lift = Math.max(0, swing) * 1.8;
    const lx = side * 3.7 + swing * 2.4;
    roundBox(ctx, lx - 2.7, -15, 5.4, 13.5 - lift, 2.2, look.pants, INK, LINE);
    oval(ctx, lx + .8, -1.7 - lift, 3.8, 2.3, look.shoes, INK, LINE);
  }
  roundBox(ctx, -8.8, -29, 17.6, 17, [6.5, 6.5, 3, 3], look.shirt, INK, LINE);
  if (look.apron) roundBox(ctx, -6, -22, 12, 10, 2.5, look.apron, shade(look.apron, -.25), .8);
  if (look.vest) {
    poly(ctx, [[-8.4, -27.5], [-2.2, -27.5], [-1.2, -12.4], [-8.4, -12.4]], look.vest, INK, LINE * .8);
    poly(ctx, [[8.4, -27.5], [2.2, -27.5], [1.2, -12.4], [8.4, -12.4]], look.vest, INK, LINE * .8);
    poly(ctx, starPoints(-5, -20.5, 2, .9), '#f7d36b');
    stroke(ctx, [[-8.4, -13.6], [8.4, -13.6]], '#7a4c2e', 2);
    roundBox(ctx, -1.8, -15, 3.6, 2.8, .6, '#f2cf6a');
  }
  for (const side of [-1, 1]) {
    const swing = -side * step;
    const shoulder = [side * 8, -26];
    const hand = [side * 11.4 + swing * 3.2, -15.5 - Math.abs(swing)];
    stroke(ctx, [shoulder, hand], INK, 6);
    stroke(ctx, [shoulder, hand], look.shirt, 3.8);
    oval(ctx, hand[0], hand[1] + 1, 2.5, 2.5, look.skin, INK, LINE * .8);
  }
  if (look.scarf) {
    const flutter = Math.sin(time * 6) * 1.4;
    poly(ctx, [[-4, -28], [-12, -21 + flutter], [-13.4, -17.5 + flutter], [-7.5, -20], [-1, -25]], look.scarf, INK, LINE);
    roundBox(ctx, -8.6, -31, 17.2, 5, 2.4, look.scarf, INK, LINE);
  }
  oval(ctx, -12.6, -39, 2, 2.6, look.skin, INK, LINE * .8);
  oval(ctx, 12.6, -39, 2, 2.6, look.skin, INK, LINE * .8);
  oval(ctx, 0, -40.5, 13, 12, look.skin, INK, LINE);
  hairFront(ctx, look);
  if (look.goggles) {
    stroke(ctx, [[-13.4, -45.4], [-6, -48.6], [6, -48.6], [13.4, -45.4]], '#5c3f2c', 2.4);
    for (const gx of [-5.2, 5.2]) {
      oval(ctx, gx, -48.6, 3.8, 3.4, '#e6b84d', INK, LINE);
      oval(ctx, gx, -48.6, 2.5, 2.2, '#f9c37b');
      oval(ctx, gx - .9, -49.5, .9, .7, '#fff6dc');
    }
  }
  face(ctx, look, blink);
  ctx.restore();
}

function petEyes(ctx, cx, cy, gap = 5) {
  for (const ex of [cx - gap / 2, cx + gap / 2]) {
    oval(ctx, ex, cy, 1.35, 1.75, '#2d2433');
    oval(ctx, ex + .45, cy - .6, .55, .55, '#ffffff');
  }
}

const PET_SHAPES = {
  dog(ctx, color, time) {
    const ear = shade(color, -.28);
    const wag = Math.sin(time * 9) * 3;
    stroke(ctx, [[-8, -9], [-12.5, -14 + wag]], INK, 4.6);
    stroke(ctx, [[-8, -9], [-12.5, -14 + wag]], color, 2.8);
    oval(ctx, 0, -7, 9.6, 6.6, color, INK, LINE);
    oval(ctx, 1, -5.5, 5.5, 3.5, shade(color, .4));
    oval(ctx, 4.8, -15, 7.6, 7, color, INK, LINE);
    ctx.save();
    ctx.translate(-1.4, -15.4);
    ctx.rotate(.35);
    oval(ctx, 0, 0, 2.8, 5.4, ear, INK, LINE);
    ctx.restore();
    ctx.save();
    ctx.translate(10.8, -15.6);
    ctx.rotate(-.35);
    oval(ctx, 0, 0, 2.8, 5.4, ear, INK, LINE);
    ctx.restore();
    oval(ctx, 5.6, -12.3, 3.8, 2.7, shade(color, .55));
    oval(ctx, 5.6, -13.3, 1.4, 1, '#3a2c33');
    petEyes(ctx, 4.8, -16.4);
    stroke(ctx, [[-.5, -9.4], [9.6, -9.4]], '#e05a5a', 1.6);
    oval(ctx, 5.2, -8.3, 1.2, 1.2, '#f5cf62');
  },
  cat(ctx, color, time) {
    const sway = Math.sin(time * 3) * 2;
    ctx.beginPath();
    ctx.moveTo(-8, -8);
    ctx.bezierCurveTo(-16, -10, -12 + sway, -22, -9 + sway, -21);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    oval(ctx, 0, -7, 9, 6.3, color, INK, LINE);
    poly(ctx, [[-1.6, -18], [-.6, -26], [4, -20.6]], color, INK, LINE);
    poly(ctx, [[6, -20.6], [10.6, -26], [11.2, -17.6]], color, INK, LINE);
    poly(ctx, [[-.4, -19.6], [-.1, -23.6], [2.4, -20.6]], '#f4a8bd');
    poly(ctx, [[7.6, -20.6], [10, -23.6], [9.9, -19.4]], '#f4a8bd');
    oval(ctx, 4.8, -14.6, 7.4, 6.6, color, INK, LINE);
    for (const sx of [-3, 0, 3]) stroke(ctx, [[sx - 1, -12], [sx + 1, -6]], shade(color, -.22), 1.2);
    poly(ctx, starPoints(4.8, -19.2, 1.8, .8), '#fff3b0');
    petEyes(ctx, 4.8, -14.8, 5.4);
    oval(ctx, 4.8, -12.1, .9, .65, '#e58a9e');
    for (const side of [-1, 1]) stroke(ctx, [[4.8 + side * 3, -11.8], [4.8 + side * 7.5, -12.6]], '#ffffffaa', .6);
  },
  rabbit(ctx, color, time) {
    const twitch = Math.sin(time * 4) * .12;
    oval(ctx, -8.6, -8, 3.6, 3.4, '#ffffff', INK, LINE);
    oval(ctx, 0, -7, 8.8, 6.6, color, INK, LINE);
    for (const [ex, angle] of [[2, -.18 + twitch], [7.6, .18 - twitch]]) {
      ctx.save();
      ctx.translate(ex, -22);
      ctx.rotate(angle);
      oval(ctx, 0, 0, 2.7, 7.6, color, INK, LINE);
      oval(ctx, 0, .6, 1.3, 5.6, '#f6b6c8');
      ctx.restore();
    }
    oval(ctx, 4.8, -14.4, 7.2, 6.6, color, INK, LINE);
    // A small crescent marks the moon rabbit.
    oval(ctx, 4.8, -18.6, 1.8, 1.8, '#f5d36a');
    oval(ctx, 5.6, -19.1, 1.5, 1.5, color);
    petEyes(ctx, 4.8, -14.6, 5.2);
    oval(ctx, 4.8, -11.8, .9, .7, '#e58a9e');
  },
  dragon(ctx, color, time) {
    const flap = Math.sin(time * 7) * 2.5;
    const wing = shade(color, -.18);
    poly(ctx, [[-2, -12], [-12, -23 - flap], [-9, -17 - flap * .5], [-15, -16 - flap * .3], [-4, -8]], wing, INK, LINE);
    poly(ctx, [[-8, -7], [-16, -5], [-19, -9], [-15.5, -4], [-8, -3.5]], color, INK, LINE);
    poly(ctx, [[-18, -9], [-21.5, -11], [-19.5, -6.4]], '#f4d46a', INK, LINE * .8);
    oval(ctx, 0, -7, 9.4, 6.8, color, INK, LINE);
    oval(ctx, 1.6, -5.6, 5.4, 4, '#f6e6b0');
    for (const sx of [-4, -1, 2]) poly(ctx, [[sx - 1.6, -13.2], [sx, -15.8], [sx + 1.6, -13.2]], '#f4b6c4', INK, .7);
    poly(ctx, [[1, -19.6], [-.4, -25], [3.4, -20.6]], '#f6e6b0', INK, LINE * .8);
    poly(ctx, [[7, -20.6], [10, -25], [9.4, -19]], '#f6e6b0', INK, LINE * .8);
    oval(ctx, 5, -15, 7.8, 7, color, INK, LINE);
    oval(ctx, 7.2, -12.4, 3.8, 2.6, shade(color, .3));
    oval(ctx, 6.4, -13, .55, .45, '#3a2c33');
    oval(ctx, 8.4, -13, .55, .45, '#3a2c33');
    petEyes(ctx, 4.6, -16.4, 5.4);
  },
  starbird(ctx, color, time) {
    const flap = Math.sin(time * 9) * .35;
    poly(ctx, [[-7, -9], [-13, -13], [-12, -8], [-14, -6], [-7, -5.5]], shade(color, -.15), INK, LINE);
    oval(ctx, 0, -10, 8.8, 8.6, color, INK, LINE);
    oval(ctx, 1.5, -7, 5.2, 4.4, shade(color, .45));
    ctx.save();
    ctx.translate(-2.4, -9.6);
    ctx.rotate(-.4 - flap);
    oval(ctx, -2.4, 0, 5.2, 3.4, shade(color, -.12), INK, LINE);
    ctx.restore();
    poly(ctx, [[7.6, -12.6], [12, -11], [7.6, -9.2]], '#f39a4a', INK, LINE * .8);
    poly(ctx, starPoints(1.6, -21, 3.6, 1.6), '#ffe48a', INK, LINE * .8);
    stroke(ctx, [[1.6, -17.6], [1.6, -18.8]], INK, .8);
    petEyes(ctx, 3.8, -13.2, 5);
    stroke(ctx, [[-2, -1.6], [-2, .4]], '#e48a3a', 1.2);
    stroke(ctx, [[2.4, -1.6], [2.4, .4]], '#e48a3a', 1.2);
  },
};

// pose: { time, walking, facing }
export function paintPet(ctx, x, y, s, species, color, pose = {}) {
  const time = pose.time ?? 0;
  const hop = pose.walking ? Math.abs(Math.sin(time * 9)) * 2.2 : Math.abs(Math.sin(time * 2)) * .4;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * (pose.facing ?? 1), s);
  oval(ctx, 0, .6, 9.5, 3.2, '#2d40302e');
  ctx.translate(0, -hop);
  if (species !== 'starbird') {
    for (const lx of [-5.6, -1.6, 3.4, 6.6]) oval(ctx, lx, -1.6, 2, 2.2, shade(color, -.1), INK, LINE * .8);
  }
  (PET_SHAPES[species] || PET_SHAPES.dog)(ctx, color, time);
  ctx.restore();
}
