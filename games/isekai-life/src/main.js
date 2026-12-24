import { MATERIALS, RECIPES, PETS, FOODS, TREASURES, MONSTERS, JOBS, PLACES, RANKS, PLANETS, CHESTS, BUILD_CATEGORIES, jobPlanet } from './data/content.js';
import { createLife, transact, rank, rankIndex, suggestLand, landSign, key, evaluation, petBonus, customRecipe, canPlace, buildingCells, settlePending, jobReward, treasureMaterial, recipeUnlocked, chestProgress, calendar } from './sim/life.js';
import { rockGlow, poweredPipes, deliveryRoute } from './sim/planet-jobs.js';
import { createJob, stepJob, jobQuality } from './sim/jobs.js';
import { SEA_LIFE, nearestCreature } from './sim/ocean.js';
import { RAINBOW_COLORS, spaceportReady } from './sim/rainbow.js';
import { createDungeon, stepDungeon, DUNGEON_LEVELS, DUNGEONS, RUIN_COLORS, dungeonUnlock, treasureFor, lightFloorState } from './sim/dungeon.js';
import { residentScene, residentComment, RESIDENTS, townResidents } from './sim/residents.js';
import { residentFriendship, residentRequests, arrivalGoal } from './sim/resident-social.js';
import { achievements } from './sim/collections.js';
import { FESTIVALS, festivalStatus, contestRibbon, bestRibbon } from './sim/festivals.js';
import { friendshipLevel, petReaction } from './sim/pets.js';
import { importSave } from './sim/save.js';
import { loadSave, writeSave, restoreBackup, replaceSave } from './storage.js';
import { createRenderer } from './render.js';
import { stressTown } from './debug-town.js';
import { WALK_GUIDE, initialWalkGuide } from './sim/town-guidance.js';
import { DISTRICTS, WORLD_W, WORLD_H, inLand, districtAt, riverBlocked } from './sim/land.js';
import { townRoute } from './sim/town-paths.js';
import { FURNITURE, WALLS, FLOORS } from './data/furniture.js';
import { roomOf, roomSize, roomStyle, canPlaceFurniture, interiorComment } from './sim/interior.js';
import { roomView, furnitureIcon } from './interior-view.js';
import { STYLES, floorsOf, styleUnlocked, architectureBonus } from './sim/architecture.js';
import { buildingEdit } from './sim/life.js';

const $ = (selector) => document.querySelector(selector);
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const money = (value) => value === 0 ? '0円' : value < 10000 ? `${value.toLocaleString('ja-JP')}円` : `${+(value / 10000).toFixed(2)}万円`;
const button = (text, action, extra = '', style = '') => `<button data-action="${action}" ${extra} class="${style}">${text}</button>`;
const costText = (cost) => Object.entries(cost).map(([id, count]) => `${MATERIALS[id].name} ${count}`).join(' / ');
// Fine print stays one tap away, so each panel opens on its main choice.
// Opened folds stay open when the panel redraws after a purchase or edit.
const openFolds = new Set();
const more = (id, summary, html) => `<details class="more" data-fold="${id}"${openFolds.has(id) ? ' open' : ''}><summary>${summary}</summary>${html}</details>`;
const panel = $('#panel');
panel.addEventListener('toggle', (event) => {
  const fold = event.target.dataset?.fold;
  if (!fold) return;
  if (event.target.open) openFolds.add(fold);
  else openFolds.delete(fold);
}, true);
const canvas = $('#world');
const renderer = createRenderer(canvas);
const params = new URLSearchParams(location.search);
const debug = params.get('debug') === '1';
let storage;
try {
  storage = localStorage;
} catch {
  storage = { getItem() { throw new Error('Unavailable'); }, setItem() { throw new Error('Unavailable'); } };
}
const loaded = loadSave(storage);
let state = loaded.state;
let protect = loaded.protect;
let exists = loaded.exists;
let saved = loaded.saved;
let scene = 'title';
let tab = 'hub';
let shop = 'basic';
let gameJob = null;
let dungeon = null;
let paused = false;
let time = debug && params.get('view') === 'night' ? 190 : 0;
let walkTime = 0;
let renderTimer = 0;
let toastTimer;
let audio;
let movingBuilding = null;
let recipeId = 'house';
let landSelection = [];
let preview = null;
let buildColor = '#548eae';
let rotation = 0;
let custom = { w: 2, h: 2, wall: 'wood', roof: 'triangle', windows: 2, door: 'round' };
const player = { x: 12, y: 8 };
const keys = new Set();
const joystick = { x: 0, y: 0 };
let target = null;
let pointer = null;
let heldAttack = false;
let pendingInput = {};
let petMoment = null;
let dungeonKind = 'cave';
let dungeonLevel = 1;
let chestFilter = 'all';
let chestSearch = '';
let directDelivery = false;
let festivalSince = null;
let festivalKind = 'spring';
let guideVisited = false;
let guideUntil = 0;
let manualGuide = false;
let focusedPlace = null;
let districtId = 'north';
let walkRoute = [];
let roomId = null;
let roomDraft = null;
let roomVisitorUntil = 0;
const roomElement = document.createElement('div');
roomElement.id = 'room-view';
$('#scene').append(roomElement);

function resetRoomDraft() {
  const room = roomOf(state.buildings.find((b) => b.id === roomId));
  roomDraft = { wall: room.wall, floor: room.floor, piece: null, store: false };
}

function enterRoom(id) {
  const building = state.buildings.find((b) => b.id === id);
  if (!building || !roomSize(building)) return;
  roomId = id;
  roomVisitorUntil = 0;
  resetRoomDraft();
  preview = null;
  movingBuilding = null;
  target = null;
  keys.clear();
  joystick.x = 0;
  joystick.y = 0;
  scene = 'interior';
  renderPanel();
}

function renderRoom() {
  const colorsOpen = panel.querySelector('.room-colors')?.open || false;
  const building = state.buildings.find((b) => b.id === roomId);
  const room = roomOf(building);
  const piece = roomDraft.piece;
  const valid = !piece || roomDraft.store || canPlaceFurniture(building, piece, piece.id);
  const styleChanged = roomDraft.wall !== room.wall || roomDraft.floor !== room.floor;
  const size = roomSize(building);
  const visitor = time < roomVisitorUntil;
  document.body.dataset.roomEditing = String(!!piece);
  roomElement.innerHTML = roomView(building, roomDraft, visitor);
  $('#scene').dataset.mode = 'interior';
  $('#scene-label').innerHTML = '<small>わたしのくらし</small><strong>おうちのもようがえ</strong>';
  $('#controls').hidden = true;
  $('#guide').textContent = '';
  canvas.setAttribute('aria-label', 'おうちのへや');
  panel.innerHTML = `<div class="row spread"><span class="eyebrow">へやの広さ · ${size} × ${size}</span>${button('まちへ出る', 'exitRoom')}</div>
    <h2>${escape(building.name)}のへや</h2>
    <div class="room-score"><strong>すてき度 ${roomStyle(building)}<small> / 100</small></strong><span>すきなものを、すきなばしょへ。</span></div>
    ${visitor ? `<p class="room-comment" role="status">リラ「${interiorComment(building)}」</p>` : ''}
    <div class="room-editor"><strong>${piece ? `${FURNITURE[piece.item].name} · ${roomDraft.store ? '宝箱へしまう' : `${piece.rotation * 90}°`}` : '床をえらんで、家具をおこう'}</strong>
    ${piece && !roomDraft.store ? `<div class="row room-position"><label>よこ<input id="room-x" aria-label="家具のよこ" type="number" min="0" max="${size - 1}" value="${piece.x}" /></label><label>たて<input id="room-y" aria-label="家具のたて" type="number" min="0" max="${size - 1}" value="${piece.y}" /></label>${button('回す ↻', 'roomRotate')}</div>
    <div class="direction-pad">${[['0,-1', '↑'], ['-1,0', '←'], ['1,0', '→'], ['0,1', '↓']].map(([id, label]) => button(label, 'roomStep', `data-id="${id}" aria-label="家具を${label}へ"`)).join('')}</div>` : ''}
    <div class="row room-confirm">${button('もようがえを決定', 'roomConfirm', valid && (piece || styleChanged) ? '' : 'disabled', 'primary')}${button('中止', 'roomCancel')}</div>
    <p class="muted" role="status">${piece ? roomDraft.store ? '決定すると、無料で宝箱にもどるよ。' : valid ? 'ここにおけるよ。決定するまで元のまま。' : 'かさなるか、へやの外だよ。場所や向きをかえよう。' : '宝箱の家具をえらぶか、おいた家具をタップ。'}<br>矢印で移動・Rで回す・Enterで決定・Escで中止。</p></div>
    <details class="room-colors" ${colorsOpen ? 'open' : ''}><summary>かべがみ・床の色（無料）</summary><div class="row">${[['wall', 'かべがみ', WALLS], ['floor', '床', FLOORS]].map(([id, name, table]) => `<label>${name}<select id="room-${id}">${Object.entries(table).map(([value, item]) => `<option value="${value}" ${roomDraft[id] === value ? 'selected' : ''}>${item.name}</option>`).join('')}</select></label>`).join('')}</div><p class="muted">色も「もようがえを決定」で保存。さくらとしんじゅ色など、すきなくみあわせをためそう。</p></details>
    <h3>宝箱の家具</h3><div class="furniture-grid">${Object.entries(state.furniture || {}).filter(([, n]) => n > 0).map(([id, count]) => `<button data-action="roomChoose" data-id="${id}" class="furniture-choice">${furnitureIcon(id)}<span>${FURNITURE[id].name}<small>×${count}</small></span></button>`).join('') || '<p class="muted">家具ショップで買って、宝箱に入れてね。</p>'}</div>
    <h3>おいた家具</h3>${room.furniture.map((p) => `<div class="row room-list"><span>${FURNITURE[p.item].name}</span>${button('うごかす', 'roomSelect', `data-id="${p.id}"`)}${button('しまう', 'roomStore', `data-id="${p.id}"`)}</div>`).join('') || '<p class="muted">まだ、からっぽ。どんなへやにしよう？</p>'}
    <div class="row">${button('リラをよぶ', 'roomVisit', room.furniture.length ? '' : 'disabled')}${button('家具の図鑑', 'collectionTab', 'data-id="furniture"')}</div><p class="muted">種類や特別な家具、色のくみあわせですてき度アップ。街へのおまけは住みやすさ・個性に各最大4点。10しゅるいおくと称号も！</p>`;
}

function roomAction(action, id) {
  const focused = document.activeElement;
  const focusAction = focused?.dataset.action;
  const focusId = focused?.dataset.id;
  const building = state.buildings.find((b) => b.id === roomId);
  if (action === 'roomChoose') {
    roomDraft.piece = { item: id, x: 0, y: 0, rotation: 0 };
    roomDraft.store = false;
  } else if (action === 'roomSelect' || action === 'roomStore') {
    roomDraft.piece = { ...roomOf(building).furniture.find((p) => p.id === +id) };
    roomDraft.store = action === 'roomStore';
  } else if (action === 'roomCell' && roomDraft.piece && !roomDraft.store) {
    [roomDraft.piece.x, roomDraft.piece.y] = id.split(',').map(Number);
  } else if (action === 'roomStep' && roomDraft.piece && !roomDraft.store) {
    const [dx, dy] = id.split(',').map(Number);
    const max = roomSize(building) - 1;
    roomDraft.piece.x = Math.max(0, Math.min(max, roomDraft.piece.x + dx));
    roomDraft.piece.y = Math.max(0, Math.min(max, roomDraft.piece.y + dy));
  } else if (action === 'roomRotate' && roomDraft.piece) roomDraft.piece.rotation = (roomDraft.piece.rotation + 1) % 4;
  else if (action === 'roomCancel') resetRoomDraft();
  else if (action === 'roomVisit') {
    roomVisitorUntil = time + 8;
    sound(true);
  } else if (action === 'roomConfirm') {
    const piece = roomDraft.piece;
    const operation = piece ? roomDraft.store ? 'store' : piece.id ? 'move' : 'place' : 'style';
    if (change({ ...piece, type: 'interior', buildingId: roomId, operation, wall: roomDraft.wall, floor: roomDraft.floor }, 'もようがえを保存したよ！')) resetRoomDraft();
  }
  renderRoom();
  if (['roomChoose', 'roomSelect', 'roomStore'].includes(action) && innerWidth <= 600) window.scrollTo(0, 0);
  if (['roomChoose', 'roomSelect', 'roomStore'].includes(action)) {
    panel.querySelector('[data-action="roomConfirm"]').focus({ preventScroll: true });
  } else if (focusAction && focused.tagName === 'BUTTON') {
    const replacement = [...panel.querySelectorAll('button')].find((b) => b.dataset.action === focusAction && b.dataset.id === focusId);
    replacement?.focus({ preventScroll: true });
  }
}

function centerDistrict() {
  renderer.camera.x = 14;
  renderer.camera.y = districtId === 'south' ? 32 : 14;
  if (renderer.camera.zoom < .45) renderer.camera.zoom = canvas.clientWidth < 600 ? .62 : .86;
}

function districtPicker() {
  return `<label>地区<select id="district-select">${DISTRICTS.map((district) => `<option value="${district.id}" ${district.id === districtId ? 'selected' : ''}>${district.name}${district.id === 'south' && rankIndex(state.earned) < 3 ? '（ゴールドでひらく）' : ''}</option>`).join('')}</select></label>`;
}

function showWalkGuide() {
  manualGuide = true;
  guideUntil = time + 8;
  $('#guide').textContent = WALK_GUIDE;
}

function notify(text) {
  $('#toast').textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 5000);
}

function sound(high = false, firework = false) {
  if (state.settings.muted) return;
  try {
    audio ??= new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    void audio.resume();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = firework ? 'triangle' : 'sine';
    oscillator.frequency.setValueAtTime(firework ? 180 : high ? 784 : 523, audio.currentTime);
    if (firework) oscillator.frequency.exponentialRampToValueAtTime(45, audio.currentTime + .6);
    gain.gain.setValueAtTime(.035, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + (firework ? .6 : .13));
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + (firework ? .65 : .14));
  } catch { /* Sound is optional. */ }
}

function persist() {
  if (debug && params.has('view')) return { ok: true, message: '見た目の確認用。セーブは変更しません。' };
  const result = writeSave(storage, state, { protect });
  saved = result.ok;
  if (!result.ok) notify(result.message);
  exists ||= result.ok;
  return result;
}

function change(action, message = '') {
  try {
    const next = transact(state, action);
    const arrivals = townResidents(next).slice(townResidents(state).length);
    const gifts = RESIDENTS.filter((r) => !state.collection.includes(`residentGift:${r.id}`) && next.collection.includes(`residentGift:${r.id}`));
    state = next;
    persist();
    updateWallet();
    sound(false, action.type === 'festival' && action.festival === 'summer');
    const news = [message, arrivals.length ? `${arrivals.map((r) => r.name).join('・')}が おひっこししてきたよ！` : '', gifts.length ? `${gifts.map((r) => r.name).join('・')}の きねんレシピを おぼえたよ！` : ''].filter(Boolean).join(' ');
    if (news) notify(news);
    return true;
  } catch (error) {
    notify(error.message);
    return false;
  }
}

function updateWallet() {
  const next = RANKS[rankIndex(state.earned) + 1];
  const current = RANKS[rankIndex(state.earned)];
  // The bar fills from the current rank's threshold to the next one.
  const progress = next ? Math.min(100, Math.max(0, (state.earned - current[1]) / (next[1] - current[1]) * 100)) : 100;
  $('#wallet').innerHTML = `<strong>${money(state.money)}</strong><small>${rank(state)[0]} · ${next ? `次まで ${money(Math.max(0, next[1] - state.earned))}` : '星の創り手'}</small><span class="rank-bar" aria-hidden="true"><span style="width:${progress.toFixed(1)}%"></span></span>`;
}

