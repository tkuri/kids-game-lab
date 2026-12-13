// Room style: wallpaper, floor, light and name. Owned styles can be used in any room for free.
import { WALLS, FLOORS, LIGHTS, STAT_KEYS, STAT_LABELS, STAT_ICONS } from '../data/catalog.js';
import { roomStats, roomName, roomPurpose } from '../sim/score.js';
import { baseOfRoom } from '../sim/sky.js';
import { sfx } from '../audio.js';
import { el, openPanel, refreshPanel, toast, button } from '../ui.js';

const WALL_SWATCH = {
  cream: '#fff3df', pink_heart: '#ffd9e6', stripe_mint: '#b8ecd9', dot_lavender: '#ebe3ff', wood_panel: '#e7c49a', brick: '#e8a183',
  cyber: '#251f4d', metal: '#c8d1de', starry: '#2b2d6b', ocean: '#9fdcf3', forest: '#d6f0c8', candy: '#ffc2da', castle: '#f3e6ff',
  cloud: '#cfe9ff', cave: '#c99d74', crystal: '#5b4a96',
};
const FLOOR_SWATCH = {
  wood: '#c98d58', pink_tile: '#ffc0d6', checker: '#3c3f58', carpet: '#7fa0d8', metal: '#aab6c8', stone: '#b9b0a2', grass: '#8fd47a',
  marble: '#f2eee8', glow: '#3d3a6e', cave: '#a77f5b',
};
const NAMES = ['しんしつ', 'リビング', 'ゲームルーム', 'カフェ', 'ひみつの しれいしつ', 'ちかていえん', 'うちゅうきち', 'ペットルーム', 'おひめさまの へや', 'まほうの へや', 'あそびば', 'ないしょの へや'];

export function openRoomStyle(app, roomId, onChange, beforeChange) {
  const s = app.state;
  const room = baseOfRoom(s, roomId)?.rooms[roomId];
  if (!room) return;
  const render = (body) => {
    const { stats, bonuses } = roomStats(s, roomId);
    const section = (title, table, owned, key, swatch) => {
      const wrap = el('div', { class: 'swatches' });
      for (const [id, def] of Object.entries(table)) {
        const have = room[key] === id || owned.includes(id) || s.mode === 'creator';
        if (!have && (def.found || def.price === undefined)) continue;
        if (!have) continue;
        const color = swatch[id] || def.color;
        wrap.append(el('button', {
          type: 'button', title: def.name, 'aria-label': def.name, class: room[key] === id ? 'on' : '',
          style: `background:${color === 'rainbow' ? 'conic-gradient(red,orange,yellow,lime,cyan,blue,magenta,red)' : color}`,
          onclick: () => {
            beforeChange?.();
            room[key] = id;
            s.stats.styled = (s.stats.styled || 0) + 1;
            sfx('place');
            onChange?.();
            refreshPanel(null, render);
          },
        }));
      }
      const missing = Object.values(table).filter((d) => !d.found && d.price > 0).length - owned.filter((o) => table[o]?.price > 0).length;
      return el('div', {}, el('h3', { style: 'margin:12px 0 6px' }, title), wrap, s.mode !== 'creator' && missing > 0 ? el('p', { class: 'note' }, `ほかの ${title}は まちの かぐやで かえるよ`) : null);
    };
    body.append(
      el('p', { class: 'say' }, `「${roomName(s, roomId)}」 ${bonuses.length ? `✨${bonuses.join('・')}` : ''}`),
      el('div', { class: 'row' }, ...STAT_KEYS.map((k) => el('span', { class: 'chip', style: 'min-height:34px;font-size:14px' }, `${STAT_ICONS[k]} ${STAT_LABELS[k]} ${stats[k]}`))),
      section('かべがみ', WALLS, s.inv.walls, 'wall', WALL_SWATCH),
      section('ゆか', FLOORS, s.inv.floors, 'floor', FLOOR_SWATCH),
      section('ライト・てんじょう', LIGHTS, s.inv.lights, 'light', {}),
      el('h3', { style: 'margin:12px 0 6px' }, 'へやの なまえ'),
      el('div', { class: 'row' }, ...['', ...NAMES].map((n) => button(n || `おまかせ（${roomPurpose(s, roomId).name}）`, () => {
        beforeChange?.();
        room.name = n;
        sfx('pick');
        onChange?.();
        refreshPanel(null, render);
      }, `btn small ${room.name === n ? 'pink' : ''}`))),
      el('div', { class: 'row' },
        el('input', { type: 'text', maxlength: '12', placeholder: 'じぶんで つける', value: NAMES.includes(room.name) ? '' : room.name || '', 'aria-label': 'へやの なまえ', id: 'room-name' }),
        button('きめる', () => {
          const v = document.querySelector('#room-name').value.trim().slice(0, 12);
          beforeChange?.();
          room.name = v;
          toast(v ? `「${v}」に したよ` : 'おまかせに したよ');
          onChange?.();
          refreshPanel(null, render);
        }, 'btn small main')),
    );
  };
  openPanel('へやの スタイル', render);
}
