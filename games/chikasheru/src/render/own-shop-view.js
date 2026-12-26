// Empty lots, the child's own shops, their staff and customers in the town.
import { drawArt, artId } from './art.js';
import { drawPerson } from './character.js';
import { drawBush } from './scenery.js';
import { box, circ, ell, glow, line, poly, text, OUT } from './paint.js';

export const GOODS_BASE = 48; // height and width of a product at size 1, in town units

// Anything that changes how the street looks must change this key, because the street is painted once and reused.
export function ownShopsKey(shops) {
  return shops.map((shop) => [
    shop.lot, shop.name, shop.w, shop.h, artId(shop.art, 'shop'), shop.staff.length > 0,
    ...shop.goods.map((goods) => `${artId(goods.art, 'goods')}*${goods.size}`),
  ].join(',')).join(';');
}

function emptyLot(c) {
  ell(c, 210, 3, 180, 11, '#8a5a3844', null);
  for (const x of [28, 62, 96, 324, 358, 392]) {
    poly(c, [[x - 9, 0], [x - 9, -34], [x, -43], [x + 9, -34], [x + 9, 0]], '#fff4dc', OUT, 2);
  }
  for (const [a, b] of [[14, 110], [310, 406]]) box(c, a, -26, b - a, 8, 3, '#ffe3b0', OUT, 1.6);
  drawBush(c, 140, -4, 16);
  drawBush(c, 286, -4, 18);
  for (const x of [178, 242]) box(c, x - 5, -62, 10, 62, 3, '#b9774a');
  box(c, 122, -146, 176, 88, 14, '#fff8ec', OUT, 3);
  text(c, 'あきち', 210, -119, { size: 26 });
  text(c, 'おみせを ひらけるよ！', 210, -84, { size: 14, color: '#c2457e' });
}

// Goods stand on a low bench. Wide ones squeeze together instead of leaving the lot.
function goodsOnBench(c, goods) {
  if (!goods.length) return;
  const widths = goods.map((item) => GOODS_BASE * item.size);
  const total = widths.reduce((sum, w) => sum + w, 0);
  const room = 396;
  const gap = goods.length > 1 ? Math.min(16, (room - total) / (goods.length - 1)) : 0;
  const span = total + gap * (goods.length - 1);
  let x = 210 - span / 2;
  const left = Math.max(6, x - 10);
  const right = Math.min(414, x + span + 10);
  box(c, left, -13, right - left, 9, 3, '#d99a5e', OUT, 2);
  for (const leg of [left + 12, right - 12]) line(c, leg, -4, leg, 3, OUT, 5);
  goods.forEach((item, i) => {
    drawArt(c, item.art, 'goods', x, -13 - widths[i], widths[i], widths[i]);
    x += widths[i] + gap;
  });
}

function nameBoard(c, name, y) {
  const size = 20;
  c.font = `800 ${size}px "Hiragino Maru Gothic ProN", "Yu Gothic UI", "Meiryo", system-ui, sans-serif`;
  const w = Math.max(90, c.measureText(name).width + 34);
  box(c, 210 - w / 2, y - 34, w, 32, 14, '#fffaf0', OUT, 3);
  box(c, 210 - w / 2 + 5, y - 29, w - 10, 22, 10, null, '#ff9dbd', 2);
  text(c, name, 210, y - 17, { size });
}

export function drawLot(ctx, place, shop, night) {
  ctx.save();
  ctx.translate(place.x, 0);
  if (!shop) {
    emptyLot(ctx);
  } else {
    ell(ctx, 210, 1, shop.w * 0.52, 9, '#5a3a2855', null);
    if (night) glow(ctx, 210, -shop.h * 0.45, shop.w * 0.8, '#ffcf70', 0.5);
    drawArt(ctx, shop.art, 'shop', 210 - shop.w / 2, -shop.h, shop.w, shop.h, { stretch: true });
    nameBoard(ctx, shop.name, -shop.h - 4);
    goodsOnBench(ctx, shop.goods);
    if (!shop.staff.length) {
      box(ctx, 318, -58, 92, 30, 8, '#fff8ec', OUT, 2.5);
      line(ctx, 364, -28, 364, 0, OUT, 4);
      text(ctx, 'じゅんびちゅう', 364, -43, { size: 11.5 });
    }
  }
  ctx.restore();
}

