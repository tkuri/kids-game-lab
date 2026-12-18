// Shops and conversations: work, buy, talk, and the comedic "こっそり…" event.
import { carList } from './cars.js';
import { FURNITURE, WALLS, FLOORS, LIGHTS, CONNECTORS, SECRET_DOOR, TOOLS, STAT_KEYS, STAT_ICONS, shopItems } from '../data/catalog.js';
import { JOBS, SHOPS, OUTFITS, ACCESSORIES, PETS, TREASURES } from '../data/world.js';
import {
  buyFurniture, buyStyle, buyConnector, buySecretDoor, buyTool, toolMissing, buyOutfit, buyAccessory, adoptPet, buySeeds,
  levelOk, shopOpen, jobLevel, hearts, addFriend, person, talk, requestFor, requestItems, completeRequest, inviteFriend, earn,
} from '../sim/progress.js';
import { addToCollection } from '../sim/state.js';
import { sfx } from '../audio.js';
import { el, openPanel, refreshPanel, closePanel, toast, button, itemThumb, personThumb, petThumb, yen, heartsText } from '../ui.js';

const STYLE_SHOP = { walls: 'kagu', floors: 'kagu', lights: 'zakka' };
const CONNECTOR_ICON = { ladder: '🪜', pole: '🧯', slide: '🛝', elevator: '🛗', magic_elevator: '✨' };

function keeperLook(shop) {
  const k = shop.keeper;
  return { hair: 'short', hairColor: k.hair, outfit: 'apron', apron: k.apron, outfitColor: '#fff', hat: k.hat, hatColor: k.hatColor, shoes: 'sneakers' };
}

function topStats(stats) {
  return STAT_KEYS
    .map((k, i) => [k, stats[i]])
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k, v]) => `${STAT_ICONS[k]}${v}`)
    .join(' ');
}

function swatch(color) {
  const bg = color === 'rainbow' ? 'conic-gradient(red,orange,yellow,lime,cyan,blue,magenta,red)' : color || '#e8d2b3';
  return el('span', { class: 'swatch-big', style: `background:${bg}` });
}

// Everything a shop sells, as uniform rows: {key, name, price, thumb, lv, owned, count, note, buy}.
function goodsFor(state, shop) {
  const out = [];
  const creator = state.mode === 'creator';
  for (const def of shopItems(shop.id)) {
    if (!def.price) continue;
    out.push({ key: def.id, name: def.name, price: def.price, lv: def.lv, thumb: () => itemThumb(def.id), note: topStats(def.stats), count: state.inv.furniture[def.id] || 0, buy: () => buyFurniture(state, def.id) });
  }
  for (const [kind, table] of [['walls', WALLS], ['floors', FLOORS], ['lights', LIGHTS]]) {
    const label = { walls: 'かべがみ', floors: 'ゆか', lights: 'ライト' }[kind];
    for (const [id, def] of Object.entries(table)) {
      if (!def.price || def.found) continue;
      if ((def.shop || STYLE_SHOP[kind]) !== shop.id) continue;
      out.push({ key: `${kind}:${id}`, name: `${label}「${def.name}」`, price: def.price, owned: state.inv[kind].includes(id), thumb: () => swatch(def.color), note: def.gadget ? '✨しかけ' : topStats(def.stats), buy: () => buyStyle(state, kind, id) });
    }
  }
  if (shop.id === 'dougu') {
    for (const tool of TOOLS) {
      if (!tool.price) continue;
      const missing = toolMissing(state, tool);
      const note = missing.length && !creator ? `${missing.map(([m, n]) => `${TREASURES[m].name}×${n}`).join(' ')}も いるよ` : `かたさ ${tool.tier + 1}の いわまで ほれる`;
      out.push({ key: `tool:${tool.id}`, name: tool.name, price: tool.price, owned: state.inv.tools.includes(tool.id), thumb: () => el('span', { class: 'big-ico' }, ['⛏', '⛏', '🔩', '🌈', '🪄'][tool.tier]), note, buy: () => buyTool(state, tool.id) });
    }
    for (const [type, def] of Object.entries(CONNECTORS)) {
      out.push({
        key: `conn:${type}`,
        name: def.name,
        price: def.price,
        lv: def.lv,
        count: state.inv.connectors[type] || 0,
        thumb: () => el('span', { class: 'big-ico' }, CONNECTOR_ICON[type]),
        note: def.down ? 'したへ すいーっと' : 'うえにも したにも',
        buy: () => buyConnector(state, type),
      });
    }
    out.push({ key: 'secret', name: SECRET_DOOR.name, price: SECRET_DOOR.price, lv: 3, count: state.inv.secretDoors, thumb: () => el('span', { class: 'big-ico' }, '📚'), note: 'かべを ひみつの とおりみちに', buy: () => buySecretDoor(state) });
  }
  if (shop.id === 'hana') {
    out.push({ key: 'seeds', name: 'はなの たね ×3', price: TREASURES.flower_seed.price * 3, count: state.inv.seeds, thumb: () => el('span', { class: 'big-ico' }, '🌱'), note: 'プランターで そだつ', buy: () => buySeeds(state, 3) });
  }
  for (const [id, def] of Object.entries(OUTFITS)) {
    if (def.shop !== shop.id || !def.price) continue;
    out.push({ key: `outfit:${id}`, name: def.name, price: def.price, owned: state.inv.outfits.includes(id), thumb: () => personThumb({ ...state.player.look, outfit: id }, 80, 80), note: 'ふく', buy: () => buyOutfit(state, id) });
  }
  for (const [id, def] of Object.entries(ACCESSORIES)) {
    if (def.shop !== shop.id || !def.price) continue;
    out.push({ key: `acc:${id}`, name: def.name, price: def.price, lv: id === 'crown' ? 4 : undefined, owned: state.inv.accs.includes(id), thumb: () => personThumb({ ...state.player.look, acc: id }, 80, 80), note: 'アクセ', buy: () => buyAccessory(state, id) });
  }
  for (const [kind, def] of Object.entries(PETS)) {
    if (def.shop !== shop.id) continue;
    out.push({ key: `pet:${kind}`, name: def.name, price: def.price, thumb: () => petThumb(kind, 80, 64), note: 'いっしょに くらそう', buy: () => adoptPet(state, kind, def.name) });
  }
  return out;
}

