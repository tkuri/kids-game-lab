import { ART_COLORS } from '../data/own-shop.js';

export const ART_SIZE = { shop: { w: 384, h: 320 }, goods: { w: 256, h: 256 } };
export const STAMPS = ['heart', 'star', 'flower', 'window', 'door', 'ribbon', 'eye', 'smile', 'cloud'];
export const BASES = ['house', 'tent', 'castle'];
export const MAX_POINTS = 4000;
export const MAX_OPS = 400;
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const inside = (n, limit) => Number.isInteger(n) && n >= 0 && n < limit;

// x と y を上位・下位9ビットずつに入れ、6ビットずつ保存する。
export function encodePoints(points) {
  let p = '';
  for (const { x, y } of points) {
    if (!inside(x, 512) || !inside(y, 512)) throw new RangeError('point');
    const n = (x << 9) | y;
    p += alphabet[n >> 12] + alphabet[(n >> 6) & 63] + alphabet[n & 63];
  }
  return p;
}

export function decodePoints(p) {
  if (typeof p !== 'string' || p.length % 3 || /[^A-Za-z0-9_-]/.test(p)) return [];
  const points = [];
  for (let i = 0; i < p.length; i += 3) {
    const n = alphabet.indexOf(p[i]) * 4096 + alphabet.indexOf(p[i + 1]) * 64 + alphabet.indexOf(p[i + 2]);
    points.push({ x: n >> 9, y: n & 511 });
  }
  return points;
}

export function thinPoints(points, distance = 2) {
  const kept = [];
  for (const point of points) {
    const last = kept.at(-1);
    if (!last || Math.hypot(point.x - last.x, point.y - last.y) >= distance) kept.push(point);
  }
  return kept;
}

const pointCount = (op) => op.p ? op.p.length / 3 : 0;

export function canAddOp(art, op) {
  return art.ops.length < MAX_OPS &&
    art.ops.reduce((sum, item) => sum + pointCount(item), pointCount(op)) <= MAX_POINTS;
}

export function isBlankArt(art) {
  return !art?.ops?.some(op => op.t !== 'erase');
}

function cleanOp({ t, c, w, p, s, x, y }, size, remaining) {
  if (t === 'base' && BASES.includes(s)) return { t, s };
  if (t !== 'erase' && !inside(c, ART_COLORS.length)) return null;
  const valid = (a, b) => inside(a, size.w) && inside(b, size.h);
  if (t === 'fill' && valid(x, y)) return { t, c, x, y };
  if (!Number.isInteger(w) || w < 1) return null;
  if (t === 'stamp' && w <= 256 && valid(x, y) && STAMPS.includes(s)) return { t, s, c, x, y, w };
  if ((t !== 'pen' && t !== 'erase') || w > 64 || typeof p !== 'string' || p.length > remaining * 3) return null;
  const points = decodePoints(p);
  if (!points.length || !points.every(point => valid(point.x, point.y))) return null;
  return t === 'pen' ? { t, c, w, p } : { t, w, p };
}

export function cleanArt(raw, kind) {
  const art = { v: 1, ops: [] };
  if (raw?.v !== 1 || !Array.isArray(raw.ops) || !Object.hasOwn(ART_SIZE, kind)) return art;
  let remaining = MAX_POINTS;
  for (const item of raw.ops) {
    if (!item || typeof item !== 'object') continue;
    const op = cleanOp(item, ART_SIZE[kind], remaining);
    if (!op) continue;
    art.ops.push(op);
    remaining -= pointCount(op);
    if (art.ops.length === MAX_OPS) break;
  }
  return art;
}