function helloBubble(ctx, x, label) {
  box(ctx, x - 58, -142, 116, 30, 13, '#ffffff', OUT, 2.5);
  poly(ctx, [[x - 7, -113], [x + 7, -113], [x, -102]], '#ffffff', null);
  text(ctx, label, x, -127, { size: 13, color: '#c2457e' });
}

// People who belong to a shop: its staff on the right, and on the left someone hoping to work there.
export function drawShopPeople(ctx, place, shop, { t, reduced }) {
  shop.staff.forEach((person, i) => {
    const x = place.x + 352 + i * 42;
    const wave = !reduced && Math.sin(t * 0.8 + i * 2 + place.x) > 0.8;
    drawPerson(ctx, x, 0, 0.95, person.look, {
      t: t + i, facing: -1, action: wave ? 'cheer' : 'idle', blink: (t + i) % 3.4 < 0.12, reduced,
    });
  });
  if (!shop.applicant) return;
  const x = place.x + 74;
  drawPerson(ctx, x, 0, 0.95, shop.applicant.look, { t, facing: 1, action: 'idle', blink: t % 3.1 < 0.12, reduced });
  const bob = reduced ? 0 : Math.sin(t * 3) * 3;
  ctx.save();
  ctx.translate(0, bob);
  helloBubble(ctx, x, 'はたらきたい！');
  ctx.restore();
}

export const VISIT_TIME = 5.2;

// One automatic sale: a customer walks up, pays, and walks off with the product held high.
export function drawVisit(ctx, place, visit, { t, reduced }) {
  const k = visit.age;
  const centre = place.x + 210;
  const away = 210 * visit.side;
  let x = centre;
  if (k < 1.4) x = centre + away * (1 - k / 1.4);
  if (k > 3.2) x = centre + away * ((k - 3.2) / 2);
  const walking = k < 1.4 || k > 3.2;
  const bought = k > 1.9;
  ctx.save();
  ctx.globalAlpha = Math.min(1, k * 3, (VISIT_TIME - k) * 3);
  drawPerson(ctx, x, 0, 0.95, visit.look, {
    t, facing: k < 1.4 ? -visit.side : visit.side, action: walking ? 'walk' : bought ? 'cheer' : 'idle', phase: k * 9, reduced,
  });
  if (bought) {
    const w = GOODS_BASE * visit.goods.size;
    drawArt(ctx, visit.goods.art, 'goods', x - w / 2, -90 - w, w, w);
  }
  ctx.restore();
  if (k < 1.9 || k > 3.9) return;
  const rise = reduced ? 0 : (k - 1.9) * 14;
  const y = -112 - GOODS_BASE * visit.goods.size - rise;
  if (visit.money) {
    circ(ctx, centre - 62, y, 12, '#ffcc3f', OUT, 2);
    text(ctx, `+${visit.money}えん`, centre - 42, y, { size: 22, align: 'left', color: '#b0641a', stroke: '#fff' });
  }
  if (visit.gift) text(ctx, 'モノも くれた！', centre, y - 28, { size: 18, color: '#d2447e', stroke: '#fff' });
}

// A person beside the thing, so sizes can be judged before going to town.
export function drawSizePreview(ctx, w, h, { look, shop, goods }) {
  const ground = h - 16;
  ctx.fillStyle = '#d8f2ff';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#a9d977';
  ctx.fillRect(0, ground - 6, w, h);
  const tall = shop ? 330 : 118;
  const wide = shop ? 520 : 240;
  const k = Math.min((ground - 6) / tall, w / wide);
  ctx.save();
  ctx.translate(w / 2, ground);
  ctx.scale(k, k);
  if (shop) {
    drawArt(ctx, shop.art, 'shop', 32 - shop.w / 2, -shop.h, shop.w, shop.h, { stretch: true });
    drawPerson(ctx, -210, 0, 1.05, look, { t: 1 });
  } else {
    const size = GOODS_BASE * goods.size;
    drawArt(ctx, goods.art, 'goods', 40 - size / 2, -size, size, size);
    drawPerson(ctx, -58, 0, 1.05, look, { t: 1 });
  }
  ctx.restore();
}
