// Dress-up: hair style and colour, outfit and colour, accessory and shoes. Changes show right away.
import { HAIR_STYLES, HAIR_COLORS, OUTFITS, OUTFIT_COLORS, ACCESSORIES, SHOES } from '../data/world.js';
import { sfx } from '../audio.js';
import { el, openPanel, refreshPanel, button, personThumb } from '../ui.js';

export function openDress(app) {
  const s = app.state;
  const look = s.player.look;
  const change = (k, v) => {
    look[k] = v;
    s.stats.dressed = (s.stats.dressed || 0) + 1;
    sfx('pick');
    app.after();
    refreshPanel(null, render);
  };
  const choices = (title, entries, key) => el('div', {},
    el('h3', { style: 'margin:10px 0 6px' }, title),
    el('div', { class: 'row' }, ...entries.map(([id, name]) => button(name, () => change(key, id), `btn small ${look[key] === id ? 'pink' : ''}`))));
  const colors = (title, list, key) => el('div', {},
    el('h3', { style: 'margin:10px 0 6px' }, title),
    el('div', { class: 'swatches' }, ...list.map((c) => el('button', { type: 'button', 'aria-label': c, class: look[key] === c ? 'on' : '', style: `background:${c}`, onclick: () => change(key, c) }))));
  const render = (body) => {
    const have = (list, id) => s.mode === 'creator' || list.includes(id);
    body.append(
      el('div', { class: 'keeper' }, personThumb(look, 120, 120, { action: 'cheer', t: 0.3 }), el('div', { class: 'say' }, 'すきな コーデに しよう！ かわいくても かっこよくても OK！')),
      choices('かみがた', Object.entries(HAIR_STYLES), 'hair'),
      colors('かみの いろ', HAIR_COLORS, 'hairColor'),
      choices('ふく', Object.entries(OUTFITS).filter(([id]) => have(s.inv.outfits, id)).map(([id, o]) => [id, o.name]), 'outfit'),
      colors('ふくの いろ', OUTFIT_COLORS, 'outfitColor'),
      choices('アクセサリー', Object.entries(ACCESSORIES).filter(([id]) => have(s.inv.accs, id)).map(([id, a]) => [id, a.name]), 'acc'),
      choices('くつ', Object.entries(SHOES).filter(([id]) => have(s.inv.shoes, id)), 'shoes'),
      el('p', { class: 'note' }, 'ふくや・どうぐや・テクノやで ふくが ふえるよ。おしごとで レベル2に なると せいふくが もらえるよ。'),
    );
  };
  openPanel('きせかえ', render);
}
