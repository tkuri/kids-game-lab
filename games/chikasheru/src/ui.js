// Small DOM helpers: elements, the panel sheet, toasts and item thumbnails.
import { FURNITURE } from './data/catalog.js';
import { drawItem } from './render/furniture.js';
import { drawPerson, drawPet } from './render/character.js';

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
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

export function button(label, onClick, cls = 'btn', attrs = {}) {
  return el('button', { class: cls, type: 'button', onclick: onClick, ...attrs }, label);
}

let panelClose = null;

export function openPanel(title, build, { onClose } = {}) {
  const panel = $('#panel');
  $('#panel-title').textContent = title;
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
  body.replaceChildren();
  build(body);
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
