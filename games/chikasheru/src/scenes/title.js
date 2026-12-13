// Title screen: the logo, a peek into a finished secret base, and big buttons.
import { FURNITURE } from '../data/catalog.js';
import { hasSlot } from '../sim/save.js';
import { drawItem } from '../render/furniture.js';
import { drawPerson, drawPet } from '../render/character.js';
import { drawSkyHouse } from '../render/sky-house.js';
import { box, circ, line, text, glow, sparkle, heart, star, shade } from '../render/paint.js';
import { $, el, openPanel, button } from '../ui.js';
import { openSettings, openAlbum, openCollection } from '../panels/menu.js';
import { defaultLook } from '../sim/state.js';

const ROOMS = [
  { wall: '#ffd9e6', items: [['bed_small', 0, 0, 'pink'], ['plush_bear', 1, 1, 'pink'], ['curtain', 0, 1, 'pink'], ['star_lamp', 2, 0, 'yellow']] },
  { wall: '#2a2552', items: [['pc_desk', 0, 0, 'black'], ['pc', 0, 1, 'neon'], ['gaming_chair', 2, 0, 'lavender'], ['neon', 1, 2, 'neon']] },
  { wall: '#5b4a96', items: [['crystal_big', 0, 0, 'lavender'], ['glow_mush', 2, 0, 'neon']] },
];

