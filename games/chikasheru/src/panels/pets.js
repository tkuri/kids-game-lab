// Pets: follow me / stay home, rename, give a treat. Pets never get sick or leave.
import { PETS } from '../data/world.js';
import { roomIds, roomSpan } from '../sim/base.js';
import { allBases, baseOfRoom } from '../sim/sky.js';
import { roomName } from '../sim/score.js';
import { sfx } from '../audio.js';
import { el, openPanel, refreshPanel, toast, button, petThumb, heartsText } from '../ui.js';

export function openPetPanel(app, onChange) {
  const s = app.state;
  const render = (body) => {
    if (!s.pets.length) {
      body.append(el('p', { class: 'say' }, 'まだ ペットが いないよ。まちの ペットやで であえるよ。ちかの どうくつにも ふしぎな いきものが ねむっているかも…？'));
      return;
    }
    const list = el('div', { class: 'list' });
    for (const p of s.pets) {
      const homeSel = el('select', { 'aria-label': 'すむ へや', style: 'min-height:40px;border-radius:12px;font-weight:800' },
        el('option', { value: '' }, 'どこでも'),
        ...allBases(s).filter((base) => base === s.base || s.sky.arrived).flatMap(roomIds).map((id) => el('option', { value: String(id), selected: p.home === id }, roomName(s, id))));
      homeSel.addEventListener('change', () => {
        p.home = homeSel.value ? Number(homeSel.value) : null;
        const base = baseOfRoom(s, p.home) || s.base;
        const span = p.home ? roomSpan(base, p.home) : null;
        if (span) Object.assign(p, { f: span.f, x: span.x0 + 1.5, where: base.kind === 'sky' ? 'sky' : 'base', follow: false });
        onChange?.();
        app.after();
      });
      list.append(el('div', { class: 'item' },
        petThumb(p.kind, 70, 56, { egg: p.egg }),
        el('div', { class: 'grow' },
          el('div', {}, `${p.name}（${PETS[p.kind].name}）`),
          el('div', { class: 'hearts' }, heartsText(p.hearts || 0)),
          p.egg ? el('div', { class: 'note' }, 'ねむると うまれるよ…') : null),
        el('div', { class: 'row', style: 'margin:0' },
          button(p.follow ? 'ついてきてる' : 'ついてきて', () => {
            p.follow = !p.follow;
            sfx('pop');
            onChange?.();
            app.after();
            refreshPanel(null, render);
          }, `btn small ${p.follow ? 'mint' : ''}`),
          homeSel,
          button('なまえ', () => {
            const name = prompt('あたらしい なまえ（8もじまで）', p.name);
            if (name && name.trim()) {
              p.name = name.trim().slice(0, 8);
              app.after();
              refreshPanel(null, render);
            }
          }, 'btn small'))));
    }
    body.append(list, el('p', { class: 'note' }, 'ペットを タップすると なでなで できるよ。'));
  };
  openPanel('ペット', render);
  void toast;
}
