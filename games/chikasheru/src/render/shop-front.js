import { FURNITURE } from '../data/catalog.js';
import { carById } from '../data/cars.js';
import { drawCar } from './car.js';
import { drawItem } from './furniture.js';
import { drawBush, drawLantern, drawVine } from './scenery.js';
import { OUT, gradient, shade, box, circ, ell, line, poly, star, sparkle, text, glow } from './paint.js';

export function shopEmblem(c, id, x, y, scale = 1) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  const pink = '#ff7994';
  const milk = '#fff9df';
  const gold = '#ffc757';
  switch (id) {
    case 'pan':
      box(c, -13, -10, 26, 23, 5, '#e59339');
      ell(c, 0, -6, 16, 9, '#ffba50');
      box(c, -10, -7, 20, 17, 4, '#ffe39a', null);
      ell(c, 0, -6, 12, 6, '#ffe39a', null);
      line(c, -7, -7, -4, -9, milk, 2);
      break;
    case 'cafe':
      ell(c, 11, 0, 6, 6, milk);
      ell(c, 0, 10, 16, 3, milk);
      box(c, -12, -6, 24, 16, 8, milk);
      ell(c, 0, -5, 12, 4, '#844122');
      for (const dx of [-4, 3]) line(c, dx, -11, dx + 2, -15, '#c7824c', 2);
      break;
    case 'hana':
      for (let i = 0; i < 5; i++) circ(c, Math.sin(i * 1.257) * 9, -Math.cos(i * 1.257) * 9, 7, pink, '#a23a5c', 1.5);
      circ(c, 0, 0, 5, gold);
      break;
    case 'konbini':
      box(c, -12, -9, 24, 22, 2, '#6fd8ac');
      box(c, -8, 1, 9, 11, 1, milk);
      for (let i = 0; i < 5; i++) box(c, -15 + i * 6, -11, 6, 10, 2, i % 2 ? milk : '#f86854', OUT, 1);
      break;
    case 'ice':
      poly(c, [[-9, 0], [9, 0], [0, 16]], gold);
      circ(c, 0, -5, 10, pink);
      circ(c, -4, -9, 3, milk, null);
      break;
    case 'pet':
      ell(c, 0, 6, 10, 8, pink);
      for (const dx of [-13, -5, 5, 13]) ell(c, dx, Math.abs(dx) - 14, 3.8, 5, pink, OUT, 1.4);
      break;
    case 'fuku':
      poly(c, [[-6, -14], [0, -9], [6, -14], [10, -8], [5, -2], [14, 12], [-14, 12], [-5, -2], [-10, -8]], '#9394fb');
      line(c, -5, -2, 5, -2, gold, 3);
      break;
    case 'kagu':
      box(c, -12, -11, 24, 20, 6, '#ee7892');
      box(c, -14, 1, 28, 10, 4, '#ffa7ad');
      for (const dx of [-17, 10]) box(c, dx, -4, 7, 15, 3, pink);
      break;
    case 'zakka':
      for (const d of [-1, 1]) {
        poly(c, [[0, 0], [d * 15, -11], [d * 15, 9]], pink);
        line(c, d * 5, 0, d * 10, -3, '#b73659', 2);
      }
      circ(c, 0, 0, 5, '#ffb5d1');
      break;
    case 'game':
      box(c, -17, -9, 34, 20, 9, '#7157ba');
      line(c, -8, -4, -8, 5, milk, 3);
      line(c, -12, 0, -4, 0, milk, 3);
      circ(c, 6, 2, 2.5, gold, null);
      circ(c, 11, -2, 2.5, pink, null);
      break;
    case 'techno':
      box(c, -13, -12, 26, 20, 3, '#66dfff');
      box(c, -17, 8, 34, 5, 2, '#8494c3');
      sparkle(c, -5, -5, 5);
      break;
    case 'dougu':
      line(c, -12, 13, 8, -10, OUT, 7);
      line(c, -12, 13, 8, -10, '#da974d', 3);
      poly(c, [[-8, -14], [5, -12], [14, -4], [15, 9], [6, -3]], '#a5c5dd');
      break;
    case 'himitsu':
      circ(c, 0, -3, 13, '#ab79ef');
      sparkle(c, -4, -6, 7);
      box(c, -11, 8, 22, 6, 2, gold);
      break;
    case 'toy':
      line(c, 0, 0, 0, -14);
      circ(c, 0, -13, 3, pink);
      box(c, -14, -8, 28, 20, 6, '#b8e6ff');
      for (const dx of [-6, 6]) circ(c, dx, 1, 3, '#455175', null);
      break;
    case 'kuruma':
      box(c, -9, -11, 18, 14, 5, '#97dfff');
      box(c, -16, -2, 32, 12, 4, '#ef5050');
      for (const dx of [-9, 9]) circ(c, dx, 9, 4, '#535063');
      break;
  }
  c.restore();
}

