// Shops and conversations: work, buy, talk, and the comedic "こっそり…" event.
import { carList } from './cars.js';
import { FURNITURE, WALLS, FLOORS, LIGHTS, CONNECTORS, SECRET_DOOR, TOOLS, STAT_KEYS, shopItems } from '../data/catalog.js';
import { JOBS, SHOPS, OUTFITS, ACCESSORIES, SHOES, PETS, TREASURES } from '../data/world.js';
import {
  buyFurniture, buyStyle, buyConnector, buySecretDoor, buyTool, toolMissing, buyOutfit, buyAccessory, buyShoes, adoptPet, buySeeds,
  levelOk, shopOpen, jobLevel, hearts, addFriend, person, talk, requestFor, requestItems, completeRequest, inviteFriend, earn,
  wearOutfit, outfitColorFor,
} from '../sim/progress.js';
import { addToCollection } from '../sim/state.js';
import { sfx } from '../audio.js';
import {
  el, openPanel, refreshPanel, closePanel, toast, button, itemThumb, personThumb, headThumb, petThumb, icon, iconButton, iconTabs,
  moneyLabel, heartRow,
} from '../ui.js';
import { openShardGuide } from './shard.js';
import { artThumb } from '../render/art.js';

const STYLE_SHOP = { walls: 'kagu', floors: 'kagu', lights: 'zakka' };
// Shelves of a shop: [id, icon, label]
const SHELVES = [
  ['outfit', 'clothes', 'ふく'], ['acc', 'acc', 'アクセ'], ['shoes', 'shoes', 'くつ'], ['home', 'edit', 'かぐ'], ['style', 'paint', 'かべ・ゆか'],
  ['tool', 'dig', 'どうぐ'], ['conn', 'ladder', 'しかけ'], ['pet', 'pet', 'ペット'],
];

function keeperLook(shop) {
  const k = shop.keeper;
  return { hair: 'short', hairColor: k.hair, outfit: 'apron', apron: k.apron, outfitColor: '#fff', hat: k.hat, hatColor: k.hatColor, shoes: 'sneakers' };
}

// The two best points of a thing, as pictures.
function topStats(stats) {
  return STAT_KEYS
    .map((k, i) => [k, stats[i]])
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([k, v]) => el('span', { class: 'fact' }, icon(k, 18), v));
}

function swatch(color) {
  const bg = color === 'rainbow' ? 'conic-gradient(red,orange,yellow,lime,cyan,blue,magenta,red)' : color || '#e8d2b3';
  return el('span', { class: 'swatch-big', style: `background:${bg}` });
}

