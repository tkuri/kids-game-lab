// Menu, missions, ratings, bag, collection, album and settings.
import { FURNITURE, STAT_KEYS, STAT_LABELS, STAT_ICONS } from '../data/catalog.js';
import { TREASURES, PETS, OUTFITS, DISHES, BASE_LEVELS } from '../data/world.js';
import { baseStats, starsFor, baseLevel, roomStats, roomName, roomPurpose } from '../sim/score.js';
import { roomIds } from '../sim/base.js';
import { missionStatus, ACHIEVEMENTS, sellTreasure, FLOWERS } from '../sim/progress.js';
import { exportText, importText, photoKey, loadSlot } from '../sim/save.js';
import { sfx } from '../audio.js';
import { el, openPanel, refreshPanel, closePanel, toast, button, itemThumb, petThumb, yen } from '../ui.js';
import { gemIcon } from '../render/paint.js';
import { allBases } from '../sim/sky.js';
import { openPetPanel } from './pets.js';

export function openMenu(app) {
  openPanel('メニュー', (body) => {
    const s = app.state;
    const b = (ico, label, fn) => button(`${ico} ${label}`, fn, 'btn');
    body.append(el('div', { class: 'grid' },
      b('🎒', 'もちもの', () => openBag(app)),
      ...(s.player.where === 'sky' ? [b('🐾', 'ペット', () => openPetPanel(app, app.scene.api?.respawn))] : []),
      b('⭐', 'きちの ひょうか', () => openRatings(app)),
      b('🎯', 'ミッション', () => openMissions(app)),
      b('📖', 'ずかん', () => openCollection(app)),
      b('📷', 'アルバム', () => openAlbum(app, s.mode)),
      b('🏅', 'じっせき', () => openAchievements(app)),
      b('⚙', 'せってい・ほぞん', () => openSettings(app)),
      b('🏠', 'タイトルへ', () => {
        app.save(true);
        app.state = null;
        app.go('title');
      }),
    ));
    if (s.sky.arrived) {
      body.append(el('h3', {}, 'そらの あそびかた'),
        el('p', {}, 'まちの はしごから そらの きちへ。「そうじゅう」で、やじるしキーか いきたい ほうを おして とぼう。「まちの ようす」から そらの しまに とぶと、まいにち おくりものが もらえるよ。くもの かけら 3つで へやを ひろげよう。はしごの えが ある くもを ひろげると、うえに のぼれるよ。'));
    }
  });
}

export function openMissions(app) {
  const s = app.state;
  openPanel('ミッション', (body) => {
    const list = missionStatus(s);
    const next = list.filter((m) => !m.done).slice(0, 3);
    body.append(el('p', {}, 'こまったときの ヒントだよ。じゆうに あそんでも だいじょうぶ！'));
    body.append(el('div', { class: 'list' }, ...next.map((m) => el('div', { class: 'item' }, '🎯', el('span', { class: 'grow' }, m.text), el('span', { class: 'note' }, rewardText(m.reward))))));
    const done = list.filter((m) => m.done);
    if (done.length) body.append(el('h3', {}, `クリアした ミッション（${done.length}/${list.length}）`), el('div', { class: 'list' }, ...done.map((m) => el('div', { class: 'item done' }, '✔', m.text))));
  });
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
    body.append(
      el('p', { class: 'say' }, `⭐ Lv.${lv.lv}「${lv.name}」 ${lv.next ? `つぎまで あと ${lv.next.need - lv.points}ポイント` : 'さいこう レベル！'}`),
      el('p', { class: 'note' }, 'どの ひょうかを のばすかは じゆう！ へやの かず・しゅるい・はっけん・しかけでも レベルが あがるよ。'),
      el('div', { class: 'stat-bars' }, ...STAT_KEYS.map((k) => el('div', {}, `${STAT_ICONS[k]} ${STAT_LABELS[k]}`, el('i', { style: `width:${Math.max(4, (stats[k] / maxV) * 100)}%` }), `${'★'.repeat(starsFor(stats[k]))}`))),
      el('h3', {}, 'へやの ようす'),
      el('div', { class: 'list' }, ...allBases(s).filter((base) => base === s.base || s.sky.arrived).flatMap(roomIds).map((id) => {
        const r = roomStats(s, id);
        const top = STAT_KEYS.slice().sort((a, b) => r.stats[b] - r.stats[a]).slice(0, 2);
        const best = top.map((k) => `${STAT_ICONS[k]}${r.stats[k]}`).join(' ');
        const bonus = r.bonuses.length ? el('span', { class: 'note' }, `✨${r.bonuses.join('・')}`) : null;
        return el('div', { class: 'item' }, el('span', { class: 'grow' }, roomName(s, id)), el('span', { class: 'note' }, best), bonus);
      })),
      el('h3', {}, 'きちレベル'),
      el('div', { class: 'list' }, ...BASE_LEVELS.map((l) => el('div', { class: `item ${lv.lv >= l.lv ? 'done' : ''}` }, `Lv.${l.lv}`, el('span', { class: 'grow' }, l.name), `${l.need}pt`))),
    );
  });
}

