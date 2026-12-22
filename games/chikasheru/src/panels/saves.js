// Choosing a save. Every "はじめから" makes another one, so nobody's base is lost.
import { listSlots, deleteSlot, MAX_SLOTS } from '../sim/save.js';
import { baseLevel, roomCount } from '../sim/score.js';
import { sfx } from '../audio.js';
import { el, openPanel, refreshPanel, closePanel, icon, iconButton, button, personThumb } from '../ui.js';

const ago = (time) => {
  if (!time) return '';
  const days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(time).setHours(0, 0, 0, 0)) / 86400000);
  return days <= 0 ? 'きょう' : days === 1 ? 'きのう' : `${days}にちまえ`;
};

function facts(state) {
  const fact = (name, value) => el('span', { class: 'fact' }, icon(name, 20), value);
  return el('span', { class: 'facts' },
    fact('sun', `${state.day}にちめ`),
    fact('star', `Lv.${baseLevel(state).lv}`),
    fact('home', `${roomCount(state)}へや`),
    state.mode === 'creator' ? null : fact('coin', state.money.toLocaleString('ja-JP')));
}

function saveCard(entry, onPick) {
  const { state, savedAt, slot } = entry;
  if (!state) return el('div', { class: 'save-card broken' }, icon('lock', 40), 'よみこめない データ（のこしてあるよ）');
  const inside = [personThumb(state.player.look, 84, 92, { action: 'wave' }), el('span', { class: 'grow' }, facts(state), el('span', { class: 'note' }, ago(savedAt)))];
  if (!onPick) return el('div', { class: 'save-card' }, ...inside, icon('done', 28));
  return el('button', { type: 'button', class: 'save-card', 'data-slot': slot, onclick: () => onPick(entry) }, ...inside, icon('play', 34));
}

// Continue: straight in when there is only one save, otherwise pick a picture.
export function continueGame(app, mode) {
  const saves = listSlots(app.storage, mode);
  if (saves.length <= 1) {
    app.startGame(mode);
    return;
  }
  openPanel('どの きちで あそぶ？', (body) => {
    body.append(el('div', { class: 'saves' }, ...saves.map((entry) => saveCard(entry, ({ slot }) => {
      closePanel();
      app.startGame(mode, { slot });
    }))));
  }, { icon: 'home' });
}

export function openNewGame(app) {
  const saves = listSlots(app.storage, 'normal');
  if (!saves.length) {
    app.startGame('normal', { fresh: true });
    return;
  }
  if (saves.length >= MAX_SLOTS) {
    openSavesFull(app, 'normal');
    return;
  }
  openPanel('あたらしい きちを つくる？', (body) => {
    body.append(
      el('p', { class: 'say' }, 'いままでの きちは きえないよ！'),
      el('div', { class: 'saves small' }, ...saves.map((entry) => saveCard(entry))),
      el('div', { class: 'row center' },
        iconButton('new', 'あたらしく はじめる', () => app.startGame('normal', { fresh: true }), 'btn main big', { 'data-action': 'new-game' }),
        button('やめる', () => closePanel())),
    );
  }, { icon: 'new' });
}

// Only when every slot is in use may a save be removed, one at a time and after a second question.
export function openSavesFull(app, mode) {
  let doomed = null;
  const render = (body) => {
    const saves = listSlots(app.storage, mode);
    if (doomed) {
      body.append(
        el('p', { class: 'say' }, 'ほんとうに けす？ もう もどせないよ。'),
        saveCard(doomed),
        el('div', { class: 'row center' },
          button('のこす', () => {
            doomed = null;
            refreshPanel(null, render);
          }, 'btn main big'),
          iconButton('trash', 'けす', () => {
            deleteSlot(app.storage, mode, doomed.slot);
            sfx('pop');
            closePanel();
            app.startGame(mode, { fresh: true });
          }, 'btn')),
      );
      return;
    }
    body.append(
      el('p', { class: 'say' }, `きちは ${MAX_SLOTS}こまで。あたらしく つくるなら 1つ えらんで けしてね。`),
      el('div', { class: 'saves' }, ...saves.map((entry) => el('div', { class: 'save-row' }, saveCard(entry), iconButton('trash', 'けす', () => {
        doomed = entry;
        refreshPanel(null, render);
      }, 'btn small')))),
    );
  };
  openPanel('きちが いっぱい', render, { icon: 'home' });
}