function modal(html) {
  $('#modal-content').innerHTML = html;
  $('#modal').classList.toggle('resident-dialog', html.includes('resident-') || html.includes('request-card'));
  paused = true;
  $('#modal').showModal();
  $('#modal').scrollTop = 0;
  keys.clear();
}

function closeModal() {
  $('#modal').close();
  paused = false;
  if (scene === 'town' && tab === 'hub') renderHub();
}

function settings() {
  modal(`<h2>せっていと保存</h2>
    <p>${saved ? '自動保存しています。' : '端末への保存ができていません。ファイルに書き出してね。'}<br>累計で稼いだお金：${money(state.earned)}</p>
    <div class="stack">${button(state.settings.muted ? '音：なし → あり' : '音：あり → なし', 'mute')}
    ${button(state.settings.reduced ? '動き：ひかえめ → ふつう' : '動き：ふつう → ひかえめ', 'motion')}
    ${button('いま保存する', 'save')}${button('ファイルに書き出す', 'export')}
    <label>セーブファイルを読みこむ<input id="import-file" type="file" accept="application/json,.json" /></label>
    ${button('直前のバックアップを復元', 'backup')}${button('あそびかた', 'help')}${button('タイトルへ', 'title')}</div>
    <p class="muted">読みこむ前に中身を確認します。こわれたファイルで今の街は消えません。冒険中は、持ち帰ったお宝までが保存されます。</p>`);
}

function help() {
  modal(`<h2>自分だけの世界を、少しずつ。</h2>
    <p>① 星のゲートから地球でお仕事。標準クリアで40万円！<br>② 土地の看板で1〜20マスを選んで買おう。<br>③ お店で材料を買い、自分の宝箱に入れよう。<br>④ 「つくる」でプレビューを見て、好きな場所に建てよう。</p>
    <p>パン屋は注文の左から選び、緑の焼き色でお届け。花屋は色と本数をそろえる。農園は植える→青い水のサイン→金色で収穫。</p>
    <p>WASD / 矢印 / スティックで移動。街をタップしても歩けるよ。建物の近くでSpaceかアクション。メニューから直接お店にも行けます。街づくり中は背景をドラッグしてカメラ移動、＋−で拡大。</p>
    <p>冒険はSpace / Jで攻撃、Shift / Kで回避、Eで宝箱と扉、Hで回復。光る生き物の突進をよけてね。ひび壁も近くでアクション。Escで一時停止。</p>
    <p>ペットや食事は助けになるけれど、なくても遊べます。何を買うか、どんな街をつくるかは自由！</p>`);
}

function renderTitle() {
  document.body.dataset.interior = 'false';
  $('#scene-label').classList.remove('compact');
  scene = 'title';
  $('#scene').dataset.mode = 'town';
  $('#escape-run').hidden = true;
  $('#nav').hidden = true;
  $('#controls').hidden = true;
  $('#guide').textContent = '';
  $('#scene-label').innerHTML = '<small>星とくらす広場</small><strong>ほしあかりの街</strong>';
  panel.innerHTML = `
    <h1>星をめぐって<br>街を創ろう。</h1>
    <p>働く。冒険する。なかまと暮らす。<br>何もない土地から、<br>あなただけの世界がはじまる。</p>
    <div class="stack">${button('つづきから', 'continue', exists && !protect ? '' : 'disabled', 'primary full')}
    ${button('はじめから', 'new', '', 'full')}${button('あそびかた', 'help', '', 'full')}${button('せってい', 'settings', '', 'full')}</div>
    <div class="rule"></div><span class="tag">お金は、ゲームの中だけ。</span><p class="muted">自分で稼ぎ、自分で選び、自分の世界を創る。<br>ひとりで、ゆっくり遊べる生活と冒険。</p>
    ${loaded.message ? `<p class="card">${escape(loaded.message)}</p>` : ''}`;
}

// Line icons drawn in code (24×24, stroked with the text color).
const TAB_ICONS = {
  hub: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6.5 10v9.5h11V10"/><path d="M10.2 19.5v-4.8h3.6v4.8"/>',
  work: '<circle cx="12" cy="12" r="5.2"/><path d="M4.6 15.8c-1.6.9-2.3 1.8-1.9 2.4.8 1.3 5.7-.2 10.6-3.1s8.4-6.4 7.6-7.7c-.4-.6-1.6-.6-3.3-.1"/><path d="M18.5 3.5v2M17.5 4.5h2"/>',
  land: '<path d="M7 20.5V4"/><path d="M7 4.5h10.5l-2.6 3.7 2.6 3.8H7"/><path d="M3 20.5h18"/>',
  build: '<rect x="3.8" y="13" width="7.4" height="6.5" rx="1.2"/><rect x="12.8" y="13" width="7.4" height="6.5" rx="1.2"/><rect x="8.3" y="5" width="7.4" height="6.5" rx="1.2"/>',
  shops: '<path d="M4 9.5 5.6 5h12.8L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12v7.5h13V12"/><path d="M10 19.5V15h4v4.5"/>',
  chest: '<path d="M4 10.5A4.5 4.5 0 0 1 8.5 6h7a4.5 4.5 0 0 1 4.5 4.5v9H4z"/><path d="M4 12h16"/><rect x="10.3" y="10" width="3.4" height="4.4" rx="1"/>',
  pets: '<circle cx="6.5" cy="10.5" r="1.7"/><circle cx="10" cy="6.8" r="1.7"/><circle cx="14" cy="6.8" r="1.7"/><circle cx="17.5" cy="10.5" r="1.7"/><path d="M12 12.2c-2.9 0-5 3.5-5 5.5 0 1.4 1.2 2 2.4 2 1 0 1.6-.6 2.6-.6s1.6.6 2.6.6c1.2 0 2.4-.6 2.4-2 0-2-2.1-5.5-5-5.5z"/>',
  dungeon: '<circle cx="12" cy="12" r="8.6"/><path d="m15.6 8.4-2.2 5-5 2.2 2.2-5z"/><path d="M12 3.4v1.4M12 19.2v1.4"/>',
};
const tabs = [
  ['hub', 'まち'], ['work', 'おしごと'], ['land', '土地'],
  ['build', 'つくる'], ['shops', 'おみせ'], ['chest', '宝箱'],
  ['pets', 'ペット'], ['dungeon', 'ぼうけん'],
];

function renderNav() {
  $('#nav').hidden = false;
  $('#nav').innerHTML = tabs.map(([id, name]) => `<button data-action="tab" data-id="${id}" class="${tab === id ? 'active' : ''}"${tab === id ? ' aria-current="page"' : ''}><span><svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${TAB_ICONS[id]}</svg></span>${name}</button>`).join('');
}

