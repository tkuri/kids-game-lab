// Menu, missions, ratings, bag, collection, album and settings.
import { FURNITURE, STAT_KEYS, STAT_LABELS } from '../data/catalog.js';
import { TREASURES, PETS, OUTFITS, DISHES, BASE_LEVELS } from '../data/world.js';
import { baseStats, starsFor, baseLevel, roomStats, roomName } from '../sim/score.js';
import { roomIds } from '../sim/base.js';
import { missionStatus, ACHIEVEMENTS, sellTreasure, FLOWERS } from '../sim/progress.js';
import { exportText, importText, addPhoto, loadPhotos, writePhotos, listSlots, freeSlot, writeSlot, MAX_SLOTS } from '../sim/save.js';
import { sfx } from '../audio.js';
import {
  el, openPanel, refreshPanel, toast, button, itemThumb, petThumb, personThumb, tile, icon, iconButton, iconTabs, moneyLabel,
} from '../ui.js';
import { gemIcon } from '../render/paint.js';
import { allBases } from '../sim/sky.js';
import { openPetPanel } from './pets.js';
import { openDress } from './dress.js';
import { openShardGuide } from './shard.js';

export function openMenu(app) {
  openPanel('メニュー', (body) => {
    body.append(el('div', { class: 'tiles menu-tiles' },
      tile('bag', 'もちもの', () => openBag(app)),
      tile('clothes', 'きがえ', () => openDress(app)),
      tile('pet', 'ペット', () => openPetPanel(app, () => app.scene.api?.respawn())),
      tile('shard', 'にじのかけら', () => openShardGuide(app)),
      tile('target', 'ミッション', () => openMissions(app)),
      tile('star', 'ひょうか', () => openRatings(app)),
      tile('book', 'ずかん', () => openCollection(app)),
      tile('photo', 'アルバム', () => openAlbum(app)),
      tile('medal', 'じっせき', () => openAchievements(app)),
      tile('gear', 'せってい', () => openSettings(app)),
      tile('home', 'タイトルへ', () => {
        app.save(true);
        app.go('title');
      }),
    ));
  }, { icon: 'menu' });
}

function progressBar(value, max, label) {
  return el('div', { class: 'progress', role: 'img', 'aria-label': label },
    el('i', { style: `width:${Math.max(3, Math.min(100, (value / max) * 100))}%` }), el('span', {}, label));
}

export function openMissions(app) {
  const s = app.state;
  openPanel('ミッション', (body) => {
    const list = missionStatus(s);
    const done = list.filter((m) => m.done);
    const [now, ...later] = list.filter((m) => !m.done);
    if (now) {
      body.append(el('div', { class: 'big-mission' }, icon('target', 56), el('b', {}, now.text), el('span', { class: 'prize' }, rewardText(now.reward)),
        now.id === 'shard' ? iconButton('look', 'どこ？', () => openShardGuide(app), 'btn small pink') : null));
    } else body.append(el('p', { class: 'say' }, 'ぜんぶ クリア！ すごい！'));
    body.append(progressBar(done.length, list.length, `${done.length} / ${list.length}`));
    body.append(el('div', { class: 'list' }, ...later.slice(0, 2).map((m) => el('div', { class: 'item' }, el('span', { class: 'grow' }, m.text), el('span', { class: 'note' }, rewardText(m.reward))))));
    if (done.length) {
      body.append(el('details', {}, el('summary', {}, 'クリアした ミッション'),
        el('div', { class: 'list' }, ...done.map((m) => el('div', { class: 'item done' }, icon('medal', 22), m.text)))));
    }
  }, { icon: 'target' });
}

function rewardText(r) {
  if (r.money) return `🪙 ${r.money}えん`;
  if (r.item) return `🎁 ${FURNITURE[r.item].name}`;
  if (r.treasure) return `💎 ${TREASURES[r.treasure].name}`;
  if (r.connector) return '🪜 はしご';
  return '';
}