// Everything a shop sells, as uniform rows: {key, shelf, name, price, thumb, lv, owned, count, note, buy, wear}.
function goodsFor(state, shop) {
  const out = [];
  const { look } = state.player;
  const add = (shelf, key, def, more) => out.push({ shelf, key, name: def.name, price: def.price, lv: def.lv, ...more });
  for (const def of shopItems(shop.id)) {
    if (!def.price) continue;
    add('home', def.id, def, { thumb: () => itemThumb(def.id), note: topStats(def.stats), count: state.inv.furniture[def.id], buy: () => buyFurniture(state, def.id) });
  }
  for (const [kind, table] of [['walls', WALLS], ['floors', FLOORS], ['lights', LIGHTS]]) {
    const label = { walls: 'かべがみ', floors: 'ゆか', lights: 'ライト' }[kind];
    for (const [id, def] of Object.entries(table)) {
      if (!def.price || def.found) continue;
      if ((def.shop || STYLE_SHOP[kind]) !== shop.id) continue;
      add('style', `${kind}:${id}`, def, { lv: undefined, name: `${label}「${def.name}」`, owned: state.inv[kind].includes(id), thumb: () => swatch(def.color), note: def.gadget ? '✨しかけ' : topStats(def.stats), buy: () => buyStyle(state, kind, id) });
    }
  }
  if (shop.id === 'dougu') {
    for (const tool of TOOLS) {
      if (!tool.price) continue;
      const needs = state.mode === 'creator' ? [] : toolMissing(state, tool);
      add('tool', `tool:${tool.id}`, tool, {
        lv: undefined,
        owned: state.inv.tools.includes(tool.id),
        thumb: () => icon(tool.id, 60),
        note: needs.length ? needs.map(([id, n]) => (id === 'rainbow_shard' ? el('span', { class: 'fact' }, icon('shard', 20), `×${n}`) : `${TREASURES[id].name}×${n}`)) : null,
        needsShard: needs.some(([id]) => id === 'rainbow_shard'),
        buy: () => buyTool(state, tool.id),
      });
    }
    for (const [type, def] of Object.entries(CONNECTORS)) {
      add('conn', `conn:${type}`, def, { count: state.inv.connectors[type], thumb: () => icon(type, 60), buy: () => buyConnector(state, type) });
    }
    add('conn', 'secret', SECRET_DOOR, { lv: 3, count: state.inv.secretDoors, thumb: () => icon('secret', 60), buy: () => buySecretDoor(state) });
  }
  if (shop.id === 'hana') {
    add('home', 'seeds', { name: 'はなの たね ×3', price: TREASURES.flower_seed.price * 3 }, { count: state.inv.seeds, thumb: () => icon('seed', 60), buy: () => buySeeds(state, 3) });
  }
  const forSale = (table) => Object.entries(table).filter(([, def]) => def.shop === shop.id && def.price);
  for (const [id, def] of forSale(OUTFITS)) {
    add('outfit', `outfit:${id}`, def, {
      owned: state.inv.outfits.includes(id),
      worn: look.outfit === id,
      thumb: () => personThumb({ ...look, outfit: id, outfitColor: outfitColorFor(look, id) }, 92, 100),
      buy: () => buyOutfit(state, id),
      wear: () => wearOutfit(state, id),
    });
  }
  for (const [id, def] of forSale(ACCESSORIES)) {
    add('acc', `acc:${id}`, def, {
      lv: id === 'crown' ? 4 : undefined,
      owned: state.inv.accs.includes(id),
      worn: look.acc === id,
      thumb: () => headThumb({ ...look, acc: id }, 92),
      buy: () => buyAccessory(state, id),
      wear: () => { look.acc = id; },
    });
  }
  for (const [id, def] of forSale(SHOES)) {
    add('shoes', `shoes:${id}`, def, {
      owned: state.inv.shoes.includes(id),
      worn: look.shoes === id,
      thumb: () => personThumb({ ...look, shoes: id }, 92, 100),
      buy: () => buyShoes(state, id),
      wear: () => { look.shoes = id; },
    });
  }
  for (const [kind, def] of forSale(PETS)) {
    add('pet', `pet:${kind}`, def, { thumb: () => petThumb(kind, 92, 74), buy: () => adoptPet(state, kind, def.name) });
  }
  return out;
}

function startJob(app, id, back) {
  closePanel();
  app.go('game', { kind: 'job', id, back });
}

export function openJobs(app, back) {
  openPanel('おしごと', (body) => {
    const available = SHOPS.filter((shop) => shop.job && shopOpen(app.state, shop.id));
    const list = el('div', { class: 'list' });
    for (const shop of app.state.ownShops.filter((own) => own.goods.length)) {
      list.append(el('div', { class: 'item' },
        artThumb(shop.art, 'shop', 52, 44),
        el('div', { class: 'grow' }, `じぶんの おみせ「${shop.name}」`),
        iconButton('work', 'おみせに たつ', () => {
          closePanel();
          app.go('game', { kind: 'own', id: 'own', shopId: shop.id, back });
        }, 'btn main')));
    }
    for (const shop of available) {
      const job = JOBS[shop.job];
      list.append(el('div', { class: 'item' },
        el('div', { class: 'grow' }, el('div', {}, job.name)),
        iconButton('coin', `${job.base}えん〜`, () => startJob(app, shop.job, back), 'btn main', { 'data-start-job': shop.job })));
    }
    body.append(list);
  });
}