function facade(c, shop, night, locked) {
  const wall = locked ? '#9584b1' : shade(shop.wall, night ? -0.4 : 0);
  const roof = shade(shop.awning[0], night ? -0.45 : -0.19);
  box(c, 14, -248, 272, 247, 6, wall);
  const wood = ['pan', 'kagu', 'dougu', 'pet'].includes(shop.id);
  const stone = ['himitsu', 'techno', 'game', 'ice'].includes(shop.id);
  const h = stone ? 22 : 13;
  if (wood) {
    for (let x = 16; x < 280; x += 19) {
      line(c, x, -235, x, -5, '#80412f47', 2);
      line(c, x + 2, -235, x + 2, -5, '#fff2bd70', 2);
      ell(c, x + 9, -226 + x % 41, 2, 6, '#954c343d', null);
    }
  } else {
    c.save();
    c.beginPath();
    c.rect(15, -240, 270, 239);
    c.clip();
    for (let row = 0; row < 240 / h; row++) {
      for (let x = 15 - (row % 2) * h; x < 285; x += 2 * h) {
        box(c, x, -240 + row * h, h * 2 - 1, h - 1, stone ? 4 : 2, (row + x) % 3 ? '#8a3a2824' : '#fff5c42b', '#ffffff44', 1);
      }
    }
    c.restore();
  }
  for (const x of [16, 271]) box(c, x, -240, 13, 239, 2, shade(wall, -0.22), OUT, 1);
  const top = wood ? -284 : -274;
  poly(c, [[6, -238], [28, top], [272, top], [294, -238]], roof);
  for (let row = 0; row < 3; row++) {
    const w = 19 + row * 1.25;
    const y = top + row * (-238 - top) / 3;
    for (let i = -6; i <= 6; i++) {
      box(c, 150 + (i - 0.5) * w, y, w, (-238 - top) / 3 + 5, 5, shade(roof, (i + row) % 3 * 0.04), shade(roof, -0.24), 1);
    }
  }
  box(c, 6, -238, 288, 9, 4, '#85462e');
  box(c, 13, -229, 274, 14, 0, gradient(c, 0, -229, 0, 14, '#54182d70', '#54182d00'), null);
  for (const x of [51, 249]) {
    box(c, x - 18, -221, 36, 49, 15, '#754637');
    box(c, x - 14, -217, 28, 40, 13, night ? '#ffcd65' : '#95daf8', '#fff4d9', 2);
    line(c, x, -216, x, -178, '#fff8e8', 3);
    line(c, x - 14, -201, x + 14, -201, '#fff8e8', 3);
    box(c, x - 23, -184, 46, 11, 3, '#b46640');
    for (let i = -2; i <= 2; i++) {
      circ(c, x + i * 8, -186, 6, '#69a433', null);
      circ(c, x + i * 8, -187 + i % 2 * 3, 3.6, i % 2 ? '#ffe657' : '#ff7994', null);
    }
  }
}

function sign(c, shop, night) {
  const rim = shade(shop.awning[0], -0.33);
  if (night) glow(c, 150, -173, 110, '#ffb735', 0.58);
  box(c, 43, -192, 214, 57, 22, '#753d2d');
  box(c, 45, -195, 210, 54, 22, rim, '#763f2d', 2.5);
  const enamel = night ? '#ffe9ab' : '#fff5da';
  box(c, 50, -190, 200, 44, 18, enamel, null);
  box(c, 50, -190, 200, 44, 18, null, '#ffcf75', 2);
  ell(c, 150, -192, 37, 15, rim, '#773d26', 2);
  ell(c, 150, -191, 33, 12, '#fff4d8', null);
  box(c, 111, -185, 78, 12, 0, enamel, null);
  star(c, 150, -195, 7, '#ffbd38', '#b06424', 1);
  for (const x of [60, 240]) circ(c, x, -168, 3, '#ffbf49', rim, 1);
  const size = Math.min(24, 124 / shop.name.length);
  const left = 150 - (shop.name.length * size + 40) / 2;
  shopEmblem(c, shop.id, left + 17, -168);
  text(c, shop.name, left + 40, -166, { align: 'left', size, color: '#633119' });
}

function awning(c, colors) {
  box(c, 13, -120, 274, 47, 2, gradient(c, 0, -116, 0, 43, '#471933bc', '#47193300'), null);
  for (let i = 0; i < 11; i++) {
    const col = colors[i % 2];
    const x = 7 + 26 * i;
    const top = 18 + i * 24;
    box(c, x, -118, 26, 21, 10, shade(col, -0.12), shade(col, -0.32), 1);
    poly(c, [[top, -141], [top + 24, -141], [x + 26, -114], [x, -114]],
      gradient(c, 0, -141, 0, 27, shade(col, -0.15), shade(col, 0.26), col), shade(col, -0.1), 0.8);
    line(c, x + 3, -114, x + 23, -114, '#fff9d99c', 1.6);
    line(c, x + 4, -111, x + 5, -105, '#ffffff6a', 1.5);
  }
}

