// Title screen: the logo, a peek into a finished secret base, and big buttons.
import { FURNITURE } from '../data/catalog.js';
import { hasSlot } from '../sim/save.js';
import { drawItem } from '../render/furniture.js';
import { drawPerson, drawPet } from '../render/character.js';
import { drawLandscape, drawVine, drawRock, drawCrystalCluster, drawLantern, drawBush } from '../render/scenery.js';
import { gradient, rr, ell, poly, box, circ, line, text, glow, sparkle, heart, star, shade } from '../render/paint.js';
import { $, el, openPanel, button } from '../ui.js';
import { openSettings, openAlbum, openCollection } from '../panels/menu.js';
import { defaultLook } from '../sim/state.js';

// Rounded centre lines let the outline follow each bend of the lettering.
const LETTERS = [
  [-174, 1, '#ff6297', 'M-31 -15 Q0 -12 30 -21 M-6 -36 L-19 12 C12 -9 36 4 27 22 Q20 38 -12 34'],
  [-82, 2, '#ffbf24', 'M-35 -9 C13 -23 14 -9 5 23 Q2 37 -13 29 M-9 -34 Q-14 3 -33 28 M20 -24 Q33 -10 36 4'],
  [0, -5, '#ff8d34', 'M-22 -32 C-22 0 -38 61 27 17'],
  [73, 9, '#ffad41', 'M-10 -26 L8 -22 M-23 -4 L17 -9 L-23 26 Q-4 5 3 17 Q6 30 26 24'],
  [156, 1, '#ff7baa', 'M-22 -28 L18 -32 L-28 10 C21 -16 42 10 22 28 C5 43 -25 33 -13 21 Q-2 13 10 32'],
];

function logo(c, x, y, scale) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  box(c, -232, -60, 460, 134, 61, gradient(c, 0, -58, 0, 128, '#ba7340', '#6f3926', '#482236'), '#50281f', 6);
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16;
    drawRock(c, 224 * Math.cos(a), 63 * Math.sin(a), 18 + i % 4, 14, i % 2 ? '#9d5936' : '#c27d46', i);
  }
  drawCrystalCluster(c, 129, -47, 46, '#95daff');
  drawCrystalCluster(c, -218, 24, 32, '#69eada');
  line(c, -113, -46, -113, -68, '#526726', 6);
  for (const d of [-1, 1]) {
    c.save();
    c.translate(-113, -65);
    c.rotate(d * 0.6);
    ell(c, d * 16, 0, 19, 10, '#9fe449', '#493024', 3);
    line(c, d * 5, 0, d * 22, 0, '#e1fa76', 2);
    c.restore();
  }
  c.save();
  c.translate(218, 18);
  c.rotate(0.55);
  box(c, -11, -64, 22, 22, 6, '#ed8935', '#482532', 4);
  box(c, -6, -59, 12, 10, 3, '#ffebb6', null);
  box(c, -5, -42, 10, 58, 3, '#ffcc79', '#4b2420', 4);
  poly(c, [[-18, 8], [18, 8], [14, 35], [0, 47], [-14, 35]], '#b1c4e1', '#482632', 4);
  line(c, -9, 15, -6, 30, '#fff', 4);
  c.restore();
  c.save();
  c.translate(0, -53);
  c.rotate(0.12);
  ell(c, 0, 0, 37, 33, '#ffbb22', '#542819', 4);
  box(c, -43, -6, 86, 12, 6, '#ffdf45', '#542819', 4);
  circ(c, 0, -12, 14, '#92d9fc', '#563331', 5);
  circ(c, -4, -16, 5, '#fff', null);
  c.restore();
  for (const [width, ink, dy] of [[40, '#47221c', 4], [33, '#fffbed', 0], [26, '#602916', 0], [17, null, 0], [3, '#ffffff50', -4]]) {
    for (const [cx, cy, color, path] of LETTERS) {
      c.save();
      c.translate(cx, cy + dy);
      c.rotate(cx * 0.00056);
      c.strokeStyle = ink || gradient(c, 0, -40, 0, 80, '#fff197', color, shade(color, -0.12));
      c.lineWidth = width;
      c.stroke(new Path2D(path));
      c.restore();
    }
  }
  for (const side of [-1, 1]) {
    poly(c, [[side * 147, 62], [side * 206, 66], [side * 195, 83], [side * 204, 101], [side * 148, 95]], '#d8873d', '#592e25', 4);
  }
  box(c, -175, 54, 350, 43, 13, gradient(c, 0, 54, 0, 43, '#fffbde', '#ffdb8e', '#eba452'), '#5e2c21', 4);
  line(c, -162, 59, 162, 59, '#fffde5', 3);
  for (const d of [-1, 1]) star(c, d * 153, 76, 13, '#fff044', '#964317', 2);
  text(c, 'わたしだけの ひみつきち', 0, 76, { size: 22, weight: 900, color: '#58241b' });
  c.restore();
}