function openTab(id) {
  if (scene === 'job' || scene === 'dungeon') {
    notify('いまの仕事や冒険を終えてから選んでね');
    return;
  }
  scene = 'town';
  roomDraft = null;
  tab = id;
  target = null;
  walkRoute = [];
  preview = null;
  movingBuilding = null;
  if (tab === 'land') landSelection = suggestLand(state, 20, districtId);
  if (tab === 'land' || tab === 'build' || tab === 'chest') {
    centerDistrict();
  }
  if (tab === 'work') renderer.camera.x = 10;
  renderPanel();
  panel.scrollTop = 0;
  if (innerWidth <= 600 && panel.getBoundingClientRect().top < 0) {
    panel.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}

function begin() {
  scene = 'town';
  tab = 'hub';
  if (!guideVisited && initialWalkGuide(state)) {
    guideUntil = time + 8;
    change({ type: 'guideSeen' });
  }
  guideVisited = true;
  renderPanel();
  if (loaded.message) notify(loaded.message);
}

// A loaded town starts a new session; unfinished rewards and inputs cannot carry over.
function applyTown(next) {
  state = next;
  gameJob = null;
  dungeon = null;
  petMoment = null;
  festivalSince = null;
  preview = null;
  movingBuilding = null;
  landSelection = [];
  target = null;
  walkRoute = [];
  districtId = 'north';
  pointer = null;
  pendingInput = {};
  heldAttack = false;
  keys.clear();
  joystick.x = 0;
  joystick.y = 0;
  $('#stick span').style.transform = '';
  walkTime = 0;
  player.x = 12;
  player.y = 8;
  renderer.camera.x = 13;
  renderer.camera.y = 12;
  closeModal();
  begin();
}

function renderHub() {
  const rating = evaluation(state);
  const today = calendar(state);
  const requests = residentRequests(state).filter((item) => !item.claimed);
  // Before the first job, keep the single next step in focus; shortcuts appear afterwards.
  const title = achievements(state).find((a) => state.collection.includes(`title:${a.id}`));
  const goals = !state.jobs ? '地球で最初の仕事をしてみよう。' : !state.land.length ? '稼いだお金で、自分の土地を選ぼう。' : !state.buildings.length ? '材料を買って宝箱へ。小さな家を作ろう。' : !state.pets.length ? '相棒を迎える？ 花畑をつくる？ 次はあなた次第。' : rankIndex(state.earned) < 1 ? '仕事やお宝の売却でブロンズへ。火星への扉が開くよ。' : '火星の宇宙金属やお宝で、あなただけの建物を。';
  const houseReady = Object.entries(RECIPES.house.cost).every(([id, count]) => (state.chest[id] || 0) >= count);
  let nextTab = 'work';
  if (state.pending.length && state.land.length) nextTab = 'chest';
  else if (!state.buildings.length && houseReady && state.land.length) nextTab = 'build';
  else if (state.money > 0 && !state.land.length) nextTab = 'land';
  else if (state.money > 0 && !state.buildings.length) nextTab = 'shops';
  else if (state.money >= 100000 && !state.pets.length) nextTab = 'pets';
  const meters = ['住みやすさ', '美しさ', '自然', 'にぎわい', '個性'].map((label, i) => `<div class="stat"><span>${label}</span><span>${rating.values[i]}</span></div><div class="meter"><span style="width:${rating.values[i]}%"></span></div>`).join('');
  const footprints = `${title ? `<span class="tag">✦ ${title.title}</span>` : ''}<p class="materials">仕事 ${state.jobs}回 · 冒険 ${state.adventures}回<br>建物 ${state.buildings.length}こ · なかま ${state.pets.length}種<br>見つけたもの ${state.collection.filter((id) => !id.startsWith('title:') && !id.startsWith('achievement:')).length}こ<br>体力 ${state.hp} / 100</p>`;
  // One clear next step first; the town report and records sit below in folds.
  panel.innerHTML = `<h2>おかえり、つくり手。</h2>${spaceportCard()}
    <section class="card next-step"><span class="eyebrow">つぎは</span><p>${state.money === 0 ? 'お金が0円でも、おしごとは無料で行けるよ。' : goals}</p>
    ${button(`${tabs.find(([id]) => id === nextTab)[1]}へ行く`, 'nextTab', `data-id="${nextTab}"`, 'primary full')}</section>
    <div class="hub-shortcuts"${state.jobs ? '' : ' hidden'}>${button(`おねがい ${requests.length}件${requests.some((item) => item.ready) ? ' · できたよ！' : ''}`, 'residentRequests')}${button('カレンダー・おまつり', 'festivalInfo')}</div>
    <div class="hub-actions">${button('広場で休む', 'rest')}${button('住民とおはなし', 'talk')}</div>
    <p class="day-line">${today.year}年め · ${today.season} · ${today.day}日</p>
    <div class="card town-summary"><div class="row spread"><strong>${rating.stage}</strong><span class="tag">${state.land.length}㎡ · 評価 ${rating.score}</span></div><div class="meter"><span style="width:${rating.score}%"></span></div>
    ${more('town-meters', '街のようすを くわしく', `${meters}<p class="muted">${bonusText(rating)}</p>`)}</div>
    ${residentTownCard(rating.score, false)}
    ${more('footprints', 'あなたの足あと', `${footprints}<p class="muted">おしごとやぼうけんで1日すすむよ。</p>`)}
    ${button('コレクションを見る', 'collection', '', 'full')}`;
}

function festivalCards() {
  return Object.keys(FESTIVALS).map((id) => {
    const festival = festivalStatus(state, id);
    const conditions = festival.conditions.map((condition) => `${condition.met ? '✓' : '○'} ${condition.name} ${condition.count}/${condition.required}`).join(festival.any ? ' または ' : ' · ');
    const openAction = id === 'spring' ? 'festival' : 'seasonFestival';
    return `<article class="card" data-festival="${id}">
      ${festival.current ? '<span class="tag gold">★ いまの季節</span><br>' : ''}
      <strong>${festival.name}</strong><p>${conditions}<br>おれい：${id === 'contest' ? '街の評価でリボン・高級大理石1〜3こ（評価50でぎん、75できん）' : `${costText(festival.reward)}こ`}${id === 'pets' ? '・みんなのなかよしアップ' : ''}<br>はじめてで「${festival.decoration}」が作れるよ。</p>
      <p class="muted">${festival.celebrated ? '今年は開催したよ。また来年！' : '今年はまだひらいていないよ'}</p>
      ${button(`${id === 'spring' ? '花祭り' : festival.name}をひらく`, openAction, `data-id="${id}" ${festival.celebrated || !festival.ready ? 'disabled' : ''}`, 'primary full')}
    </article>`;
  }).join('');
}

function spaceportCard() {
  if (!spaceportReady(state)) return '';
  const unlocked = rankIndex(state.earned) >= PLANETS.rainbow.unlock;
  return `<div class="card spaceport-trip"><strong>街の宇宙港から、空のたびへ</strong><p>${unlocked ? 'にじの星へ、ここからしゅっぱつ！' : 'プラチナ（累計3000万円）でにじの星へしゅっぱつできるよ。'}</p>${button('宇宙港からにじの星へ', 'spaceportStart', unlocked ? '' : 'disabled', 'primary full')}</div>`;
}

function renderWork() {
  // Jobs never charge an entry fee, even when the player has spent all their money.
  panel.innerHTML = `<span class="eyebrow">つぎは、どの星へ？</span><h2>宇宙地図 · 星のゲート</h2>${spaceportCard()}<p>星をえらんで、お仕事へ。</p>
    ${Object.entries(PLANETS).map(([id, planet]) => {
      const unlocked = rankIndex(state.earned) >= planet.unlock;
      const jobs = Object.entries(JOBS).filter(([, job]) => job.planet === planet.name);
      // Locked planets only say how to open them; open planets show what you bring home.
      const detail = unlocked ? (planet.material ? `おみやげ：${MATERIALS[planet.material].name}` : '') : `${RANKS[planet.unlock][0]} · 累計${money(RANKS[planet.unlock][1])}で解放`;
      return `<div class="planet ${id}${unlocked ? '' : ' locked'}" style="--planet-color:${planet.color}"><strong>${planet.name}</strong><span class="planet-status">${state.collection.includes(`planet:${id}`) ? '発見ずみ' : 'まだ見ぬ星'}</span><p>${planet.text}${detail ? `<br>${detail}` : ''}</p>
        ${jobs.map(([jobId, job]) => `${button(`${job.name}で働く`, 'jobStart', `data-id="${jobId}" ${unlocked ? '' : 'disabled'}`, 'full')}<p class="job-pay" title="最低 ${money(jobReward(state, jobId, .5))} 〜 上手 ${money(jobReward(state, jobId, 1.2))}">${job.seconds}秒 · ${money(jobReward(state, jobId))}</p>`).join('')}
      </div>`;
    }).join('')}
    ${more('work-notes', 'ほうしゅうと おみやげ', `<p class="muted">1分あたりの基本報酬は ${money(rank(state)[2])}。上手だと少しふえて、うまくいかなくても半分はもらえるよ。相棒がいればさらにお手伝い。<br>おみやげの素材は宝箱へ。星見の塔・水晶の庭・星のあかりや、じぶんで設計する家に使えるよ。</p>`)}`;
}

function renderLand() {
  const sign = landSign(state, landSelection, districtId);
  panel.innerHTML = `<h2>土地の看板</h2>
    ${districtPicker()}
    <p class="tag">${sign.name} · 所有 ${sign.owned} / ${sign.maximum}㎡ · 全地区 ${state.land.length} / 240㎡</p>
    ${!sign.unlocked ? '<p class="card">ほしぞらの丘はゴールド（累計1000万円）でひらくよ。橋をわたって、花の丘を見に行こう！</p>' : ''}
    <div class="card land-quote"><div class="stat"><span>えらんだ土地（金色）</span><strong id="land-area">${sign.area}㎡</strong></div><div class="stat"><span>おねだん</span><strong id="land-price">${money(sign.price)}</strong></div>
    ${button('この土地を買う', 'buyLand', sign.area && sign.unlocked ? '' : 'disabled', 'primary full')}</div>
    <div class="row land-tools"><label>広さ <input id="land-count" type="number" min="1" max="20" value="${Math.min(20, sign.remaining)}" /></label>${button('つながる土地を選ぶ', 'suggestLand')}${button('選択を消す', 'clearLand')}</div>
    ${more('land-notes', '土地のきまり', `<p class="muted">1マス＝1㎡＝2万円。20㎡は40万円。自分の土地のとなりへ広げよう。使い切っても、おしごとは無料で行けるよ。<br>草色の予約地をタップして1マスずつ選ぶこともできます。1回最大20㎡。<br>最初の購入で、自分専用の宝箱が無料でつきます。AI住民はこの予約地を買いません。</p><p class="muted">${sign.owner}<br>${sign.surroundings}<br>拡張：${sign.directions}<br>最大 ${sign.maximum}㎡（残り ${sign.remaining}㎡）</p>`)}`;
}

function renderShops() {
  const shops = [['basic', '基本建材'], ['luxury', '高級建材'], ['garden', '花と植物'], ['magic', '魔法素材'], ['furniture', '家具ショップ'], ['market', 'マーケット'], ['food', '食べもの屋'], ['medicine', 'くすり屋'], ['treasure', 'お宝かいとり'], ['equipment', 'そうび屋']];
  panel.innerHTML = `<h2>おみせ通り</h2><label>おみせを選ぶ<select id="shop-select">${shops.map(([id, name]) => `<option value="${id}" ${id === shop ? 'selected' : ''}>${name}</option>`).join('')}</select></label><div id="wares"></div>`;
  const wares = $('#wares');
  if (state.pending.length) wares.insertAdjacentHTML('beforebegin', button('買ったものを宝箱へはこぶ', 'nextTab', 'data-id="chest"', 'primary full'));
  if (!state.buildings.length && shop === 'basic') wares.insertAdjacentHTML('beforebegin', '<p class="card">小さな家は木材44こ＋石材6こ＝40万円。買ったら、下の「宝箱」で保存してね。</p>');
  if (['basic', 'luxury', 'garden', 'magic'].includes(shop)) {
    wares.innerHTML = `<p class="muted">買った材料は未確定のもちものへ。自分の宝箱に入れてから建てよう。</p>${chestProgress(state).delivery ? `<label><input id="direct-delivery" type="checkbox" ${directDelivery ? 'checked' : ''} /> 宝箱へ直接お届け（無料・購入確定）</label>` : '<p class="muted">40㎡・評価25で直接お届けが解放。</p>'}` + Object.entries(MATERIALS).filter(([, item]) => item.shop === shop).map(([id, item]) => `<div class="card"><strong>${item.name}</strong><p class="muted">${item.quality} · ${money(item.price)} / こ</p><div class="row"><input aria-label="${item.name}の数" id="qty-${id}" type="number" min="1" max="999" value="${id === 'wood' ? 44 : id === 'stone' ? 6 : 1}" />${button('買う', 'buyMaterial', `data-id="${id}" ${rankIndex(state.earned) < (item.rank || 0) ? 'disabled' : ''}`)}${item.rank ? `<small>${RANKS[item.rank][0]}で解放</small>` : ''}</div></div>`).join('');
  } else if (shop === 'furniture') {
    wares.innerHTML = `<div class="furniture-intro"><span class="eyebrow">おうちの家具やさん</span><h3>くらしに、すきなものを。</h3><p>買う → 宝箱に入れて保存 → おうちへ。<br>置く・動かす・しまうのは、いつでも無料。</p>${button('街のおみせを見る', 'locateFurniture')}</div>` + Object.entries(FURNITURE).map(([id, item]) => `<article class="card furniture-ware">${furnitureIcon(id)}<div><strong>${item.name}</strong><p class="muted">${money(item.price)} · ${item.w}×${item.h}マス<br>${item.rank ? `${RANKS[item.rank][0]}でひらく特別な家具` : 'ふだんのくらしの家具'}</p>${button('1こ買う', 'buyFurniture', `data-id="${id}" ${rankIndex(state.earned) < (item.rank || 0) ? 'disabled' : ''}`)}</div></article>`).join('');
  } else if (['market', 'food', 'medicine'].includes(shop)) {
    wares.innerHTML = `<p class="muted">${shop === 'market' ? '食料も薬もまとめて買える便利なお店。専門店なら少し安いよ。' : '専門のお店だから、お手ごろ価格。'} 食べなくても仕事や街づくりはできます。</p>` + Object.entries(FOODS).filter(([id]) => shop === 'market' || (shop === 'food' ? ['bread', 'rice'].includes(id) : !['bread', 'rice'].includes(id))).map(([id, item]) => `<div class="card"><strong>${item.name}</strong><p>体力 +${item.heal} · ${money(shop === 'market' ? item.market : item.price)}<br><small>専門店なら1こ ${money(item.price)}（${money(item.market - item.price)}おとく）</small></p><div class="row"><input id="qty-${id}" aria-label="${item.name}の数" type="number" min="1" max="99" value="1" />${button('買う', 'buyFood', `data-id="${id}"`)}</div></div>`).join('');
  } else if (shop === 'treasure') {
    wares.innerHTML = `<p>お宝を売って街を広げる？<br>建材にして、街を彩る？ クリスタルは「宝石のかざり」にもなるよ。</p>` + TREASURES.filter((t) => state.treasures.includes(t.id)).map((item) => {
      const material = treasureMaterial(item.value, item.id);
      return `<div class="card"><strong>${item.name} × ${state.treasures.filter((id) => id === item.id).length}</strong><p>${money(item.value)} / こ</p><div class="row">${button('1こ売る', 'sellTreasure', `data-id="${item.id}"`)}${button('建材にする', 'craftTreasure', `data-id="${item.id}"`)}</div><p class="muted">加工すると${MATERIALS[material.id].name} ${material.count}こ</p></div>`;
    }).join('') + (!state.treasures.length ? '<div class="card">冒険で見つけたお宝を持ってきてね。</div>' : '');
  } else {
    wares.innerHTML = `<p>保存したそうびは、冒険でたおれても残るよ。</p>` + [['stick', '旅のつえ', 0, '近くの生き物と力くらべ'], ['sword', 'やさしい木の剣', 80000, '近くにすばやく、2の力'], ['wand', '星のステッキ', 120000, '少しはなれた所にも届く']].map(([id, name, price, text]) => `<div class="card"><strong>${name}</strong><p class="muted">${text}<br>${state.collection.includes(`equip:${id}`) || id === 'stick' ? '持っているよ' : money(price)}</p>${button(state.equipment === id ? 'そうび中' : 'そうびする', 'equip', `data-id="${id}"`)}</div>`).join('');
  }
}

function renderChest() {
  const progress = chestProgress(state);
  const groups = { all: 'すべて', basic: '基本', luxury: '高級', garden: '植物', magic: '魔法・宇宙' };
  panel.innerHTML = `<h2>自分の宝箱</h2>
    <div class="card"><strong>もちもの（まだ宝箱の外）</strong><p class="materials">${state.pending.map((item) => `${(item.kind === 'furniture' ? FURNITURE : MATERIALS)[item.item].name} ×${item.count}（${money(item.paid)}）`).join('<br>') || 'いまは空っぽ'}</p>
    ${button('買ったものを宝箱に入れる', 'deposit', !state.pending.length || !state.land.length ? 'disabled' : '', 'primary full')}</div>
    ${more('chest-notes', `${progress.name}のこと`, `<p class="muted">材料はいくつでも入るよ。宝箱に入れると正式に保存されます。入れないまま終了すると、次に開いたとき自動で全額返金します。40㎡・評価25でお店から直接お届け。</p>
    <label>宝箱の見た目<select id="chest-style"><option value="auto" ${state.chestStyle === null ? 'selected' : ''}>街に合わせて成長</option>${CHESTS.map((c, i) => `<option value="${i}" ${state.chestStyle === i ? 'selected' : ''} ${i > progress.level ? 'disabled' : ''}>${c.name}（${c.area}㎡・評価${c.score}）</option>`).join('')}</select></label>`)}
    <h3>保存した材料</h3><div class="row chest-tools"><label>種類<select id="chest-filter">${Object.entries(groups).map(([id, name]) => `<option value="${id}" ${chestFilter === id ? 'selected' : ''}>${name}</option>`).join('')}</select></label><label>名前でさがす<input id="chest-search" type="search" value="${escape(chestSearch)}" placeholder="れい：木材" /></label></div>
    ${Object.entries(state.chest).filter(([id, count]) => count > 0 && (chestFilter === 'all' || MATERIALS[id].shop === chestFilter) && MATERIALS[id].name.includes(chestSearch)).map(([id, count]) => `<div class="chest-item"><strong>${MATERIALS[id].name}</strong><span>×${count}</span>${button(`手放す ${money(Math.floor(MATERIALS[id].price * .4))}`, 'sellMaterial', `data-id="${id}" aria-label="${MATERIALS[id].name}を1こ手放す"`)}</div>`).join('') || '<p class="muted">この種類の材料はないよ。</p>'}
    <h3>保存した家具</h3>${Object.entries(state.furniture || {}).filter(([, n]) => n > 0).map(([id, n]) => `<div class="chest-item"><strong>${FURNITURE[id].name}</strong><span>×${n}</span>${button(`手放す ${money(Math.floor(FURNITURE[id].price * .4))}`, 'sellFurniture', `data-id="${id}" aria-label="${FURNITURE[id].name}を1こ手放す"`)}</div>`).join('') || '<p class="muted">いまは家具がないよ。</p>'}${button('おうちをえらんで、へやへ', 'nextTab', 'data-id="build"', 'full')}<h3>食べものと薬</h3>${Object.entries(state.food).filter(([, count]) => count > 0).map(([id, count]) => `<div class="row spread"><span>${FOODS[id].name} ×${count}</span>${button('食べる', 'eat', `data-id="${id}"`)}</div>`).join('') || '<p class="muted">いまは持っていないよ。</p>'}`;
}

function currentRecipe() {
  return recipeId === 'custom' ? customRecipe(custom) : RECIPES[recipeId];
}

function makePreview(x, y) {
  const recipe = movingBuilding ? (preview || state.buildings.find((b) => b.id === movingBuilding)) : currentRecipe();
  preview = { ...recipe, recipe: movingBuilding ? recipe.recipe : recipeId, x, y, rotation, color: buildColor };
}

function selectBuilding(id) {
  movingBuilding = id;
  const building = state.buildings.find((b) => b.id === id);
  rotation = building.rotation;
  buildColor = building.color;
  preview = { ...building };
  districtId = districtAt(building.x, building.y).id;
  centerDistrict();
}

function bonusText(rating) {
  const b = rating.bonuses;
  return `へやのおまけ +${rating.roomBonus} · ふうとたかさの個性 +${architectureBonus(state)} · 家とお店 ${b.neighborhood}組 · 道でつながる家 ${b.roads}軒 · 水べの花 ${b.waterside}か所 · 緑のある家 ${b.village}軒`;
}

function designFields(options, editing) {
  const floors = floorsOf(options);
  return `<div class="card architecture-editor">
    <strong>すきなふうで、つみあげよう</strong>
    <label>たてもののふう<select id="custom-style">${Object.entries(STYLES).map(([id, item]) => `<option value="${id}" ${(options.style ?? 'normal') === id ? 'selected' : ''} ${styleUnlocked(state, id) ? '' : 'disabled'}>${item.name}${styleUnlocked(state, id) ? '' : ` · ${item.hint}`}</option>`).join('')}</select></label>
    <label>かいすう<select id="custom-levels">${[1, 2, 3].map((n) => `<option value="${n}" ${floors.length === n ? 'selected' : ''}>${n}かい</option>`).join('')}</select></label>
    ${!editing ? `<div class="row">${[['w', 'はば'], ['h', 'おくゆき']].map(([id, label]) => `<label>${label}<select id="custom-${id}">${[1, 2, 3].map((v) => `<option ${options[id] === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>`).join('')}</div>` : ''}
    ${floors.map((floor, index) => `<fieldset><legend>${index + 1}かい</legend><div class="row"><label>かべ<select id="custom-wall${index ? `-${index}` : ''}">${Object.entries(MATERIALS).map(([id, item]) => `<option value="${id}" ${floor.wall === id ? 'selected' : ''}>${item.name}</option>`).join('')}</select></label><label>まど<select id="custom-windows${index ? `-${index}` : ''}">${[0, 1, 2, 3, 4].map((n) => `<option ${floor.windows === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div></fieldset>`).join('')}
    ${!editing ? `<div class="row"><label>やね<select id="custom-roof">${[['triangle', 'さんかく'], ['flat', 'たいら'], ['dome', 'まるい']].map(([id, label]) => `<option value="${id}" ${options.roof === id ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label>ドア<select id="custom-door">${[['round', 'まるい'], ['square', 'しかく']].map(([id, label]) => `<option value="${id}" ${options.door === id ? 'selected' : ''}>${label}</option>`).join('')}</select></label></div>` : ''}
    <p class="muted">やねは、いちばん上に。ふう・まど・色・やね・ドアのもようがえは無料。<br>へやは1つのまま。かいすうをかえても家具はそのままだよ。</p></div>`;
}

function editQuote() {
  if (!movingBuilding) return null;
  const original = state.buildings.find((b) => b.id === movingBuilding);
  return buildingEdit(original, preview);
}

function renderBuild() {
  const rating = evaluation(state);
  const recipe = movingBuilding ? preview : currentRecipe();
  const valid = preview && canPlace(state, preview, movingBuilding);
  const delta = movingBuilding ? editQuote().delta : recipe.cost;
  const shortage = Object.entries(delta).filter(([id, count]) => count > (state.chest[id] || 0));
  const affordable = !shortage.length;
  panel.innerHTML = `<h2>${movingBuilding ? `${escape(recipe.name)}を編集` : '街をつくる'}</h2>
    ${districtPicker()}
    ${movingBuilding ? `<p class="muted build-note">かべ・かいすうは材料のさぶんだけ。ほかのもようがえは無料。決定するまで元のままだよ。</p>${button('編集をやめる', 'cancelBuild', '', 'full')}${recipe.kind === 'home' ? button('へやに入る', 'enterRoom', `data-id="${movingBuilding}"`, 'primary full') : ''}` : `<label>つくりたいもの<select id="recipe-select">${Object.entries(BUILD_CATEGORIES).map(([kind, name]) => `<optgroup label="${name}">${Object.entries(RECIPES).filter(([, r]) => r.kind === kind).map(([id, r]) => `<option value="${id}" ${recipeId === id ? 'selected' : ''} ${!recipeUnlocked(state, r, rating) ? 'disabled' : ''}>${r.name} · ${r.w}×${r.h}${r.festival && !recipeUnlocked(state, r, rating) ? `（${FESTIVALS[r.festival].name}をひらくと作れる）` : ''}${r.unlock || r.rank ? `（評価${r.unlock}${r.rank ? `・${RANKS[r.rank][0]}` : ''}）` : ''}</option>`).join('')}</optgroup>`).join('')}<option value="custom" ${recipeId === 'custom' ? 'selected' : ''}>じぶんで設計</option></select></label>`}
    ${(movingBuilding ? recipe.recipe : recipeId) === 'custom' ? designFields(movingBuilding ? preview : custom, !!movingBuilding) : ''}
    <div class="row color-palette" aria-label="屋根・飾りの色をえらぶ">${[['#548eae', '青'], ['#bb6699', 'ピンク'], ['#78a279', '緑'], ['#d5b965', '黄色'], ['#9a86bd', 'むらさき'], ['#ede5d0', 'クリーム']].map(([color, name]) => `<button data-action="buildColor" data-id="${color}" style="--swatch:${color}" aria-label="${name}にする" aria-pressed="${buildColor === color}"><span></span></button>`).join('')}<input id="build-color" type="color" value="${buildColor}" aria-label="すきな色にする" /></div>
    ${movingBuilding && ['home', 'shop', 'public', 'leisure', 'special'].includes(recipe.kind) && !['star', 'petLand', 'rainbowGate', 'station', 'mansion', 'aquarium', 'amusementPark', 'castle'].includes(recipe.recipe) ? `<div class="row"><label>屋根<select id="edit-roof">${[['triangle', 'さんかく'], ['flat', 'たいら'], ['dome', 'まるい']].map(([id, name]) => `<option value="${id}" ${(preview.roof || 'triangle') === id ? 'selected' : ''}>${name}</option>`).join('')}</select></label><label>ドア<select id="edit-door"><option value="round" ${preview.door !== 'square' ? 'selected' : ''}>まるい</option><option value="square" ${preview.door === 'square' ? 'selected' : ''}>しかく</option></select></label></div>` : ''}
    <p class="materials">${movingBuilding ? (Object.keys(delta).length ? Object.entries(delta).map(([id, n]) => `${n > 0 ? '宝箱からつかう' : '宝箱へもどる'}：${MATERIALS[id].name} ${Math.abs(n)}`).join('<br>') : '編集に材料はいりません。') : `必要な材料：${costText(recipe.cost)}<br>宝箱：${Object.entries(recipe.cost).map(([id, count]) => `${MATERIALS[id].name} ${state.chest[id] || 0}/${count}`).join(' · ')}`}</p>
    <div class="row build-position"><label>横 <input id="build-x" type="number" min="0" max="11" value="${preview?.x ?? 1}" /></label><label>縦 <input id="build-y" type="number" min="${districtId === 'south' ? 18 : 0}" max="${districtId === 'south' ? 27 : 9}" value="${preview?.y ?? (districtId === 'south' ? 18 : 1)}" /></label>${button(`回転 ${rotation * 90}°`, 'rotate')}${button('位置を見る', 'preview')}</div>
    ${button(movingBuilding ? (Object.keys(delta).length ? '変更を決定（材料のさぶん）' : '変更を決定（無料）') : 'ここに建てる', 'place', valid && affordable ? '' : 'disabled', 'primary full')}
    <p class="muted" role="status">${!preview ? '土地を選んでね。' : !valid ? 'ここは重なるか、土地の外だよ。別の場所や向きを試そう。' : !affordable ? shortage.map(([id, n]) => `${MATERIALS[id].name}が${n - (state.chest[id] || 0)}こたりないよ。`).join(' ') + '宝箱を見てね。' : 'ここに置けるよ！'}</p>
    <h3>建てたもの · ${rating.stage}</h3>${state.buildings.map((b) => `<div class="built-item"><strong>${escape(b.name)}</strong><div class="built-actions">${b.kind === 'home' ? button('へや', 'enterRoom', `data-id="${b.id}" aria-label="${escape(b.name)}のへやに入る"`, 'primary') : ''}${button('動かす', 'moveBuilding', `data-id="${b.id}"`)}${button('へんしゅう', 'editBuilding', `data-id="${b.id}" aria-label="${escape(b.name)}の色・外観を編集"`)}${button('撤去', 'removeBuilding', `data-id="${b.id}"`)}</div></div>`).join('')}
    ${more('build-notes', 'つくりかたのヒント', `<p class="muted">土地か建てたものをタップ。矢印は入口の向き。背景ドラッグでカメラ移動。横・縦の数字でも場所をえらべるよ。<br>撤去すると材料とへやの家具が宝箱へ戻るよ。<br>評価 ${rating.score}。${bonusText(rating)}。道で家とお店をつなぐ、花を池にそえると評価アップ！</p>`)}`;
  if (movingBuilding && state.buildings.find((building) => building.id === movingBuilding)?.recipe === 'spaceport') {
    panel.insertAdjacentHTML('afterbegin', spaceportCard());
  }
}

function renderPets() {
  panel.innerHTML = `<h2>ペットの家</h2><p>一緒に歩いて、働いて、冒険して。</p>
    <div class="card"><strong>なかまを迎える · 10万円</strong>${button('ペットガチャを1回', 'gacha', '', 'primary full')}
    ${more('gacha-rates', '出やすさ', '<p class="muted">コモン55% / レア28% / SR12% / UR4% / レジェンド1%<br>ゲーム内通貨のみ。同じなかまは、なかよし経験+3になります。ふつうのなかまも、育つと大活躍。</p>')}</div>
    ${state.pets.map((pet) => {
      const species = PETS.find((p) => p.id === pet.species);
      return `<div class="card ${state.activePet === pet.id ? 'selected' : ''}"><div class="row spread"><strong>${escape(pet.name)}</strong><span class="tag">${species.rarity}</span></div><p class="muted">${species.name} · なかよしLv${friendshipLevel(pet)}<br>${species.help}</p><div class="row">${button(state.activePet === pet.id ? '一緒にいるよ' : '一緒に行く', 'activePet', `data-id="${pet.id}"`)}</div><div class="row">${button('なでる', 'strokePet', `data-id="${pet.id}"`)}${button('ごはん', 'feedPet', `data-id="${pet.id}"`)}${button('おもちゃ', 'toyPet', `data-id="${pet.id}"`)}</div><p class="pet-reaction" role="status">${petMoment?.id === pet.id ? escape(petMoment.text) : 'Lv3・Lv5でしぐさが増えるよ。'}</p>${more(`pet-name-${pet.id}`, '名前をかえる', `<input id="pet-name-${pet.id}" aria-label="${escape(pet.name)}の名前" maxlength="16" value="${escape(pet.name)}" />${button('名前をつける', 'rename', `data-id="${pet.id}"`)}`)}</div>`;
    }).join('')}
    ${more('pet-notes', 'なかよしのこと', '<p class="muted">なかよしは仕事・冒険・ごはん・おさんぽで育ちます。どのなかまも冒険を援護します。お世話を忘れても、いなくなりません。立ちどまると相棒もおにわへ。公園やペットのおうちを建ててみよう。</p>')}${button('ペット図鑑・出現率', 'collectionTab', 'data-id="pets"', 'full')}`;
}

function renderDungeonEntry() {
  if (rankIndex(state.earned) < dungeonUnlock(dungeonLevel)) dungeonLevel = 1;
  const locked = rankIndex(state.earned) < (DUNGEONS[dungeonKind].rank || 0);
  const rewardDescription = dungeonKind === 'ruins' ? '大宝箱は5階のばんにんから。ひみつのへやは小さな宝石と回復。' : '大宝箱は各階の3部屋目とひみつの部屋に。生き物からは小さな宝石やこう石。';
  panel.innerHTML = `<h2>冒険のとびら</h2><p>生き物の動きを見て、進む道をえらぼう。戦わず見つかるお宝もあるよ。</p>
    <label>行き先<select id="dungeon-kind">${Object.entries(DUNGEONS).map(([id, d]) => `<option value="${id}" ${id === dungeonKind ? 'selected' : ''}>${d.name}${d.rank ? '（ゴールドから）' : ''}</option>`).join('')}</select></label><p class="muted">${DUNGEONS[dungeonKind].text}</p>
    ${dungeonKind === 'ruins' ? `<div class="card ruin-entry"><strong>☁ そらにうかぶ 5階のいせき</strong><p>ゴールド・累計1000万円でひらくよ。${locked ? `あと${money(10000000 - state.earned)}` : 'とびらが ひらいた！'}</p><p>ひびのかべに ひみつのへやがあるかも。<br>相棒は近くのかぎを光でおしらせ。</p></div>` : ''}
    <label>難しさを選ぶ<select id="dungeon-level">${DUNGEON_LEVELS.map((level, i) => `<option value="${i + 1}" ${dungeonLevel === i + 1 ? 'selected' : ''} ${rankIndex(state.earned) < dungeonUnlock(i + 1) ? 'disabled' : ''}>Lv${i + 1} · ${level.name}${dungeonUnlock(i + 1) ? `（${RANKS[dungeonUnlock(i + 1)][0]}から）` : ''}</option>`).join('')}</select></label>
    <p class="reward-range">大宝箱のお宝1こ：${money(TREASURES.find((t) => t.id === treasureFor(dungeonLevel, 1, 1, dungeonKind)).value)}〜${money(TREASURES.find((t) => t.id === treasureFor(dungeonLevel, 1, 0, dungeonKind)).value)}</p>
    ${button(locked ? 'ゴールドで ひらくよ' : '冒険へ出発', 'dungeonStart', locked ? 'disabled' : '', 'primary full')}
    <div class="card"><strong>準備はできた？</strong><p class="muted">体力 ${state.hp}/100 · そうび ${state.equipment === 'wand' ? '星のステッキ' : state.equipment === 'sword' ? '木の剣' : '旅のつえ'}<br>相棒：${escape(state.pets.find((p) => p.id === state.activePet)?.name || 'ひとりで冒険')}<br>いちばん深いところ：地下${state.deepest}階</p>${button('無料で休んで回復', 'rest')}</div>
    <p class="muted">たおれても街・お金・ペット・そうびは なくならないよ。</p>
    ${more('dungeon-notes', 'ぼうけんのきまり', `<p class="muted">${dungeonKind === 'ruins' ? 'ひみつのへやは各階でたまに見つかるよ。光の床で落ちても、へやの入口へふわっともどるだけ。' : '入口のスイッチ宝箱は、行き先ごとに1回の発見。奥の階の宝箱は何度でも見つかるよ。'}<br>${rewardDescription}奥ほどめずらしいお宝に出会えるよ。<br>途中帰還はいつでもOK。たおれると今回のお宝だけ半分になります。中断すると持ち帰り前のお宝は残りません。</p>`)}`;
}

function renderPanel() {
  document.body.dataset.interior = String(scene === 'interior');
  if (scene === 'interior') {
    renderNav();
    renderRoom();
    updateWallet();
    return;
  }
  canvas.setAttribute('aria-label', '街。WASDか矢印で移動、スペースでアクション');
  $('#scene').dataset.mode = ['build', 'land'].includes(tab) ? 'build' : 'town';
  $('#controls').hidden = ['build', 'land'].includes(tab);
  $('#escape-run').hidden = true;
  $('#attack').hidden = true;
  $('#dodge').hidden = true;
  // The header already names the game; only land and build show which district is open.
  $('#scene-label').innerHTML = ['build', 'land'].includes(tab) ? `<strong>${DISTRICTS.find((district) => district.id === districtId).name}</strong>` : '';
  $('#scene-label').classList.add('compact');
  $('#guide').textContent = tab === 'land' ? '金色の土地を購入。自分で1マスずつ選ぶこともできます。' : tab === 'build' ? '土地をタップ → プレビュー → 建てる。背景ドラッグでカメラ移動。' : time < guideUntil ? WALK_GUIDE : '';
  renderNav();
  if (tab === 'hub') renderHub();
  if (tab === 'work') renderWork();
  if (tab === 'land') renderLand();
  if (tab === 'shops') renderShops();
  if (tab === 'chest') renderChest();
  if (tab === 'build') renderBuild();
  if (tab === 'pets') renderPets();
  if (tab === 'dungeon') renderDungeonEntry();
  if (tab === 'work' && state.money === 0) panel.insertAdjacentHTML('afterbegin', '<p class="tag">お金が0円でも、無料で何度でも行けるよ。</p>');
  updateWallet();
}

function startJob(id, fromSpaceport = false) {
  if (!Object.hasOwn(JOBS, id)) return;
  const planetId = jobPlanet(id);
  const planet = PLANETS[planetId];
  if (rankIndex(state.earned) < planet.unlock) return;
  const firstVisit = !state.collection.includes(`planet:${planetId}`);
  if (firstVisit) change({ type: 'visit', planet: planetId });
  clearTimeout(toastTimer);
  $('#toast').textContent = '';
  preview = null;
  movingBuilding = null;
  landSelection = [];
  keys.clear();
  target = null;
  joystick.x = 0;
  joystick.y = 0;
  scene = 'job';
  $('#scene').dataset.mode = 'job';
  $('#scene').dataset.job = id;
  canvas.setAttribute('aria-label', `${JOBS[id].name}。${JOBS[id].text}`);
  $('#escape-run').hidden = true;
  window.scrollTo(0, 0);
  gameJob = createJob(id, state.seed + state.jobs * 97, petBonus(state, id), debug && params.has('duration') ? Math.max(5, Math.min(90, +params.get('duration'))) : undefined);
  gameJob.fromSpaceport = fromSpaceport;
  gameJob.expectedJobs = state.jobs;
  $('#controls').hidden = true;
  $('#nav').hidden = true;
  $('#guide').textContent = JOBS[id].text;
  $('#scene-label').innerHTML = `<small>${fromSpaceport ? '宇宙港から しゅっぱつ！ → ' : ''}${planet.name} · おしごとの時間</small><strong>${JOBS[id].name}</strong>`;
  panel.innerHTML = `<h2>${JOBS[id].name}</h2><div class="row spread"><strong id="job-time"></strong><span id="job-score" class="tag"></span></div><div class="meter"><span id="job-meter"></span></div><p>${JOBS[id].text}</p><div id="job-stage"></div><p id="job-message" class="card"></p><p class="muted">相棒のお手伝い：+${Math.round(petBonus(state, id) * 100)}%<br>Escで一時停止。</p>${button('仕事を中止する（報酬なし）', 'jobEnd', '', 'full')}`;
  const stage = $('#job-stage');
  if (id === 'rainbow') stage.innerHTML = `<strong id="rainbow-next" aria-live="polite"></strong><div id="rainbow-order" class="rainbow-order"></div><p id="rainbow-count" class="muted"></p><div class="direction-pad">${['↑', '→', '↓', '←'].map((name, i) => button(name, 'jobHop', `data-id="${i}" aria-label="${['上', '右', '下', '左'][i]}の小島へ"`)).join('')}</div>`;
  else if (id === 'bakery') stage.innerHTML = `<span class="muted">お客さんの注文（左から）</span><div id="job-order" class="order"></div><div class="grid">${['まるパン', 'クロワッサン', 'ぐるぐるパン'].map((name, i) => button(`<span class="bread b${i}"></span><br>${name}<br><small>${i + 1}キー</small>`, 'jobChoose', `data-id="${i}"`)).join('')}</div><div class="oven"><i id="oven-hand"></i></div><p class="muted" id="bake-hint"></p>${button('いい焼き色でお届け！', 'jobServe', 'id="serve-button"', 'primary full')}`;
  else if (id === 'flowers') stage.innerHTML = `<span class="muted">色と本数を合わせよう</span><div id="job-order" class="order"></div><div class="grid">${['もも色', 'きいろ', 'むらさき'].map((name, i) => button(`<span class="flower-icon f${i}">✿</span><br>${name}<br><small>${i + 1}キー</small>`, 'jobChoose', `data-id="${i}"`)).join('')}</div><p class="muted">つくっている花束（タップで1本戻す）</p><div class="grid">${[0, 1, 2].map((i) => button(`<span id="bouquet-${i}"></span>`, 'jobRemove', `data-id="${i}"`)).join('')}</div>${button('花束をつつんでお届け', 'jobServe', 'id="serve-button"', 'primary full')}`;
  else if (id === 'farm') stage.innerHTML = `<div class="plots">${gameJob.plots.map((_, i) => button(`<span id="plot-icon-${i}"></span><small id="plot-text-${i}"></small>`, 'jobPlot', `id="plot-${i}" data-id="${i}"`)).join('')}</div><p class="muted">土＝植える / 青＝水やり / 金＝収穫<br>2種類の野菜は育つ速さが違うよ。</p>`;
  else if (id === 'ocean') stage.innerHTML = `<div class="card"><strong id="ocean-target"></strong><p id="ocean-near" class="muted"></p>${button('近くの生き物を記録（E）', 'jobRecord', 'id="ocean-record"', 'primary full')}</div><div class="direction-pad">${['↑', '→', '↓', '←'].map((name, i) => button(name, 'jobSwim', `data-id="${i}" aria-label="${['上', '右', '下', '左'][i]}へ泳ぐ"`)).join('')}</div>`;
  else if (id === 'delivery') stage.innerHTML = `<p class="muted">家の番号をえらぶと、道を歩くよ。次の家を先にえらんで、道順をくふうしよう。矢印・WASDでも移動。</p><div id="delivery-destinations" class="destinations"></div><div class="direction-pad">${['↑', '→', '↓', '←'].map((name, i) => button(name, 'jobMove', `data-id="${i}" aria-label="${['上', '右', '下', '左'][i]}へ進む"`)).join('')}</div><p id="delivery-route" class="muted"></p>`;
  else if (id === 'excavation') stage.innerHTML = `<div class="row">${button('◎ しらべる', 'jobTool', 'data-id="scan"')}${button('⛏ ほる', 'jobTool', 'data-id="dig"')}</div><p class="muted">光0＝遠い / 1＝3マス / 2＝2マス / 3＝0〜1マス。たて・よこの近さだよ。<br>しらべた光は、残りの宝石に合わせて変わるよ。</p><div class="rock-grid">${gameJob.rocks.map((_, i) => button('', 'jobRock', `data-id="${i}" id="rock-${i}"`)).join('')}</div>`;
  else if (id === 'repair') stage.innerHTML = `<p class="muted">電池 → 左なか段から、右なか段の星へ。金色＝電気がきているよ。</p><div class="circuit-board">${gameJob.pipes.map((_, i) => button('', 'jobPipe', `data-id="${i}" id="pipe-${i}" aria-label="${Math.floor(i / 4) + 1}行${i % 4 + 1}列の部品を回す"`)).join('')}</div>${button('⚡ 通電してみる', 'jobPower', '', 'primary full')}`;
  updateJobUI();
  if (firstVisit) {
    $('#scene-label').classList.add('discovered');
    setTimeout(() => $('#scene-label').classList.remove('discovered'), 3500);
    notify(`はじめての${planet.name}！ ${planet.discovery} 図鑑に登録したよ。`);
  }
}

function jobAction(type, value) {
  if (scene !== 'job' || paused) return;
  const before = gameJob.success;
  gameJob = stepJob(gameJob, 0, { type, value });
  if (gameJob.success > before) sound(true);
  updateJobUI();
}

function updateJobUI() {
  $('#job-time').textContent = `あと ${Math.ceil(gameJob.remaining)}秒`;
  $('#job-score').textContent = `${gameJob.success} / ${JOBS[gameJob.id].target}件 · 連続${gameJob.combo}`;
  $('#job-meter').style.width = `${gameJob.remaining / gameJob.duration * 100}%`;
  $('#job-message').textContent = gameJob.message;
  if (gameJob.id === 'rainbow') {
    const nextColor = RAINBOW_COLORS[gameJob.colorOrder[gameJob.collected]];
    $('#rainbow-next').textContent = nextColor ? `つぎ：${gameJob.colorOrder[gameJob.collected] + 1} ${nextColor.name}` : 'にじが かんせい！';
    const signature = `${gameJob.colorOrder}:${gameJob.collected}`;
    if ($('#rainbow-order').dataset.signature !== signature) {
      $('#rainbow-order').dataset.signature = signature;
      $('#rainbow-order').innerHTML = gameJob.colorOrder.map((color, i) => `<span style="--fragment-color:${RAINBOW_COLORS[color].color}" class="${i < gameJob.collected ? 'collected' : i === gameJob.collected ? 'next' : ''}" aria-label="${i + 1}ばんめ ${RAINBOW_COLORS[color].name}${i < gameJob.collected ? ' みつけた' : ''}">${i < gameJob.collected ? '✓' : color + 1}<small>${RAINBOW_COLORS[color].name}</small></span>`).join('');
    }
    $('#rainbow-count').textContent = `にじ ${gameJob.rainbows}本 · ${gameJob.collected}/7色 · 小島をタップしてね`;
    $('#job-score').textContent = `${gameJob.success}/${JOBS.rainbow.target}かけら`;
  }
  if (gameJob.id === 'ocean') {
    const near = nearestCreature(gameJob);
    $('#ocean-target').textContent = `さがす生き物：${SEA_LIFE[gameJob.targetSpecies].name}`;
    $('#ocean-near').textContent = near && near.distance <= 1 + gameJob.help * 2 ? `近くに${SEA_LIFE[near.species].name}。記録できるよ！` : '海をタップして近づこう。白いわっかが記録できるきょり。';
  }
  if (gameJob.id === 'bakery') {
    $('#job-order').innerHTML = gameJob.order.map((value, i) => `<span class="bread b${value} ${i < gameJob.selection.length ? 'done' : ''}"></span>`).join('');
    $('#oven-hand').style.left = `${Math.max(0, Math.min(98, gameJob.bake / 3.6 * 100))}%`;
    $('#bake-hint').textContent = gameJob.bake < 0 ? '注文どおりに選ぶとオーブンへ！' : '緑のゾーンが、ちょうどいい焼き色';
    $('#serve-button').disabled = gameJob.bake < 0;
  } else if (gameJob.id === 'flowers') {
    $('#job-order').innerHTML = gameJob.order.map((count, i) => `<span><b class="flower-icon f${i}">✿</b> ×${count}</span>`).join('');
    gameJob.selection.forEach((count, i) => { $(`#bouquet-${i}`).innerHTML = `<span class="flower-icon f${i}">✿</span> ×${count}`; });
  } else if (gameJob.id === 'delivery') {
    const remaining = gameJob.parcels.filter((p) => !p.delivered);
    const nearest = [...remaining].sort((a, b) => deliveryRoute(gameJob.courier, a).length - deliveryRoute(gameJob.courier, b).length)[0];
    const signature = gameJob.parcels.map((p) => `${p.label}:${p.delivered}`).join(',') + (gameJob.help ? nearest?.label : '');
    if ($('#delivery-destinations').dataset.signature !== signature) {
      $('#delivery-destinations').dataset.signature = signature;
      $('#delivery-destinations').innerHTML = gameJob.parcels.map((p, i) => button(`${p.delivered ? '✓' : '⌂'} ${p.label}${gameJob.help > 0 && p === nearest ? ' おすすめ' : ''}`, 'jobDestination', `data-id="${i}" ${p.delivered ? 'disabled' : ''}`)).join('');
    }
    $('#delivery-route').textContent = `歩いた道 ${gameJob.steps}マス · つぎの家まで ${gameJob.route.length}マス`;
  } else if (gameJob.id === 'excavation') {
    gameJob.rocks.forEach((rock, i) => {
      const element = $(`#rock-${i}`);
      const glow = rockGlow(gameJob, i);
      element.textContent = rock.dug ? rock.gem ? '◆' : '·' : rock.fragile ? 'ひび' : rock.scanned ? `光${glow}` : '？';
      element.className = rock.dug ? rock.gem ? 'found' : 'dug' : rock.fragile ? 'fragile' : rock.scanned ? `glow glow-${glow}` : '';
      element.disabled = rock.dug;
      element.setAttribute('aria-label', `${Math.floor(i / 6) + 1}行${i % 6 + 1}列 ${element.textContent}`);
    });
    document.querySelectorAll('[data-action="jobTool"]').forEach((element) => element.setAttribute('aria-pressed', element.dataset.id === gameJob.tool));
  } else if (gameJob.id === 'repair') {
    const powered = poweredPipes(gameJob);
    gameJob.pipes.forEach((mask, i) => {
      const element = $(`#pipe-${i}`);
      const parts = [0, 1, 2, 3].filter((direction) => mask & (1 << direction));
      element.innerHTML = parts.map((direction) => `<i class="wire wire-${direction}"></i>`).join('') + '<b></b>';
      element.className = `${powered.includes(i) ? 'powered' : ''} ${i === 4 ? 'battery' : i === 7 ? 'outlet' : ''} ${i === gameJob.fixed ? 'pet-fixed' : ''}`;
    });
  } else if (gameJob.id === 'farm') {
    const phases = { empty: ['·', '植える'], seed: ['♧', '芽がでるよ'], thirsty: ['♧', '水やり！'], growing: ['♧', 'そだつよ'], ready: ['✦', '収穫！'] };
    gameJob.plots.forEach((plot, i) => {
      $(`#plot-${i}`).className = plot.phase;
      $(`#plot-icon-${i}`).textContent = phases[plot.phase][0];
      $(`#plot-text-${i}`).textContent = phases[plot.phase][1];
    });
  }
}

function finishJob() {
  if (scene !== 'job') return;
  const before = state.money;
  const beforeRank = rank(state)[0];
  const quality = jobQuality(gameJob);
  change({ type: 'job', job: gameJob.id, quality, expectedJobs: gameJob.expectedJobs });
  scene = 'town';
  tab = 'work';
  renderPanel();
  modal(`<h2>お仕事、おつかれさま！</h2><div class="card"><strong>${money(state.money - before)}</strong><p>できた仕事 ${gameJob.success}件 / いちばん長い連続 ${gameJob.bestCombo}件</p></div><p>${quality >= 1 ? 'すてきな仕事ぶり！' : '次はもっと上手になれるよ。最低保証もついています。'}${beforeRank !== rank(state)[0] ? `<br>ランクアップ！ ${rank(state)[0]}になったよ。` : ''}${PLANETS[jobPlanet(gameJob.id)].material ? `<br>${MATERIALS[PLANETS[jobPlanet(gameJob.id)].material].name}を1こ宝箱に保存したよ！ 街の飾りや家に使おう。` : ''}</p><p>稼いだお金を、どんな世界に変えよう？</p>`);
}

function startDungeon() {
  const level = +$('#dungeon-level').value;
  if (rankIndex(state.earned) < dungeonUnlock(level, dungeonKind)) return;
  dungeon = createDungeon(state.seed + state.adventures * 331, level, state.equipment, state.hp, state.activePet ? Math.max(.03, petBonus(state, 'dungeon')) : 0, dungeonKind, !state.collection.includes(`cache:${dungeonKind}`));
  dungeon.expectedAdventures = state.adventures;
  scene = 'dungeon';
  canvas.setAttribute('aria-label', '冒険。矢印で移動、スペースで攻撃、Eで宝箱や扉');
  $('#scene').dataset.mode = 'dungeon';
  $('#escape-run').hidden = false;
  window.scrollTo(0, 0);
  $('#nav').hidden = true;
  $('#controls').hidden = false;
  $('#attack').hidden = false;
  $('#dodge').hidden = false;
  $('#guide').textContent = dungeon.message;
  $('#scene-label').innerHTML = `<small style="color:#d5e2d5">難しさ${level}</small><strong style="color:#f8e9c0">${DUNGEONS[dungeonKind].name}</strong>`;
  panel.innerHTML = `<h2>${dungeonKind === 'ruins' ? 'そらのいせきへ' : dungeonKind === 'forest' ? '森を探検' : '洞窟を探検'}</h2><div id="ruin-status" role="status"></div><div id="dungeon-status"></div><p class="muted">Space / J：やさしく攻撃<br>Shift / K：回避 · E：アクション<br>${DUNGEONS[dungeonKind].text}<br>扉・宝箱・スイッチ・ひび壁の近くでアクション。</p><div id="dungeon-food"></div>${button('お宝を持って帰還する', 'dungeonReturn', '', 'primary full')}<p class="muted">右の扉は、生き物と力くらべを終えると開きます。3部屋目の階段で5階まで進めるよ。</p>`;
  updateDungeonUI();
  canvas.focus({ preventScroll: true });
}

function updateDungeonUI() {
  const floorName = `${dungeon.kind === 'ruins' ? 'そらの' : '地下'}${dungeon.floor}階`;
  const room = dungeon.rooms[dungeon.room];
  const light = lightFloorState(dungeon);
  let ruinStatus = '';
  if (room.door) ruinStatus = `${RUIN_COLORS[room.door.color].symbol} ${RUIN_COLORS[room.door.color].name}：スイッチ${room.switch.on ? '✓' : 'まだ'} · かぎ${room.key.taken ? '✓' : 'まだ'} · とびら${room.door.open ? 'ひらいた' : 'とじている'}`;
  if (light) ruinStatus = light.solid ? '▰ 光の床：わたれる' : '⋯ 光の床：まってね';
  const guardian = room.enemies.find((enemy) => enemy.species === 'guardian');
  if (guardian) {
    const guarding = ['warn', 'dash'].includes(guardian.phase);
    ruinStatus = guardian.hp > 0 ? `いせきの ばんにん · あと${Math.ceil(guardian.hp)} · ${guarding ? 'まもり中！ よけよう' : 'いまが チャンス！'}` : 'ばんにんが おとなしくなった！';
  }
  const lootCounts = new Map();
  for (const id of dungeon.loot) lootCounts.set(id, (lootCounts.get(id) || 0) + 1);
  const lootText = [...lootCounts].map(([id, count]) => `${TREASURES.find((treasure) => treasure.id === id).name} ×${count}`).join('、');
  if ($('#ruin-status').textContent !== ruinStatus) $('#ruin-status').textContent = ruinStatus;
  $('#scene-label small').textContent = `LV${dungeon.level} · ${floorName} · 体力 ${Math.max(0, Math.ceil(dungeon.player.hp))} / 100`;
  $('#dungeon-status').innerHTML = `<div class="card"><div class="row spread"><strong>${floorName} · 部屋${dungeon.room + 1}</strong><span>Lv${dungeon.level}</span></div><p>体力 ${Math.max(0, Math.ceil(dungeon.player.hp))} / 100</p><div class="meter"><span style="width:${Math.max(0, dungeon.player.hp)}%"></span></div><p class="materials">お宝 ${dungeon.loot.length}こ · 帰還前の発見<br>${lootText || 'まだ見つかっていないよ'}</p></div>`;
  $('#dungeon-food').innerHTML = Object.entries(state.food).filter(([, count]) => count > 0).map(([id, count]) => button(`${FOODS[id].name} ×${count}（+${FOODS[id].heal}）`, 'dungeonHeal', `data-id="${id}"`, 'full')).join('');
  $('#guide').textContent = dungeon.message;
}

function finishDungeon() {
  if (scene !== 'dungeon') return;
  change({ type: 'adventure', expectedAdventures: dungeon.expectedAdventures, loot: dungeon.loot, failed: dungeon.failed, floor: dungeon.floor, hp: dungeon.player.hp, seen: dungeon.seen, kind: dungeon.kind, level: dungeon.level, completed: dungeon.completed, cacheFound: dungeon.cacheFound });
  scene = 'town';
  tab = 'dungeon';
  heldAttack = false;
  keys.clear();
  renderPanel();
  modal(`<h2>${dungeon.failed ? '広場でひと休み。' : 'おかえり、冒険家！'}</h2><p>${escape(dungeon.message)}</p><div class="card">お宝 ${dungeon.failed ? Math.ceil(dungeon.loot.length / 2) : dungeon.loot.length}こを持ち帰ったよ。</div><p>おみせの「お宝かいとり」で売るか、建材に加工できます。光るクリスタルは「宝石のかざり」にしてみよう。</p>`);
}

// What the action button would do where the player stands, shared by the button label and the action.
function nearbyTarget() {
  const resident = residentScene(state, time).find((r) => Math.hypot(r.x - player.x, r.y - player.y) < 1.7);
  if (resident) return { kind: 'resident', id: resident.id, label: `${resident.name}と はなす` };
  if (state.land.length) {
    const [x, y] = state.land[0].split(',').map(Number);
    if (Math.hypot(x + 8.5 - player.x, y + 10.5 - player.y) < 2) return { kind: 'chest', label: '宝箱を あける' };
  }
  const place = [...PLACES].sort((a, b) => Math.hypot(a.x + 1 - player.x, a.y + 1 - player.y) - Math.hypot(b.x + 1 - player.x, b.y + 1 - player.y))[0];
  if (Math.hypot(place.x + 1 - player.x, place.y + 1 - player.y) < 4) return { kind: 'place', place, label: place.name };
  const local = key(Math.floor(player.x) - 8, Math.floor(player.y) - 10);
  const building = state.buildings.find((b) => buildingCells(b).includes(local));
  if (building?.kind === 'home') return { kind: 'home', label: 'おうちで 休む' };
  return null;
}

function nearbyAction() {
  if (scene === 'dungeon') {
    pendingInput.action = true;
    return;
  }
  if (scene !== 'town') return;
  const near = nearbyTarget();
  if (near?.kind === 'resident') talkResident(near.id);
  else if (near?.kind === 'chest') openTab('chest');
  else if (near?.kind === 'place') {
    const { place } = near;
    if (place.id === 'southLand') {
      districtId = 'south';
      openTab('land');
    } else if (['work', 'pets', 'land', 'dungeon'].includes(place.id)) {
      if (place.id === 'land') districtId = 'north';
      openTab(place.id);
    } else {
      shop = place.id;
      openTab('shops');
    }
  } else if (near?.kind === 'home') {
    change({ type: 'rest' }, 'おうちでひと休み。体力が回復したよ！');
    renderPanel();
  } else notify('お店や宝箱の近くで使ってね。下のメニューからも選べるよ。');
}

// In town the action button names what is nearby and steps aside when nothing is.
let actionLabel = null;
function updateActionButton() {
  const near = scene === 'town' ? nearbyTarget() : null;
  const next = scene === 'dungeon' ? 'アクション' : near?.label || '';
  if (next === actionLabel) return;
  actionLabel = next;
  $('#interact').textContent = next;
  $('#interact').hidden = !next;
}

function residentPortrait(resident) {
  return `<span class="resident-portrait" style="--resident:${resident.color}" aria-hidden="true"><span>•‿•</span></span>`;
}

function residentLikes(resident, full = false) {
  const places = full ? resident.likes.map((id) => RECIPES[id].name).join('・') : resident.interest;
  return `${places}・${FURNITURE[resident.furniture].name}`;
}

function residentHearts(resident) {
  const bond = residentFriendship(state, resident.id);
  return `<p class="resident-hearts" aria-label="なかよし ${bond.hearts} / 5">${'♥'.repeat(bond.hearts)}${'♡'.repeat(5 - bond.hearts)} <small>${bond.hearts} / 5${bond.maximum ? '' : ` · つぎまで ${4 - bond.points % 4}`}</small></p>`;
}

function residentTownCard(score, showRequests = true) {
  const goal = arrivalGoal(state, score);
  const requests = residentRequests(state).filter((item) => !item.claimed);
  return `<section class="card resident-goal"><strong>街のなかま ${townResidents(state).length} / ${RESIDENTS.length}人</strong><p>${goal ? `つぎのおひっこし：${goal.resident.name}<br>${goal.conditions.map((condition) => `${condition.ready ? '✓' : '○'} ${condition.text}`).join('<br>')}` : 'みんなが おひっこししてきたよ！'}</p>${goal?.conditions.every((condition) => condition.ready) ? '<p class="muted">おはなしや街づくりをすると、むかえられるよ。</p>' : ''}${showRequests ? button(`おねがい ${requests.length}件${requests.some((item) => item.ready) ? ' · おれいをもらえるよ' : ''}`, 'residentRequests', '', 'full') : ''}</section>`;
}

function showResidentRequests() {
  if (!state.community && !change({ type: 'residentVisit' })) return;
  const requests = residentRequests(state);
  modal(`<h2>なかまの おねがい</h2><p class="muted">あと${requests[0]?.remaining || 4}回、おしごとやぼうけんをすると入れかわるよ。できなくても、なかよしは下がらないよ。</p>${requests.map((item) => {
    const resident = RESIDENTS.find((r) => r.id === item.resident);
    return `<article class="card request-card ${item.ready ? 'selected' : ''}"><div class="resident-heading">${residentPortrait(resident)}<strong>${resident.name}の おねがい</strong></div><p>「${item.text}」</p><p class="request-status">${item.claimed ? '✓ おれいを うけとったよ' : item.ready ? '✓ できた！ おはなしして、おれいをもらおう' : `じゅんびちゅう ${item.current} / ${item.count} · 街やもちものを自動でたしかめるよ`}</p>${!item.claimed ? button(item.ready ? `${resident.name}に できたよ！` : `${resident.name}と おはなし`, 'talkResident', `data-id="${resident.id}"`, item.ready ? 'primary full' : 'full') : ''}</article>`;
  }).join('')}<p class="muted">おれい：木材か花と苗を1こ、なかよしもアップ。お宝は見せるだけで、なくならないよ。</p>${button('みんなのところへ', 'talk')}`);
}

function talkResident(id) {
  const resident = RESIDENTS.find((r) => r.id === id);
  if (!resident) return;
  const before = state;
  const request = residentRequests(before).find((item) => item.resident === id);
  if (!change({ type: 'talk', id })) return;
  const reported = request && !request.claimed && residentRequests(state).some((item) => item.resident === id && item.claimed);
  const gift = !before.collection.includes(`residentGift:${id}`) && state.collection.includes(`residentGift:${id}`);
  const gained = residentFriendship(state, id).points - residentFriendship(before, id).points;
  modal(`<h2>${resident.name}とおはなし</h2><div class="resident-heading">${residentPortrait(resident)}<div><strong>${resident.name}</strong>${residentHearts(resident)}</div></div>${reported ? `<section class="card selected request-reward"><strong>おねがい、ありがとう！</strong><p>「${request.text}」<br>できたね！ おれいを宝箱に入れたよ。</p><p>${costText(Object.fromEntries(Object.entries(state.chest).map(([material, count]) => [material, count - (before.chest[material] || 0)]).filter(([, count]) => count > 0)))}</p></section>` : ''}<p>「${residentComment(resident, state)}」</p>${gained ? `<p class="resident-hearts">なかよし ＋${gained}</p>` : '<p class="muted">きょうも、おはなしありがとう。またあしたもあおうね。</p>'}${gift ? `<section class="card selected"><strong>とくべつな おくりもの！</strong><p>「${RECIPES[resident.gift].name}」のレシピをおぼえたよ。<br>「つくる」の「かざり」でつくれるよ。</p></section>` : ''}<p class="muted">すき：${residentLikes(resident)}<br>おはなしは1日1回、はじめておく好きな種類でもなかよしに。</p><div class="row">${button('おねがいをみる', 'residentRequests')}${button('みんなのところへ', 'talk')}</div>`);
}

function collection(category = 'planets') {
  const categories = [['pets', 'ペット'], ['planets', '惑星'], ['treasures', 'お宝'], ['monsters', '生き物'], ['materials', '素材'], ['buildings', '建物'], ['furniture', '家具'], ['residents', '住民'], ['achievements', '実績・称号']];
  const known = (prefix, id) => state.collection.includes(`${prefix}:${id}`);
  const entry = (name, text, found, color = '#8aa789') => `<article class="collection-card ${found ? 'found' : ''}"><span class="collection-gem" style="--gem:${color}">${found ? '✦' : '？'}</span><div><strong>${escape(name)}</strong><p>${escape(text)}</p></div></article>`;
  let content = '';
  if (category === 'furniture') content = Object.entries(FURNITURE).map(([id, item]) => entry(item.name, `${known('furniture', id) ? 'あつめたよ' : '家具ショップで見つけよう'} · ${known('furnished', id) ? 'おいたことがあるよ' : 'へやにおいてみよう'}${item.rank ? ` · ${RANKS[item.rank][0]}` : ''}`, known('furniture', id), item.color)).join('');
  if (category === 'pets') content = PETS.map((species) => {
    const pet = state.pets.find((p) => p.species === species.id);
    return entry(species.name, `${species.rarity} · 出現率 ${species.chance}% · ${pet ? `${pet.name} / なかよしLv${friendshipLevel(pet)}` : 'まだ出会っていないよ'} · ${species.help}`, !!pet, species.color);
  }).join('');
  if (category === 'planets') content = Object.entries(PLANETS).map(([id, p]) => entry(`発見した星：${p.name}`, known('planet', id) ? p.discovery : `${RANKS[p.unlock][0]}から · まだ訪れていないよ`, known('planet', id), p.color)).join('');
  if (category === 'treasures') content = TREASURES.map((t) => entry(known('treasure', t.id) ? t.name : 'まだ見ぬお宝', known('treasure', t.id) ? `${money(t.value)} · 売る？ 建材にする？` : '冒険で見つけてみよう', known('treasure', t.id), t.color)).join('');
  if (category === 'monsters') content = MONSTERS.map((m) => entry(known('monster', m.id) ? m.name : 'まだ見ぬ生き物', known('monster', m.id) ? m.text : '冒険で出会って帰還すると登録されるよ', known('monster', m.id))).join('');
  if (category === 'materials') content = Object.entries(MATERIALS).map(([id, m]) => entry(m.name, known('material', id) || state.chest[id] > 0 ? `${m.quality} · 宝箱に${state.chest[id] || 0}こ` : 'おみせや星で見つけてみよう', known('material', id) || state.chest[id] > 0, m.color)).join('');
  if (category === 'buildings') content = [...Object.entries(RECIPES), ['custom', { name: 'じぶんの家', kind: 'home' }]].map(([id, r]) => entry(r.name, known('build', id) ? 'あなたの街に作ったことがあるよ' : '建築メニューで作ってみよう', known('build', id))).join('');
  if (category === 'residents') content = residentTownCard(evaluation(state).score) + RESIDENTS.map((r) => {
    const arrived = townResidents(state).includes(r);
    return `<article class="card resident-card">${residentPortrait(r)}<div><strong>${r.name}${arrived ? '' : ' · これから'}</strong><p>${r.personality}<br>すき：${residentLikes(r, true)}<br>くちぐせ：${r.phrase}</p>${arrived ? `${residentHearts(r)}<p class="muted">${state.collection.includes(`residentGift:${r.id}`) ? `おくりもの：${RECIPES[r.gift].name}（つくる → かざり）` : `ハート5つで「${RECIPES[r.gift].name}」のレシピ`}</p>${button('おはなしする', 'talkResident', `data-id="${r.id}"`)}` : `<p class="muted">おうち${r.arrival.homes}こ・評価${r.arrival.score}・${RANKS[r.arrival.rank][0]}から、じゅんばんにおひっこし</p>`}</div></article>`;
  }).join('');
  if (category === 'achievements') content = `<p>気になったあそびのヒントに。どれからでも、やらなくてもだいじょうぶ。</p><div class="card"><strong>けんちくコンテストのきろく</strong><p>${bestRibbon(state) ? `いままでのさいこう：${bestRibbon(state).name}` : 'たてもの10こで、街のくふうをおいわいしよう！'}</p></div>` + achievements(state).map((a) => `<div class="card ${a.earned ? 'selected' : ''}"><strong>${a.earned ? '✦ ' : ''}${a.name}</strong><p>${a.earned ? `称号「${a.title}」` : a.hint}</p>${a.earned ? button(known('title', a.id) ? 'この称号をつけているよ' : '称号をつける', 'chooseTitle', `data-id="${a.id}"`) : ''}</div>`).join('');
  modal(`<h2>あなたのコレクション</h2><div class="collection-tabs" aria-label="図鑑の種類">${categories.map(([id, name]) => button(name, 'collectionTab', `data-id="${id}" aria-pressed="${category === id}"`)).join('')}</div><div class="collection-entries">${content}</div>`);
}

function resetGame() {
  guideVisited = false;
  guideUntil = 0;
  manualGuide = false;
  const fresh = createLife(debug ? +(params.get('seed') || 42) : 123456);
  try {
    replaceSave(storage, fresh);
    protect = false;
    saved = true;
    exists = true;
  } catch {
    saved = false;
    notify('保存ができません。ファイルを書き出しながら遊んでね。');
  }
  applyTown(fresh);
  notify('リラ「まず星のゲートでお仕事。土地を買うと宝箱がもらえるよ。どこから遊んでも大丈夫！」');
}

function dispatch(action, id) {
  if (action.startsWith('room') && scene === 'interior') {
    roomAction(action, id);
    return;
  }
  switch (action) {
    case 'enterRoom': enterRoom(+id); return;
    case 'exitRoom': openTab('build'); return;
    case 'locateFurniture':
      openTab('hub');
      player.x = 20;
      player.y = 25.5;
      renderer.camera.x = 19;
      renderer.camera.y = 23;
      focusedPlace = 'furniture';
      return;
    case 'buyFurniture':
      change({ type: 'buyFurniture', item: id, count: 1 }, '家具はまだ未確定。宝箱に入れて保存しよう！');
      break;
    case 'sellFurniture':
      change({ type: 'sellFurniture', item: id, count: 1 }, '1こ手放したよ。累計獲得金額は変わりません。');
      break;
    case 'festivalInfo': {
      const today = calendar(state);
      modal(`<h2>街のカレンダー</h2><strong>${today.year}年め · ${today.season} · ${today.day}日</strong><p>どのおまつりも、好きな季節に毎年1回ひらけるよ。28日でつぎの年へ。おれいは季節で変わらないよ。</p>${festivalCards()}`);
      return;
    }
    case 'seasonFestival': {
      const festival = festivalStatus(state, id);
      if (!festival) return;
      const rating = evaluation(state);
      const ribbon = id === 'contest' ? contestRibbon(rating.score) : null;
      if (change({ type: 'festival', festival: id }, `${festival.name}！ おれいを宝箱に保存したよ。`)) {
        festivalSince = time;
        festivalKind = id;
        if (id === 'pets' || id === 'contest') {
          renderer.camera.x = 16;
          renderer.camera.y = 10;
        }
        closeModal();
        const result = ribbon ? `<div class="card contest-result" data-ribbon="${ribbon.id}"><span class="ribbon" style="--ribbon:${ribbon.color}">✦</span><h3>${ribbon.name}！</h3><p>街の評価 ${rating.score}<br>${ribbon.message}</p><p>高級大理石${ribbon.marble}こを宝箱に保存したよ。<br>いままでのさいこう：${bestRibbon(state).name}</p></div>` : `<p>みんなが街へあつまるよ。${costText(festival.reward)}こを宝箱に保存したよ。${id === 'pets' ? 'なかまみんなの、なかよしがアップ！' : ''}</p>`;
        modal(`<h2>${festival.name}${ribbon ? 'のけっか' : 'へようこそ！'}</h2>${result}<p>「${festival.decoration}」も作れるよ。街をかざってみよう！</p>`);
      }
      renderHub();
      return;
    }
    case 'festival':
      if (change({ type: 'festival' }, '花祭り！ にじのクリスタル2こを宝箱に保存したよ。')) {
        festivalSince = time;
        festivalKind = 'spring';
        closeModal();
        modal('<h2>花いっぱいの、あなたの街！</h2><p>リラたちとなかまが、花畑でおいわい。にじのクリスタルで、にじ色のおうちも設計できるよ。</p>');
      }
      renderHub();
      return;
    case 'nextTab':
    case 'tab': openTab(id); return;
    case 'settings': settings(); return;
    case 'help': help(); return;
    case 'continue': begin(); return;
    case 'new':
      if (exists || protect) modal(`<h2>新しい街をはじめる？</h2><p>今の街は直前のバックアップに移ります。大切な街は先にファイルへ書き出してね。</p>${button('今の街を書き出す', 'export', '', 'full')}${button('新しい街をはじめる', 'reset', '', 'danger full')}`);
      else resetGame();
      return;
    case 'reset': resetGame(); return;
    case 'mute':
      change({ type: 'settings', settings: { muted: !state.settings.muted } });
      closeModal();
      settings();
      return;
    case 'motion':
      change({ type: 'settings', settings: { reduced: !state.settings.reduced } });
      closeModal();
      settings();
      return;
    case 'save': notify(persist().message); return;
    case 'export': {
      const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'isekai-life-save.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify('街のセーブファイルを書き出したよ');
      return;
    }
    case 'backup':
      modal(`<h2>直前の保存に戻す？</h2><p>最後の操作の前まで戻ります。今の街をファイルに書き出しておくと安心です。</p>${button('今の街を書き出す', 'export', '', 'full')}${button('バックアップを復元する', 'restore', '', 'primary full')}`);
      return;
    case 'restore':
      try {
        const restored = restoreBackup(storage);
        protect = false;
        exists = true;
        saved = true;
        applyTown(restored);
        notify('バックアップから街を復元したよ');
      } catch {
        notify('使えるバックアップがありません。今のデータは変えていません。');
      }
      return;
    case 'title':
      if (scene === 'job' || scene === 'dungeon') {
        notify('いまの仕事・冒険を終えてからタイトルへ戻ってね');
        return;
      }
      closeModal();
      persist();
      renderTitle();
      return;
    case 'rest': change({ type: 'rest' }, '広場でひと休み。体力がぜんぶ回復したよ！'); break;
    case 'talk': {
      if (!state.community && !change({ type: 'residentVisit' })) return;
      modal(`<h2>街のなかまたち · ${townResidents(state).length}人</h2>${button('おねがいをみる', 'residentRequests', '', 'primary full')}<div class="resident-list">${residentScene(state, time).map((r) => `<article class="card resident-card">${residentPortrait(r)}<div><strong>${r.name}</strong>${residentHearts(r)}<p>すき：${residentLikes(r)}<br>いま：${r.activity}</p>${button('おはなしする', 'talkResident', `data-id="${r.id}"`)}</div></article>`).join('')}</div>${residentTownCard(evaluation(state).score)}`);
      return;
    }
    case 'residentRequests':
      showResidentRequests();
      return;
    case 'talkResident': {
      talkResident(id);
      return;
    }
    case 'collection': collection(); return;
    case 'collectionTab': collection(id); return;
    case 'chooseTitle':
      change({ type: 'chooseTitle', id }, '称号をつけたよ');
      collection('achievements');
      return;
    case 'suggestLand':
      landSelection = suggestLand(state, Math.max(1, Math.min(20, +$('#land-count').value || 1)), districtId);
      break;
    case 'clearLand': landSelection = []; break;
    case 'buyLand':
      if (change({ type: 'land', cells: landSelection }, 'あなたの土地になったよ！ 宝箱は最初のマスにあります。')) landSelection = [];
      break;
    case 'buyMaterial':
      change({ type: 'buyMaterial', item: id, count: +$(`#qty-${id}`).value, delivery: directDelivery && chestProgress(state).delivery }, directDelivery && chestProgress(state).delivery ? '宝箱へお届け。購入を確定して保存したよ！' : 'もちもの（未確定）に入ったよ。自分の宝箱へ持って帰ろう！');
      break;
    case 'deposit': change({ type: 'deposit' }, '宝箱に入れたよ。購入確定！'); break;
    case 'sellMaterial': change({ type: 'sellMaterial', item: id, count: 1 }, '1こ手放したよ。累計獲得金額は変わりません。'); break;
    case 'buyFood': change({ type: 'buyFood', item: id, count: +$(`#qty-${id}`).value, market: shop === 'market' }, '食べものをもちものに入れたよ'); break;
    case 'eat': change({ type: 'eat', item: id }, 'おいしい！ 体力とペットのなかよしが上がったよ'); break;
    case 'equip': change({ type: 'equipment', item: id }, 'そうびを変えたよ'); break;
    case 'sellTreasure':
    case 'craftTreasure': {
      const oldRank = rank(state)[0];
      change({ type: 'sellTreasure', item: id, craft: action === 'craftTreasure' }, action === 'craftTreasure' ? 'お宝が建材になったよ！ 宝箱に保存しました。' : 'お宝を売ったよ。累計獲得金額も増えた！');
      if (rank(state)[0] !== oldRank) notify(`ランクアップ！ ${rank(state)[0]}になったよ。星のゲートを見てみよう！`);
      break;
    }
    case 'rotate':
      rotation = (rotation + 1) % 4;
      if (preview) preview.rotation = rotation;
      break;
    case 'buildColor':
      buildColor = id;
      if (preview) preview.color = id;
      break;
    case 'preview': makePreview(+$('#build-x').value, +$('#build-y').value); break;
    case 'place':
      if (!preview) return;
      if (movingBuilding) {
        if (change({ type: 'editBuilding', id: movingBuilding, x: preview.x, y: preview.y, rotation, color: buildColor, roof: preview.roof, door: preview.door, ...(preview.recipe === 'custom' ? { floors: floorsOf(preview), style: preview.style ?? 'normal' } : {}) }, '変更を保存したよ！')) movingBuilding = null;
      } else change({ type: 'build', recipe: recipeId, options: custom, x: preview.x, y: preview.y, rotation, color: buildColor }, '街に新しい場所ができた！ 住民も見にくるよ。');
      preview = null;
      break;
    case 'editBuilding':
    case 'moveBuilding': {
      selectBuilding(+id);
      notify('場所・向き・外観をえらんでね。かべ・かいすうは材料のさぶんだけだよ。');
      break;
    }
    case 'cancelBuild':
      movingBuilding = null;
      preview = null;
      break;
    case 'removeBuilding':
      change({ type: 'remove', id: +id }, '材料とへやの家具が宝箱に戻ったよ');
      movingBuilding = null;
      preview = null;
      break;
    case 'gacha': {
      const old = new Set(state.pets.map((p) => p.species));
      if (change({ type: 'gacha' })) {
        const added = state.pets.find((p) => !old.has(p.species));
        notify(added ? `${added.name}がなかまになったよ！ 名前もつけられます。` : '同じなかまに会えた！ なかよし経験が3増えたよ。');
      }
      break;
    }
    case 'rename': change({ type: 'pet', id: +id, name: $(`#pet-name-${id}`).value }, 'すてきな名前だね！'); break;
    case 'activePet': change({ type: 'pet', id: +id }, '一緒に行こう！'); break;
    case 'strokePet':
    case 'toyPet':
    case 'feedPet': {
      const care = action === 'feedPet' ? 'feed' : action === 'toyPet' ? 'toy' : 'stroke';
      const item = ['bread', 'rice', 'juice'].find((food) => state.food[food] > 0);
      if (change({ type: 'petCare', id: +id, care, item })) {
        const pet = state.pets.find((p) => p.id === +id);
        petMoment = { id: +id, text: petReaction(pet, care), care, until: time + 5 };
        notify(`${pet.name}：${petMoment.text}`);
      }
      break;
    }
    case 'jobStart': startJob(id); return;
    case 'spaceportStart':
      if (spaceportReady(state)) startJob('rainbow', true);
      return;
    case 'jobHop': jobAction('hop', +id); return;
    case 'jobChoose': jobAction('choose', +id); return;
    case 'jobRemove': jobAction('remove', +id); return;
    case 'jobPlot': jobAction('plot', +id); return;
    case 'jobServe': jobAction('serve'); return;
    case 'jobMove': jobAction('move', +id); return;
    case 'jobRecord': jobAction('record'); return;
    case 'jobSwim': {
      const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][+id];
      jobAction('swimTo', { x: gameJob.diver.x + dx * 1.5, y: gameJob.diver.y + dy * 1.5 });
      return;
    }
    case 'jobDestination': jobAction('destination', +id); return;
    case 'jobTool': jobAction('tool', id); return;
    case 'jobRock': jobAction('rock', +id); return;
    case 'jobPipe': jobAction('pipe', +id); return;
    case 'jobPower': jobAction('power'); return;
    case 'jobEnd':
      scene = 'town';
      tab = 'work';
      renderPanel();
      notify('仕事を中止したよ。報酬は最後まで遊ぶともらえます。');
      return;
    case 'dungeonStart': startDungeon(); return;
    case 'dungeonReturn': pendingInput.return = true; return;
    case 'dungeonHeal': {
      if (change({ type: 'eat', item: id })) dungeon.player.hp = Math.min(100, dungeon.player.hp + FOODS[id].heal);
      updateDungeonUI();
      return;
    }
    default: return;
  }
  renderPanel();
}

document.addEventListener('click', (event) => {
  const element = event.target.closest('[data-action]');
  if (element && !element.disabled) dispatch(element.dataset.action, element.dataset.id);
});
$('#settings').addEventListener('click', settings);
$('#close-modal').addEventListener('click', closeModal);
$('#modal').addEventListener('cancel', (event) => {
  event.preventDefault();
  closeModal();
});

document.addEventListener('change', async (event) => {
  const input = event.target;
  if (scene === 'interior' && ['room-wall', 'room-floor', 'room-x', 'room-y'].includes(input.id)) {
    if (input.id === 'room-wall' || input.id === 'room-floor') roomDraft[input.id.slice(5)] = input.value;
    else if (roomDraft.piece) roomDraft.piece[input.id.slice(5)] = Number(input.value);
    const inputId = input.id;
    renderRoom();
    document.getElementById(inputId)?.focus({ preventScroll: true });
  } else if (input.id === 'district-select') {
    districtId = input.value;
    if (movingBuilding) makePreview(5, districtId === 'south' ? 19 : 1);
    else preview = null;
    landSelection = suggestLand(state, 20, districtId);
    centerDistrict();
    renderPanel();
  } else if (input.id === 'dungeon-kind' || input.id === 'dungeon-level') {
    dungeonKind = $('#dungeon-kind').value;
    dungeonLevel = +$('#dungeon-level').value;
    renderDungeonEntry();
  } else if (input.id === 'shop-select') {
    shop = input.value;
    renderPanel();
  } else if (input.id === 'recipe-select') {
    recipeId = input.value;
    movingBuilding = null;
    preview = null;
    renderBuild();
  } else if (input.id === 'edit-roof' || input.id === 'edit-door') {
    if (movingBuilding && preview) preview[input.id.slice(5)] = input.value;
  } else if (input.id === 'chest-style') {
    change({ type: 'chestStyle', style: input.value === 'auto' ? null : +input.value });
    renderChest();
  } else if (input.id === 'chest-filter' || input.id === 'chest-search') {
    if (input.id === 'chest-filter') chestFilter = input.value;
    else chestSearch = input.value.trim();
    renderChest();
  } else if (input.id === 'direct-delivery') {
    directDelivery = input.checked;
  } else if (input.id === 'build-color') {
    buildColor = input.value;
    if (preview) preview.color = buildColor;
  } else if (input.id.startsWith('custom-')) {
    const draft = movingBuilding ? preview : custom;
    const field = input.id.slice(7);
    if (field === 'levels') {
      const floors = structuredClone(floorsOf(draft));
      while (floors.length < +input.value) floors.push({ wall: 'wood', windows: 2 });
      draft.floors = floors.slice(0, +input.value);
    } else if (/^(wall|windows)(-\d)?$/.test(field)) {
      const [name, index = '0'] = field.split('-');
      draft.floors = structuredClone(floorsOf(draft));
      draft.floors[+index][name] = name === 'windows' ? +input.value : input.value;
    } else draft[field] = ['w', 'h'].includes(field) ? +input.value : input.value;
    if (draft.floors) {
      draft.wall = draft.floors[0].wall;
      draft.windows = draft.floors[0].windows;
    }
    if (movingBuilding) preview = editQuote().building;
    else if (preview) makePreview(preview.x, preview.y);
    renderBuild();
  } else if (input.id === 'import-file' && input.files[0]) {
    try {
      const file = input.files[0];
      if (file.size > 2000000) throw new Error('ファイルが大きすぎます');
      const next = settlePending(importSave(await file.text()));
      // All validation is complete before the user sees the replacement action.
      importCandidate = next.state;
      modal(`<h2>この街を読みこむ？</h2><p>所持金 ${money(next.state.money)} / 土地 ${next.state.land.length}㎡ / 建物 ${next.state.buildings.length}こ。${next.refund ? `<br>未確定材料${money(next.refund)}は返金します。` : ''}</p>${button('今の街を書き出す', 'export', '', 'full')}<button id="confirm-import" class="primary full">確認した街を読みこむ</button>`);
    } catch (error) {
      notify(`読込できませんでした。今の街は変えていません。${error.message}`);
    }
  }
});
let importCandidate = null;
document.addEventListener('click', (event) => {
  if (event.target.id !== 'confirm-import' || !importCandidate) return;
  try {
    replaceSave(storage, importCandidate);
    protect = false;
    saved = true;
    exists = true;
    applyTown(importCandidate);
    importCandidate = null;
    notify('街を読みこんだよ');
  } catch {
    notify('端末に保存できないため読込を取りやめました。今の街は変えていません。');
  }
});

document.addEventListener('keydown', (event) => {
  const roomCancelKey = scene === 'interior' && !paused && event.code === 'Escape';
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName) && !roomCancelKey) return;
  if (scene === 'interior' && !paused) {
    const directions = { ArrowUp: '0,-1', ArrowDown: '0,1', ArrowLeft: '-1,0', ArrowRight: '1,0' };
    if (directions[event.code]) {
      event.preventDefault();
      roomAction('roomStep', directions[event.code]);
    } else if (event.code === 'KeyR') {
      event.preventDefault();
      if (!event.repeat) roomAction('roomRotate');
    } else if (event.code === 'Escape') {
      event.preventDefault();
      roomAction('roomCancel');
    } else if (event.code === 'Enter' && !event.target.closest('button, summary')) {
      event.preventDefault();
      if (!event.repeat && !panel.querySelector('[data-action="roomConfirm"]').disabled) roomAction('roomConfirm');
    }
    return;
  }
  if (event.code === 'Escape') {
    event.preventDefault();
    if ($('#modal').open) closeModal();
    else modal('<h2>ひと休み中</h2><p>時間は止まっています。「とじる」でつづけよう。</p>');
    return;
  }
  if (paused || scene === 'title') return;
  if (scene === 'job' && ['delivery', 'excavation', 'repair', 'ocean', 'rainbow'].includes(gameJob.id) && event.code === 'Space' && event.target.closest('button')) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  target = null;
  walkRoute = [];
  if (event.repeat) return;
  if (scene === 'job') {
    if (gameJob.id === 'ocean' && ['KeyE', 'Space'].includes(event.code)) {
      jobAction('record');
      return;
    }
    if (['Digit1', 'Digit2', 'Digit3'].includes(event.code)) jobAction('choose', +event.code.slice(-1) - 1);
    if (event.code === 'Space') jobAction('serve');
  } else if (scene === 'dungeon') {
    if (event.code === 'KeyE') pendingInput.action = true;
    if (['ShiftLeft', 'ShiftRight', 'KeyK'].includes(event.code)) pendingInput.dodge = true;
    if (event.code === 'KeyH') {
      const item = Object.keys(FOODS).find((id) => state.food[id] > 0);
      if (item) dispatch('dungeonHeal', item);
    }
  } else if (event.code === 'Space') nearbyAction();
});
document.addEventListener('keyup', (event) => { keys.delete(event.code); });
window.addEventListener('blur', () => {
  keys.clear();
  heldAttack = false;
  joystick.x = 0;
  joystick.y = 0;
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !$('#modal').open && ['job', 'dungeon'].includes(scene)) modal('<h2>ひと休み中</h2><p>画面をはなれたので時間を止めたよ。</p>');
});
window.addEventListener('beforeunload', (event) => {
  if (state.pending.length) {
    event.preventDefault();
    event.returnValue = '';
  }
});

$('#interact').addEventListener('click', nearbyAction);
$('#escape-run').addEventListener('click', () => { pendingInput.return = true; });
$('#dodge').addEventListener('click', () => { pendingInput.dodge = true; });
$('#attack').addEventListener('pointerdown', (event) => {
  heldAttack = true;
  event.currentTarget.setPointerCapture(event.pointerId);
});
$('#attack').addEventListener('pointerup', () => { heldAttack = false; });
$('#attack').addEventListener('pointercancel', () => { heldAttack = false; });
$('#stick').addEventListener('pointerdown', (event) => {
  event.preventDefault();
  event.currentTarget.setPointerCapture(event.pointerId);
  updateStick(event);
});
$('#stick').addEventListener('pointermove', (event) => {
  if (event.currentTarget.hasPointerCapture(event.pointerId)) updateStick(event);
});
function updateStick(event) {
  walkRoute = [];
  const rect = $('#stick').getBoundingClientRect();
  let x = (event.clientX - rect.left - rect.width / 2) / (rect.width * .38);
  let y = (event.clientY - rect.top - rect.height / 2) / (rect.height * .38);
  const distance = Math.max(1, Math.hypot(x, y));
  x /= distance;
  y /= distance;
  // Screen axes are converted to the two isometric ground axes in town.
  joystick.x = scene === 'dungeon' ? x : (x + y) * .7;
  joystick.y = scene === 'dungeon' ? y : (y - x) * .7;
  $('#stick span').style.transform = `translate(${x * 20}px, ${y * 20}px)`;
  target = null;
}
for (const type of ['pointerup', 'pointercancel']) $('#stick').addEventListener(type, () => {
  joystick.x = 0;
  joystick.y = 0;
  $('#stick span').style.transform = '';
});

document.querySelectorAll('[data-camera]').forEach((element) => element.addEventListener('click', () => {
  if (element.dataset.camera === 'help') {
    showWalkGuide();
    return;
  }
  if (element.dataset.camera === 'home') {
    renderer.camera.x = 14;
    renderer.camera.y = 20;
    renderer.camera.zoom = Math.min(canvas.clientWidth / ((WORLD_W + WORLD_H) * 26 + 100), (canvas.clientHeight - 50) / ((WORLD_W + WORLD_H) * 13 + 100));
  } else renderer.camera.zoom = Math.max(.18, Math.min(2, renderer.camera.zoom * (element.dataset.camera === 'in' ? 1.2 : 1 / 1.2)));
}));
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  renderer.camera.zoom = Math.max(.18, Math.min(2, renderer.camera.zoom * (event.deltaY < 0 ? 1.08 : 1 / 1.08)));
}, { passive: false });
canvas.addEventListener('pointerdown', (event) => {
  canvas.setPointerCapture(event.pointerId);
  pointer = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, dragged: false };
});
canvas.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  const ground = renderer.unproject(event.clientX - rect.left, event.clientY - rect.top);
  focusedPlace = PLACES.find((place) => Math.hypot(place.x + 1 - ground.x, place.y + 1 - ground.y) < 1.7)?.id || null;
  if (!pointer || !canvas.hasPointerCapture(event.pointerId)) return;
  if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 7) pointer.dragged = true;
  if (pointer.dragged && scene !== 'dungeon' && scene !== 'job') {
    const dx = (event.clientX - pointer.lastX) / (renderer.camera.hw * renderer.camera.zoom);
    const dy = (event.clientY - pointer.lastY) / (renderer.camera.hh * renderer.camera.zoom);
    renderer.camera.x -= (dx + dy) / 2;
    renderer.camera.y -= (dy - dx) / 2;
    renderer.camera.x = Math.max(0, Math.min(WORLD_W, renderer.camera.x));
    renderer.camera.y = Math.max(0, Math.min(WORLD_H, renderer.camera.y));
  }
  pointer.lastX = event.clientX;
  pointer.lastY = event.clientY;
});
canvas.addEventListener('pointerleave', () => { focusedPlace = null; });
canvas.addEventListener('pointerup', (event) => {
  if (!pointer || pointer.dragged || paused) {
    pointer = null;
    return;
  }
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (scene === 'job' && gameJob.id === 'rainbow') {
    const island = renderer.rainbowPoint(x, y);
    if (island >= 0) jobAction('island', island);
    pointer = null;
    return;
  }
  if (scene === 'job' && gameJob.id === 'ocean') {
    jobAction('swimTo', renderer.oceanPoint(x, y));
    pointer = null;
    return;
  }
  if (scene === 'job' && gameJob.id === 'delivery') {
    const point = renderer.deliveryPoint(x, y);
    const index = gameJob.parcels.findIndex((p) => p.x === point.x && p.y === point.y && !p.delivered);
    if (index >= 0) jobAction('destination', index);
    pointer = null;
    return;
  }
  const ground = renderer.unproject(x, y);
  if (scene === 'town' && tab === 'land') {
    const lx = Math.floor(ground.x) - 8;
    const ly = Math.floor(ground.y) - 10;
    const cell = key(lx, ly);
    if (inLand(lx, ly) && districtAt(lx, ly).id === districtId && !state.land.includes(cell)) {
      if (landSelection.includes(cell)) landSelection = landSelection.filter((c) => c !== cell);
      else if (landSelection.length < 20) landSelection.push(cell);
      else notify('1回に買えるのは20㎡までだよ');
      renderLand();
    }
  } else if (scene === 'town' && tab === 'build') {
    const cell = key(Math.floor(ground.x) - 8, Math.floor(ground.y) - 10);
    const selected = !movingBuilding && state.buildings.find((b) => buildingCells(b).includes(cell));
    if (selected) selectBuilding(selected.id);
    else makePreview(Math.floor(ground.x) - 8, Math.floor(ground.y) - 10);
    renderBuild();
  } else if (scene === 'town') {
    const local = key(Math.floor(ground.x) - 8, Math.floor(ground.y) - 10);
    const home = state.buildings.find((b) => b.kind === 'home' && buildingCells(b).includes(local));
    if (home) {
      tab = 'build';
      selectBuilding(home.id);
      renderPanel();
      pointer = null;
      return;
    }
    walkRoute = [];
    focusedPlace = PLACES.find((place) => Math.hypot(place.x + 1 - ground.x, place.y + 1 - ground.y) < 2)?.id || null;
    target = ground;
    // Crossing the river follows the public bridge, including on touch screens.
    if (Math.min(player.y, ground.y) < 28 && Math.max(player.y, ground.y) >= 26) {
      walkRoute = townRoute(state, townResidents(state).map((resident) => resident.home), [player.x, player.y], [ground.x, ground.y]).slice(1).map(([x, y]) => ({ x, y }));
      target = walkRoute.shift() || null;
    }
  } else if (scene === 'dungeon') {
    target = renderer.dungeonPoint(x, y);
  }
  pointer = null;
});

