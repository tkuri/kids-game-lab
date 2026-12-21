// Room style (wallpaper, floor, light) and room name. Owned styles can be used in any room for free.
import { WALLS, FLOORS, LIGHTS, STAT_KEYS, STAT_LABELS, STAT_ICONS } from '../data/catalog.js';
import { roomStats, roomName, roomPurpose } from '../sim/score.js';
import { baseOfRoom } from '../sim/sky.js';
import { ROOM_NAME_MAX, renameRoom } from '../sim/base.js';
import { sfx } from '../audio.js';
import { el, openPanel, closePanel, refreshPanel, toast, button } from '../ui.js';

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

// Type a name or pick one. The panel closes at once so the new name plate is visible.
export function openRoomName(app, roomId, onChange, beforeChange) {
  const s = app.state;
  const base = baseOfRoom(s, roomId);
  const room = base?.rooms[roomId];
  if (!room) return;
  const choose = (name) => {
    beforeChange?.();
    const result = renameRoom(base, roomId, name);
    sfx('good');
    toast(result.name ? `「${result.name}」に したよ！` : `おまかせで「${roomName(s, roomId)}」に したよ`, 'pink');
    closePanel();
    onChange?.();
  };
  const input = el('input', {
    type: 'text', id: 'room-name', style: 'flex:1;min-width:0', maxlength: String(ROOM_NAME_MAX), autocomplete: 'off', enterkeyhint: 'done',
    placeholder: 'すきな なまえ', value: room.name || '', 'aria-label': 'へやの なまえ',
  });
  const form = el('form', {
    class: 'row',
    style: 'flex-wrap:nowrap',
    onsubmit: (e) => {
      e.preventDefault();
      choose(input.value);
    },
  }, input, el('button', { type: 'submit', class: 'btn main' }, 'きめる'));
  openPanel('へやの なまえ', (body) => {
    body.append(
      el('p', { class: 'say' }, `いまは「${roomName(s, roomId)}」。どんな なまえに する？`),
      form,
      el('p', { class: 'note' }, `${ROOM_NAME_MAX}もじまで。からっぽで きめると おまかせに なるよ。`),
      el('h3', { style: 'margin:12px 0 6px' }, 'ここから えらぶ'),
      el('div', { class: 'row' }, ...['', ...NAMES].map((name) => button(
        name || `おまかせ（${roomPurpose(s, roomId).name}）`,
        () => choose(name),
        `btn small ${(room.name || '') === name ? 'pink' : ''}`,
      ))),
    );
  });
  // With a mouse and keyboard, typing can start at once. On touch the keyboard would hide the choices.
  if (matchMedia('(pointer: fine)').matches) {
    input.focus({ preventScroll: true });
    input.select();
  }
}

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
    );
  };
  openPanel('へやの スタイル', render);
}
