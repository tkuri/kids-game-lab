// Standing in your own shop: hand each customer the things you drew, and find out what they pay with.
import { drawArt } from '../render/art.js';
import { drawPerson } from '../render/character.js';
import { gradient, box, circ, text, OUT } from '../render/paint.js';
import { FURNITURE } from '../data/catalog.js';
import { TREASURES } from '../data/world.js';
import { nextCustomer, finishStand, priceMood } from '../sim/own-shop.js';
import { starsFromScore } from '../sim/minigames.js';
import { rngFor } from '../sim/rng.js';
import { hit, bubble, randomLook, counter, unit } from './kit.js';

const ARRIVE = 0.7;
const LEAVE = 1.1;

export function giftName(gift) {
  if (gift.kind === 'seeds') return 'はなの たね';
  return gift.kind === 'treasure' ? TREASURES[gift.id].name : FURNITURE[gift.id].name;
}

export function standGame(g) {
  const shop = g.state.ownShops.find((item) => item.id === g.params.shopId);
  const sales = [];
  let served = 0;
  let money = 0;
  let customer = null;

  function call() {
    const order = nextCustomer(g.state, shop);
    customer = { ...order, look: randomLook(rngFor(order.lookSeed)), got: 0, age: 0, gone: 0, happy: false, words: '' };
  }

  function layout() {
    const a = g.area;
    const u = unit(g);
    const n = shop.goods.length;
    const wide = g.w > g.h;
    const perRow = wide ? n : Math.min(3, n);
    const rows = Math.ceil(n / perRow);
    const gap = 8;
    const shelfH = Math.min(a.h * (wide ? 0.38 : 0.42), rows * 150);
    const cardW = Math.min(170, (g.w - 20) / perRow - gap);
    const cardH = shelfH / rows - gap;
    const top = a.y + a.h - shelfH;
    const cards = shop.goods.map((goods, i) => {
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, n - row * perRow);
      const left = (g.w - inRow * (cardW + gap) + gap) / 2;
      return { goods, x: left + (i % perRow) * (cardW + gap), y: top + row * (cardH + gap), w: cardW, h: cardH };
    });
    return { a, u, cards, counterY: top - 42 };
  }

  // The customer walks off, happy or not. Nobody is ever angry.
  function leave(words, happy) {
    customer.words = words;
    customer.happy = happy;
    customer.gone = LEAVE;
  }

  function give(goods, at) {
    if (!customer || customer.gone || customer.age < ARRIVE || !customer.buys) return;
    if (goods !== customer.goods) {
      g.pop('こっちじゃ ないよ', at.x, at.y - 30, '#8a6bbf');
      g.sfx('bad');
      return;
    }
    customer.got += 1;
    g.sfx('place');
    if (customer.got < customer.count) return;
    const { u, counterY } = layout();
    sales.push(customer);
    served += 1;
    money += customer.money;
    g.sfx('coin');
    g.burst(g.w * 0.5, counterY - 60 * u, '#ffe27a');
    g.pop(`+${customer.money}えん`, g.w * 0.62, counterY - 40 * u, '#c9791a');
    if (customer.gift) {
      g.pop(`${giftName(customer.gift)}も くれた！`, g.w * 0.5, counterY - 100 * u, '#e0457b');
      g.sfx('find');
    }
    leave('ありがとう！', true);
  }

  function drawScene(ctx, L) {
    const { a, u, counterY } = L;
    ctx.fillStyle = gradient(ctx, 0, a.y, 0, counterY - a.y, '#9fdcff', '#f2fbff');
    ctx.fillRect(0, 0, g.w, g.h);
    ctx.fillStyle = '#a9d977';
    ctx.fillRect(0, counterY - 26 * u, g.w, 60);
    const h = Math.min(counterY - a.y - 14, shop.h * 1.5 * u);
    const w = Math.min(g.w * 0.9, (shop.w * h) / shop.h);
    ctx.globalAlpha = 0.8;
    drawArt(ctx, shop.art, 'shop', (g.w - w) / 2, counterY - 14 * u - h, w, h, { stretch: true });
    ctx.globalAlpha = 1;
  }

  function drawCustomer(ctx, L) {
    if (!customer) return;
    const { u, counterY, a } = L;
    const spot = Math.max(70 * u, g.w * 0.2);
    const come = Math.min(1, customer.age / ARRIVE);
    const go = customer.gone ? 1 - customer.gone / LEAVE : 0;
    // Stay a moment to say thanks before walking out.
    const out = Math.max(0, (go - 0.5) * 2);
    const x = spot - (1 - come + out) * (spot + 80 * u);
    drawPerson(ctx, x, counterY + 34 * u, 1.9 * u, customer.look, {
      t: g.t, facing: out ? -1 : 1, action: customer.happy ? 'cheer' : come < 1 || out ? 'walk' : 'idle', phase: customer.age * 9,
      blink: g.t % 3 < 0.12, reduced: g.reduced,
    });
    if (come < 1 || out) return;
    const bw = Math.min(g.w - spot - 40 * u, 250 * u);
    const bh = 104 * u;
    const bx = spot + 34 * u;
    const by = Math.max(a.y + 6, counterY - 238 * u);
    bubble(ctx, bx, by, bw, bh);
    if (customer.words) {
      text(ctx, customer.words, bx + bw / 2, by + bh / 2, { size: Math.min(20 * u, bw / 10) });
      return;
    }
    const art = 82 * u;
    drawArt(ctx, customer.goods.art, 'goods', bx + 14 * u, by + 11 * u, art, art);
    text(ctx, `×${customer.count - customer.got}`, bx + art + 24 * u, by + bh * 0.36, { size: 30 * u, align: 'left', color: '#c2457e' });
    text(ctx, 'ください', bx + art + 24 * u, by + bh * 0.74, { size: 16 * u, align: 'left' });
  }

  function drawCard(ctx, card, i) {
    const { goods, x, y, w, h } = card;
    box(ctx, x, y, w, h, 16, '#fff8ec', OUT, 3);
    const foot = Math.min(44, h * 0.36);
    const room = Math.min(w - 16, h - foot - 10);
    // Bigger goods look bigger here too, without ever leaving their card.
    const size = room * (0.62 + 0.38 * ((goods.size - 0.4) / 2.1));
    drawArt(ctx, goods.art, 'goods', x + (w - size) / 2, y + 6 + room - size, size, size);
    text(ctx, goods.name, x + w / 2, y + h - foot * 0.7, { size: Math.min(15, (w - 12) / Math.max(4, goods.name.length)) });
    text(ctx, `${goods.price}えん`, x + w / 2, y + h - foot * 0.27, { size: Math.min(14, foot * 0.36), color: '#a5661a' });
    if (g.w > 720) {
      circ(ctx, x + 14, y + 14, 11, '#ffe27a', OUT, 2);
      text(ctx, String(i + 1), x + 14, y + 14.5, { size: 13 });
    }
  }

  return {
    title: shop.name,
    howto: 'おきゃくさんが ほしい ものを、かずの ぶんだけ タップして わたしてね。モノを くれる ことも あるよ！',
    duration: 40,
    hud: () => `${served}くみ　${money}えん`,
    start: call,
    update(dt) {
      if (!customer) return;
      customer.age += dt;
      if (customer.gone) {
        customer.gone -= dt;
        if (customer.gone <= 0) call();
        return;
      }
      if (customer.buys || customer.age < ARRIVE + 1.3) return;
      leave(priceMood(shop, customer.goods) === 'good' ? 'また こんどね' : 'ちょっと たかいなあ', false);
      g.sfx('pop');
    },
    draw(ctx) {
      const L = layout();
      drawScene(ctx, L);
      drawCustomer(ctx, L);
      counter(ctx, g.w, L.counterY, '#e0b07a');
      L.cards.forEach((card, i) => drawCard(ctx, card, i));
    },
    down(p) {
      const card = layout().cards.find((item) => hit(p, item));
      if (card) give(card.goods, p);
    },
    key(e) {
      const card = layout().cards[Number(e.key) - 1];
      if (card) give(card.goods, { x: card.x + card.w / 2, y: card.y });
    },
    result: () => ({ score: served, stars: starsFromScore(served, [2, 5, 8]), label: `${served}くみの おきゃくさんに うれたよ` }),
    reward() {
      const got = finishStand(g.state, shop, sales);
      const lines = [`🪙 うりあげ ${got.money}えん（${got.sold}こ）`];
      if (got.gifts.length) lines.push(`🎁 おきゃくさんから： ${got.gifts.map(giftName).join('、')}`);
      if (got.applicant) lines.push(`🙏 ${got.applicant.name}さんが「ここで はたらきたい！」と きてるよ`);
      return lines;
    },
    debug: { get customer() { return customer; }, layout, give, sales },
  };
}
