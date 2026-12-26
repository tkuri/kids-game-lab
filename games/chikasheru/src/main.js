// App core: canvas, loop, scenes, input, saving, HUD.
import { createState } from './sim/state.js';
import { loadSlot, writeSlot, listSlots, freeSlot, SETTINGS_KEY } from './sim/save.js';
import { checkMissions, checkAchievements, isNight } from './sim/progress.js';
import { baseLevel } from './sim/score.js';
import { tickOwnShops } from './sim/own-shop.js';
import { initAudio, setMuted, setMusic, sfx, setTune } from './audio.js';
import { $, toast, closePanel, panelOpen, icon } from './ui.js';
import { openSavesFull } from './panels/saves.js';
import { titleScene } from './scenes/title.js';
import { baseScene } from './scenes/base.js';
import { townScene } from './scenes/town.js';
import { flightScene } from './scenes/flight.js';
import { gameScene } from './scenes/minigame.js';
import { openMenu, openMissions, openRatings } from './panels/menu.js';

const params = new URLSearchParams(location.search);
const debug = params.get('debug') === '1';

function safeStorage() {
  try {
    const s = window.localStorage;
    return {
      getItem: (k) => s.getItem(k),
      setItem: (k, v) => s.setItem(k, v),
      removeItem: (k) => s.removeItem(k),
    };
  } catch {
    return { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem() {} };
  }
}

const app = {
  canvas: $('#world'),
  ctx: null,
  w: 0,
  h: 0,
  dpr: 1,
  t: 0,
  state: null,
  slot: 1, // which save of the current mode is being played
  shardGoal: null, // the rainbow vein being looked for, as 'floor,block'
  scene: null,
  scenes: {},
  storage: safeStorage(),
  settings: { muted: false, music: true, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches },
  debug,
  params,
  saveOk: true,
  keys: new Set(),
};
app.ctx = app.canvas.getContext('2d');
window.__chika = app;

// ---------- settings ----------
try {
  const s = JSON.parse(app.storage.getItem(SETTINGS_KEY) || 'null');
  if (s && typeof s === 'object') Object.assign(app.settings, s);
} catch {
  // Settings are optional.
}
if (params.get('reduced') === '1') app.settings.reduced = true;
if (params.get('mute') === '1') app.settings.muted = true;
setMuted(app.settings.muted);
setMusic(app.settings.music);

app.saveSettings = () => {
  try {
    app.storage.setItem(SETTINGS_KEY, JSON.stringify(app.settings));
  } catch {
    // Not fatal.
  }
  setMuted(app.settings.muted);
  setMusic(app.settings.music);
};

// ---------- saving ----------
let saveTimer = null;
app.save = (now = false) => {
  if (!app.state || app.params.get('nosave') === '1') return;
  clearTimeout(saveTimer);
  const run = () => {
    app.state.savedAt = Date.now();
    const ok = writeSlot(app.storage, app.state, app.slot);
    if (!ok && app.saveOk) toast('このたんまつに ほぞんできないよ。メニューの「ファイルに ほぞん」で のこせるよ。');
    app.saveOk = ok;
  };
  if (now) run();
  else saveTimer = setTimeout(run, 400);
};
addEventListener('pagehide', () => app.save(true));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) app.save(true);
});

// Continues a save, or starts a new one. A new game always goes to an empty slot: old bases are never covered.
app.startGame = (mode, { fresh = false, instant = false, slot = null } = {}) => {
  let state = null;
  let target = slot;
  if (!fresh) {
    target ??= listSlots(app.storage, mode)[0]?.slot ?? 1;
    const loaded = loadSlot(app.storage, mode, target);
    state = loaded.state;
    if (loaded.status === 'restored') toast('セーブを バックアップから もどしたよ', 'pink');
    if (loaded.status === 'broken') toast('セーブが よめなかったので、あたらしく はじめるよ（もとの データは のこしてあるよ）', 'pink');
  }
  if (!state) {
    target = freeSlot(app.storage, mode);
    if (target === null) {
      openSavesFull(app, mode);
      return;
    }
    const seed = Number(params.get('seed')) || (Date.now() % 1000000007);
    state = createState(mode, seed);
  }
  app.state = state;
  app.slot = target;
  app.shardGoal = null;
  app.save(true);
  const where = ['town', 'sky'].includes(state.player.where) ? state.player.where : 'base';
  app.go(where, { arrive: true, instant });
};