export function openRatings(app) {
  const s = app.state;
  openPanel('きちの ひょうか', (body) => {
    const stats = baseStats(s);
    const lv = baseLevel(s);
    const maxV = Math.max(10, ...Object.values(stats));
    const from = BASE_LEVELS.find((l) => l.lv === lv.lv).need;
    body.append(...[
      el('div', { class: 'big-mission' }, icon('star', 56), el('b', {}, `Lv.${lv.lv} ${lv.name}`)),
      lv.next ? progressBar(lv.points - from, lv.next.need - from, `つぎの レベルまで あと ${lv.next.need - lv.points}`) : null,
      el('div', { class: 'stat-bars' }, ...STAT_KEYS.map((k) => el('div', {},
        el('span', { class: 'stat-name' }, icon(k, 24), STAT_LABELS[k]),
        el('i', { style: `width:${Math.max(4, (stats[k] / maxV) * 100)}%` }),
        el('span', { class: 'heart-row', role: 'img', 'aria-label': `ほし ${starsFor(stats[k])}` }, ...Array.from({ length: starsFor(stats[k]) }, () => icon('star', 14)))))),
      el('h3', {}, 'へやの とくい'),
      el('div', { class: 'list' }, ...allBases(s).filter((base) => base === s.base || s.sky.arrived).flatMap(roomIds).map((id) => {
        const r = roomStats(s, id);
        const top = STAT_KEYS.slice().sort((a, b) => r.stats[b] - r.stats[a]).slice(0, 2);
        return el('div', { class: 'item' }, el('span', { class: 'grow' }, roomName(s, id)),
          ...top.map((k) => el('span', { class: 'fact' }, icon(k, 20), r.stats[k])));
      })),
    ].filter(Boolean));
  }, { icon: 'star' });
}

function gemPicture(id) {
  if (id === 'rainbow_shard') return icon('shard', 48);
  const c = el('canvas', { class: 'icon', width: 120, height: 100, style: 'width:60px;height:50px' });
  const ctx = c.getContext('2d');
  ctx.scale(2, 2);
  gemIcon(ctx, 30, 26, 17, TREASURES[id].color);
  return c;
}

export function openBag(app) {
  const s = app.state;
  let tab = 'treasures';
  const render = (body) => {
    const canSell = s.player.where === 'town' && s.mode !== 'creator';
    if (s.mode !== 'creator') body.append(el('div', { class: 'row' }, moneyLabel(s.money)));
    body.append(iconTabs([['treasures', 'chic', 'おたから'], ['furniture', 'edit', 'かぐ'], ['others', 'bag', 'そのほか']], tab, (id) => {
      tab = id;
      refreshPanel(null, render);
    }, 'even'));
    const grid = el('div', { class: 'grid' });
    if (tab === 'treasures') {
      for (const [id, n] of Object.entries(s.inv.treasures).filter(([, count]) => count > 0)) {
        const t = TREASURES[id];
        grid.append(el('div', { class: 'card' }, gemPicture(id), el('b', {}, t.name), el('span', { class: 'count' }, `×${n}`),
          canSell ? button(['うる ', icon('coin', 18), String(t.price)], () => {
            const r = sellTreasure(s, id);
            if (!r.ok) return;
            sfx('coin');
            toast(`🪙 ${r.money}えんで うれた！`);
            app.after();
            refreshPanel(null, render);
          }, 'btn small with-icon') : null));
      }
      if (!grid.children.length) grid.append(el('p', { class: 'say wide' }, 'ちかを ほると みつかるよ！'));
      body.append(grid, el('div', { class: 'row center' }, iconButton('shard', 'にじのかけらは どこ？', () => openShardGuide(app), 'btn pink')));
      if (!canSell && s.mode !== 'creator') body.append(el('p', { class: 'note center' }, 'まちで ひらくと うれるよ'));
    }
    if (tab === 'furniture') {
      for (const [id, n] of Object.entries(s.inv.furniture).filter(([, count]) => count > 0)) {
        grid.append(el('div', { class: 'card' }, itemThumb(id), el('b', {}, FURNITURE[id].name), el('span', { class: 'count' }, `×${n}`)));
      }
      if (!grid.children.length) grid.append(el('p', { class: 'say wide' }, s.mode === 'creator' ? 'かぐは ぜんぶ つかえるよ！' : 'まちで かってこよう！'));
      body.append(grid);
    }
    if (tab === 'others') {
      const count = (table) => Object.values(table).reduce((sum, n) => sum + Math.max(0, n), 0);
      const thing = (name, label, n) => el('div', { class: 'card' }, icon(name, 48), el('b', {}, label), el('span', { class: 'count' }, `×${n}`));
      grid.append(thing('seed', 'はなの たね', s.inv.seeds), thing('dig', 'どうぐ', s.inv.tools.length), thing('ladder', 'はしご など', count(s.inv.connectors)), thing('secret', 'ひみつの とびら', s.inv.secretDoors));
      for (const [dish, n] of Object.entries(s.inv.dishes).filter(([, amount]) => amount > 0)) grid.append(thing('cozy', dish, n));
      body.append(grid);
    }
  };
  openPanel('もちもの', render, { icon: 'bag' });
}