export function openShop(app, shop, ride) {
  const s = app.state;
  const tabs = [];
  if (shop.adventure) tabs.push(['adventure', 'chest', 'たから']);
  if (JOBS[shop.job]) tabs.push(['work', 'work', 'はたらく']);
  if (!shop.adventure) tabs.push(['buy', 'buy', 'かう']);
  tabs.push(['talk', 'talk', 'はなす']);
  if (!shop.adventure) tabs.push(['sneak', 'sneak', 'こっそり']);
  // The town's くるまや button is for getting a car, so that shop opens at its cars.
  let tab = shop.id === 'kuruma' ? 'buy' : tabs[0][0];
  let talked = null;
  let shelf = null;

  const render = (body) => {
    body.append(
      el('div', { class: 'keeper' },
        personThumb(keeperLook(shop), 96, 96, { action: 'idle' }),
        el('div', {},
          el('div', { class: 'name-row' }, shop.keeper.name, heartRow(hearts(s, shop.id))),
          el('div', { class: 'say' }, shop.keeper.say))),
      iconTabs(tabs, tab, (id) => {
        tab = id;
        refreshPanel(null, render);
      }, 'even'),
    );
    if (tab === 'work') renderWork(body);
    if (tab === 'buy') {
      if (shop.id === 'kuruma') body.append(carList(app, ride));
      else renderBuy(body);
    }
    if (tab === 'talk') renderTalk(body);
    if (tab === 'sneak') renderSneak(body);
    if (tab === 'adventure') renderAdventure(body);
  };

  function renderWork(body) {
    const job = JOBS[shop.job];
    const rec = s.jobs[shop.job];
    body.append(el('div', { class: 'job' },
      icon(`shop:${shop.id}`, 84),
      el('b', {}, job.name),
      el('span', { class: 'facts' },
        el('span', { class: 'fact' }, icon('medal', 22), `レベル ${jobLevel(s, shop.job)}`),
        rec ? null : el('span', { class: 'fact' }, icon('gift', 22), 'はじめて ＋500えん')),
      iconButton('coin', `はたらく！ ${job.base}えん〜`, () => startJob(app, shop.job, 'town'), 'btn main big', { 'data-start-job': shop.job })));
  }

  function renderBuy(body) {
    const goods = goodsFor(s, shop);
    const free = s.mode === 'creator';
    const count = (id) => goods.filter((g) => g.shelf === id).length;
    const shelves = SHELVES.filter(([id]) => count(id));
    // Open at what the shop is known for: tools, or else its fullest shelf.
    shelf ??= count('tool') ? 'tool' : shelves.slice().sort((a, b) => count(b[0]) - count(a[0]))[0]?.[0];
    if (!free) body.append(el('div', { class: 'row wallet' }, moneyLabel(s.money)));
    if (shelves.length > 1) {
      body.append(iconTabs(shelves, shelf, (id) => {
        shelf = id;
        refreshPanel(null, render);
      }, 'even'));
    }
    const grid = el('div', { class: 'grid goods' });
    for (const g of goods.filter((row) => row.shelf === shelf)) {
      const locked = g.lv && !levelOk(s, g.lv);
      const poor = !free && !locked && !g.owned && s.money < g.price;
      grid.append(el('div', { class: `card ${locked ? 'locked' : ''} ${g.owned ? 'owned' : ''}`, 'data-goods': g.key },
        g.thumb(),
        el('b', {}, g.name),
        g.note ? el('span', { class: 'facts' }, g.note) : null,
        g.count ? el('span', { class: 'count' }, `×${g.count}`) : null,
        goodsAction(g, { locked, poor, free })));
    }
    if (!goods.length) grid.append(el('p', { class: 'say wide' }, 'いまは うりきれ みたい。'));
    body.append(grid);
  }

  function goodsAction(g, { locked, poor, free }) {
    if (locked) return el('span', { class: 'fact' }, icon('lock', 22), `Lv.${g.lv}`);
    if (g.worn) return el('span', { class: 'note' }, 'きてるよ');
    if (g.owned && g.wear) {
      return button('きる', () => {
        g.wear();
        sfx('pick');
        app.after();
        refreshPanel(null, render);
      }, 'btn small mint');
    }
    if (g.owned) return el('span', { class: 'note' }, 'もってる');
    if (g.needsShard) return iconButton('look', 'どこ？', () => openShardGuide(app), 'btn small pink');
    return button(free ? 'もらう' : [icon('coin', 18), `${g.price.toLocaleString('ja-JP')}えん`], () => {
      const r = poor ? { ok: false, reason: `🪙 あと ${(g.price - s.money).toLocaleString('ja-JP')}えん！` } : g.buy();
      if (!r.ok) {
        sfx('bad');
        toast(r.reason);
        return;
      }
      sfx('coin');
      toast(`🎁 「${g.name}」を かったよ！`, 'good');
      app.after();
      refreshPanel(null, render);
    }, `btn small with-icon ${poor ? 'poor' : 'main'}`);
  }

  function renderTalk(body) {
    talked ||= talk(s, shop.id);
    const lines = [
      shop.keeper.say,
      'ひみつきち、どんな かんじ？ こんど みせてね！',
      s.player.look.outfit === `uniform_${shop.job}` ? 'その せいふく、にあってる！' : 'きょうも げんきだね！',
      'ちかを ほると、すごい ものが でてくるって ほんと？',
    ];
    body.append(el('p', { class: 'say' }, `「${lines[(s.day + hearts(s, shop.id)) % lines.length]}」`));
    if (talked.first) {
      body.append(el('p', { class: 'note' }, talked.up ? `${shop.keeper.name}と なかよく なった！ ♥` : 'すこし なかよく なった ♪'));
      if (talked.up && !talked.gift) talked.gift = keeperGift();
      if (talked.gift) body.append(el('p', { class: 'say' }, `🎁「これ、おまけ！」 ${talked.gift}を もらった！`));
    }
  }

  // A keeper who likes you hands over a little present from the shop.
  function keeperGift() {
    const pool = shopItems(shop.id).filter((d) => d.price && d.price <= 1200);
    if (!pool.length) return null;
    const gift = pool[(s.day + hearts(s, shop.id)) % pool.length];
    s.inv.furniture[gift.id] = (s.inv.furniture[gift.id] || 0) + 1;
    addToCollection(s, 'furniture', gift.id);
    return gift.name;
  }

  // The child's "ぬすむ" idea becomes a funny, kind event: the keeper always notices.
  function renderSneak(body) {
    const key = `sneak:${shop.id}`;
    if (s.daily.talked.includes(key)) {
      body.append(el('p', { class: 'say' }, `${shop.keeper.name}「ふふっ、また きたな〜？ きょうは ずっと みはってるよ！」`));
      return;
    }
    body.append(
      el('p', { class: 'say' }, `${shop.keeper.name}「あれれ〜？ みえてるよ〜！」`),
      el('div', { class: 'row' },
        button('ごめんなさい！ おてつだいする', () => {
          s.daily.talked.push(key);
          addFriend(s, shop.id, 10);
          const m = earn(s, 150);
          sfx('good');
          toast(`しょうじきで えらい！ おてつだいして ${m}えん もらった`, 'good');
          app.after();
          refreshPanel(null, render);
        }, 'btn main'),
        button('ダッシュで にげる〜！', () => {
          s.daily.talked.push(key);
          sfx('jump');
          toast(`${shop.keeper.name}「こら〜！ …なんてね。また おいで〜」`);
          app.after();
          closePanel();
        }, 'btn')),
    );
  }

  // Toy mansion: a pretend treasure heist against a robot guard (red light, green light).
  function renderAdventure(body) {
    const done = s.daily.heist && s.mode !== 'creator';
    body.append(
      el('p', { class: 'say' }, 'ロボまるが うしろを むいたら すすめ！ こっちを みたら ストップ！'),
      done
        ? el('p', { class: 'say' }, 'ロボまる「きょうの たからばこは もう からっぽ！ また あした！」')
        : iconButton('chest', 'たからを いただきに いく！', () => {
          closePanel();
          app.go('game', { kind: 'play', id: 'heist', back: 'town' });
        }, 'btn pink big', { 'data-start': 'heist' }),
    );
  }

  openPanel(shop.name, render, { icon: `shop:${shop.id}` });
}