function room(c, index, x, y, scale) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  const [top, bottom, light] = [
    ['#c35174', '#ffe2bf', '#ffdf8e'],
    ['#181239', '#584194', '#46faff'],
    ['#241345', '#7451ba', '#fcabff'],
  ][index];
  box(c, -7, -7, 220, 158, 40, '#61332d', '#3c1d29', 4);
  box(c, -3, -3, 212, 150, 36, gradient(c, 0, 0, 0, 145, '#894328', '#ffc580', '#84401f'), null);
  rr(c, 0, 0, 206, 144, 32);
  c.clip();
  c.fillStyle = gradient(c, 0, 0, 0, 144, top, bottom);
  c.fillRect(0, 0, 206, 144);
  for (let i = 0; i < 13; i++) {
    const u = 8 + i * 16;
    if (!index) line(c, u, 0, u, 134, '#fff6eb25', 7);
    else sparkle(c, u, 8 + i * 47 % 103, 1 + i % 3, light);
    if (index === 2) drawRock(c, u, 2, 14, 8 + i * 13 % 19, '#48336d', i);
  }
  box(c, 0, 123, 206, 21, 0, gradient(c, 0, 123, 0, 21, bottom, top), null);
  for (let u = 0; u < 216; u += 18) line(c, u, 123, u * 1.2 - 20, 146, '#37193966', 1);
  glow(c, 102, 110, 108, light, 0.46, 'screen');
  function item(id, color, center, foot, size = 1) {
    const def = FURNITURE[id];
    c.save();
    c.translate(center, foot);
    c.scale(size, size);
    drawItem(c, def, color, -24 * def.w, -48 * def.h, 48 * def.w, 48 * def.h, { reduced: true });
    c.restore();
  }
  if (index === 0) {
    item('window', 'sky', 99, 84, 1.45);
    item('curtain', 'pink', 99, 109, 1.14);
    item('fairy_lights', 'yellow', 103, 49);
    item('bed_small', 'pink', 98, 132, 1.25);
    item('plush_bunny', 'white', 69, 92, 0.84);
    item('star_lamp', 'yellow', 170, 128);
    item('plant', 'mint', 26, 130);
    heart(c, 98, 51, 10, '#ff85a6', '#fff6e6', 2);
    drawVine(c, 27, 1, 9);
  } else if (index === 1) {
    item('neon', 'neon', 106, 49);
    item('pc_desk', 'black', 104, 131);
    item('monitor_wall', 'neon', 105, 87);
    item('gaming_chair', 'lavender', 140, 136);
    item('arcade', 'lavender', 30, 130);
    item('speaker', 'black', 176, 130);
    for (const d of [-1, 1]) line(c, 103 + 90 * d, 27, 103 + 41 * d, 27, '#ff8bff', 3);
  } else {
    for (const d of [-1, 1]) {
      drawCrystalCluster(c, 103 + d * 69, 119, 53, d > 0 ? '#ff95dc' : '#6edffd');
      item('glow_mush', 'mint', 103 + d * 73, 133, 0.8);
    }
    item('crystal_big', 'lavender', 103, 132, 1.24);
  }
  for (const u of [28, 178]) {
    if (!index) drawLantern(c, u, 42);
    glow(c, u, 42, 49, light, 0.48, 'screen');
  }
  c.restore();
}

