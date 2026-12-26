// The child's own shops: choosing a lot, drawing the shop and its goods, prices, staff and moving.
import {
  GOODS_KINDS, STAFF_TRAITS, SHOP_NAMES, MAX_GOODS, MAX_STAFF, SHOP_WIDTH, SHOP_HEIGHT, GOODS_SIZE, GOODS_PRICE, LOTS,
} from '../data/own-shop.js';
import {
  openCost, freeLots, openOwnShop, moveOwnShop, editOwnShop, addGoods, editGoods, removeGoods,
  fairPrice, priceMood, hireApplicant, declineApplicant, dismissStaff,
} from '../sim/own-shop.js';
import { canAfford } from '../sim/progress.js';
import { artThumb, templateThumb } from '../render/art.js';
import { drawSizePreview } from '../render/own-shop-view.js';
import { sfx } from '../audio.js';
import { $, button, closePanel, el, icon, iconButton, iconTabs, openPanel, personThumb, refreshPanel, tile, toast, yen } from '../ui.js';
import { openArtist } from './artist.js';

const NAME_MAX = 10;
const TEMPLATES = [['house', 'いえ'], ['tent', 'テント'], ['castle', 'おしろ'], [null, 'まっしろ']];
const KIND_ICONS = { food: 'cozy', toy: 'fun', cute: 'cute', magic: 'sparkle' };
const TRAIT_TEXT = {
  smile: 'かってくれる ひとが ふえるよ',
  quick: 'おきゃくさんが はやく くるよ',
  lucky: 'モノを もらいやすいよ',
};
const MOODS = {
  good: ['happy', 'よく うれそう！'],
  ok: ['soso', 'ふつうかな'],
  high: ['worry', 'ちょっと たかいかも'],
};

const lotOf = (id) => LOTS.find((lot) => lot.id === id);
const likesText = (lot) => lot.likes.map((kind) => GOODS_KINDS[kind]).join('と ');

// ---------- opening a shop ----------

export function openLot(app, lot) {
  const s = app.state;
  const cost = openCost(s);
  openPanel(`あきち「${lot.name}」`, (body) => {
    body.append(el('p', { class: 'say' }, `${lot.text}！`));
    if (cost === null) {
      body.append(el('p', { class: 'note center' }, 'おみせは 3げんまで。いまの おみせの「ひっこし」で ここに うつせるよ。'));
      return;
    }
    if (!canAfford(s, cost)) {
      body.append(
        el('p', { class: 'center' }, `ひらくには ${yen(cost)} いるよ。あと ${yen(cost - s.money)}！`),
        el('p', { class: 'note center' }, 'まちの おみせで はたらくと おかねが もらえるよ。'),
      );
      return;
    }
    body.append(
      el('h3', { class: 'center' }, 'おみせの えを かいて、ここに ひらこう！'),
      el('p', { class: 'center' }, cost ? `かきおわったら ${yen(cost)}で ひらくよ` : 'かきおわったら ひらくよ'),
      templateTiles((art) => {
        closePanel();
        openArtist({
          title: 'おみせの え',
          kind: 'shop',
          art,
          onDone: (drawn) => openDoors(app, lot, drawn),
          onCancel: () => openLot(app, lot),
        });
      }),
    );
  }, { icon: 'home' });
}

function templateTiles(onPick) {
  return el('div', { class: 'tiles templates' }, ...TEMPLATES.map(([id, label]) => tile(null, label, () => {
    onPick({ v: 1, ops: id ? [{ t: 'base', s: id }] : [] });
  }, { pic: id ? templateThumb(id) : icon('pencil', 72), attrs: { 'data-template': id || 'blank' } })));
}

function openDoors(app, lot, art) {
  const name = SHOP_NAMES.find((n) => !app.state.ownShops.some((shop) => shop.name === n));
  const shop = openOwnShop(app.state, lot.id, { name, art, w: 280, h: 230 });
  if (!shop) {
    // Nothing should be able to take the money or the lot meanwhile; keep the drawing if it does happen.
    toast('いまは ひらけないみたい');
    return;
  }
  sfx('great');
  toast('✨ おみせが できたよ！', 'good');
  app.after();
  openOwnShopPanel(app, shop, 'look');
}