const LIKES_TEXT = { cute: 'かわいい', cool: 'かっこいい', fun: 'あそべる', chic: 'おしゃれな', cozy: 'のんびり できる' };

// Talking to a resident: greeting, today's request, invite to the base.
export function openTalk(app, res, onChange) {
  const s = app.state;
  const first = talk(s, res.id);
  if (first.first) sfx('pop');
  const look = { ...res.look, outfit: 'hoodie', outfitColor: res.look.top, shoes: 'sneakers', acc: 'none' };

  const render = (body) => {
    const req = requestFor(s, res.id);
    const greeting = person(s, res.id).points < 5 ? res.hello : req ? req.text : 'また あそぼうね！';
    body.append(el('div', { class: 'keeper' },
      personThumb(look, 96, 96),
      el('div', {},
        el('div', { class: 'name-row' }, res.name, heartRow(hearts(s, res.id))),
        el('div', { class: 'say' }, greeting))));
    if (first.gift) body.append(el('p', { class: 'say' }, `🎁 なかよしの しるしに「${FURNITURE[first.gift].name}」を もらった！`));
    if (req) renderRequest(body, req);
    if (s.daily.visitors.includes(res.id)) body.append(el('p', { class: 'note' }, `${res.name}は きょう ひみつきちに あそびに きてるよ！`));
    else {
      body.append(el('div', { class: 'row center' }, iconButton('home', 'ひみつきちに あそびに きて！', () => {
        const r = inviteFriend(s, res.id);
        if (!r.ok) {
          toast(r.reason);
          sfx('bad');
          return;
        }
        sfx('good');
        toast(`${res.name}が ひみつきちに くるよ！`, 'pink');
        app.after();
        refreshPanel(null, render);
      }, 'btn pink', { 'data-invite': res.id })));
    }
    body.append(el('p', { class: 'note center' }, `すきな へや： ${LIKES_TEXT[res.likes]}`));
  };

  function renderRequest(body, req) {
    body.append(el('h3', {}, '🙏 おねがい'), person(s, res.id).points < 5 ? el('p', {}, req.text) : '');
    const finish = (give) => {
      const r = completeRequest(s, res.id, give);
      if (!r.ok) {
        toast(r.reason);
        return;
      }
      sfx('great');
      toast(`ありがとう！ ${r.money}えん もらった${r.gift ? `。「${FURNITURE[r.gift].name}」も もらった！` : ''}`, 'good');
      app.after();
      onChange?.();
      refreshPanel(null, render);
    };
    if (req.kind === 'lost') {
      if ((s.daily.lostFound || []).includes(res.id)) body.append(button('おとしもの、みつけたよ！', () => finish(null), 'btn main'));
      else body.append(el('p', { class: 'note' }, 'まちの じめんで ✨キラッ と ひかる ところを さがそう。'));
      return;
    }
    if (req.kind === 'visit') {
      body.append(button('ひみつきちに しょうたいする！', () => {
        // Asking to visit is itself the invitation, even before the first heart.
        if (!s.daily.visitors.includes(res.id)) {
          if (s.daily.visitors.length >= 3) {
            toast('いちどに 3にんまでだよ');
            return;
          }
          s.daily.visitors.push(res.id);
          s.stats.invites += 1;
        }
        finish(null);
      }, 'btn main'));
      return;
    }
    const items = requestItems(s, req);
    if (!items.length) body.append(el('p', { class: 'note' }, req.kind === 'dish' ? 'ひみつきちの キッチンで りょうりを つくろう。' : 'ちかを ほって さがそう！'));
    body.append(el('div', { class: 'row' }, ...items.slice(0, 6).map((g) => button(g.type === 'dish' ? `${g.id}を あげる` : `${TREASURES[g.id].name}を あげる`, () => finish(g), 'btn small main'))));
  }

  openPanel(res.name, render, { icon: 'talk' });
  app.after();
}