export function openBag(app) {
  const s = app.state;
  const render = (body) => {
    const inTown = s.player.where === 'town';
    body.append(el('p', {}, s.mode === 'creator' ? 'じゆうモードでは かぐは いくつでも つかえるよ。' : `おかね: ${yen(s.money)}　はなの たね: ${s.inv.seeds}こ`));
    const treasures = Object.entries(s.inv.treasures).filter(([, n]) => n > 0);
    body.append(el('h3', {}, 'おたから'));
    if (!treasures.length) body.append(el('p', { class: 'note' }, 'ちかを ほると みつかるよ。'));
    const grid = el('div', { class: 'grid' });
    for (const [id, n] of treasures) {
      const t = TREASURES[id];
      const c = document.createElement('canvas');
      c.width = 60;
      c.height = 50;
      gemIcon(c.getContext('2d'), 30, 26, 16, t.color);
      grid.append(el('div', { class: 'card' }, c, `${t.name} ×${n}`, inTown && s.mode !== 'creator'
        ? button(`うる（${t.price}えん）`, () => {
          const r = sellTreasure(s, id);
          if (r.ok) {
            sfx('coin');
            toast(`${t.name}を ${r.money}えんで うったよ`);
            app.after();
            refreshPanel(null, render);
          }
        }, 'btn small')
        : el('span', { class: 'note' }, 'まちで うれるよ')));
    }
    body.append(grid);
    const dishes = Object.entries(s.inv.dishes).filter(([, n]) => n > 0);
    if (dishes.length) body.append(el('h3', {}, 'りょうり'), el('p', {}, dishes.map(([d, n]) => `${d}×${n}`).join('、')));
    const furn = Object.entries(s.inv.furniture).filter(([, n]) => n > 0);
    body.append(el('h3', {}, 'しまってある かぐ'));
    if (!furn.length) body.append(el('p', { class: 'note' }, s.mode === 'creator' ? 'ぜんぶ つかえるよ。' : 'ないよ。'));
    body.append(el('div', { class: 'grid' }, ...furn.map(([id, n]) => el('div', { class: 'card' }, itemThumb(id), `${FURNITURE[id].name} ×${n}`))));
    body.append(el('p', { class: 'note' }, `どうぐ: ${s.inv.tools.length}こ ／ しかけ: ${Object.entries(s.inv.connectors).filter(([, n]) => n > 0).length}しゅるい ／ ひみつのとびら: ${s.inv.secretDoors}`));
  };
  openPanel('もちもの', render);
}

export function openCollection(app, modeOverride) {
  let s = app.state;
  if (!s && modeOverride) s = loadSlot(app.storage, modeOverride).state;
  let tab = 'furniture';
  const render = (body) => {
    if (!s) {
      body.append(el('p', {}, 'あそぶと ずかんが うまっていくよ！'));
      return;
    }
    const tabs = [['furniture', 'かぐ'], ['treasures', 'おたから'], ['pets', 'ペット'], ['dishes', 'りょうり'], ['flowers', 'はな'], ['outfits', 'ふく']];
    body.append(el('div', { class: 'tabs-line' }, ...tabs.map(([id, label]) => el('button', { type: 'button', class: tab === id ? 'on' : '', onclick: () => { tab = id; refreshPanel(null, render); } }, label))));
    const got = s.collection[tab] || [];
    const all = {
      furniture: Object.keys(FURNITURE), treasures: Object.keys(TREASURES).filter((t) => t !== 'flower_seed'), pets: Object.keys(PETS),
      dishes: [...new Set(Object.values(DISHES)), 'ふしぎな りょうり'], flowers: [...FLOWERS, 'ほしのはな'], outfits: Object.keys(OUTFITS),
    }[tab];
    body.append(el('p', {}, `${got.filter((g) => all.includes(g)).length} / ${all.length}`));
    const grid = el('div', { class: 'grid' });
    for (const id of all) {
      const has = got.includes(id);
      let pic = el('span', { style: 'font-size:34px' }, has ? '✨' : '？');
      let name = has ? id : '？？？';
      if (tab === 'furniture') {
        pic = has ? itemThumb(id) : el('span', { style: 'font-size:34px' }, '？');
        name = has ? FURNITURE[id].name : '？？？';
      }
      if (tab === 'treasures') {
        const c = document.createElement('canvas');
        c.width = 60;
        c.height = 50;
        if (has) gemIcon(c.getContext('2d'), 30, 26, 16, TREASURES[id].color);
        pic = has ? c : pic;
        name = has ? TREASURES[id].name : '？？？';
      }
      if (tab === 'pets') {
        pic = has ? petThumb(id) : pic;
        name = has ? PETS[id].name : '？？？';
      }
      if (tab === 'outfits') name = has ? OUTFITS[id].name : '？？？';
      grid.append(el('div', { class: `card ${has ? '' : 'locked'}` }, pic, name));
    }
    body.append(grid);
  };
  openPanel('ずかん', render);
}