// ---------- the shop ----------

export function openOwnShopPanel(app, shop, firstTab = 'goods') {
  const s = app.state;
  let tab = firstTab;
  const again = () => refreshPanel(null, render);

  function render(body) {
    const lot = lotOf(shop.lot);
    const { sold, money, gifts } = shop.today;
    body.append(el('div', { class: 'own-top' },
      artThumb(shop.art, 'shop', 104, 88),
      el('div', {},
        el('div', { class: 'facts' }, el('span', {}, `きょう ${sold}こ うれた`), el('span', { class: 'fact' }, icon('coin', 20), yen(money)), el('span', { class: 'fact' }, icon('gift', 20), `${gifts}こ`)),
        el('p', { class: 'note' }, `${lot.name}では ${likesText(lot)}が にんき`),
        shop.goods.length ? iconButton('work', 'おみせに たつ！', stand, 'btn main', { 'data-start-stand': shop.id }) : null)));
    if (shop.applicant) body.append(applicantCard());
    body.append(iconTabs([['goods', 'buy', 'うるもの'], ['staff', 'work', 'てんいん'], ['look', 'home', 'おみせ']], tab, (id) => {
      tab = id;
      again();
    }, 'even'));
    if (tab === 'goods') renderGoods(body);
    if (tab === 'staff') renderStaff(body);
    if (tab === 'look') renderLook(body);
  }

  function stand() {
    closePanel();
    $('#toasts').replaceChildren();
    app.go('game', { kind: 'own', id: 'own', shopId: shop.id, back: s.player.where });
  }

  function applicantCard() {
    const { name, look, trait } = shop.applicant;
    return el('div', { class: 'applicant' },
      personThumb(look, 84, 92, { action: 'cheer', t: 1 }),
      el('div', {},
        el('b', {}, `${name}さん「ここで はたらきたいです！」`),
        el('p', { class: 'note' }, `とくいなこと：${STAFF_TRAITS[trait]}（${TRAIT_TEXT[trait]}）`),
        el('div', { class: 'row' },
          button('やとう！', () => {
            if (!hireApplicant(s, shop)) return;
            sfx('great');
            toast(shop.goods.length
              ? `✨ ${name}さんが てんいんに なった！`
              : `✨ ${name}さんが てんいんに なった！ うるものを かこう`, 'good');
            tab = 'staff';
            app.after();
            again();
          }, 'btn main', { 'data-action': 'hire' }),
          button('また こんどね', () => {
            declineApplicant(shop);
            toast(`${name}さん「また くるね〜！」`);
            app.after();
            again();
          }, 'btn', { 'data-action': 'decline' }))));
  }

  // ---------- goods ----------
  function renderGoods(body) {
    const grid = el('div', { class: 'grid goods' });
    for (const goods of shop.goods) {
      const [face] = MOODS[priceMood(shop, goods)];
      grid.append(el('button', { type: 'button', class: 'card', 'data-own-goods': goods.id, onclick: () => openGoods(app, shop, goods) },
        artThumb(goods.art, 'goods', 96, 84),
        el('b', {}, goods.name),
        el('span', { class: 'fact' }, icon(face, 24), yen(goods.price))));
    }
    if (shop.goods.length < MAX_GOODS) {
      grid.append(el('button', { type: 'button', class: 'card new-goods', 'data-action': 'new-goods', onclick: drawNewGoods },
        icon('pencil', 58), el('b', {}, 'うるものを かく')));
    }
    if (!shop.goods.length) body.append(el('p', { class: 'say' }, 'おみせで うるものを、じぶんで かいてみよう！'));
    body.append(grid);
  }

  function drawNewGoods() {
    closePanel();
    openArtist({
      title: 'うるものの え',
      kind: 'goods',
      onCancel: () => openOwnShopPanel(app, shop, 'goods'),
      onDone: (art) => {
        const goods = addGoods(s, shop, { name: `しんしょうひん${shop.goods.length + 1}`, art, kind: lotOf(shop.lot).likes[0], size: 1, price: 100 });
        app.after();
        openGoods(app, shop, goods);
      },
    });
  }

  // ---------- staff ----------
  function renderStaff(body) {
    if (!shop.staff.length) {
      body.append(el('p', { class: 'say' }, shop.stands
        ? 'まだ てんいんさんは いないよ。おみせを つづけていると、はたらきたい ひとが くるよ。'
        : 'まずは じぶんで おみせに たってみよう！ はたらきたい ひとが きてくれるよ。'));
      return;
    }
    const list = el('div', { class: 'list' });
    for (const person of shop.staff) {
      let asked = false;
      list.append(el('div', { class: 'item' },
        personThumb(person.look, 72, 78),
        el('div', { class: 'grow' }, el('b', {}, `${person.name}さん`), el('p', { class: 'note' }, `${STAFF_TRAITS[person.trait]}：${TRAIT_TEXT[person.trait]}`)),
        button('おわかれ', (e) => {
          if (!asked) {
            asked = true;
            e.currentTarget.textContent = 'ほんとうに？';
            return;
          }
          dismissStaff(shop, person.id);
          toast(`${person.name}さん「たのしかったよ！ またね〜！」`);
          app.after();
          again();
        }, 'btn small')));
    }
    body.append(list, el('p', { class: 'note center' }, `ゲームで あそんでいる あいだ、かってに うれていくよ。てんいんさんは ${MAX_STAFF}にんまで。`));
  }

  // ---------- name, size, picture, place ----------
  function renderLook(body) {
    const preview = sizePreview({ look: s.player.look, shop });
    const resize = (key) => (value) => {
      editOwnShop(shop, { [key]: value });
      preview.redraw();
      app.save();
    };
    body.append(
      nameRow(shop.name, 'おみせの なまえ', (name) => {
        editOwnShop(shop, { name });
        $('#panel-title').lastChild.textContent = shop.name;
        app.save();
      }, SHOP_NAMES),
      preview.canvas,
      slider('よこ', 'width', shop.w, SHOP_WIDTH, 5, resize('w')),
      slider('たて', 'height', shop.h, SHOP_HEIGHT, 5, resize('h')),
      el('div', { class: 'row center' },
        iconButton('pencil', 'えを かきなおす', redraw, 'btn', { 'data-action': 'redraw' }),
        iconButton('map', 'ひっこし', () => openMove(app, shop), 'btn', { 'data-action': 'move' })),
    );
  }

  function redraw() {
    closePanel();
    openArtist({
      title: 'おみせの え',
      kind: 'shop',
      art: shop.art,
      onCancel: () => openOwnShopPanel(app, shop, 'look'),
      onDone: (art) => {
        editOwnShop(shop, { art });
        app.after();
        openOwnShopPanel(app, shop, 'look');
      },
    });
  }

  openPanel(shop.name, render, { icon: 'home' });
}

