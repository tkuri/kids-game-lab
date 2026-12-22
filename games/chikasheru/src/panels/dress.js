// Dress-up: every choice is a picture of the player wearing it, so nothing has to be read.
import { HAIR_STYLES, HAIR_COLORS, OUTFITS, OUTFIT_COLORS, ACCESSORIES, SHOES, SHOPS } from '../data/world.js';
import { outfitColorFor, wearOutfit } from '../sim/progress.js';
import { drawPerson } from '../render/character.js';
import { box, ell, glow, gradient, sparkle } from '../render/paint.js';
import { sfx } from '../audio.js';
import { el, openPanel, refreshPanel, iconTabs, iconButton, icon, toast, headThumb, personThumb } from '../ui.js';

const TABS = [['hair', 'hair', 'かみ'], ['outfit', 'clothes', 'ふく'], ['acc', 'acc', 'アクセ'], ['shoes', 'shoes', 'くつ']];

// A little dressing room: spotlight, mirror frame and a round stage.
function stage(look) {
  // Drawn in the proportions it is shown in, so nobody is stretched or cut off.
  const H = 196;
  const shownHeight = innerHeight <= 480 ? 96 : Math.max(120, Math.min(220, innerHeight * 0.27));
  const W = Math.round((Math.min(760, innerWidth) - 16) * (H / shownHeight));
  const canvas = el('canvas', { class: 'dress-stage', width: W * 2, height: H * 2, role: 'img', 'aria-label': 'いまの コーデ' });
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  c.fillStyle = gradient(c, 0, 0, 0, H, '#ffd3e4', '#fff1d8');
  c.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 34) {
    c.fillStyle = '#ffffff40';
    c.fillRect(x, 0, 17, H);
  }
  for (const d of [-1, 1]) {
    const x = W / 2 + d * (W / 2 - 38);
    for (let i = 0; i < 4; i++) box(c, x - 40 + i * 20, -10, 21, H + 20, 9, i % 2 ? '#e86f93' : '#f58aaa', '#a84467', 1.5);
    box(c, x - 42, 108, 84, 9, 4, '#ffd35a', '#a86a2c', 1.5);
  }
  glow(c, W / 2, 90, 104, '#ffffff', 0.95);
  ell(c, W / 2, H - 14, 76, 13, '#f6c14b');
  ell(c, W / 2, H - 18, 70, 11, '#fff3cf', '#c98a3a', 1.5);
  for (const [x, y, r] of [[-74, 40, 8], [76, 34, 7], [-66, 122, 5], [70, 128, 6]]) sparkle(c, W / 2 + x, y, r, '#ffc93c');
  drawPerson(c, W / 2, H - 18, 2.05, look, { t: 0.3, action: 'wave' });
  return canvas;
}

export function openDress(app, first = 'hair') {
  const s = app.state;
  const look = s.player.look;
  let tab = first;

  const owned = (list, id) => s.mode === 'creator' || list.includes(id);
  const changed = () => {
    s.stats.dressed = (s.stats.dressed || 0) + 1;
    sfx('pick');
    app.after();
    refreshPanel(null, render);
  };
  const setColor = (key, color) => {
    look[key] = color;
    changed();
  };

  const swatches = (colors, key) => el('div', { class: 'swatches' }, ...colors.map((color) => el('button', {
    type: 'button', 'aria-label': `いろ ${color}`, class: look[key] === color ? 'on' : '', style: `background:${color}`, onclick: () => setColor(key, color),
  })));

  // One tile per choice. Things not owned yet show the shop that sells them.
  const choice = (id, name, on, pic, have, def, pick) => el('button', {
    type: 'button', class: `tile wear ${on ? 'on' : ''} ${have ? '' : 'locked'}`, 'data-choice': id, 'aria-pressed': String(on),
    onclick: () => {
      if (have) {
        pick();
        return;
      }
      const shop = SHOPS.find((o) => o.id === (def.shop || def.job));
      toast(def.job ? `${shop.name}で はたらくと もらえるよ` : `${shop.name}で かえるよ`);
      sfx('tap');
    },
  }, pic, el('span', {}, name), have ? null : icon(`shop:${def.shop || def.job}`, 22, 'badge'));

  // What is owned comes first, then the wish list.
  const wardrobe = (table, list, key, pic, pick) => el('div', { class: 'tiles wearing' }, ...Object.entries(table)
    .map(([id, def]) => ({ id, def, have: owned(list, id) }))
    .sort((a, b) => Number(b.have) - Number(a.have))
    .map(({ id, def, have }) => choice(id, def.name, look[key] === id, pic(id), have, def, () => pick(id))));

  const set = (key) => (id) => {
    look[key] = id;
    changed();
  };

  function surprise() {
    const any = (list) => list[Math.floor(Math.random() * list.length)];
    look.hair = any(Object.keys(HAIR_STYLES));
    wearOutfit(s, any(Object.keys(OUTFITS).filter((id) => owned(s.inv.outfits, id))));
    look.acc = any(Object.keys(ACCESSORIES).filter((id) => owned(s.inv.accs, id)));
    look.shoes = any(Object.keys(SHOES).filter((id) => owned(s.inv.shoes, id)));
    changed();
  }

  const render = (body) => {
    body.append(
      el('div', { class: 'dress-top' },
        stage(look),
        iconButton('free', 'おまかせ', surprise, 'btn small dress-random'),
        iconTabs(TABS, tab, (id) => {
          tab = id;
          refreshPanel(null, render);
        }, 'even')),
    );
    if (tab === 'hair') {
      body.append(swatches(HAIR_COLORS, 'hairColor'), el('div', { class: 'tiles wearing' }, ...Object.entries(HAIR_STYLES)
        .map(([id, name]) => choice(id, name, look.hair === id, headThumb({ ...look, hair: id, acc: 'none' }), true, null, () => set('hair')(id)))));
    }
    if (tab === 'outfit') {
      const colors = [...new Set([OUTFITS[look.outfit]?.color || '#fff4e6', ...OUTFIT_COLORS])];
      body.append(swatches(colors, 'outfitColor'), wardrobe(OUTFITS, s.inv.outfits, 'outfit',
        (id) => personThumb({ ...look, outfit: id, outfitColor: id === look.outfit ? look.outfitColor : outfitColorFor(look, id) }, 84, 92),
        (id) => {
          wearOutfit(s, id);
          changed();
        }));
    }
    if (tab === 'acc') body.append(wardrobe(ACCESSORIES, s.inv.accs, 'acc', (id) => headThumb({ ...look, acc: id }), set('acc')));
    if (tab === 'shoes') body.append(wardrobe(SHOES, s.inv.shoes, 'shoes', (id) => personThumb({ ...look, shoes: id }, 84, 92), set('shoes')));
  };
  openPanel('きせかえ', render, { icon: 'clothes' });
}