// Points at a block underground, coming home first if necessary.
app.showBlock = ({ f, b }) => {
  app.shardGoal = `${f},${b}`;
  if (app.scene === app.scenes.base) app.scenes.base.showGoal();
  else app.go('base', { showGoal: true });
};

// Called after any action that may change progress.
app.after = () => {
  if (!app.state) return;
  const before = baseLevel(app.state).lv;
  for (const m of checkMissions(app.state)) {
    toast(`🎯 クリア！「${m.text}」`, 'good');
    sfx('good');
  }
  for (const a of checkAchievements(app.state)) toast(`🏅 じっせき「${a.text}」`, 'good');
  const lv = baseLevel(app.state);
  if (lv.lv > before) {
    toast(`✨ きちレベル ${lv.lv}「${lv.name}」！`, 'good');
    sfx('great');
  }
  app.hud();
  app.save();
};

// Staff keep selling while the game is being played, in whatever place the player is.
app.tickShops = (dt) => {
  if (!app.state || app.scene === app.scenes.title) return;
  const sales = tickOwnShops(app.state, dt);
  if (!sales.length) return;
  for (const sale of sales) {
    if (app.scene === app.scenes.town) app.scenes.town.showSale(sale);
    // A message in the middle of a mini-game would only get in the way; the person waits in town anyway.
    if (sale.applicant && !app.scene.fullscreen) {
      const shop = app.state.ownShops.find((item) => item.id === sale.shopId);
      toast(`🙏「${shop.name}」に はたらきたい ひとが きたよ！`, 'pink');
    }
  }
  app.after();
};

// ---------- HUD ----------
app.hud = () => {
  const s = app.state;
  const hud = $('#hud');
  hud.hidden = !s || app.scene === app.scenes.title || app.scene?.fullscreen;
  if (!s) return;
  $('#money').replaceChildren(icon(s.mode === 'creator' ? 'free' : 'coin', 24), s.mode === 'creator' ? 'じゆう' : `${s.money.toLocaleString('ja-JP')}えん`);
  const h = s.hour;
  $('#clock').replaceChildren(icon(isNight(s) ? 'moon' : 'sun', 24), `${s.day}にちめ ${h}じ`);
  const lv = baseLevel(s);
  $('#level').replaceChildren(icon('star', 24), `Lv.${lv.lv}`);
};
for (const [id, name] of [['#to-portal', 'back'], ['#missions-btn', 'target'], ['#menu-btn', 'menu'], ['#panel-close', 'close']]) {
  $(id).replaceChildren(icon(name, 26));
}
$('#level').addEventListener('click', () => openRatings(app));
$('#menu-btn').addEventListener('click', () => openMenu(app));
$('#missions-btn').addEventListener('click', () => openMissions(app));
$('#panel-close').addEventListener('click', () => closePanel());
$('#panel').addEventListener('pointerdown', (e) => {
  if (e.target === $('#panel')) closePanel();
});

// ---------- scenes ----------
app.scenes = {
  title: titleScene(app),
  base: baseScene(app),
  sky: baseScene(app, 'sky'),
  town: townScene(app),
  flight: flightScene(app),
  game: gameScene(app),
};