function movement() {
  let x = +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')) + joystick.x;
  let y = +(keys.has('KeyS') || keys.has('ArrowDown')) - +(keys.has('KeyW') || keys.has('ArrowUp')) + joystick.y;
  if (target) {
    const actor = scene === 'dungeon' ? dungeon.player : player;
    const distance = Math.hypot(target.x - actor.x, target.y - actor.y);
    if (distance < .2) target = scene === 'town' ? walkRoute.shift() || null : null;
    else {
      x = (target.x - actor.x) / distance;
      y = (target.y - actor.y) / distance;
    }
  }
  const length = Math.max(1, Math.hypot(x, y));
  return { x: x / length, y: y / length };
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(.05, (now - lastTime) / 1000));
  lastTime = now;
  const reduced = state.settings.reduced || matchMedia('(prefers-reduced-motion: reduce)').matches;
  let moving = false;
  if (!paused) {
    time += dt;
    renderTimer += dt;
    const input = movement();
    moving = Math.hypot(input.x, input.y) > .1;
    if (scene === 'job') {
      const direction = input.x < 0 ? 3 : input.x > 0 ? 1 : input.y < 0 ? 0 : input.y > 0 ? 2 : -1;
      let jobInput = {};
      if (gameJob.id === 'ocean' && moving) {
        jobInput = { type: 'swim', value: input };
      } else if (direction >= 0 && ['rainbow', 'delivery'].includes(gameJob.id)) {
        jobInput = { type: gameJob.id === 'rainbow' ? 'hop' : 'move', value: direction };
      }
      gameJob = stepJob(gameJob, dt, jobInput);
      if (gameJob.ended) finishJob();
      else if (renderTimer > .1) updateJobUI();
    } else if (scene === 'dungeon') {
      const falls = dungeon.falls;
      dungeon = stepDungeon(dungeon, dt, { ...input, ...pendingInput, attack: heldAttack || keys.has('Space') || keys.has('KeyJ') });
      if (dungeon.falls !== falls) target = null;
      pendingInput = {};
      if (dungeon.ended) finishDungeon();
      else if (renderTimer > .2) updateDungeonUI();
    } else if (scene === 'town') {
      const active = state.pets.find((pet) => pet.id === state.activePet);
      const speed = active?.species === 'rabbit' ? 4.6 : 4;
      const nx = Math.max(.5, Math.min(WORLD_W - .5, player.x + input.x * speed * dt));
      const ny = Math.max(.5, Math.min(WORLD_H - .5, player.y + input.y * speed * dt));
      if (!riverBlocked(nx, player.y)) player.x = nx;
      if (!riverBlocked(player.x, ny)) player.y = ny;
      if (Math.hypot(input.x, input.y) > .1) {
        // Explicit help stays readable during a tap walk; only the initial hint hides on movement.
        if (!manualGuide) guideUntil = 0;
        walkTime += dt;
        if (walkTime >= 60) {
          walkTime = 0;
          change({ type: 'walk' });
        }
        if (!['build', 'land'].includes(tab)) {
          renderer.camera.x += (player.x - renderer.camera.x) * dt;
          renderer.camera.y += (player.y - renderer.camera.y) * dt;
        }
      }
    }
    if (renderTimer > .2) {
      renderTimer = 0;
      updateActionButton();
    }
  }
  if (scene === 'town' && !['build', 'land'].includes(tab) && time >= guideUntil) $('#guide').textContent = '';
  if (scene === 'interior') {
    if (roomVisitorUntil && time >= roomVisitorUntil) {
      roomVisitorUntil = 0;
      renderRoom();
    }
  } else if (scene === 'dungeon') renderer.drawDungeon(dungeon, reduced, state.pets.find((pet) => pet.id === state.activePet)?.species);
  else if (scene === 'job') renderer.drawJob(gameJob, state, reduced);
  else renderer.drawTown(state, { player, time, reduced, moving, petMoment, focusedPlace, festivalKind, residentCount: debug && params.get('view') === 'stress' ? 10 : undefined, festivalElapsed: festivalSince !== null && time - festivalSince < 40 ? time - festivalSince : null, showGrid: ['land', 'build'].includes(tab), hasControls: scene === 'town' && !['land', 'build'].includes(tab), landSelection: tab === 'land' ? landSelection : [], preview, validPreview: preview && canPlace(state, preview, movingBuilding) });
  requestAnimationFrame(frame);
}