export function openCollection(app) {
  // On the title there is no game running, so the save played last is shown.
  const s = app.state || listSlots(app.storage, 'normal')[0]?.state;
  let tab = 'furniture';
  const render = (body) => {
    if (!s) {
      body.append(el('p', { class: 'say' }, 'あそぶと ずかんが うまっていくよ！'));
      return;
    }
    const tabs = [['furniture', 'edit', 'かぐ'], ['treasures', 'chic', 'おたから'], ['pets', 'pet', 'ペット'], ['dishes', 'cozy', 'りょうり'], ['flowers', 'shop:hana', 'はな'], ['outfits', 'clothes', 'ふく']];
    body.append(iconTabs(tabs, tab, (id) => {
      tab = id;
      refreshPanel(null, render);
    }));
    const got = s.collection[tab] || [];
    const all = {
      furniture: Object.keys(FURNITURE), treasures: Object.keys(TREASURES).filter((t) => t !== 'flower_seed'), pets: Object.keys(PETS),
      dishes: [...new Set(Object.values(DISHES)), 'ふしぎな りょうり'], flowers: [...FLOWERS, 'ほしのはな'], outfits: Object.keys(OUTFITS),
    }[tab];
    const found = got.filter((g) => all.includes(g)).length;
    body.append(progressBar(found, all.length, `${found} / ${all.length}`));
    const NAMES = { furniture: FURNITURE, treasures: TREASURES, pets: PETS, outfits: OUTFITS };
    const picture = {
      furniture: (id) => itemThumb(id),
      treasures: gemPicture,
      pets: (id) => petThumb(id),
      dishes: () => icon('cozy', 44),
      flowers: () => icon('shop:hana', 44),
      outfits: (id) => personThumb({ ...s.player.look, outfit: id, outfitColor: OUTFITS[id].color }, 84, 92),
    }[tab];
    body.append(el('div', { class: 'grid' }, ...all.map((id) => {
      const has = got.includes(id);
      return el('div', { class: `card ${has ? '' : 'locked'}` }, has ? picture(id) : icon('mystery', 44), has ? NAMES[tab]?.[id].name || id : '？？？');
    })));
  };
  openPanel('ずかん', render, { icon: 'book' });
}

function openAchievements(app) {
  const s = app.state;
  openPanel('じっせき', (body) => {
    body.append(el('div', { class: 'list' }, ...ACHIEVEMENTS.map((a) => el('div', { class: `item ${s.achievements.includes(a.id) ? 'done' : ''}` }, icon(s.achievements.includes(a.id) ? 'medal' : 'lock', 26), a.text))));
  }, { icon: 'medal' });
}

// ---------- photos ----------
export function snapshotPhoto(app) {
  const { mode, day, stats } = app.state;
  const src = app.canvas;
  const w = 560;
  const h = Math.round((src.height / src.width) * w);
  const c = el('canvas', { width: w, height: h });
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0, w, h);
  g.fillStyle = 'rgba(255,248,236,.9)';
  g.fillRect(w - 150, h - 34, 142, 26);
  g.fillStyle = '#8a5a3c';
  g.font = '800 14px sans-serif';
  g.fillText(`ちかしぇる ${day}にちめ`, w - 142, h - 16);
  const url = c.toDataURL('image/jpeg', 0.78);
  if (!addPhoto(app.storage, mode, app.slot, { d: url, day })) {
    toast('📷 アルバムが いっぱい！ いらない しゃしんを けしてね');
    return null;
  }
  stats.photos += 1;
  return url;
}