function merchandise(c, id) {
  const goods = Object.values(FURNITURE).filter(f => f.shop === id && f.layer === 'main').slice(0, 2);
  for (let row = 0; row < 2; row++) {
    const y = -18 - row * 40;
    box(c, 33, y, 141, 7, 2, '#b56a34', '#65372f', 1);
    line(c, 34, y, 172, y, '#ffdf8a', 2);
    if (!row && id === 'kuruma') {
      drawCar(c, 104, y, carById('mini'), { scale: 0.5, reduced: true });
    } else if (!row && goods.length) {
      goods.forEach((def, i) => {
        c.save();
        const sc = Math.min(37 / (def.h * 48), 60 / (def.w * 48));
        c.translate(104 + (i - (goods.length - 1) / 2) * 66 - def.w * 24 * sc, y - def.h * 48 * sc);
        c.scale(sc, sc);
        drawItem(c, def, def.colors[0], 0, 0, def.w * 48, def.h * 48, { t: 0, reduced: true });
        c.restore();
      });
    } else {
      for (let i = 0; i < 4; i++) {
        const x = 54 + i * 33;
        if (id === 'pan' && !row) {
          ell(c, x, y - 9, 15, 9, '#efa33d', '#88432c', 1);
          for (const d of [-6, 0, 6]) line(c, x + d, y - 16, x + d + 3, y - 10, '#ffe6a5', 2);
        } else if (id === 'hana') {
          drawBush(c, x, y - 11, 11);
          shopEmblem(c, id, x, y - 18, 0.59);
          box(c, x - 8, y - 9, 16, 9, 3, '#ffd082', OUT, 1);
        } else {
          shopEmblem(c, id, x, y - 12, 0.65 + 0.12 * (i % 2));
        }
      }
    }
  }
}

function storefront(c, shop, night, locked) {
  box(c, 26, -111, 155, 110, 6, '#81452b');
  box(c, 33, -102, 141, 90, 3, gradient(c, 0, -97, 0, 86, '#763129', '#ec9443', '#ffda79'));
  merchandise(c, shop.id);
  for (const x of [68, 137]) {
    glow(c, x, -87, 42, '#ffcd46', 0.73, 'screen');
    line(c, x, -107, x, -93);
    ell(c, x, -88, 5, 6, '#fffea6', null);
    poly(c, [[x - 8, -89], [x - 4, -96], [x + 4, -96], [x + 8, -89]], '#ffd654', OUT, 1);
  }
  for (const x of [42, 119]) {
    poly(c, [[x, -24], [x + 30, -98], [x + 47, -98], [x + 16, -24]], '#ffffff32', null);
  }
  line(c, 103, -101, 103, -10, '#8a4829', 5);
  box(c, 20, -13, 166, 12, 3, '#d78646');
  box(c, 192, -109, 81, 107, 10, '#663a30');
  box(c, 198, -100, 69, 91, 7, gradient(c, 198, 0, 69, 0, '#88432e', '#ce8144', '#985431'));
  for (let x = 205; x < 267; x += 12) line(c, x, -52, x, -12, '#71392a99', 1.6);
  box(c, 205, -93, 55, 41, 6, night ? '#ffca5c' : '#ffde99');
  line(c, 232, -93, 232, -52, '#83442e', 3);
  line(c, 205, -73, 260, -73, '#83442e', 3);
  circ(c, 259, -43, 4, '#ffda53');
  box(c, 187, -10, 91, 9, 3, '#d39c76');
  line(c, 190, -9, 275, -9, '#fff3cf', 2);
  if (locked) {
    box(c, 197, -93, 70, 80, 5, '#493969');
    circ(c, 232, -70, 11, null, '#ffe39c', 5);
    box(c, 217, -69, 30, 22, 4, '#ffc659');
    text(c, '？？？', 232, -32, { color: '#fff' });
  }
}

export function drawFront(c, shop, night, locked) {
  facade(c, shop, night, locked);
  storefront(c, shop, night, locked);
  awning(c, shop.awning);
  sign(c, shop, night);
  drawLantern(c, 186, -79);
  if (shop.id === 'hana') {
    for (const x of [46, 80, 118, 149]) {
      drawBush(c, x, -16, 15);
      for (const dx of [-8, 0, 8]) shopEmblem(c, 'hana', x + dx, dx ? -26 : -34, 0.48);
      box(c, x - 13, -15, 26, 14, 3, '#d69457');
    }
  }
  if (['hana', 'cafe', 'pet'].includes(shop.id)) drawVine(c, 21, -230, 8);
  box(c, 5, -24, 33, 23, 5, '#c66d43');
  drawBush(c, 21, -33, 17);
  for (const x of [11, 21, 31]) shopEmblem(c, 'hana', x, x === 21 ? -51 : -42, 0.39);
  if (['cafe', 'ice', 'pan'].includes(shop.id)) {
    line(c, 177, -42, 186, 0, OUT, 5);
    box(c, 150, -47, 34, 43, 3, '#38443f', '#ba753c', 4);
    shopEmblem(c, shop.id, 167, -32, 0.57);
    for (const y of [-19, -14]) line(c, 157, y, 176, y, '#fff4d9', 1.5);
  }
  if (night && !locked) {
    glow(c, 99, -50, 87, '#ffbc49', 0.4, 'screen');
    glow(c, 233, -70, 59, '#ffdc56', 0.38, 'screen');
  }
}