// Reproducible, unsaved presentation fixtures are available only at an explicit debug URL.
if (debug && params.get('view')) {
  state = createLife(42);
  state.money = 8000000;
  state.earned = 2600000;
  state.land = suggestLand(state, 100);
  state.chest = Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, 200]));
  for (const [recipe, x, y, color] of [['house', 1, 1, '#548eae'], ['cafe', 4, 1, '#bd8b9a'], ['flower', 1, 3, '#d491a6'], ['tree', 4, 4, '#84a276'], ['bench', 3, 3, '#bd8b9a'], ['pond', 5, 4, '#548eae'], ['florist', 1, 5, '#9d92bf'], ['path', 2, 3, '#548eae'], ['path', 2, 4, '#548eae'], ['path', 3, 4, '#548eae'], ['lamp', 6, 3, '#548eae'], ['star', 7, 4, '#ab92cf']]) {
    try { state = transact(state, { type: 'build', recipe, x, y, color }); } catch { /* Fit within the sample parcel. */ }
  }
  state = transact(state, { type: 'gacha' });
  state.jobs = 6;
  if (params.get('view') === 'stress') state = stressTown();
  scene = 'town';
  tab = params.get('view') === 'build' ? 'build' : 'hub';
  renderer.camera.x = 13;
  renderer.camera.y = 13;
  if (tab === 'build') makePreview(6, 1);
  renderPanel();
  if (params.get('view') === 'dungeon') {
    renderDungeonEntry();
    startDungeon();
  }
  if (params.get('view') === 'job') {
    const id = params.get('job') || 'flowers';
    state.earned = Math.max(state.earned, RANKS[PLANETS[jobPlanet(id)]?.unlock || 0][1]);
    startJob(id);
  }
} else renderTitle();

if (debug) Object.defineProperty(window, '__isekai', {
  get: () => ({ state: structuredClone(state), job: structuredClone(gameJob), dungeon: structuredClone(dungeon), player: { ...player }, scene, tab, roomDraft: structuredClone(roomDraft), project: (x, y) => renderer.project(x, y), rainbowScreen: (index) => renderer.rainbowScreen(index) }),
});
updateWallet();
requestAnimationFrame(frame);
