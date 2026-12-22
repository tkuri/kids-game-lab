// What each playable piece of furniture does. Building the base unlocks these.
import { FURNITURE } from '../data/catalog.js';
import { INGREDIENTS, RECIPES, TREASURES, COLS, FLOORS_DEEP } from '../data/world.js';
import { sleep, cook, craft, craftMissing, plant, harvest, earn } from '../sim/progress.js';
import { placeBase, skyReady } from '../sim/sky.js';
import { openJobs } from '../panels/shop.js';
import { isOpen } from '../sim/base.js';
import { addToCollection } from '../sim/state.js';
import { sfx, setMusic } from '../audio.js';
import { $, el, toast, openPanel, closePanel, refreshPanel, button, itemThumb, iconButton } from '../ui.js';
import { openShardGuide } from '../panels/shard.js';
import { openDress } from '../panels/dress.js';
import { openBag } from '../panels/menu.js';
import { floorY } from '../render/base-view.js';
import { TILE } from '../render/paint.js';

export const PLAY_LABEL = {
  sleep: 'ねる', sit: 'すわる', game: 'あそぶ', cook: 'りょうり', cafe: 'カフェ', swim: 'およぐ', dress: 'きがえ',
  radar: 'レーダー', movie: 'えいが', grow: 'そだてる', bath: 'おふろ', dance: 'おどる', chest: 'あける', toggle: 'でんき',
  read: 'よむ', tv: 'みる', piano: 'ひく', music: 'おんがく', stars: 'ほしを みる', bounce: 'とぶ', warp: 'ワープ',
  fly: 'そうじゅう', jobs: 'おしごと', craft: 'つくる', wish: 'ねがう',
};

const STORIES = [
  'もぐらの もぐもぐは、つちの なかで いちばん きれいな いしを さがしているんだって。',
  'ひみつきちの ルール その1：すきな ものを、すきな だけ かざること！',
  'かわいい へやと かっこいい へやを まぜると、おきゃくさんが びっくりするよ。',
  'ちかの ふかい ところには、ほしの かけらが ねむっているらしい…。',
  'ほんだなの うらに とびらを つくると、ほんとうの ひみつきちに なるよ。',
  'プランターに たねを うえて ねると、つぎの ひに すこし そだつよ。',
  'エレベーターや すべりだいで、へやと へやを つなごう！',
  'まちの みんなと なかよく なると、ひみつきちに あそびに きてくれるよ。',
];

export function noticeSky(app) {
  const s = app.state;
  if (s.sky.arrived || !skyReady(s)) return false;
  s.sky.arrived = true;
  app.skyArrival = s;
  toast('☁ くもの いえが やってきた！', 'pink');
  app.save();
  return true;
}

export function flyHouse(app) {
  app.go('flight');
}