function illustration(c, w, h) {
  const tall = w < h * 0.86;
  const floor = h - (h < 480 ? 78 : 92);
  const surface = floor * (tall ? 0.36 : 0.42);
  const townScale = surface / 210;
  c.save();
  c.scale(townScale, townScale);
  drawLandscape(c, { x: 0, y: 0, w: w / townScale, h: h / townScale }, 210, false, -500);
  c.restore();
  const space = floor - surface;
  const size = tall ? Math.min(w / 457, space / 405) : Math.min(w / 870, space / 174);
  const start = tall ? surface + (space - 310 * size) * 0.32 : surface + (space - 144 * size) / 2;
  if (tall) {
    for (const d of [-1, 1]) {
      const u = w / 2 + d * w * 0.38;
      drawVine(c, u, surface, 7);
      drawVine(c, u + 12 * d, surface, 5);
      drawLantern(c, u - d * 29, surface + 23);
    }
  }
  const left = tall ? w / 2 - 216 * size : w * 0.6 - 330 * size;
  for (let i = 0; i < 3; i++) {
    const second = tall && i === 2;
    const x = left + (second ? 219 : i * 227) * size;
    const y = second ? floor - 204 * size : start;
    room(c, i, x, y, size);
  }
  for (let i = 0; i < 17; i++) {
    const x = i * w / 16;
    drawRock(c, x, floor + h * 0.09, w / 21, h * 0.075, i % 2 ? '#8c5143' : '#a66241', i);
    if (i % 4 === 0) drawBush(c, x, floor + 26, 30);
  }
  const hero = tall ? Math.min(w / 155, space / 180) : Math.min(w / 321, space / 93);
  const hx = tall ? w * 0.25 : w * 0.115;
  const feet = floor - 11;
  drawCrystalCluster(c, w - hero * 11, floor + 8, hero * 18, '#96eeff');
  drawPerson(c, hx, feet, hero, defaultLook(), { reduced: true, action: 'wave' });
  for (const i of [0, 1, 2]) {
    const u = hx + hero * (24 + i * 5);
    const v = feet - hero * (56 - i * 5);
    line(c, u, v, u + hero * (3 + i), v - hero * (5 - i), '#ffe362', hero * 1.8);
  }
  drawPet(c, tall ? w * 0.54 : w * 0.219, feet, hero * 0.54, 'mole', { reduced: true, facing: -1 });
  const logoScale = Math.min(w / 535, surface / 211);
  logo(c, w / 2, surface * 0.51, logoScale);
}

export function titleScene(app) {
  let t = 0;
  let layer;
  let lastSize;

  return {
    enter() {
      const bar = $('#bar');
      const hasNormal = hasSlot(app.storage, 'normal');
      const hasCreator = hasSlot(app.storage, 'creator');
      const items = [];
      if (hasNormal) items.push(['▶', 'つづきから', 'main', () => app.startGame('normal')]);
      items.push(['🌱', 'はじめから', hasNormal ? '' : 'main', () => {
        if (!hasNormal) return app.startGame('normal', { fresh: true });
        openPanel('はじめから あそぶ？', (body) => {
          body.append(
            el('p', {}, 'いまの ひみつきちは きえちゃうよ。さきに メニューの「ファイルに ほぞん」で のこすことも できるよ。'),
            el('div', { class: 'row' },
              button('やめる', () => app.scenes.title.enter()),
              button('あたらしく はじめる', () => app.startGame('normal', { fresh: true }), 'btn pink')),
          );
        });
      }]);
      items.push(['🎨', hasCreator ? 'じゆうに つくる' : 'じゆうに つくる', 'pink', () => app.startGame('creator')]);
      items.push(['📷', 'アルバム', '', () => openAlbum(app, 'normal')]);
      items.push(['📖', 'ずかん', '', () => openCollection(app, hasNormal ? 'normal' : null)]);
      items.push(['⚙', 'せってい', '', () => openSettings(app)]);
      bar.replaceChildren(...items.map(([ico, label, cls, fn]) => el('button', { class: cls, type: 'button', onclick: fn, 'data-action': label }, el('span', { class: 'ico' }, ico), label)));
    },
    update(dt) {
      if (!app.settings.reduced) t += dt;
    },
    draw(ctx) {
      const { w, h } = app;
      const ratio = ctx.getTransform().a;
      const key = [w, h, ratio].join('/');
      if (lastSize !== key) {
        layer = document.createElement('canvas');
        layer.width = Math.ceil(w * ratio);
        layer.height = Math.ceil(h * ratio);
        const c = layer.getContext('2d');
        c.scale(ratio, ratio);
        illustration(c, w, h);
        lastSize = key;
      }
      ctx.drawImage(layer, 0, 0, w, h);
      for (const [i, x, y] of [[0, 0.2, 0.2], [1, 0.83, 0.16], [2, 0.85, 0.54]]) {
        const radius = app.settings.reduced ? 6 : 6 + Math.sin(t * 3 + i) * 3;
        sparkle(ctx, w * x, h * y, radius, '#fffbd0');
      }
    },
  };
}
