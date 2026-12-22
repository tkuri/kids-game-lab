// Small DOM helpers: elements, the panel sheet, toasts and item thumbnails.
import { FURNITURE } from './data/catalog.js';
import { drawItem } from './render/furniture.js';
import { drawPerson, drawPet } from './render/character.js';
import { drawIcon } from './render/icons.js';

export const $ = (sel) => document.querySelector(sel);

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'style') node.style.cssText = v;
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    if (c instanceof Node) node.append(c);
    else if (tag === 'option') node.append(String(c));
    else node.append(...withIcons(String(c)));
  }
  return node;
}

// Emoji look different (or black and white) on every device, so known ones are swapped for our own pictures.
const EMOJI = {
  '🎒': 'bag', '🐾': 'pet', '⭐': 'star', '🎯': 'target', '📖': 'book', '📷': 'photo', '🏅': 'medal', '⚙': 'gear', '🏠': 'home',
  '🪙': 'coin', '🎁': 'gift', '💎': 'chic', '🪜': 'ladder', '✨': 'sparkle', '🔒': 'lock', '💼': 'work', '🙏': 'request', '❗': 'request',
  '☁': 'puff', '🌱': 'new', '⛏': 'dig', '⛏️': 'dig', '🗺': 'map', '🏙': 'town', '🌳': 'park', '🌅': 'sun', '🎵': 'music', '🔇': 'sound',
  '💾': 'save', '📂': 'load', '🔐': 'secret', '♥': 'heart', '♡': 'heartoff', '⚡': 'cool', '✿': 'chic', '★': 'star', '◆': 'rare',
  '🌈': 'rainbow', '🐳': 'whale', '🧭': 'fly', '🔨': 'work', '📡': 'target', '🍳': 'shop:cafe', '🍰': 'cozy', '💧': 'puff',
  '🍞': 'shop:pan', '☕': 'shop:cafe', '🌸': 'shop:hana', '🏪': 'shop:konbini', '🍦': 'shop:ice', '👗': 'shop:fuku', '🛋️': 'shop:kagu',
  '🎀': 'shop:zakka', '🎮': 'shop:game', '💻': 'shop:techno', '🔮': 'shop:himitsu', '🤖': 'shop:toy', '🚗': 'car', '⬆': 'up', '✔': 'done',
};
const EMOJI_PATTERN = new RegExp(`(${Object.keys(EMOJI).sort((a, b) => b.length - a.length).join('|')})\uFE0F?`, 'gu');

function withIcons(str) {
  return str.split(EMOJI_PATTERN).map((part) => (EMOJI[part] ? icon(EMOJI[part], 22, 'inline') : part)).filter((part) => part !== '');
}

export function button(label, onClick, cls = 'btn', attrs = {}) {
  return el('button', { class: cls, type: 'button', onclick: onClick, ...attrs }, label);
}

// A drawn picture, sharp on every screen. It is decoration: the button's text or label names the action.
export function icon(name, size = 28, cls = '') {
  const c = document.createElement('canvas');
  const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
  // A little margin keeps outlines and sparkles from being cut off.
  const box = Math.round(size * 1.16);
  c.width = box * dpr;
  c.height = box * dpr;
  c.className = `icon ${cls}`;
  c.style.cssText = `width:${box}px;height:${box}px`;
  c.setAttribute('aria-hidden', 'true');
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  drawIcon(ctx, name, box / 2, box / 2, size);
  return c;
}

export function iconButton(name, label, onClick, cls = 'btn', attrs = {}) {
  return el('button', { class: `${cls} with-icon`, type: 'button', onclick: onClick, ...attrs }, icon(name, 26), el('span', {}, label));
}

// A bottom-bar button: a big picture with a short word under it.
export function barButton(name, label, onClick, cls = '', action = label, aria = null) {
  return el('button', { type: 'button', class: cls, onclick: onClick, 'data-action': action, 'aria-label': aria }, icon(name, 34, 'ico'), el('span', {}, label));
}

// A square tile for menus and maps. `badge` is a small picture in the corner.
export function tile(name, label, onClick, { badge, cls = '', aria, size = 44, pic, attrs = {} } = {}) {
  return el('button', { type: 'button', class: `tile ${cls}`, onclick: onClick, 'aria-label': aria, ...attrs },
    pic || icon(name, size), el('span', {}, label), badge ? icon(badge, 20, 'badge') : null);
}

