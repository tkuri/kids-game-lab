import { CARS, CAR_COLORS, WALK_SPEED } from '../data/cars.js';
import { drawCar } from '../render/car.js';
import { buyCar } from '../sim/progress.js';
import { button, el, yen, toast, closePanel, icon } from '../ui.js';
import { sfx } from '../audio.js';

function preview(state, car) {
  const canvas = el('canvas', { width: 360, height: 212 });
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  drawCar(ctx, 90, 101, car, {
    look: state.player.look, pet: state.pets.find((p) => p.follow && !p.egg)?.kind, t: 1,
  });
  return canvas;
}

export function carList(app, ride, ownedOnly = false) {
  const s = app.state;
  const free = s.mode === 'creator';
  const grid = el('div', { class: 'cars' });
  const wallet = el('b', { class: 'money' });
  function refresh(bought) {
    wallet.replaceChildren(...(free ? [] : [icon('coin', 20), yen(s.money)]));
    grid.replaceChildren();
    for (const car of CARS) {
      const owned = s.garage.cars.find((item) => item.id === car.id);
      if (ownedOnly && !owned) continue;
      const ratio = (car.speed / WALK_SPEED).toFixed(1);
      const card = el('div', { class: 'card', 'data-car': car.id },
        preview(s, owned || car),
        el('b', {}, car.name),
        el('span', { class: 'price' }, yen(car.price)),
        el('div', { class: 'meter', 'aria-label': 'はやさ ' + car.rank },
          ...Array.from({ length: 6 }, (_, i) => icon('cool', 16, i < car.rank ? '' : 'off'))),
        el('span', {}, 'はやさ ' + ratio + 'ばい'));
      if (owned) {
        card.append(button(bought === car.id ? 'のってみる！' : 'これに のる', () => {
          closePanel();
          ride(car.id);
        }, 'btn mint'), button('いろを かえる', () => {
          const next = (CAR_COLORS.indexOf(owned.color) + 1) % CAR_COLORS.length;
          owned.color = CAR_COLORS[next];
          card.querySelector('canvas').replaceWith(preview(s, owned));
          app.save();
        }));
      } else if (!free && s.money < car.price) {
        card.append(el('span', { class: 'shortfall' }, 'あと ' + yen(car.price - s.money) + ' だよ'));
      } else {
        card.append(button(free ? 'もらう' : 'かう', () => {
          const result = buyCar(s, car.id);
          if (!result.ok) return toast(result.reason);
          sfx('coin');
          app.after();
          refresh(car.id);
          grid.querySelector('[data-car="' + car.id + '"] .mint').focus();
        }, 'btn main'));
      }
      grid.append(card);
    }
  }
  refresh();
  return el('div', {}, ownedOnly ? null : wallet, grid);
}