export function useItem(app, scene, it) {
  const s = app.state;
  const def = FURNITURE[it.id];
  const play = def.play;
  const p = scene.player;
  const center = it.x + def.w / 2;
  const countPlay = () => {
    s.stats.played += 1;
    app.after();
  };
  switch (play) {
    case 'sleep': {
      p.x = center;
      scene.setBusy(2.6, 'sleep', () => {
        const news = sleep(s);
        sfx('good');
        toast(`🌅 おはよう！ ${s.day}にちめ`, 'good');
        for (const n of news) toast(n, 'pink');
        scene.respawn();
        countPlay();
      });
      sfx('sleep');
      const fade = $('#fade');
      if (!app.settings.reduced) {
        fade.hidden = false;
        requestAnimationFrame(() => fade.classList.add('on'));
        setTimeout(() => {
          fade.classList.remove('on');
          setTimeout(() => (fade.hidden = true), 400);
        }, 1800);
      }
      break;
    }
    case 'sit':
      p.x = center;
      scene.setBusy(3, 'sit', countPlay);
      scene.say(def.id === 'throne' ? 'えっへん！' : def.id === 'floating_sofa' ? 'ふわ〜っ' : 'ほっ…いいきもち');
      break;
    case 'bath':
      p.x = center;
      scene.setBusy(4, 'sit', countPlay);
      scene.say('ぽかぽか〜♨');
      sfx('splash');
      break;
    case 'swim':
      p.x = center;
      scene.setBusy(6, 'swim', countPlay);
      scene.say('すいすい〜！');
      sfx('splash');
      break;
    case 'bounce':
      p.x = center;
      scene.setBusy(3, 'cheer', countPlay);
      scene.say('ぴょーん！');
      sfx('jump');
      break;
    case 'toggle':
      it.on = it.on === false;
      if (it.on) delete it.on;
      sfx('tap');
      app.after();
      break;
    case 'tv':
      it.on = it.on === false;
      if (it.on) delete it.on;
      scene.setBusy(2.5, 'sit', countPlay);
      scene.say('わぁ、おもしろい！');
      break;
    case 'game':
      app.go('game', { kind: 'play', id: 'arcade', back: s.player.where });
      break;
    case 'dance':
      app.go('game', { kind: 'play', id: 'dance', back: s.player.where });
      break;
    case 'movie':
      app.go('game', { kind: 'play', id: 'movie', back: s.player.where });
      break;
    case 'stars':
      app.go('game', { kind: 'play', id: 'stars', back: s.player.where });
      break;
    case 'dress':
      openDress(app);
      break;
    case 'chest':
      openBag(app);
      break;
    case 'radar':
      if (s.player.where === 'sky') toast('レーダーは ちかで つかえるよ');
      else useRadar(app, scene);
      break;
    case 'read':
      openPanel('ほんを よもう', (body) => {
        const story = STORIES[(s.day + it.uid) % STORIES.length];
        body.append(el('p', { class: 'say' }, story), button('とじる', () => closePanel(), 'btn main'));
      });
      countPlay();
      break;
    case 'music':
      app.settings.music = !app.settings.music;
      setMusic(app.settings.music);
      app.saveSettings();
      toast(app.settings.music ? '🎵 おんがく オン' : '🔇 おんがく オフ');
      break;
    case 'piano':
      openPiano(app);
      countPlay();
      break;
    case 'cook':
      openCook(app);
      break;
    case 'cafe':
      openCafe(app, scene);
      break;
    case 'craft':
      openCraft(app);
      break;
    case 'grow':
      openGrow(app, it);
      break;
    case 'fly':
      flyHouse(app);
      break;
    case 'jobs':
      openJobs(app, s.player.where);
      break;
    case 'warp': {
      const where = s.player.where;
      const otherPlace = where === 'sky' ? 'base' : 'sky';
      const local = placeBase(s, where).items.filter((o) => o.id === 'warp_gate' && o.uid !== it.uid);
      const others = local.length ? local : placeBase(s, otherPlace).items.filter((o) => o.id === 'warp_gate');
      if (!others.length) {
        toast('ワープゲートを もう1こ おくと ワープできるよ');
        return;
      }
      const to = others[(others.indexOf(others.find((o) => o.uid > it.uid)) + others.length) % others.length] || others[0];
      sfx('find');
      const x = to.x + FURNITURE[to.id].w / 2;
      if (local.length) {
        scene.teleport(to.f, to.x + 1.4);
        scene.say('ワープ！');
      } else {
        app.go(otherPlace, { landing: { f: to.f, x }, warp: true });
      }
      countPlay();
      break;
    }
    case 'wish': {
      if (s.daily.wish) {
        scene.say('また あした ねがおう');
        return;
      }
      s.daily.wish = true;
      const gifts = [['money', 500], ['seed', 0], ['money', 800], ['star_seed', 0]];
      const [kind, n] = gifts[(s.day + it.uid) % gifts.length];
      if (kind === 'money') toast(`✨ ほしの いずみから ${earn(s, n)}えん！`, 'good');
      if (kind === 'seed') {
        s.inv.seeds += 3;
        toast('✨ はなの たねを 3こ もらった！', 'good');
      }
      if (kind === 'star_seed') {
        s.inv.treasures.star_seed = (s.inv.treasures.star_seed || 0) + 1;
        addToCollection(s, 'treasures', 'star_seed');
        toast('✨ ほしのはなの たねを もらった！', 'good');
      }
      sfx('find');
      countPlay();
      break;
    }
    default:
      break;
  }
}

