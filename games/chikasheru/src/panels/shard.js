// "にじのかけらは どこ？" A small map of the player's own underground, with the veins marked on it.
import { TOOLS } from '../data/catalog.js';
import { ISLANDS } from '../sim/flight.js';
import { bestTool, nearestVein, veinSpots, VEIN_FLOORS, colsOf } from '../sim/base.js';
import { rainbowShard, drawIcon } from '../render/icons.js';
import { box, circ, glow, line, text, OUT } from '../render/paint.js';
import { el, openPanel, closePanel, icon, iconButton } from '../ui.js';

const ROCK = ['#b98a5e', '#b98a5e', '#9a9aa8', '#9a9aa8', '#7a7396', '#7a7396', '#a58bd8', '#a58bd8'];

function depthMap(state) {
  const W = 360;
  const H = 236;
  const canvas = el('canvas', { class: 'depth-map', width: W * 2, height: H * 2, role: 'img', 'aria-label': 'にじのかけらが ある ちかの ちず' });
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  const { base } = state;
  const left = 46;
  const top = 26;
  const cw = (W - left - 8) / colsOf(base);
  const ch = (H - top) / base.grid.length;
  c.save();
  c.beginPath();
  c.roundRect(1, 1, W - 2, H - 2, 14);
  c.clip();
  box(c, 0, 0, W, H, 0, '#8fd6ff', null);
  box(c, 2, top - 6, W - 4, 8, 3, '#79c95a', null);
  base.grid.forEach((row, f) => {
    const y = top + f * ch;
    box(c, 3, y, W - 6, ch, 0, ROCK[f], null);
    const vein = VEIN_FLOORS.includes(f);
    text(c, `${f + 1}かい`, 24, y + ch / 2, { size: 12, color: vein ? '#fff3a8' : '#ffffffcc' });
    row.forEach((v, b) => {
      if (v !== 0) box(c, left + b * cw, y + 2, cw, ch - 4, 2, v > 0 ? '#ffe9b8' : '#5b3a2c', null);
    });
  });
  c.restore();
  box(c, 1, 1, W - 2, H - 2, 14, null, OUT, 2);
  const at = ({ f, b }) => [left + (b + 0.5) * cw, top + (f + 0.5) * ch];
  const near = nearestVein(state);
  if (near) {
    c.setLineDash([5, 5]);
    line(c, ...at(near.from), ...at(near), '#fff6b0', 2.6);
    c.setLineDash([]);
  }
  for (const spot of veinSpots(state)) {
    const [x, y] = at(spot);
    glow(c, x, y, 19, '#ffffff', 0.85);
    rainbowShard(c, x, y, 11);
  }
  if (state.player.where !== 'sky') {
    const [x, y] = at({ f: Math.max(0, state.player.f), b: state.player.x / 3 - 0.5 });
    circ(c, x, y, 6, '#ff7bb5', '#fff', 2);
  }
  drawIcon(c, 'home', left + 4.4 * cw, 13, 20);
  return canvas;
}

export function openShardGuide(app) {
  const s = app.state;
  const have = s.inv.treasures.rainbow_shard || 0;
  const near = nearestVein(s);
  const tool = bestTool(s);
  const need = TOOLS[2];
  const island = ISLANDS.find((i) => i.shards);
  const islandReady = s.sky.arrived && !s.daily.islands.includes(island.id);
  openPanel('にじのかけらは どこ？', (body) => {
    body.append(depthMap(s));
    const step = (ok, name, label) => el('div', { class: `step ${ok ? 'ok' : ''}` }, icon(name, 40), el('span', {}, label), ok ? icon('done', 22, 'badge') : null);
    if (near) {
      body.append(el('div', { class: 'steps' },
        step(tool.tier >= need.tier, need.id, need.name),
        step(near.steps <= 1, 'down', `ちか ${near.f + 1}かい`),
        step(false, 'shard', 'ひかる いわ')));
    }
    body.append(el('div', { class: 'row center' },
      near ? iconButton('look', 'ばしょを みる', () => {
        closePanel();
        app.showBlock(near);
      }, 'btn main big', { 'data-action': 'show-shard' }) : null,
      s.sky.arrived ? iconButton('rainbow', islandReady ? 'にじの しまで もらう' : 'にじの しまは また あした', () => {
        closePanel();
        app.go('flight', { target: { x: island.x, y: island.y } });
      }, 'btn pink big', { disabled: !islandReady }) : null));
    body.append(el('p', { class: 'note center' }, `もっている かず： ${have}こ`));
  }, { icon: 'shard' });
}