export function titleScene(app) {
  let t = 0;
  const look = defaultLook();

  function letter(ctx, ch, x, y, size, color, i) {
    const bob = app.settings.reduced ? 0 : Math.sin(t * 2.4 + i * 0.7) * 4;
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate((i % 2 ? 1 : -1) * 0.05);
    text(ctx, ch, 0, 0, { size, color: '#fff', stroke: '#6b3f2a', weight: 900 });
    text(ctx, ch, 0, -2, { size, color, weight: 900 });
    ctx.restore();
  }

  return {
    enter() {
      const bar = $('#bar');
      const hasNormal = hasSlot(app.storage, 'normal');
      const hasCreator = hasSlot(app.storage, 'creator');
      const items = [];
      if (hasNormal) items.push(['▶', 'つづきから', 'main', () => app.startGame('normal')]);
      items.push(['🌱', 'はじめから', hasNormal ? '' : 'main', () => {
        if (!hasNormal) return app.startGame('normal', { fresh: true });
        openPanel('はじめから あそぶ？', (body) => {
          body.append(
            el('p', {}, 'いまの ひみつきちは きえちゃうよ。さきに メニューの「ファイルに ほぞん」で のこすことも できるよ。'),
            el('div', { class: 'row' },
              button('やめる', () => app.scenes.title.enter()),
              button('あたらしく はじめる', () => app.startGame('normal', { fresh: true }), 'btn pink')),
          );
        });
      }]);
      items.push(['🎨', hasCreator ? 'じゆうに つくる' : 'じゆうに つくる', 'pink', () => app.startGame('creator')]);
      items.push(['📷', 'アルバム', '', () => openAlbum(app, 'normal')]);
      items.push(['📖', 'ずかん', '', () => openCollection(app, hasNormal ? 'normal' : null)]);
      items.push(['⚙', 'せってい', '', () => openSettings(app)]);
      bar.replaceChildren(...items.map(([ico, label, cls, fn]) => el('button', { class: cls, type: 'button', onclick: fn, 'data-action': label }, el('span', { class: 'ico' }, ico), label)));
    },
    update(dt) {
      t += dt;
    },
    draw(ctx) {
      const { w, h } = app;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#9fdcff');
      g.addColorStop(0.36, '#dff4ff');
      g.addColorStop(0.37, '#8fd47a');
      g.addColorStop(0.4, '#c99a6b');
      g.addColorStop(1, '#8a6f9a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 260 + t * 12) % (w + 200)) - 100;
        for (const [dx, r] of [[0, 22], [26, 30], [56, 20]]) circ(ctx, cx + dx, 60 + (i % 2) * 40, r, 'rgba(255,255,255,.9)', null);
      }
      // A peek into three rooms: cute, cool and a crystal cave.
      const scale = Math.min(1.1, (w - 40) / (3 * 150 + 40), (h * 0.36) / 150);
      const roomW = 150 * scale;
      const total = roomW * 3 + 16 * scale * 2;
      const x0 = w / 2 - total / 2;
      const top = h * 0.44;
      ROOMS.forEach((room, i) => {
        const rx = x0 + i * (roomW + 16 * scale);
        ctx.save();
        ctx.translate(rx, top);
        ctx.scale(scale, scale);
        box(ctx, -6, -6, 162, 162, 26, shade('#c99a6b', -0.2), null);
        box(ctx, 0, 0, 150, 150, 22, room.wall, '#6b4a35', 3);
        if (i === 2) for (let k = 0; k < 5; k++) sparkle(ctx, 20 + k * 28, 30 + (k % 2) * 30, 4 + Math.sin(t * 3 + k) * 2, '#e3d0ff');
        box(ctx, 0, 138, 150, 12, 0, i === 1 ? '#3c3f58' : '#c98d58', null);
        for (const [id, x, y, color] of room.items) {
          const def = FURNITURE[id];
          drawItem(ctx, def, color, 3 + x * 48, 138 - (y + def.h) * 48, def.w * 48, def.h * 48, { t, reduced: app.settings.reduced });
        }
        ctx.restore();
      });
      glow(ctx, w / 2, top + roomW * 0.5, roomW * 1.6, '#fff3c4', 0.25);
      // Logo
      const size = Math.min(84, w / 7.2);
      const chars = ['ち', 'か', 'し', 'ぇ', 'る'];
      const colors = ['#ff7fae', '#ffb24d', '#ff7fae', '#7cc4f2', '#b48cff'];
      const lx = w / 2 - (chars.length - 1) * size * 0.45;
      const ly = Math.max(70, h * 0.15);
      const side = w / 2 - size * 2.9;
      const space = h * 0.37 - (ly + size * 0.75 + 32);
      if (side >= 100 || space < 34) {
        drawSkyHouse(ctx, side / 2, Math.min(ly + 16, h * 0.35), Math.min(0.68, (side - 20) / 200), { t, reduced: app.settings.reduced });
      } else {
        drawSkyHouse(ctx, w * 0.77, h * 0.34, Math.max(0.18, Math.min(0.53, (space - 26) / 100)), { t, reduced: app.settings.reduced });
      }
      box(ctx, w / 2 - size * 2.9, ly - size * 0.75, size * 5.8, size * 1.5, size * 0.6, 'rgba(255,248,236,.9)', '#fff', 5);
      chars.forEach((c, i) => letter(ctx, c, lx + i * size * 0.9, ly, size, colors[i], i));
      star(ctx, w / 2 + size * 2.8, ly - size * 0.6, size * 0.22, '#ffe27a', '#6b3f2a', 2);
      heart(ctx, w / 2 - size * 2.8, ly - size * 0.5, size * 0.16, '#ff8fb7', '#6b3f2a', 2);
      const sub = 'わたしだけの ひみつきち';
      box(ctx, w / 2 - sub.length * 9.5 - 16, ly + size * 0.75, sub.length * 19 + 32, 32, 16, '#8a5a3c', '#fff', 3);
      text(ctx, sub, w / 2, ly + size * 0.75 + 16, { size: 17, color: '#fff' });
      // Heroine with a map, and the little mole friend.
      const kidX = w / 2 - total / 2 - 10;
      const kidS = Math.max(0.9, Math.min(1.6, h / 420));
      drawPerson(ctx, Math.max(60, kidX), top + roomW + 12, kidS, look, { t, action: 'cheer', facing: 1, reduced: app.settings.reduced, blink: (t % 4) < 0.12 });
      drawPet(ctx, Math.min(w - 50, w / 2 + total / 2 + 30), top + roomW + 8, 1.2, 'mole', { t, action: 'happy', facing: -1, reduced: app.settings.reduced });
      line(ctx, 0, h, w, h);
    },
  };
}