function openAchievements(app) {
  const s = app.state;
  openPanel('じっせき', (body) => {
    body.append(el('div', { class: 'list' }, ...ACHIEVEMENTS.map((a) => el('div', { class: `item ${s.achievements.includes(a.id) ? 'done' : ''}` }, s.achievements.includes(a.id) ? '🏅' : '・', a.text))));
  });
}

// ---------- photos ----------
function loadPhotos(app, mode) {
  try {
    return JSON.parse(app.storage.getItem(photoKey(mode)) || '[]');
  } catch {
    return [];
  }
}

export function snapshotPhoto(app) {
  const src = app.canvas;
  const w = 560;
  const h = Math.round((src.height / src.width) * w);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0, w, h);
  g.fillStyle = 'rgba(255,248,236,.9)';
  g.fillRect(w - 150, h - 34, 142, 26);
  g.fillStyle = '#8a5a3c';
  g.font = '800 14px sans-serif';
  g.fillText(`ちかしぇる ${app.state.day}にちめ`, w - 142, h - 16);
  const url = c.toDataURL('image/jpeg', 0.78);
  const photos = loadPhotos(app, app.state.mode);
  photos.push({ d: url, day: app.state.day });
  while (photos.length > 30) photos.shift();
  let saved = false;
  while (!saved && photos.length) {
    try {
      app.storage.setItem(photoKey(app.state.mode), JSON.stringify(photos));
      saved = true;
    } catch {
      photos.shift();
    }
  }
  app.state.stats.photos += 1;
  if (!saved) toast('しゃしんを ほぞんできなかったよ');
  return url;
}

export function openAlbum(app, mode) {
  const m = mode || app.state?.mode || 'normal';
  const render = (body) => {
    const photos = loadPhotos(app, m);
    if (!photos.length) {
      body.append(el('p', {}, 'ひみつきちで 📷 しゃしん ボタンを おすと ここに ならぶよ。'));
      return;
    }
    body.append(el('div', { class: 'album' }, ...photos.slice().reverse().map((p, i) => el('figure', { style: 'margin:0' },
      el('img', { src: p.d, alt: `${p.day}にちめの しゃしん` }),
      el('figcaption', { class: 'row' }, `${p.day}にちめ`,
        el('a', { class: 'btn small', href: p.d, download: `chikasheru-${p.day}.jpg` }, 'ほぞん'),
        button('けす', () => {
          const all = loadPhotos(app, m);
          all.splice(all.length - 1 - i, 1);
          try {
            app.storage.setItem(photoKey(m), JSON.stringify(all));
          } catch {
            // ignore
          }
          refreshPanel(null, render);
        }, 'btn small'))))));
  };
  openPanel('アルバム', render);
}

// ---------- settings ----------
export function openSettings(app) {
  const render = (body) => {
    const st = app.settings;
    const toggle = (label, key) => button(`${label}: ${st[key] ? 'オン' : 'オフ'}`, () => {
      st[key] = !st[key];
      app.saveSettings();
      refreshPanel(null, render);
    }, `btn ${st[key] ? 'mint' : ''}`);
    body.append(
      el('div', { class: 'row' }, toggle('おとを けす', 'muted'), toggle('おんがく', 'music'), toggle('うごき ひかえめ', 'reduced')),
      el('p', { class: 'note' }, 'セーブは じどうで ほぞんされるよ。ふつうモードと じゆうモードは べつべつに ほぞんされるよ。'),
    );
    if (app.state) {
      body.append(
        el('h3', {}, 'ファイルに ほぞん'),
        el('div', { class: 'row' },
          button('💾 ファイルに ほぞん', () => {
            const blob = new Blob([exportText(app.state)], { type: 'application/json' });
            const a = el('a', { href: URL.createObjectURL(blob), download: `chikasheru-${app.state.mode}-day${app.state.day}.json` });
            document.body.append(a);
            a.click();
            a.remove();
            toast('ファイルに ほぞんしたよ');
          }, 'btn main'),
          el('label', { class: 'btn', style: 'display:inline-grid;place-items:center' }, '📂 ファイルを よみこむ', el('input', {
            type: 'file', accept: 'application/json,.json', style: 'display:none', onchange: async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                const state = importText(await file.text());
                app.state = state;
                app.save(true);
                closePanel();
                toast('よみこんだよ！', 'good');
                app.go(state.player.where === 'town' ? 'town' : 'base', { arrive: true });
              } catch {
                toast('この ファイルは よみこめなかったよ');
              }
            },
          }))),
      );
    }
    body.append(el('p', { class: 'note' }, 'こうこく・かきん・ログインは ありません。データは この たんまつの ブラウザだけに ほぞんされます。'));
  };
  openPanel('せってい', render);
  void sfx;
  void roomPurpose;
}