// ---------- one product ----------

function openGoods(app, shop, goods) {
  const s = app.state;
  const back = () => openOwnShopPanel(app, shop, 'goods');
  let sure = false;

  function render(body) {
    const preview = sizePreview({ look: s.player.look, goods });
    const mood = el('div', { class: 'mood', 'aria-live': 'polite' });
    const showMood = () => {
      const [face, words] = MOODS[priceMood(shop, goods)];
      mood.replaceChildren(icon(face, 34), el('b', {}, words), el('span', { class: 'note' }, `めやす ${yen(fairPrice(goods))}`));
    };
    const price = slider('ねだん', 'price', goods.price, GOODS_PRICE, 10, (value) => {
      editGoods(goods, { price: value });
      showMood();
      app.save();
    }, yen);
    const size = slider('おおきさ', 'size', goods.size, GOODS_SIZE, 0.1, (value) => {
      // Until the child picks a price of their own, it follows the size.
      const follows = goods.price === fairPrice(goods);
      editGoods(goods, { size: Math.round(value * 10) / 10 });
      if (follows) {
        editGoods(goods, { price: fairPrice(goods) });
        price.set(goods.price);
      }
      preview.redraw();
      showMood();
      app.save();
    }, (value) => `${Number(value).toFixed(1)}ばい`);
    const kinds = el('div', { class: 'tiles small kinds' }, ...Object.entries(GOODS_KINDS).map(([id, label]) => tile(KIND_ICONS[id], label, () => {
      editGoods(goods, { kind: id });
      sfx('pick');
      app.save();
      refreshPanel(null, render);
    }, { size: 34, cls: goods.kind === id ? 'on' : '', badge: lotOf(shop.lot).likes.includes(id) ? 'star' : null, attrs: { 'data-kind': id, 'aria-pressed': String(goods.kind === id) } })));
    showMood();
    body.append(
      nameRow(goods.name, 'しょうひんの なまえ', (name) => {
        editGoods(goods, { name });
        app.save();
      }),
      preview.canvas, size, price, mood, kinds,
      el('p', { class: 'note center' }, 'ほしの しゅるいは、この ばしょで にんき！'),
      el('div', { class: 'row center' },
        iconButton('pencil', 'えを かきなおす', redraw),
        iconButton('trash', sure ? 'ほんとうに やめる？' : 'うるのを やめる', () => {
          if (!sure) {
            sure = true;
            refreshPanel(null, render);
            return;
          }
          removeGoods(shop, goods.id);
          app.after();
          back();
        }),
        iconButton('done', 'できた！', () => {
          sfx('good');
          app.after();
          back();
        }, 'btn main', { 'data-action': 'goods-done' })),
    );
  }

  function redraw() {
    closePanel();
    openArtist({
      title: 'うるものの え',
      kind: 'goods',
      art: goods.art,
      onCancel: () => openGoods(app, shop, goods),
      onDone: (art) => {
        editGoods(goods, { art });
        app.after();
        openGoods(app, shop, goods);
      },
    });
  }

  openPanel('どんな しょうひん？', render, { icon: 'buy', onClose: () => app.save() });
}