let fading = false;
let swapped = false;
let queuedGo = null;
app.go = (name, params2 = {}) => {
  const next = app.scenes[name];
  const swap = () => {
    app.scene?.exit?.();
    closePanel();
    $('#bar').replaceChildren();
    $('#tray').hidden = true;
    $('#float-tools').hidden = true;
    $('#where').textContent = '';
    app.scene = next;
    document.body.classList.toggle('in-sky', name === 'sky');
    document.body.classList.toggle('in-flight', name === 'flight');
    setTune(name === 'town' ? 'town' : name === 'game' ? 'game' : 'base');
    next.enter?.(params2);
    app.hud();
  };
  if (!app.scene || app.settings.reduced || params2.instant) {
    swap();
    return;
  }
  if (fading) {
    // The new scene's buttons already work while it fades in, so keep that tap for later.
    if (swapped) queuedGo = [name, params2];
    return;
  }
  fading = true;
  swapped = false;
  const fade = $('#fade');
  fade.hidden = false;
  requestAnimationFrame(() => fade.classList.add('on'));
  setTimeout(() => {
    swap();
    swapped = true;
    fade.classList.remove('on');
    setTimeout(() => {
      fade.hidden = true;
      fading = false;
      const queued = queuedGo;
      queuedGo = null;
      if (queued) app.go(...queued);
    }, 360);
  }, 360);
};

// ---------- canvas and loop ----------
function resize() {
  app.dpr = Math.min(2, window.devicePixelRatio || 1);
  app.w = window.innerWidth;
  app.h = window.innerHeight;
  app.canvas.width = Math.round(app.w * app.dpr);
  app.canvas.height = Math.round(app.h * app.dpr);
  app.scene?.resize?.();
}
addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  app.t += dt;
  const ctx = app.ctx;
  ctx.setTransform(app.dpr, 0, 0, app.dpr, 0, 0);
  app.tickShops(dt);
  if (app.scene) {
    app.scene.update?.(dt);
    app.scene.draw(ctx);
  }
  requestAnimationFrame(frame);
}

// ---------- input ----------
const pointers = new Map();
function pos(e) {
  const r = app.canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top, id: e.pointerId, type: e.pointerType };
}
app.canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  app.canvas.focus({ preventScroll: true });
  app.canvas.setPointerCapture?.(e.pointerId);
  const p = pos(e);
  pointers.set(e.pointerId, p);
  app.scene?.pointerDown?.(p, pointers);
});
app.canvas.addEventListener('pointermove', (e) => {
  const p = pos(e);
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, p);
  app.scene?.pointerMove?.(p, pointers);
});
const up = (e) => {
  const p = pos(e);
  p.cancelled = e.type === 'pointercancel';
  pointers.delete(e.pointerId);
  app.scene?.pointerUp?.(p, pointers);
};
app.canvas.addEventListener('pointerup', up);
app.canvas.addEventListener('pointercancel', up);
app.canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  app.scene?.wheel?.(pos(e), e.deltaY);
}, { passive: false });
document.addEventListener('pointerdown', () => initAudio(), { once: true });

addEventListener('keydown', (e) => {
  initAudio();
  if (e.key === 'Escape' && panelOpen()) {
    closePanel();
    return;
  }
  if (panelOpen()) return;
  if (app.scene === app.scenes.flight && [' ', 'Enter'].includes(e.key) && document.activeElement?.closest('button, a')) return;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key) && document.activeElement?.tagName !== 'INPUT') e.preventDefault();
  app.keys.add(e.key.toLowerCase());
  app.scene?.key?.(e);
});
addEventListener('keyup', (e) => {
  app.keys.delete(e.key.toLowerCase());
  app.scene?.keyUp?.(e);
});
addEventListener('blur', () => app.keys.clear());

// ---------- start ----------
app.go('title', { instant: true });
if (debug) {
  const mode = params.get('mode') === 'creator' ? 'creator' : 'normal';
  const scene = params.get('scene');
  if (scene) {
    app.startGame(mode, { fresh: params.get('fresh') === '1', instant: true });
    if (params.get('money') && app.state) app.state.money = Number(params.get('money'));
    if (!app.state) app.go('title', { instant: true });
    else if (scene.startsWith('job:') || scene.startsWith('play:')) app.go('game', { id: scene.split(':')[1], kind: scene.split(':')[0], instant: true });
    else app.go(scene, { instant: true });
  }
}
requestAnimationFrame(frame);
