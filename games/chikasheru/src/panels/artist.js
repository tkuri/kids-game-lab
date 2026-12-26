// The drawing table: pen, paint bucket, stamps and eraser. Used for shops and for the things they sell.
import { ART_COLORS } from '../data/own-shop.js';
import { ART_SIZE, STAMPS, MAX_POINTS, canAddOp, encodePoints, isBlankArt } from '../sim/art.js';
import { applyOp, artCanvas, drawStamp, drawStroke, paintArt, stampThumb } from '../render/art.js';
import { sfx } from '../audio.js';
import { $, el, icon, toast } from '../ui.js';

const TOOLS = [['pen', 'pencil', 'かく'], ['fill', 'bucket', 'ぬる'], ['stamp', 'stamp', 'スタンプ'], ['erase', 'eraser', 'けす']];
const PEN_WIDTHS = [4, 9, 18, 36];
const STAMP_WIDTHS = [40, 70, 110, 170];
const MIN_STEP = 2;
const FULL = 'いっぱい かいたね！ これいじょうは かけないよ';

// Opens over everything else. onDone(art) gets the finished drawing; leaving with やめる changes nothing.
export function openArtist({ title, kind, art = null, onDone, onCancel }) {
  const { w, h } = ART_SIZE[kind];
  const canvas = artCanvas(kind);
  const c = canvas.getContext('2d');
  const before = artCanvas(kind); // the picture as it was before the current stroke
  let ops = art ? art.ops.slice() : [];
  const undone = [];
  const done = [];
  let tool = 'pen';
  let size = 1;
  let color = 6;
  let stamp = 'heart';
  let stroke = null;
  let leaving = false;

  canvas.className = 'paper';
  canvas.setAttribute('aria-label', 'おえかきの かみ');
  paintArt(canvas, ops);

  function keep() {
    const b = before.getContext('2d');
    b.save();
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.clearRect(0, 0, before.width, before.height);
    b.drawImage(canvas, 0, 0);
    b.restore();
  }

  function putBack() {
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(before, 0, 0);
    c.restore();
  }

  // Every change goes through here, so undo always has the state just before it.
  function change(next) {
    done.push(ops);
    undone.length = 0;
    ops = next;
    leaving = false;
    buildTools();
  }

  function add(op) {
    if (!canAddOp({ ops }, op)) {
      toast(FULL);
      sfx('bad');
      return;
    }
    applyOp(c, op);
    change([...ops, op]);
  }

  function step(from, to) {
    if (!from.length) return;
    to.push(ops);
    ops = from.pop();
    paintArt(canvas, ops);
    sfx('tap');
    buildTools();
  }

  function gridPoint(e) {
    const r = canvas.getBoundingClientRect();
    const place = (v, max) => Math.max(0, Math.min(max - 1, Math.round(v * max)));
    return { x: place((e.clientX - r.left) / r.width, w), y: place((e.clientY - r.top) / r.height, h) };
  }

  function preview() {
    putBack();
    if (tool === 'stamp') {
      const p = stroke.points.at(-1);
      drawStamp(c, stamp, ART_COLORS[color], p.x, p.y, STAMP_WIDTHS[size]);
    } else {
      drawStroke(c, stroke.points, PEN_WIDTHS[size], tool === 'erase' ? null : ART_COLORS[color]);
    }
  }

  canvas.addEventListener('pointerdown', (e) => {
    // A second finger or a resting palm must not add a line across the picture.
    if (stroke || (e.pointerType === 'mouse' && e.button)) return;
    e.preventDefault();
    const p = gridPoint(e);
    if (tool === 'fill') {
      add({ t: 'fill', c: color, x: p.x, y: p.y });
      sfx('splash');
      return;
    }
    canvas.setPointerCapture?.(e.pointerId);
    const used = ops.reduce((sum, op) => sum + (op.p ? op.p.length / 3 : 0), 0);
    stroke = { id: e.pointerId, points: [p], left: MAX_POINTS - used - 1 };
    keep();
    preview();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stroke?.id) return;
    if (tool === 'stamp') {
      stroke.points = [gridPoint(e)];
      preview();
      return;
    }
    // Fast strokes report several points per frame.
    const moves = e.getCoalescedEvents?.() || [];
    for (const move of moves.length ? moves : [e]) {
      const p = gridPoint(move);
      const last = stroke.points.at(-1);
      if (stroke.left <= 0 || Math.hypot(p.x - last.x, p.y - last.y) < MIN_STEP) continue;
      stroke.points.push(p);
      stroke.left -= 1;
    }
    preview();
  });

  function finishStroke(e) {
    if (e.pointerId !== stroke?.id) return;
    const { points } = stroke;
    stroke = null;
    putBack();
    if (e.type === 'pointercancel') return;
    if (tool === 'stamp') {
      add({ t: 'stamp', s: stamp, c: color, x: points[0].x, y: points[0].y, w: STAMP_WIDTHS[size] });
      sfx('place');
      return;
    }
    const p = encodePoints(points);
    add(tool === 'erase' ? { t: 'erase', w: PEN_WIDTHS[size], p } : { t: 'pen', c: color, w: PEN_WIDTHS[size], p });
  }
  canvas.addEventListener('pointerup', finishStroke);
  canvas.addEventListener('pointercancel', finishStroke);

  // ---------- buttons ----------
  const tools = el('div', { class: 'artist-tools' });

  function choice(on, label, attrs, onPick, ...children) {
    return el('button', {
      type: 'button', class: on ? 'on' : '', 'aria-label': label, 'aria-pressed': String(on), ...attrs,
      onclick: () => {
        if (stroke) return;
        onPick();
        sfx('pick');
        buildTools();
      },
    }, ...children);
  }

  function buildTools() {
    const focus = document.activeElement?.closest?.('.artist-tools')
      ? document.activeElement.getAttribute('aria-label') : null;
    const kinds = el('div', { class: 'artist-row kinds' }, ...TOOLS.map(([id, name, label]) => choice(
      tool === id, label, { 'data-tool': id }, () => { tool = id; }, icon(name, 30), el('span', {}, label),
    )));
    const widths = el('div', { class: 'artist-row widths' }, ...PEN_WIDTHS.map((width, i) => choice(
      size === i, `ふとさ ${i + 1}`, { 'data-size': i }, () => { size = i; },
      el('i', { class: 'dot', style: `width:${7 + i * 7}px;height:${7 + i * 7}px` }),
    )));
    const colors = el('div', { class: 'artist-row colors' }, ...ART_COLORS.map((hex, i) => choice(
      color === i, `いろ ${i + 1}`, { 'data-color': i, style: `background:${hex}` }, () => { color = i; },
    )));
    const stamps = el('div', { class: 'artist-row stamps' }, ...STAMPS.map((id) => choice(
      stamp === id, `スタンプ ${id}`, { 'data-stamp': id }, () => { stamp = id; }, stampThumb(id, ART_COLORS[color], 36),
    )));
    tools.replaceChildren(
      kinds,
      ...(tool === 'fill' ? [] : [widths]),
      ...(tool === 'stamp' ? [stamps] : []),
      ...(tool === 'erase' ? [] : [colors]),
    );
    undoButton.disabled = !done.length;
    redoButton.disabled = !undone.length;
    clearButton.disabled = !ops.length;
    if (focus) tools.querySelector(`[aria-label="${focus}"]`)?.focus();
  }

  const round = (name, label, action, onClick) => el('button', {
    type: 'button', class: 'round', 'aria-label': label, 'data-action': action, onclick: onClick,
  }, icon(name, 26));
  const undoButton = round('undo', 'ひとつ もどす', 'undo', () => step(done, undone));
  const redoButton = round('redo', 'もどすのを やめる', 'redo', () => step(undone, done));
  const clearButton = round('trash', 'ぜんぶ けす', 'clear', () => {
    change([]);
    paintArt(canvas, ops);
    toast('まっしろに したよ。「もどす」で もとに もどせるよ');
  });

  function close() {
    document.removeEventListener('keydown', onKey, true);
    root.remove();
  }

  function cancel() {
    // The first tap only asks, so a slip of the finger does not lose a drawing.
    if (done.length && !leaving) {
      leaving = true;
      toast('かいた えが きえちゃうよ。やめるなら もういちど おしてね', 'pink');
      return;
    }
    close();
    onCancel?.();
  }

  function finish() {
    if (stroke) return;
    if (isBlankArt({ ops })) {
      toast('なにか かいてみよう！ スタンプでも いいよ');
      sfx('bad');
      return;
    }
    sfx('good');
    close();
    onDone({ v: 1, ops });
  }

  // Keys must not reach the town below while drawing.
  function onKey(e) {
    e.stopPropagation();
    if (e.key === 'Escape') cancel();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (stroke) return;
      if (e.shiftKey) step(undone, done);
      else step(done, undone);
    }
  }
  document.addEventListener('keydown', onKey, true);

  const root = el('div', { id: 'artist', class: kind, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    el('header', {},
      el('button', { type: 'button', class: 'btn', 'data-action': 'cancel', onclick: cancel }, 'やめる'),
      el('h2', {}, title),
      el('button', { type: 'button', class: 'btn main', 'data-action': 'done', onclick: finish }, 'できた！')),
    el('div', { class: 'artist-paper', style: `--ratio:${w / h}` }, canvas),
    el('div', { class: 'artist-side' }, el('div', { class: 'artist-row history' }, undoButton, redoButton, clearButton), tools));
  // Old messages would lie on top of the paper.
  $('#toasts').replaceChildren();
  $('#app').append(root);
  buildTools();
  root.querySelector('[data-tool="pen"]').focus({ preventScroll: true });
}