// ---------- moving ----------

function openMove(app, shop) {
  openPanel('どこへ ひっこす？', (body) => {
    body.append(el('div', { class: 'list' }, ...freeLots(app.state).map((lot) => el('div', { class: 'item' },
      el('div', { class: 'grow' }, el('b', {}, lot.name), el('p', { class: 'note' }, lot.text)),
      button('ここに する', () => {
        if (!moveOwnShop(app.state, shop, lot.id)) return;
        sfx('great');
        toast(`「${shop.name}」が ${lot.name}に ひっこしたよ！`, 'good');
        app.after();
        closePanel();
        app.scenes.town.showLot(lot.id);
      }, 'btn main small', { 'data-move': lot.id })))),
    el('p', { class: 'note center' }, 'ひっこしは ただで、なんどでも できるよ。'));
  }, { icon: 'map' });
}

// ---------- shared pieces ----------

function nameRow(value, label, onName, ideas) {
  const input = el('input', {
    type: 'text', maxlength: String(NAME_MAX), autocomplete: 'off', enterkeyhint: 'done', value, 'aria-label': label, 'data-own-name': '',
    oninput: () => onName(input.value),
  });
  return el('div', { class: 'row name-edit' }, input, ideas ? button('おまかせ', () => {
    input.value = ideas[(ideas.indexOf(input.value) + 1) % ideas.length];
    onName(input.value);
    sfx('pick');
  }, 'btn small') : null);
}

function slider(label, id, value, [min, max], step, onInput, format) {
  const words = el('output', {}, format ? format(value) : '');
  const show = () => {
    if (format) words.textContent = format(Number(input.value));
  };
  const input = el('input', {
    type: 'range', min, max, step, value, 'aria-label': label, 'data-slider': id,
    oninput: () => {
      onInput(Number(input.value));
      show();
    },
  });
  const nudge = (direction) => button(direction < 0 ? '−' : '＋', () => {
    input.value = Number(input.value) + direction * step;
    onInput(Number(input.value));
    show();
  }, 'btn small step-btn', { 'aria-label': `${label}を ${direction < 0 ? 'へらす' : 'ふやす'}` });
  const row = el('div', { class: 'slider' }, el('b', {}, label), nudge(-1), input, nudge(1), words);
  row.set = (next) => {
    input.value = next;
    show();
  };
  return row;
}

function sizePreview(things) {
  const w = 640;
  const h = 250;
  const canvas = el('canvas', { class: 'size-preview', width: w, height: h, 'aria-hidden': 'true' });
  const redraw = () => drawSizePreview(canvas.getContext('2d'), w, h, things);
  redraw();
  return { canvas, redraw };
}