function useRadar(app, scene) {
  const s = app.state;
  if (s.daily.radar && s.mode !== 'creator') {
    toast('レーダーは また あした つかえるよ');
    return;
  }
  s.daily.radar = true;
  let n = 0;
  // Scan two blocks around every open space: only what the radar could "see".
  for (let f = 0; f < FLOORS_DEEP; f++) {
    for (let b = 0; b < COLS; b++) {
      if (isOpen(s.base, f, b)) continue;
      let near = false;
      for (let df = -2; df <= 2 && !near; df++) for (let db = -2; db <= 2 && !near; db++) if (Math.abs(df) + Math.abs(db) <= 2 && isOpen(s.base, f + df, b + db)) near = true;
      const key = `${f},${b}`;
      if (near && !s.base.radar.includes(key)) {
        s.base.radar.push(key);
        n++;
      }
    }
  }
  sfx('scan');
  scene.setBusy(2, 'work', () => {
    toast(n ? `📡 レーダーで ${n}かしょを しらべたよ！ ひかる ところを ほってみよう` : '📡 ちかくは もう しらべてあるよ', 'good');
    s.stats.played += 1;
    app.after();
  });
}

const KEY_COLORS = ['#ffd9e6', '#fff1d6', '#dff7ee', '#e3f1ff', '#ebe3ff', '#fff6c8', '#ffe0cc', '#ffd9e6'];

function openPiano(app) {
  const notes = [['ド', 523], ['レ', 587], ['ミ', 659], ['ファ', 698], ['ソ', 784], ['ラ', 880], ['シ', 988], ['ド', 1047]];
  openPanel('ピアノを ひこう', (body) => {
    body.append(
      el('p', {}, 'けんばんを タップすると おとが なるよ。'),
      el('div', { class: 'row', style: 'gap:4px' }, ...notes.map(([n, f], i) => el('button', {
        class: 'btn',
        type: 'button',
        style: `min-width:56px;min-height:110px;background:${KEY_COLORS[i]}`,
        onclick: () => sfx('note', f),
      }, n))),
    );
  });
}

function openCook(app) {
  const s = app.state;
  let chosen = [];
  const render = (body) => {
    body.append(
      el('p', {}, 'ざいりょうを 2つ えらんでね'),
      el('div', { class: 'grid' }, ...Object.entries(INGREDIENTS).map(([id, ing]) => el('button', {
        class: `card ${chosen.includes(id) ? 'owned' : ''}`, type: 'button', onclick: () => {
          if (chosen.includes(id)) chosen = chosen.filter((c) => c !== id);
          else if (chosen.length < 2) chosen.push(id);
          sfx('pick');
          refreshPanel(null, render);
        },
      }, el('span', { style: `font-size:34px;filter:drop-shadow(0 2px 0 rgba(0,0,0,.1))` }, '●'), ing.name))),
      el('div', { class: 'row' }, button(chosen.length === 2 ? `${chosen.map((c) => INGREDIENTS[c].name).join('＋')}で つくる！` : 'あと すこし えらんでね', () => {
        if (chosen.length < 2) return;
        const r = cook(s, chosen[0], chosen[1]);
        sfx(r.isNew ? 'great' : 'good');
        toast(`🍳 「${r.dish}」が できた！${r.isNew ? '（はじめて！）' : ''}`, 'good');
        chosen = [];
        s.stats.played += 1;
        app.after();
        refreshPanel(null, render);
      }, 'btn main', { disabled: chosen.length < 2 })),
      el('p', { class: 'note' }, `つくった りょうり: ${Object.entries(s.inv.dishes).filter(([, n]) => n > 0).map(([d, n]) => `${d}×${n}`).join('、') || 'まだ ないよ'}`),
    );
    body.querySelectorAll('.card span').forEach((sp, i) => (sp.style.color = Object.values(INGREDIENTS)[i].color));
  };
  openPanel('キッチンで りょうり', render);
}