export function openAlbum(app) {
  // While playing: this base's photos. On the title: everybody's.
  const albums = app.state
    ? [[app.state.mode, app.slot]]
    : ['normal', 'creator'].flatMap((mode) => Array.from({ length: MAX_SLOTS }, (_, i) => [mode, i + 1]));
  let doomed = null;
  const render = (body) => {
    const pages = albums.flatMap(([mode, slot]) => loadPhotos(app.storage, mode, slot).map((photo, index) => ({ mode, slot, photo, index })).reverse());
    if (!pages.length) {
      body.append(el('p', { class: 'say' }, '📷 を おすと、しゃしんが ここに ならぶよ。'));
      return;
    }
    body.append(el('div', { class: 'album' }, ...pages.map(({ mode, slot, photo, index }) => {
      const key = `${mode}:${slot}:${index}`;
      return el('figure', { style: 'margin:0' },
        el('img', { src: photo.d, alt: `${photo.day}にちめの しゃしん` }),
        el('figcaption', { class: 'row' }, el('span', { class: 'grow' }, `${photo.day}にちめ`),
          el('a', { class: 'btn small', href: photo.d, download: `chikasheru-${photo.day}.jpg`, 'aria-label': 'ほぞん' }, icon('save', 24)),
          button(doomed === key ? 'けす？' : [icon('trash', 24)], () => {
            if (doomed !== key) doomed = key;
            else {
              doomed = null;
              const photos = loadPhotos(app.storage, mode, slot);
              photos.splice(index, 1);
              writePhotos(app.storage, mode, slot, photos);
            }
            refreshPanel(null, render);
          }, `btn small ${doomed === key ? 'pink' : ''}`, { 'aria-label': doomed === key ? 'ほんとうに けす' : 'けす' })));
    })));
  };
  openPanel('アルバム', render, { icon: 'photo' });
}

// ---------- settings ----------
function saveFile(app) {
  const blob = new Blob([exportText(app.state)], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `chikasheru-${app.state.mode}-day${app.state.day}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  toast('💾 ファイルに ほぞんしたよ');
}

// A loaded file becomes one more save. The base being played stays as it is.
async function loadFile(app, file) {
  let state;
  try {
    state = importText(await file.text());
  } catch {
    toast('この ファイルは よみこめなかったよ');
    return;
  }
  const slot = freeSlot(app.storage, state.mode);
  if (slot === null) {
    toast('きちが いっぱいで よみこめないよ');
    return;
  }
  state.savedAt = Date.now();
  if (!writeSlot(app.storage, state, slot)) {
    toast('このたんまつに ほぞんできなかったよ');
    return;
  }
  app.save(true);
  app.go('title', { instant: true });
  app.startGame(state.mode, { slot });
  toast('よみこんだよ！ まえの きちも のこっているよ', 'good');
}

export function openSettings(app) {
  const render = (body) => {
    const st = app.settings;
    const toggle = (name, label, on, flip) => el('button', {
      type: 'button', class: `tile switch ${on ? 'on' : ''}`, 'aria-pressed': String(on), onclick: () => {
        flip();
        app.saveSettings();
        refreshPanel(null, render);
      },
    }, icon(name, 44), el('span', {}, label), el('b', {}, on ? 'オン' : 'オフ'));
    body.append(el('div', { class: 'tiles' },
      toggle('sound', 'おと', !st.muted, () => { st.muted = !st.muted; }),
      toggle('music', 'おんがく', st.music, () => { st.music = !st.music; }),
      toggle('calm', 'うごき ひかえめ', st.reduced, () => { st.reduced = !st.reduced; })));
    if (app.state) {
      body.append(el('div', { class: 'row center' },
        iconButton('save', 'ファイルに ほぞん', () => saveFile(app), 'btn main'),
        el('label', { class: 'btn with-icon' }, icon('load', 26), 'ファイルを よみこむ', el('input', {
          type: 'file', accept: 'application/json,.json', style: 'display:none', onchange: (e) => {
            const file = e.target.files?.[0];
            if (file) loadFile(app, file);
          },
        }))));
    }
    body.append(el('p', { class: 'note' }, 'じどうで ほぞん されるよ。データは この たんまつの なかだけ。こうこく・かきん・ログインは ありません。'));
  };
  openPanel('せってい', render, { icon: 'gear' });
}