// Tabs made of a picture and a word. entries: [id, icon, label]
export function iconTabs(entries, current, onPick, cls = '') {
  return el('div', { class: `tabs-line ${cls}` }, ...entries.map(([id, name, label]) => el('button', {
    type: 'button', class: `with-icon ${current === id ? 'on' : ''}`, 'data-tab': id, 'aria-pressed': String(current === id), onclick: () => onPick(id),
  }, icon(name, 24), el('span', {}, label))));
}

export function moneyLabel(n) {
  return el('span', { class: 'money' }, icon('coin', 20), n.toLocaleString('ja-JP'), el('small', {}, 'えん'));
}

export function heartRow(n, max = 5) {
  return el('span', { class: 'heart-row', role: 'img', 'aria-label': `ハート ${n}` }, ...Array.from({ length: max }, (_, i) => icon(i < n ? 'heart' : 'heartoff', 16)));
}

let panelClose = null;

export function openPanel(title, build, { onClose, icon: name } = {}) {
  const panel = $('#panel');
  $('#panel-title').replaceChildren(...(name ? [icon(name, 30)] : []), title);
  const body = $('#panel-body');
  body.replaceChildren();
  panelClose = onClose || null;
  panel.hidden = false;
  build(body);
  body.scrollTop = 0;
  $('#panel-close').focus({ preventScroll: true });
}

export function refreshPanel(title, build) {
  if ($('#panel').hidden) return;
  const body = $('#panel-body');
  const top = body.scrollTop;
  if (title) $('#panel-title').textContent = title;
  // Scrolled tab rows keep their place too, or the tapped tab would jump away.
  const rows = [...body.querySelectorAll('.tabs-line')].map((row) => row.scrollLeft);
  body.replaceChildren();
  build(body);
  body.querySelectorAll('.tabs-line').forEach((row, i) => { row.scrollLeft = rows[i] || 0; });
  body.scrollTop = top;
}

export function closePanel() {
  const panel = $('#panel');
  if (panel.hidden) return;
  panel.hidden = true;
  const cb = panelClose;
  panelClose = null;
  cb?.();
}

export function panelOpen() {
  return !$('#panel').hidden;
}

export function toast(message, kind = '') {
  const box = $('#toasts');
  const t = el('div', { class: `toast ${kind}` }, message);
  box.append(t);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => t.remove(), kind ? 3600 : 2600);
}

// A small canvas thumbnail of a furniture item.
export function itemThumb(id, color, w = 120, h = 84) {
  const def = FURNITURE[id];
  const c = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = w * dpr;
  c.height = h * dpr;
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  const scale = Math.min((w - 8) / (def.w * 48), (h - 6) / (def.h * 48), 1.2);
  const pw = def.w * 48;
  const ph = def.h * 48;
  ctx.translate(w / 2 - (pw * scale) / 2, h - 3 - ph * scale);
  ctx.scale(scale, scale);
  drawItem(ctx, def, color || def.colors[0], 0, 0, pw, ph, { t: 0 });
  return c;
}

export function personThumb(look, w = 120, h = 120, pose = {}) {
  const c = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = w * dpr;
  c.height = h * dpr;
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  drawPerson(ctx, w / 2, h - 6, h / 82, look, { t: 0, ...pose });
  return c;
}

// Head and shoulders, for choosing hair and accessories.
export function headThumb(look, size = 84) {
  const c = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = size * dpr;
  c.height = size * dpr;
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  const s = size / 82;
  drawPerson(ctx, size / 2, size * 0.56 + 70 * 0.74 * s, s, look, { t: 0 });
  return c;
}

export function petThumb(kind, w = 90, h = 70, pose = {}) {
  const c = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = w * dpr;
  c.height = h * dpr;
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  drawPet(ctx, w / 2, h - 6, h / 50, kind, { t: 0, ...pose });
  return c;
}

export function yen(n) {
  return `${Math.round(n).toLocaleString('ja-JP')}えん`;
}

export function heartsText(n, max = 5) {
  return '♥'.repeat(n) + '♡'.repeat(Math.max(0, max - n));
}