function openCafe(app, scene) {
  const s = app.state;
  openPanel('じぶんの カフェ', (body) => {
    const guests = scene.visitors;
    body.append(
      el('p', {}, guests.length ? `${guests.map((v) => v.res.name).join('と ')}が きてるよ！ のみものや りょうりを だそう。` : 'ドリンクを つくって みよう。まちの ともだちを よぶと おきゃくさんに なるよ。'),
      el('div', { class: 'row' },
        button('☕ ドリンクを つくる（ミニゲーム）', () => app.go('game', { kind: 'job', id: 'cafe', practice: true, back: s.player.where }), 'btn main'),
        guests.length ? button('🍰 りょうりを だす', () => {
          const dish = Object.entries(s.inv.dishes).find(([, n]) => n > 0)?.[0];
          if (!dish) {
            toast('キッチンで りょうりを つくってね');
            return;
          }
          s.inv.dishes[dish] -= 1;
          for (const v of guests) {
            v.bubble = `${dish}、おいしい〜！`;
            v.bubbleT = 3.5;
            const p = s.people[v.id] || (s.people[v.id] = { points: 0, talkDay: 0, reqDone: 0, gifts: 0 });
            p.points = Math.min(100, p.points + 8);
          }
          s.stats.played += 1;
          sfx('good');
          closePanel();
          app.after();
        }, 'btn pink') : null),
    );
  });
}

function openCraft(app) {
  const s = app.state;
  const render = (body) => {
    body.append(el('p', {}, 'せっけいずと そざいで とくべつな かぐを つくろう！'));
    if (!s.inv.blueprints.length) body.append(el('p', { class: 'say' }, 'ちかで あおい せっけいずを さがそう！'));
    const grid = el('div', { class: 'grid' });
    for (const id of s.inv.blueprints) {
      const need = RECIPES[id].need;
      const missing = craftMissing(s, id);
      grid.append(el('div', { class: `card ${missing.length && s.mode !== 'creator' ? 'locked' : ''}` },
        itemThumb(id), FURNITURE[id].name,
        el('span', { class: 'stats' }, Object.entries(need).map(([t, n]) => `${TREASURES[t].name} ${s.inv.treasures[t] || 0}/${n}`).join('、')),
        need.rainbow_shard && missing.length ? iconButton('look', 'どこ？', () => openShardGuide(app), 'btn small pink') : null,
        button('つくる', () => {
          const r = craft(s, id);
          if (!r.ok) {
            toast(r.reason);
            sfx('bad');
            return;
          }
          sfx('great');
          toast(`🔨 「${FURNITURE[id].name}」が できた！ もようがえで おけるよ`, 'good');
          app.after();
          refreshPanel(null, render);
        }, 'btn small main')));
    }
    body.append(grid);
  };
  openPanel('こうさくだい', render);
}

function openGrow(app, it) {
  const s = app.state;
  const render = (body) => {
    const g = s.garden[it.uid];
    if (!g) {
      body.append(
        el('p', {}, `たねを うえよう！ ねむると そだつよ。（たね: ${s.mode === 'creator' ? '∞' : s.inv.seeds}こ）`),
        el('div', { class: 'row' },
          button('🌱 はなの たねを うえる', () => done(plant(s, it.uid, 'flower')), 'btn main'),
          (s.inv.treasures.star_seed > 0 || s.mode === 'creator') ? button('⭐ ほしのはなの たねを うえる', () => done(plant(s, it.uid, 'star')), 'btn pink') : null),
      );
    } else if (g.stage < 3) {
      body.append(el('p', { class: 'say' }, `${['たねを うえたよ', 'めが でたよ！', 'つぼみが ふくらんできた！'][g.stage]} あと ${3 - g.stage}かい ねると さくよ。`), button('みずを あげる 💧', () => {
        sfx('splash');
        toast('みずを あげたよ。たのしみ！');
        s.stats.played += 1;
        app.after();
      }, 'btn mint'));
    } else {
      body.append(el('p', { class: 'say' }, `「${g.flower}」が さいたよ！`), button('🌸 つんで ずかんに いれる', () => {
        const r = harvest(s, it.uid);
        if (r.ok) toast(`🌸 ${r.flower}を つんだ！${r.isNew ? '（はじめて！）' : ''}`, 'good');
        sfx('good');
        app.after();
        refreshPanel(null, render);
      }, 'btn pink'));
    }
  };
  const done = (r) => {
    if (!r.ok) {
      toast(r.reason);
      sfx('bad');
      return;
    }
    sfx('place');
    s.stats.played += 1;
    app.after();
    refreshPanel(null, render);
  };
  openPanel('おはなを そだてよう', render);
  void floorY;
  void TILE;
}