function startJob(app, id, back) {
  closePanel();
  app.go('game', { kind: 'job', id, back });
}

export function openJobs(app, back) {
  openPanel('おしごとボード', (body) => {
    const available = SHOPS.filter((shop) => shop.job && shopOpen(app.state, shop.id));
    const list = el('div', { class: 'list' });
    for (const shop of available) {
      const job = JOBS[shop.job];
      list.append(el('div', { class: 'item' },
        el('div', { class: 'grow' }, el('div', {}, job.name), el('p', { class: 'note' }, job.howto)),
        button(`はたらく！（${job.base}えん〜）`, () => startJob(app, shop.job, back), 'btn main', { 'data-start-job': shop.job })));
    }
    body.append(list);
  });
}

export function openShop(app, shop, ride) {
  const s = app.state;
  const tabs = [];
  if (shop.adventure) tabs.push(['adventure', 'たからを いただく！']);
  if (JOBS[shop.job]) tabs.push(['work', 'はたらく']);
  if (!shop.adventure) tabs.push(['buy', 'かう']);
  tabs.push(['talk', 'はなす']);
  if (!shop.adventure) tabs.push(['sneak', 'こっそり…']);
  let tab = tabs[0][0];
  let talked = null;

  const render = (body) => {
    body.append(
      el('div', { class: 'keeper' },
        personThumb(keeperLook(shop), 96, 96, { action: 'idle' }),
        el('div', {},
          el('div', { style: 'font-weight:900' }, `${shop.keeper.name} ${heartsText(hearts(s, shop.id))}`),
          el('div', { class: 'say' }, `「${shop.keeper.say}」`))),
      el('div', { class: 'tabs-line' }, ...tabs.map(([id, label]) => el('button', {
        type: 'button', class: tab === id ? 'on' : '', 'data-tab': id,
        onclick: () => {
          tab = id;
          refreshPanel(null, render);
        },
      }, label))),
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
    body.append(
      el('h3', {}, `💼 ${job.name}`),
      el('p', {}, job.howto),
      el('p', { class: 'note' }, `おしごと レベル ${jobLevel(s, shop.job)} ／ ${rec?.count || 0}かい はたらいた${rec ? '' : '　（はじめては ボーナス 500えん！）'}`),
      el('p', { class: 'note' }, 'しっぱいしても だいじょうぶ。がんばった ぶん おきゅうりょうが もらえるよ。'),
      button(`はたらく！（${job.base}えん〜）`, () => startJob(app, shop.job, 'town'), 'btn main', { 'data-start-job': shop.job }),
    );
  }

  function renderBuy(body) {
    const goods = goodsFor(s, shop);
    body.append(el('p', { class: 'note' }, `もっている おかね: ${yen(s.money)}`));
    const grid = el('div', { class: 'grid' });
    for (const g of goods) {
      const locked = g.lv && !levelOk(s, g.lv);
      let action;
      if (locked) action = el('span', { class: 'note' }, `🔒 きちレベル${g.lv}`);
      else if (g.owned) action = el('span', { class: 'note' }, '✔ もってる');
      else {
        action = button(s.mode === 'creator' ? 'もらう' : `${g.price}えん`, () => {
          const r = g.buy();
          if (!r.ok) {
            sfx('bad');
            toast(r.reason);
            return;
          }
          sfx('coin');
          toast(`「${g.name}」を かったよ！`, 'good');
          app.after();
          refreshPanel(null, render);
        }, 'btn small main');
      }
      grid.append(el('div', { class: `card ${locked ? 'locked' : ''} ${g.owned ? 'owned' : ''}`, 'data-goods': g.key },
        g.thumb(),
        el('b', {}, g.name),
        g.note ? el('span', { class: 'stats' }, g.note) : null,
        g.count ? el('span', { class: 'note' }, `もってる: ${g.count}`) : null,
        action));
    }
    if (!goods.length) grid.append(el('p', {}, 'いまは うりきれ みたい。'));
    body.append(grid);
    if (shopItems(shop.id).length) body.append(el('p', { class: 'note' }, 'かった かぐは ひみつきちの 「もようがえ」で おけるよ。'));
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
    } else body.append(el('p', { class: 'note' }, 'きょうは もう おはなし したよ。また あしたね。'));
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
      el('p', {}, 'そ〜っと たなに てを のばすと…'),
      el('p', { class: 'say' }, `${shop.keeper.name}「あれれ〜？ みえてるよ〜！」（ぜんぶ おみとおし！）`),
      el('div', { class: 'row' },
        button('ごめんなさい！ おてつだいします', () => {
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
      el('p', { class: 'note' }, 'ほんとうに たからを いただきたいなら… 「おもちゃのやかた」へ！'),
    );
  }

  // Toy mansion: a pretend treasure heist against a robot guard (red light, green light).
  function renderAdventure(body) {
    const done = s.daily.heist && s.mode !== 'creator';
    body.append(
      el('p', {}, 'おもちゃの ロボまるが まもる たからばこを、みつからないように いただこう！'),
      el('p', { class: 'note' }, 'ロボまるが うしろを むいている あいだだけ すすめるよ。こっちを むいたら ストップ！ みつかっても なんどでも チャレンジできるよ。'),
      done
        ? el('p', { class: 'say' }, 'ロボまる「きょうの たからばこは もう からっぽ！ また あした！」')
        : button('たからを いただきに いく！', () => {
          closePanel();
          app.go('game', { kind: 'play', id: 'heist', back: 'town' });
        }, 'btn pink', { 'data-start': 'heist' }),
    );
  }

  openPanel(`${shop.icon} ${shop.name}`, render);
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
        el('div', { style: 'font-weight:900' }, `${res.name} ${heartsText(hearts(s, res.id))}`),
        el('div', { class: 'say' }, `「${greeting}」`))));
    if (first.gift) body.append(el('p', { class: 'say' }, `🎁 なかよしの しるしに「${FURNITURE[first.gift].name}」を もらった！`));
    if (req) renderRequest(body, req);
    body.append(el('h3', {}, '🏠 しょうたい'));
    if (s.daily.visitors.includes(res.id)) body.append(el('p', { class: 'note' }, `${res.name}は きょう ひみつきちに あそびに きてるよ！`));
    else {
      body.append(button('ひみつきちに あそびに きて！', () => {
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
      }, 'btn pink', { 'data-invite': res.id }));
    }
    body.append(el('p', { class: 'note' }, `${res.name}は ${LIKES_TEXT[res.likes]} へやが すき。`));
  };

  function renderRequest(body, req) {
    body.append(el('h3', {}, '🙏 おねがい'), el('p', {}, req.text));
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

  openPanel(`${res.name}と はなす`, render);
  app.after();
}
