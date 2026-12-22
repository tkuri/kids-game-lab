// The secret base: walk around, play with furniture, redecorate, dig and build.
import { FURNITURE, CONNECTORS } from '../data/catalog.js';
import { BLOCK_TILES, ENTRANCE_X, RESIDENTS } from '../data/world.js';
import {
  isOpen, blockOf, roomAtTile, segmentAt, findPath, canPlace, placeItem, moveItem, removeItem, itemAtPoint,
  canDig, wallState, placeConnector, canPlaceConnector, removeConnector, roomSpan, deepestFloor, splitRoom, mergeRooms,
  setSecretDoor, roomIds, exitFloor, isVein, nearestVein,
} from '../sim/base.js';
import { expandSky, placeBase, baseOfRoom, SKY_LADDERS } from '../sim/sky.js';
import { buildRoom, visitorComment, addFriend, isNight } from '../sim/progress.js';
import { addToCollection, ownedCount } from '../sim/state.js';
import {
  drawBase, tileFromWorld, SURF, PITCH, worldWidth, SKY_WORLD_H, groundOfSky, ROOM_H, roomTop, floorY, BLOCK_W,
  roomPlateAt,
} from '../render/base-view.js';
import { TILE } from '../render/paint.js';
import { sfx } from '../audio.js';
import { $, el, toast, openPanel, closePanel, button, itemThumb, panelOpen, icon, barButton } from '../ui.js';
import { useItem, PLAY_LABEL, flyHouse, noticeSky } from './activities.js';
import { openRoomName, openRoomStyle } from '../panels/room.js';
import { openShardGuide } from '../panels/shard.js';
import { snapshotPhoto } from '../panels/menu.js';

const TABS = [
  ['all', 'ぜんぶ'], ['main', 'かぐ'], ['small', 'こもの'], ['back', 'かべ'], ['ceil', 'てんじょう'], ['rug', 'ゆか'],
];

export function baseScene(app, place = 'base') {
  const sky = place === 'sky';
  const doorAnim = {};
  const cam = { x: 700, y: 400, z: 1, free: false };
  let mode = 'play';
  let overview = false;
  const player = { f: 0, x: 14.5, facing: 1, action: 'idle', phase: 0, path: [], ride: null, busy: 0, then: null, bubble: null, bubbleT: 0 };
  let pets = [];
  let visitors = [];
  const trail = [];
  let selected = null; // uid of a placed item (edit) or connector (build)
  let selectedRoom = null;
  let drag = null; // {kind:'new'|'move', id, uid, color, ghost, sx, sy}
  let picked = null; // tray item chosen with a tap: {id, color}
  let trayTab = 'all';
  let undo = [];
  let pointerStart = null;
  let pinch = null;
  let pendingConnector = null;
  let lastTrail = 0;
  let digged = null;

  const S = () => app.state;
  const B = () => placeBase(S(), place);
  const entry = sky ? SKY_LADDERS[1] + 0.5 : ENTRANCE_X + 1.5;
  const entryFloor = sky ? 3 : 0;
  const inside = (f) => f >= 0 && f < B().grid.length;
  const actorY = (f) => f < 0 ? SURF - 30 : sky && f === exitFloor(B()) ? groundOfSky : floorY(f) - 2;
  const position = () => sky ? { f: S().sky.f, x: S().sky.playerX } : S().player;
  const creator = () => S().mode === 'creator';

  // ---------- camera ----------
  const toScreen = (wx, wy) => ({ x: (wx - cam.x) * cam.z + app.w / 2, y: (wy - cam.y) * cam.z + app.h / 2 });
  const toWorld = (sx, sy) => ({ x: (sx - app.w / 2) / cam.z + cam.x, y: (sy - app.h / 2) / cam.z + cam.y });
  const overviewHeight = () => sky ? SKY_WORLD_H : SURF + (deepestFloor(B()) + 2) * PITCH;
  const minZoom = () => Math.min(app.w / worldWidth(B()), (app.h - 120) / overviewHeight()) * 0.98;
  const walkZoom = () => Math.max(minZoom(), Math.min(1.6, (app.h - 150) / (PITCH * 1.35), app.w / (BLOCK_W * 3.2)));

  let beforeBuild = null;
  let buildY = null;

  function fitSkyBuild() {
    const top = $('#hud').getBoundingClientRect().bottom + 4;
    const bottom = Math.min($('#tray').getBoundingClientRect().top, $('#bar').getBoundingClientRect().top) - 4;
    // Leave several neighbouring blocks in view on narrow phones.
    cam.z = Math.min(1, app.w / (5 * BLOCK_W), (bottom - top) / (floorY(3) - roomTop(0)));
    cam.free = true;
    buildY = (roomTop(0) + floorY(3)) / 2 + (app.h - top - bottom) / (2 * cam.z);
    clampCam();
  }

  // The camera may go down to the vein being looked for, even before anything there is dug.
  const goalFloor = () => (app.shardGoal ? Number(app.shardGoal.split(',')[0]) : 0);

  function clampCam() {
    const halfW = app.w / 2 / cam.z;
    const halfH = app.h / 2 / cam.z;
    const maxY = sky ? SKY_WORLD_H : SURF + (Math.min(B().grid.length - 1, Math.max(deepestFloor(B()) + 1, goalFloor())) + 1) * PITCH + 40;
    cam.x = worldWidth(B()) < halfW * 2 ? worldWidth(B()) / 2 : Math.max(halfW, Math.min(worldWidth(B()) - halfW, cam.x));
    // A vein at the bottom of the view needs extra room, or the buttons would cover it.
    const below = (app.shardGoal ? 150 : 80) / cam.z;
    cam.y = buildY ?? (maxY < halfH * 2 && !app.shardGoal ? maxY / 2 : Math.max(halfH - 60 / cam.z, Math.min(maxY - halfH + below, cam.y)));
  }

  function playerWorld() {
    if (player.ride) return { x: player.ride.x, y: player.ride.y };
    if (player.f < 0) return { x: ENTRANCE_X * TILE + TILE / 2, y: SURF - 30 };
    return { x: player.x * TILE, y: actorY(player.f) };
  }

  // Shows the nearest rainbow vein together with the place to start digging from.
  function showGoal() {
    const goal = nearestVein(S());
    if (!goal) return;
    if (mode !== 'play') setMode('play');
    buildY = null;
    overview = false;
    const { from } = goal;
    const across = (Math.abs(goal.b - from.b) + 2) * BLOCK_W;
    const down = (Math.abs(goal.f - from.f) + 1.6) * PITCH;
    // Fit both ends between the top buttons and the bottom bar.
    buildBar();
    const top = 64;
    const bottom = $('#bar').getBoundingClientRect().top;
    cam.z = Math.max(minZoom() * 0.6, Math.min(walkZoom(), app.w / across, (bottom - top) / down));
    cam.x = ((goal.b + from.b) / 2 + 0.5) * BLOCK_W;
    cam.y = (floorY(goal.f) + roomTop(from.f)) / 2 + (app.h - top - bottom) / (2 * cam.z);
    cam.free = true;
    clampCam();
    sfx('find');
  }

  function setOverview(on) {
    buildY = null;
    overview = on;
    cam.free = false;
    if (on) {
      cam.z = minZoom();
      cam.x = worldWidth(B()) / 2;
      cam.y = overviewHeight() / 2;
    } else cam.z = walkZoom();
    clampCam();
    buildBar();
  }

  // ---------- actors ----------
  function spawnActors() {
    const s = S();
    pets = s.pets.filter((p) => p.follow || (baseOfRoom(s, p.home) || s.base) === B()).map((p) => {
      const home = p.home && roomSpan(B(), p.home);
      const saved = (p.where || 'base') === place && segmentAt(B(), p.f, p.x);
      const f = p.follow && inside(player.f) ? player.f : saved ? p.f : home?.f ?? entryFloor;
      const x = p.follow && inside(player.f) ? player.x : saved ? p.x : home ? home.x0 + 1.5 : entry;
      return { pet: p, f, x, facing: 1, target: null, wait: Math.random() * 2, action: 'idle', t: Math.random() * 10 };
    });
    visitors = (sky ? [] : s.daily.visitors).map((id, i) => ({ id, res: RESIDENTS.find((r) => r.id === id), f: 0, x: 14 + i, facing: 1, path: [], wait: 1 + i, bubble: null, bubbleT: 0, visited: new Set() }));
  }

  function wanderTarget(f, x) {
    const seg = segmentAt(B(), f, x);
    if (!seg) return x;
    return seg.x0 + 0.6 + Math.random() * (seg.x1 - seg.x0 - 1.2);
  }

  function updatePets(dt) {
    for (const a of pets) {
      a.t += dt;
      if (a.pet.egg) {
        a.action = 'idle';
        continue;
      }
      if (a.pet.follow && inside(player.f)) {
        if (a.f !== player.f && !player.ride) {
          a.f = player.f;
          a.x = player.x;
          a.target = null;
        }
        const tx = player.x - player.facing * 1.1;
        const seg = segmentAt(B(), a.f, tx);
        a.target = seg ? tx : a.target;
      } else if (a.wait > 0) {
        a.wait -= dt;
        if (a.wait <= 0) a.target = wanderTarget(a.f, a.x);
      }
      if (a.happy > 0) {
        a.happy -= dt;
        a.action = 'happy';
        continue;
      }
      if (a.target !== null && a.target !== undefined) {
        const d = a.target - a.x;
        if (Math.abs(d) < 0.08) {
          a.target = null;
          a.wait = a.pet.follow ? 0.2 : 2 + Math.random() * 4;
          a.action = Math.random() < 0.3 && !a.pet.follow ? 'sleep' : 'idle';
        } else {
          a.facing = Math.sign(d);
          a.x += Math.sign(d) * Math.min(Math.abs(d), dt * (a.pet.follow ? 4.2 : 1.6));
          a.action = 'walk';
        }
      }
      const homeBase = baseOfRoom(S(), a.pet.home) || S().base;
      if (homeBase === B()) Object.assign(a.pet, { f: a.f, x: Math.round(a.x * 10) / 10, where: place });
    }
  }

  function updateVisitors(dt) {
    for (const v of visitors) {
      if (v.bubbleT > 0) v.bubbleT -= dt;
      if (v.path.length) {
        stepAlong(v, dt, 2.6);
        continue;
      }
      v.wait -= dt;
      if (v.wait > 0) continue;
      // Pick a room to visit; comment on it when arriving.
      const ids = roomIds(B()).filter((id) => !v.visited.has(id));
      const pool = ids.length ? ids : roomIds(B());
      const id = pool[Math.floor(Math.random() * pool.length)];
      const span = roomSpan(B(), id);
      if (!span) continue;
      const path = findPath(B(), { f: v.f, x: v.x }, { f: span.f, x: span.x0 + 1 + Math.random() * (span.x1 - span.x0 - 2) });
      if (path) {
        v.path = path;
        v.room = id;
      }
      v.wait = 7 + Math.random() * 5;
    }
  }

  // Shared walking along a path of steps {f,x,ride}.
  function stepAlong(a, dt, speed) {
    const step = a.path[0];
    if (!step) return true;
    if (a.ride) {
      const r = a.ride;
      r.k = Math.min(1, r.k + dt * r.speed / Math.max(1, Math.abs(r.to - r.from)));
      const y0 = actorY(r.from);
      const y1 = actorY(r.to);
      r.y = y0 + (y1 - y0) * r.k;
      r.x = r.cx + (r.type === 'slide' ? Math.sin(r.k * Math.abs(r.to - r.from) * 3) * 16 : 0);
      if (r.k >= 1) {
        a.f = r.to;
        a.x = r.cx / TILE;
        a.ride = null;
        a.path.shift();
      }
      return false;
    }
    if (step.ride) {
      const c = B().connectors.find((cc) => cc.uid === step.ride);
      if (!c) {
        a.path = [];
        return true;
      }
      const def = CONNECTORS[c.type];
      a.ride = { uid: c.uid, type: c.type, from: a.f, to: step.f, k: 0, speed: 1.6 * def.speed, cx: c.x * TILE + TILE / 2, x: c.x * TILE + TILE / 2, y: actorY(a.f) };
      if (a === player) sfx(c.type === 'slide' ? 'jump' : 'tap');
      return false;
    }
    if (step.f !== a.f) {
      a.path = [];
      return true;
    }
    const d = step.x - a.x;
    if (Math.abs(d) < 0.05) {
      a.path.shift();
      return !a.path.length;
    }
    a.facing = Math.sign(d);
    a.x += Math.sign(d) * Math.min(Math.abs(d), dt * speed);
    a.phase = (a.phase || 0) + dt * 12;
    // Secret bookshelf doors slide open when someone passes.
    for (const door of B().secretDoors) {
      if (door.f !== a.f) continue;
      const bx = door.b * BLOCK_TILES;
      if (Math.abs(a.x - bx) < 1.2) {
        const key = `${door.f},${door.b}`;
        if (!doorAnim[key] && a === player) sfx('door');
        doorAnim[key] = Math.min(1, (doorAnim[key] || 0) + dt * 4);
      }
    }
    return false;
  }

  function updatePlayer(dt) {
    const s = S();
    if (player.busy > 0) {
      player.busy -= dt;
      if (player.busy <= 0) {
        player.action = 'idle';
        player.busyDone?.();
        player.busyDone = null;
      }
      return;
    }
    // Keyboard walking
    const left = app.keys.has('arrowleft') || app.keys.has('a');
    const right = app.keys.has('arrowright') || app.keys.has('d');
    if ((left || right) && !player.ride && inside(player.f) && !panelOpen()) {
      player.path = [];
      player.then = null;
      const dir = right ? 1 : -1;
      const seg = segmentAt(B(), player.f, player.x);
      const nx = player.x + dir * dt * 4;
      if (seg && nx > seg.x0 + 0.4 && nx < seg.x1 - 0.4) player.x = nx;
      player.facing = dir;
      player.phase += dt * 12;
      player.action = 'walk';
      cam.free = false;
      savePosition();
      return;
    }
    if (player.path.length || player.ride) {
      const done = stepAlong(player, dt, 4.2);
      player.action = player.ride ? (player.ride.type === 'ladder' ? 'climb' : 'idle') : 'walk';
      if (!sky && player.f > (s.stats.deepestVisit || 0)) {
        s.stats.deepestVisit = player.f;
        app.after();
      }
      if (done && !player.path.length && !player.ride) {
        player.action = 'idle';
        const fn = player.then;
        player.then = null;
        savePosition();
        if (fn) fn();
        else if (player.f === exitFloor(B())) leaveForTown();
      }
    } else if (player.action === 'walk') player.action = 'idle';
    // Glowing footprints
    if (player.action === 'walk' && app.t - lastTrail > 0.18) {
      lastTrail = app.t;
      trail.push({ f: player.f, x: player.x * TILE, t: app.t });
      if (trail.length > 40) trail.shift();
    }
    savePosition();
  }

  function savePosition() {
    if (!inside(player.f)) return;
    const x = Math.round(player.x * 10) / 10;
    if (sky) Object.assign(S().sky, { f: player.f, playerX: x });
    else Object.assign(S().player, { f: player.f, x });
  }

  function walkTo(f, x, then = null) {
    const path = findPath(B(), { f: player.f, x: player.x }, { f, x });
    if (!path) {
      toast('そこへは いけないよ。はしごで つなごう！');
      sfx('bad');
      return false;
    }
    player.path = path;
    player.then = then;
    cam.free = false;
    return true;
  }

  function leaveForTown() {
    if (sky) S().player.townX = S().sky.x;
    app.go('town', { from: place });
  }

  function walkOut(toSky = false) {
    const leave = toSky ? () => app.go('sky', { from: place }) : leaveForTown;
    if (!walkTo(exitFloor(B()), sky ? player.x : ENTRANCE_X + 0.5, leave) && !sky) leave();
  }

  function climbUpKey(dir) {
    // Up/down at a connector column.
    if (player.ride) return;
    const c = B().connectors.find((cc) => Math.abs(cc.x + 0.5 - player.x) < 0.7 && player.f >= cc.top && player.f <= cc.bottom);
    if (!c) return;
    const def = CONNECTORS[c.type];
    const to = player.f + dir;
    if (to < c.top || to > c.bottom) return;
    if (dir < 0 && !def.both) {
      toast(`${def.name}は くだりせんようだよ`);
      return;
    }
    player.then = null;
    player.x = c.x + 0.5;
    player.path = [{ f: to, x: c.x + 0.5, ride: c.uid }, { f: to, x: c.x + 0.5 }];
  }

  // ---------- edit helpers ----------
  function pushUndo() {
    const s = S();
    undo.push(JSON.stringify({ base: B(), puffs: s.sky.puffs, furniture: s.inv.furniture, connectors: s.inv.connectors, secretDoors: s.inv.secretDoors, money: s.money }));
    if (undo.length > 30) undo.shift();
  }

  function doUndo() {
    const snap = undo.pop();
    if (!snap) return;
    const s = S();
    const d = JSON.parse(snap);
    if (sky) {
      Object.assign(s.sky, { base: d.base, puffs: d.puffs });
      if (!segmentAt(B(), player.f, player.x)) sceneApi.teleport(entryFloor, entry);
    } else s.base = d.base;
    s.inv.furniture = d.furniture;
    s.inv.connectors = d.connectors;
    s.inv.secretDoors = d.secretDoors;
    s.money = d.money;
    selected = null;
    hideFloat();
    sfx('pop');
    toast('ひとつ もどしたよ');
    refreshTray();
    buildBar();
    app.after();
  }

  function trayItems() {
    const s = S();
    const ids = creator()
      ? Object.values(FURNITURE).map((f) => f.id)
      : Object.entries(s.inv.furniture).filter(([, n]) => n > 0).map(([id]) => id);
    return ids.filter((id) => {
      const def = FURNITURE[id];
      if (trayTab === 'all') return true;
      if (trayTab === 'small') return def.layer === 'main' && def.kind === 'small';
      if (trayTab === 'main') return def.layer === 'main' && def.kind !== 'small';
      return def.layer === trayTab;
    });
  }

  function refreshTray() {
    const tray = $('#tray');
    if (mode !== 'edit' && mode !== 'build') {
      tray.hidden = true;
      return;
    }
    tray.hidden = false;
    if (mode === 'build') {
      const s = S();
      const items = Object.keys(CONNECTORS).filter((k) => creator() || s.inv.connectors[k] > 0);
      const things = items.map((type) => {
        const n = creator() ? '∞' : s.inv.connectors[type];
        const node = el('button', { class: `thing ${pendingConnector === type ? 'picked' : ''}`, type: 'button', onclick: () => {
          pendingConnector = pendingConnector === type ? null : type;
          if (pendingConnector) toast('つなぎたい ばしょの うえを タップ！');
          refreshTray();
        } }, icon(type, 46), el('span', { class: 'nm' }, CONNECTORS[type].name), el('span', { class: 'count' }, n));
        return node;
      });
      if (!things.length) things.push(el('div', { class: 'thing empty' }, icon('ladder', 40), el('span', { class: 'nm' }, 'どうぐやで かえるよ')));
      tray.replaceChildren(el('div', { class: 'items' }, ...things));
      return;
    }
    const tabs = el('div', { class: 'tabs' }, ...TABS.map(([id, label]) => el('button', { type: 'button', class: trayTab === id ? 'on' : '', onclick: () => { trayTab = id; refreshTray(); } }, label)));
    const ids = trayItems();
    const s = S();
    const things = ids.map((id) => {
      const def = FURNITURE[id];
      const n = creator() ? '' : s.inv.furniture[id];
      const node = el('div', { class: `thing ${picked?.id === id ? 'picked' : ''}`, role: 'button', tabindex: '0', 'aria-label': def.name, 'data-item': id },
        itemThumb(id, def.colors[0], 72, 54), el('span', { class: 'nm' }, def.name), n ? el('span', { class: 'count' }, n) : null);
      node.addEventListener('pointerdown', (e) => startTrayDrag(e, id));
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          picked = { id, color: def.colors[0] };
          toast('おきたい ばしょを タップ！');
          refreshTray();
        }
      });
      return node;
    });
    if (!things.length) things.push(el('div', { class: 'thing empty' }, icon('buy', 40), el('span', { class: 'nm' }, 'まちで かおう')));
    tray.replaceChildren(tabs, el('div', { class: 'items' }, ...things));
  }

  function startTrayDrag(e, id) {
    const def = FURNITURE[id];
    const startX = e.clientX;
    const startY = e.clientY;
    let dragging = false;
    const move = (ev) => {
      if (!dragging && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 12 && ev.clientY < startY - 6) dragging = true;
      if (dragging) {
        drag = { kind: 'new', id, color: def.colors[0] };
        updateGhost(ev.clientX, ev.clientY);
      }
    };
    const upFn = (ev) => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', upFn);
      removeEventListener('pointercancel', upFn);
      if (dragging) {
        dropGhost();
      } else {
        picked = picked?.id === id ? null : { id, color: def.colors[0] };
        if (picked) toast('おきたい ばしょを タップ！');
        sfx('pick');
        refreshTray();
      }
      void ev;
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', upFn);
    addEventListener('pointercancel', upFn);
  }

  // Ghost position: the pointer holds the item near its bottom centre, snapped to tiles.
  function ghostAt(def, sx, sy) {
    const r = app.canvas.getBoundingClientRect();
    const wpt = toWorld(sx - r.left, sy - r.top);
    const f = Math.floor((wpt.y - SURF) / PITCH);
    const x = Math.round(wpt.x / TILE - def.w / 2);
    let y = 0;
    if (def.layer === 'ceil') y = 2;
    else if (def.layer === 'back') y = Math.max(0, Math.min(3 - def.h, Math.round((floorY(f) - wpt.y) / TILE - def.h / 2)));
    else if (def.layer === 'main' && def.kind === 'small') {
      // Snap onto a table/shelf when the pointer is above one.
      const ty = Math.max(0, Math.min(2, Math.floor((floorY(f) - wpt.y) / TILE)));
      for (let yy = ty; yy >= 0; yy--) {
        if (canPlace(B(), def, f, x, yy, drag?.uid ? [drag.uid] : []).ok) {
          y = yy;
          break;
        }
      }
    }
    return { f, x, y };
  }

  function updateGhost(sx, sy) {
    if (!drag) return;
    const def = FURNITURE[drag.id];
    const g = ghostAt(def, sx, sy);
    const ignore = drag.uid ? [drag.uid, ...(drag.carried || [])] : [];
    const check = g.f >= 0 && g.f < B().grid.length ? canPlace(B(), def, g.f, g.x, g.y, ignore) : { ok: false, reason: 'へやの なかに おいてね' };
    drag.ghost = { def, f: Math.max(0, Math.min(B().grid.length - 1, g.f)), x: g.x, y: g.y, ok: check.ok, reason: check.reason, color: drag.color, flip: drag.flip };
  }

  function dropGhost() {
    const d = drag;
    drag = null;
    if (!d?.ghost) return;
    const s = S();
    const g = d.ghost;
    if (!g.ok) {
      sfx('bad');
      if (g.reason) toast(g.reason);
      return;
    }
    pushUndo();
    if (d.kind === 'new') {
      if (ownedCount(s, d.id) <= 0) {
        undo.pop();
        return;
      }
      const r = placeItem(B(), d.id, g.f, g.x, g.y, d.color);
      if (!r.ok) {
        undo.pop();
        toast(r.reason);
        sfx('bad');
        return;
      }
      if (!creator()) s.inv.furniture[d.id] -= 1;
      addToCollection(s, 'furniture', d.id);
      s.stats.placed = (s.stats.placed || 0) + 1;
      selected = r.item.uid;
      showFloat();
    } else {
      const r = moveItem(B(), d.uid, g.f, g.x, g.y);
      if (!r.ok) {
        undo.pop();
        toast(r.reason);
        sfx('bad');
        return;
      }
      selected = d.uid;
      showFloat();
    }
    sfx('place');
    refreshTray();
    app.after();
  }

  // Floating tools next to the selected item.
  function hideFloat() {
    $('#float-tools').hidden = true;
  }

  function showFloat() {
    const s = S();
    const box = $('#float-tools');
    if (mode === 'edit' && selected) {
      const it = B().items.find((o) => o.uid === selected);
      if (!it) return hideFloat();
      const def = FURNITURE[it.id];
      const p = toScreen((it.x + def.w / 2) * TILE, floorY(it.f) - (it.y + def.h) * TILE - 8);
      const tools = [
        ['color', 'いろ', () => {
          pushUndo();
          const i = def.colors.indexOf(it.color);
          it.color = def.colors[(i + 1) % def.colors.length];
          sfx('pick');
          app.after();
        }],
        ['flip', 'むき', () => {
          pushUndo();
          it.flip = !it.flip;
          sfx('pick');
          app.after();
        }],
        ['store', 'しまう', () => {
          pushUndo();
          const gone = removeItem(B(), it.uid);
          if (!creator()) for (const id of gone) s.inv.furniture[id] = (s.inv.furniture[id] || 0) + 1;
          delete s.garden[it.uid];
          selected = null;
          hideFloat();
          sfx('pick');
          toast(gone.length > 1 ? 'うえの ものも いっしょに しまったよ' : 'しまったよ');
          refreshTray();
          app.after();
        }],
      ];
      if (def.play) tools.push(['play', 'つかう', () => {
        setMode('play');
        useOrWalk(it);
      }]);
      box.replaceChildren(...tools.map(([ico, label, fn]) => el('button', { type: 'button', onclick: fn, 'data-tool': label }, icon(ico, 26), label)));
      box.hidden = false;
      box.style.left = `${Math.max(120, Math.min(app.w - 120, p.x))}px`;
      box.style.top = `${Math.max(120, p.y)}px`;
      return;
    }
    if (mode === 'edit' && selectedRoom) {
      const span = roomSpan(B(), selectedRoom);
      if (!span) return hideFloat();
      const p = toScreen((span.x0 + span.x1) / 2 * TILE, roomTop(span.f) + 10);
      box.replaceChildren(
        el('button', { type: 'button', onclick: () => openName(selectedRoom), 'data-tool': 'room-name' }, icon('pencil', 26), 'なまえ'),
        el('button', { type: 'button', onclick: () => openStyle(selectedRoom), 'data-tool': 'room' }, icon('paint', 26), 'かべ・ゆか'),
      );
      box.hidden = false;
      box.style.left = `${Math.max(120, Math.min(app.w - 120, p.x))}px`;
      box.style.top = `${Math.max(150, p.y + 40)}px`;
      return;
    }
    if (mode === 'build' && selected) {
      const c = B().connectors.find((cc) => cc.uid === selected);
      if (!c || c.fixed) return hideFloat();
      const p = toScreen(c.x * TILE + TILE / 2, roomTop(c.top));
      const tryChange = (top, bottom) => {
        const ok = canPlaceConnector(B(), c.type, c.x, top, bottom, c.uid);
        if (!ok.ok) {
          toast(ok.reason);
          sfx('bad');
          return;
        }
        pushUndo();
        c.top = top;
        c.bottom = bottom;
        sfx('place');
        app.after();
        showFloat();
      };
      box.replaceChildren(
        el('button', { type: 'button', onclick: () => tryChange(c.top - 1, c.bottom) }, icon('up', 26), 'うえへ'),
        el('button', { type: 'button', onclick: () => tryChange(c.top, c.bottom + 1) }, icon('down', 26), 'したへ'),
        el('button', { type: 'button', onclick: () => (c.bottom - c.top > 1 ? tryChange(c.top, c.bottom - 1) : null) }, icon('shorter', 26), 'みじかく'),
        el('button', { type: 'button', onclick: () => {
          pushUndo();
          const gone = removeConnector(B(), c.uid);
          if (gone && !creator()) s.inv.connectors[gone.type] = (s.inv.connectors[gone.type] || 0) + 1;
          selected = null;
          hideFloat();
          refreshTray();
          app.after();
        } }, icon('store', 26), 'しまう'),
      );
      box.hidden = false;
      box.style.left = `${Math.max(150, Math.min(app.w - 150, p.x))}px`;
      box.style.top = `${Math.max(140, p.y)}px`;
      return;
    }
    hideFloat();
  }

  // ---------- modes and buttons ----------
  function setMode(m) {
    if (sky && mode !== 'build' && m === 'build') {
      beforeBuild = { cam: { ...cam }, overview };
      overview = false;
    } else if (beforeBuild && m !== 'build') {
      buildY = null;
      Object.assign(cam, beforeBuild.cam);
      overview = beforeBuild.overview;
      beforeBuild = null;
      clampCam();
    }
    mode = m;
    selected = null;
    selectedRoom = null;
    picked = null;
    pendingConnector = null;
    drag = null;
    hideFloat();
    refreshTray();
    buildBar();
    if (sky && m === 'build') fitSkyBuild();
    if (m === 'edit') toast('かぐを えらんで、へやを タップ！');
    if (m === 'build') toast('しろい わくを タップ！');
  }

  function buildBar() {
    const bar = $('#bar');
    const look = barButton(overview ? 'closer' : 'overview', overview ? 'ちかく' : 'みわたす', () => setOverview(!overview), '', 'overview');
    if (mode === 'play') {
      bar.replaceChildren(
        barButton('town', 'まちへ', () => walkOut(), 'main', 'town'),
        ...(sky ? [barButton('fly', 'とぶ', () => flyHouse(app), '', 'fly')]
          : S().sky.arrived ? [barButton('sky', 'そらへ', () => walkOut(true), '', 'sky')] : []),
        barButton('edit', 'もようがえ', () => setMode('edit'), 'pink', 'edit'),
        barButton(sky ? 'cloudmore' : 'dig', sky ? 'ひろげる' : 'ほる', () => setMode('build'), '', 'build'),
        look,
        barButton('photo', 'しゃしん', () => takePhoto(), '', 'photo'),
      );
      return;
    }
    bar.replaceChildren(
      ...(sky && mode === 'build' ? [el('span', { class: 'chip', 'aria-label': 'くもの かけら' }, icon('puff', 26), creator() ? '∞' : S().sky.puffs)] : []),
      barButton('done', 'おわり', () => setMode('play'), 'on', 'done'),
      barButton('undo', 'もどす', () => doUndo(), '', 'undo'),
      look,
      ...(mode === 'edit' ? [
        barButton('paint', 'かべ・ゆか', () => openStyle(currentRoom()), '', 'room-style'),
        barButton('pencil', 'なまえ', () => openName(currentRoom()), '', 'room-name'),
      ] : [barButton('secret', 'とびら', () => toast('へやの あいだの ✕ を タップ！'), '', 'secret')]),
    );
  }

  // The room picked in edit mode, or else the one the player stands in.
  function currentRoom() {
    return selectedRoom || roomAtTile(B(), Math.max(0, player.f), Math.floor(player.x)) || roomIds(B())[0];
  }

  function openName(id) {
    openRoomName(app, id, () => {
      app.after();
      if (mode === 'edit') showFloat();
    }, pushUndo);
  }

  function openStyle(id) {
    openRoomStyle(app, id, app.after, sky ? pushUndo : undefined);
  }

  function takePhoto() {
    const url = snapshotPhoto(app);
    if (url) {
      sfx('good');
      toast('📷 パシャ！', 'pink');
      app.after();
    }
  }

  // The vein being looked for, until it has been dug out.
  function shardGoal() {
    if (sky || !app.shardGoal) return null;
    const goal = nearestVein(S());
    if (!isVein(S(), ...app.shardGoal.split(',').map(Number)) || !goal) app.shardGoal = null;
    return app.shardGoal && goal;
  }

  // ---------- tapping ----------
  function useOrWalk(it) {
    const def = FURNITURE[it.id];
    const tx = Math.min(it.x + def.w - 0.5, Math.max(it.x + 0.5, player.x));
    const reach = () => {
      player.facing = it.x + def.w / 2 >= player.x ? 1 : -1;
      useItem(app, sceneApi, it);
    };
    if (player.f === it.f && Math.abs(player.x - tx) < 1.4) reach();
    else walkTo(it.f, tx, reach);
  }

  function tapPlay(w) {
    const s = S();
    const { f, tx, ty, inRoom } = tileFromWorld(w.x, w.y);
    const named = roomPlateAt(s, B(), w.x, w.y);
    if (named) {
      openName(named);
      return;
    }
    // Surface: back to town.
    if (sky ? w.y > floorY(B().grid.length - 1) + 10 : w.y < SURF) {
      walkOut();
      return;
    }
    if (f < 0 || f >= B().grid.length) return;
    // Pets and visitors first.
    for (const a of pets) {
      if (a.f === f && Math.abs(a.x - w.x / TILE) < 0.8 && Math.abs(floorY(f) - 20 - w.y) < 40) {
        petTap(a);
        return;
      }
    }
    for (const v of visitors) {
      if (v.f === f && Math.abs(v.x - w.x / TILE) < 0.8 && floorY(f) - w.y < 90 && floorY(f) - w.y > -10) {
        visitorTap(v);
        return;
      }
    }
    if (!isOpen(B(), f, blockOf(tx))) {
      if (sky) return;
      const check = canDig(s, f, blockOf(tx));
      if (check.ok) startDig(f, blockOf(tx));
      else if (isVein(s, f, blockOf(tx))) openShardGuide(app);
      else if (check.needTool) toast(check.reason);
      return;
    }
    if (inRoom) {
      const it = itemAtPoint(B(), f, tx, ty);
      if (it && FURNITURE[it.id].play) {
        useOrWalk(it);
        return;
      }
    }
    walkTo(f, Math.max(0.5, Math.min(worldWidth(B()) / TILE - 0.5, w.x / TILE)));
  }

  function petTap(a) {
    a.happy = 1.6;
    a.target = null;
    sfx('pop');
    const s = S();
    if (a.pet.lastPet !== s.day) {
      a.pet.lastPet = s.day;
      a.pet.hearts = Math.min(5, (a.pet.hearts || 0) + 1);
      toast(`${a.pet.name}「うれしい！」 ♥`, 'pink');
      s.stats.played += 1;
      app.after();
    }
  }

  function visitorTap(v) {
    const s = S();
    const room = roomAtTile(B(), v.f, Math.floor(v.x));
    const c = room ? visitorComment(s, v.id, room) : { text: 'ひみつきち、たのしいね！' };
    openPanel(`${v.res.name}が あそびに きてるよ`, (body) => {
      body.append(
        el('p', { class: 'say' }, `「${c.text}」`),
        el('div', { class: 'row' },
          button('いっしょに あそぶ！', () => {
            const r = addFriend(s, v.id, 6);
            v.bubble = '♪ たのしい〜！';
            v.bubbleT = 3;
            s.stats.played += 1;
            closePanel();
            toast(r.up ? `${v.res.name}と もっと なかよく なった！` : `${v.res.name}と あそんだ！`, 'pink');
            app.after();
          }, 'btn pink'),
          button('またね', () => {
            s.daily.visitors = s.daily.visitors.filter((id) => id !== v.id);
            visitors = visitors.filter((o) => o !== v);
            closePanel();
            app.after();
          })),
      );
    });
  }

  function startDig(f, b) {
    if (sky) return;
    digged = { f, b };
    app.go('game', { kind: 'play', id: 'dig', f, b, back: 'base' });
  }

  function tapBuild(w) {
    const s = S();
    const { f, tx } = tileFromWorld(w.x, w.y);
    if (f < 0 || f >= B().grid.length) return;
    const b = blockOf(tx);
    // Wall toggle circles near the top of block boundaries.
    const bx = Math.round(w.x / BLOCK_W);
    if (Math.abs(w.x - bx * BLOCK_W) < 26 && Math.abs(w.y - (roomTop(f) + 26)) < 26 && wallState(B(), f, bx)) {
      wallMenu(f, bx);
      return;
    }
    // Existing connector?
    const c = B().connectors.find((cc) => Math.abs(cc.x + 0.5 - w.x / TILE) < 0.6 && f >= Math.max(0, cc.top) && f <= cc.bottom);
    if (c && !pendingConnector) {
      if (c.fixed) {
        toast(sky ? 'くもの いえの はしごは うごかせないよ' : 'ちじょうへの はしごは うごかせないよ');
        return;
      }
      selected = c.uid;
      showFloat();
      return;
    }
    if (pendingConnector) {
      const type = pendingConnector;
      const below = canPlaceConnector(B(), type, tx, f, f + 1);
      const above = canPlaceConnector(B(), type, tx, f - 1, f);
      const [top, bottom] = below.ok ? [f, f + 1] : above.ok ? [f - 1, f] : [null, null];
      if (top === null) {
        toast(below.reason);
        sfx('bad');
        return;
      }
      pushUndo();
      const r = placeConnector(B(), type, tx, top, bottom);
      if (r.ok) {
        if (!creator()) s.inv.connectors[type] -= 1;
        sfx('place');
        toast(`${CONNECTORS[type].name}を つけたよ！ タップで ながく できるよ`);
        pendingConnector = null;
        selected = r.connector.uid;
        showFloat();
        refreshTray();
        app.after();
      }
      return;
    }
    if (!isOpen(B(), f, b)) {
      if (sky) {
        pushUndo();
        const result = expandSky(s, f, b);
        if (!result.ok) {
          undo.pop();
          toast(result.reason);
          sfx('bad');
          return;
        }
        sfx('great');
        toast(result.extended ? 'はしごが うえまで のびたよ！' : result.joined ? 'へやが ひろく なった！' : 'あたらしい へやが できた！', 'good');
        buildBar();
        app.after();
        return;
      }
      const check = canDig(s, f, b);
      if (check.ok) startDig(f, b);
      else if (isVein(s, f, b)) openShardGuide(app);
      else {
        toast(check.reason);
        sfx('bad');
      }
      return;
    }
    if (B().grid[f][b] === -1) {
      openPanel('へやに する？', (body) => {
        body.append(
          creator() ? null : el('p', { class: 'say' }, '🪙 200えん'),
          el('div', { class: 'row' },
            button('へやにする！', () => {
              pushUndo();
              const r = buildRoom(s, f, b);
              closePanel();
              if (!r.ok) {
                undo.pop();
                toast(r.reason);
                sfx('bad');
                return;
              }
              sfx('great');
              toast(r.joined ? 'へやが ひろく なった！' : 'あたらしい へやが できた！ かぐを おこう！', 'good');
              app.after();
            }, 'btn main'),
            button('やめる', () => closePanel())),
        );
      });
    }
  }

  function wallMenu(f, b) {
    const s = S();
    const ws = wallState(B(), f, b);
    openPanel(ws === 'none' ? 'かべを つくる？' : 'この かべ', (body) => {
      const row = el('div', { class: 'row' });
      if (ws === 'none') {
        row.append(button('かべで わける', () => {
          pushUndo();
          const r = splitRoom(B(), f, b);
          closePanel();
          if (!r.ok) {
            undo.pop();
            toast(r.reason);
            return;
          }
          sfx('place');
          toast('へやを ふたつに わけたよ');
          app.after();
        }, 'btn main'));
      } else {
        row.append(button('かべを とって つなげる', () => {
          pushUndo();
          const r = mergeRooms(B(), f, b);
          if (r.refundSecret && !creator()) s.inv.secretDoors += 1;
          closePanel();
          sfx('place');
          toast('ひとつの おおきな へやに なった！');
          app.after();
        }, 'btn main'));
        if (ws === 'door' && (creator() || s.inv.secretDoors > 0)) {
          row.append(button('🔐 ひみつの とびらに する', () => {
            pushUndo();
            setSecretDoor(B(), f, b, true);
            if (!creator()) s.inv.secretDoors -= 1;
            closePanel();
            sfx('door');
            toast('ほんだなの うらに ひみつの とおりみち！', 'good');
            app.after();
          }, 'btn pink'));
        }
        if (ws === 'secret') {
          row.append(button('ふつうの ドアに もどす', () => {
            pushUndo();
            setSecretDoor(B(), f, b, false);
            if (!creator()) s.inv.secretDoors += 1;
            closePanel();
            app.after();
          }));
        }
        if (ws === 'door' && !creator() && s.inv.secretDoors <= 0) body.append(el('p', { class: 'note' }, 'ひみつの ほんだなドアは どうぐやで かえるよ（きちレベル3）'));
      }
      row.append(button('やめる', () => closePanel()));
      body.prepend(row);
    });
  }

  function tapEdit(w) {
    const { f, tx, ty, inRoom } = tileFromWorld(w.x, w.y);
    if (picked) {
      drag = { kind: 'new', id: picked.id, color: picked.color };
      const p = toScreen(w.x, w.y);
      const r = app.canvas.getBoundingClientRect();
      updateGhost(p.x + r.left, p.y + r.top);
      dropGhost();
      if (ownedCount(S(), picked.id) <= 0) picked = null;
      refreshTray();
      return;
    }
    const named = roomPlateAt(S(), B(), w.x, w.y);
    if (named) {
      openName(named);
      return;
    }
    if (!inRoom || f < 0) {
      selected = null;
      selectedRoom = null;
      hideFloat();
      return;
    }
    const it = itemAtPoint(B(), f, tx, ty);
    if (it) {
      selected = it.uid;
      selectedRoom = null;
      sfx('pick');
    } else {
      selected = null;
      selectedRoom = roomAtTile(B(), f, tx);
    }
    showFloat();
  }

  // ---------- pointer ----------
  const sceneApi = {
    player,
    get pets() { return pets; },
    get visitors() { return visitors; },
    walkTo,
    setBusy(seconds, action, done) {
      player.busy = seconds;
      player.action = action;
      player.busyDone = done;
    },
    say(text, seconds = 2.5) {
      player.bubble = text;
      player.bubbleT = seconds;
    },
    respawn() {
      spawnActors();
      if (!sky && noticeSky(app)) buildBar();
    },
    teleport(f, x) {
      player.f = f;
      player.x = x;
      player.path = [];
      player.ride = null;
      player.then = null;
      savePosition();
      cam.free = false;
    },
  };

  return {
    api: sceneApi,
    showGoal,
    enter(params = {}) {
      const s = S();
      s.player.where = place;
      if (sky) s.garage.riding = false;
      beforeBuild = null;
      buildY = null;
      const saved = params.landing || position();
      Object.assign(player, segmentAt(B(), saved.f, saved.x) ? { f: saved.f, x: saved.x } : { f: entryFloor, x: entry });
      player.then = null;
      player.path = [];
      player.bubbleT = 0;
      if (params.from === 'town' || sky && params.from === 'base') {
        const ladder = B().connectors.find((c) => c.fixed && c.x === (sky ? params.ladder ?? SKY_LADDERS[1] : ENTRANCE_X));
        const x = ladder.x + 0.5;
        Object.assign(player, { f: exitFloor(B()), x, path: [
          { f: entryFloor, x, ride: ladder.uid },
          { f: entryFloor, x: sky ? x : x + 1.1 },
        ] });
      }
      if (sky) {
        s.sky.arrived = true;
        const recordVisit = () => {
          s.stats.skyVisits += 1;
          s.sky.visited = true;
          app.after();
        };
        if (player.path.length) player.then = recordVisit;
        else if (params.warp || !s.sky.visited) recordVisit();
      } else noticeSky(app);
      if (params.warp) sceneApi.say('ワープ！');
      savePosition();
      player.ride = null;
      player.busy = 0;
      player.action = 'idle';
      spawnActors();
      mode = 'play';
      overview = false;
      cam.z = walkZoom();
      const p = playerWorld();
      cam.x = p.x;
      cam.y = p.y - 60;
      clampCam();
      buildBar();
      refreshTray();
      undo = [];
      trail.length = 0;
      if (params.dug) {
        // Back from digging: show the new space.
        const { f, b } = params.dug;
        cam.x = b * BLOCK_W + BLOCK_W / 2;
        cam.y = roomTop(f) + ROOM_H / 2;
        cam.free = true;
        clampCam();
        mode = 'build';
        buildBar();
        refreshTray();
      }
      if (params.resume) mode = params.resume;
      if (params.showGoal) showGoal();
      app.after();
    },
    exit() {
      hideFloat();
      $('#tray').hidden = true;
      app.save(true);
    },
    resize() {
      if (beforeBuild) return fitSkyBuild();
      if (overview) cam.z = minZoom();
      else cam.z = Math.max(minZoom(), Math.min(2.4, cam.z));
      clampCam();
    },
    update(dt) {
      updatePlayer(dt);
      if (app.state?.player.where !== place) return;
      updatePets(dt);
      updateVisitors(dt);
      if (player.bubbleT > 0) player.bubbleT -= dt;
      for (const k of Object.keys(doorAnim)) {
        const near = [player, ...visitors].some((a) => {
          const [f, b] = k.split(',').map(Number);
          return a.f === f && Math.abs(a.x - b * BLOCK_TILES) < 1.2;
        });
        if (!near) doorAnim[k] = Math.max(0, doorAnim[k] - dt * 2);
      }
      if (!cam.free && !overview) {
        const p = playerWorld();
        const k = app.settings.reduced ? 1 : Math.min(1, dt * 5);
        // Keep the player's room above the edit tray when it is open.
        const tray = $('#tray');
        const lift = tray.hidden ? 0 : tray.offsetHeight / 2 / cam.z;
        cam.x += (p.x - cam.x) * k;
        cam.y += (p.y - 70 + lift - cam.y) * k;
      }
      clampCam();
      if (!$('#float-tools').hidden) showFloat();
    },
    draw(ctx) {
      const s = S();
      ctx.fillStyle = sky ? (isNight(s) ? '#223571' : '#b7e9ff') : '#7d6a90';
      ctx.fillRect(0, 0, app.w, app.h);
      ctx.save();
      ctx.translate(app.w / 2, app.h / 2);
      ctx.scale(cam.z, cam.z);
      ctx.translate(-cam.x, -cam.y);
      const pw = playerWorld();
      const actors = [];
      for (const a of pets) actors.push({ kind: 'pet', pet: a.pet.kind, px: a.x * TILE, py: floorY(a.f) - 2, pose: { t: a.t, facing: a.facing, action: a.action, egg: a.pet.egg, reduced: app.settings.reduced } });
      for (const v of visitors) {
        const vp = v.ride ? { x: v.ride.x, y: v.ride.y } : { x: v.x * TILE, y: floorY(v.f) - 2 };
        actors.push({
          kind: 'person',
          look: { ...v.res.look, outfit: 'hoodie', outfitColor: v.res.look.top, shoes: 'sneakers', acc: 'none' },
          px: vp.x,
          py: vp.y,
          pose: { t: app.t, facing: v.facing, action: v.path.length ? 'walk' : 'idle', phase: v.phase || 0, blink: (app.t + v.x) % 3.4 < 0.12 },
          bubble: v.bubbleT > 0 ? v.bubble : null,
        });
        if (!v.path.length && v.room && !v.visited.has(v.room)) {
          v.visited.add(v.room);
          v.bubble = visitorComment(s, v.id, v.room).text;
          v.bubbleT = 3.5;
        }
      }
      const look = { ...s.player.look };
      if (player.action === 'swim') look.outfit = 'swim';
      actors.push({
        kind: 'person',
        look,
        px: pw.x,
        py: pw.y,
        pose: { t: app.t, facing: player.facing, action: player.action, phase: player.phase, blink: app.t % 3.1 < 0.12, reduced: app.settings.reduced },
        bubble: player.bubbleT > 0 ? player.bubble : null,
      });
      drawBase(ctx, s, {
        base: B(),
        doorAnim,
        view: { x: cam.x - app.w / 2 / cam.z, y: cam.y - app.h / 2 / cam.z, w: app.w / cam.z, h: app.h / cam.z },
        t: app.t,
        night: isNight(s),
        reduced: app.settings.reduced,
        mode,
        selected: mode === 'edit' ? selected : null,
        ghost: drag?.ghost || null,
        actors,
        trail,
        ride: player.ride,
        goal: shardGoal(),
      });
      if (mode === 'edit' && selectedRoom) {
        const span = roomSpan(B(), selectedRoom);
        if (span) {
          ctx.save();
          ctx.setLineDash([10, 6]);
          ctx.strokeStyle = '#ff5fa8';
          ctx.lineWidth = 4;
          ctx.strokeRect(span.x0 * TILE + 3, roomTop(span.f) + 3, (span.x1 - span.x0) * TILE - 6, ROOM_H - 6);
          ctx.restore();
        }
      }
      ctx.restore();
    },
    pointerDown(p, pointers) {
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z };
        pointerStart = null;
        drag = null;
        return;
      }
      pointerStart = { x: p.x, y: p.y, cx: cam.x, cy: cam.y, moved: false, t: performance.now() };
      if (mode === 'edit' && !picked) {
        const w = toWorld(p.x, p.y);
        const { f, tx, ty, inRoom } = tileFromWorld(w.x, w.y);
        const it = inRoom ? itemAtPoint(B(), f, tx, ty) : null;
        if (it && (it.uid === selected || true)) {
          pointerStart.item = it;
        }
      }
    },
    pointerMove(p, pointers) {
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        buildY = null;
        cam.z = Math.max(minZoom(), Math.min(2.4, pinch.z * (d / pinch.d)));
        cam.free = true;
        overview = false;
        clampCam();
        return;
      }
      if (!pointerStart) return;
      const dx = p.x - pointerStart.x;
      const dy = p.y - pointerStart.y;
      if (!pointerStart.moved && Math.hypot(dx, dy) > 9) pointerStart.moved = true;
      if (!pointerStart.moved) return;
      if (pointerStart.item && mode === 'edit') {
        const it = pointerStart.item;
        if (!drag) {
          const def = FURNITURE[it.id];
          const carried = B().items.filter((o) => o !== it && o.f === it.f && FURNITURE[o.id].layer === 'main' && def.surface && o.y === it.y + def.h && o.x >= it.x && o.x < it.x + def.w).map((o) => o.uid);
          drag = { kind: 'move', id: it.id, uid: it.uid, color: it.color, flip: it.flip, carried };
          selected = it.uid;
          hideFloat();
        }
        const r = app.canvas.getBoundingClientRect();
        updateGhost(p.x + r.left, p.y + r.top);
        return;
      }
      cam.free = true;
      cam.x = pointerStart.cx - dx / cam.z;
      cam.y = pointerStart.cy - dy / cam.z;
      clampCam();
    },
    pointerUp(p, pointers) {
      if (pinch) {
        if (pointers.size < 2) pinch = null;
        return;
      }
      const st = pointerStart;
      pointerStart = null;
      if (!st) return;
      if (drag && drag.kind === 'move') {
        dropGhost();
        return;
      }
      if (st.moved) return;
      const w = toWorld(p.x, p.y);
      if (mode === 'play') tapPlay(w);
      else if (mode === 'edit') tapEdit(w);
      else tapBuild(w);
    },
    wheel(p, dy) {
      const before = toWorld(p.x, p.y);
      buildY = null;
      cam.z = Math.max(minZoom(), Math.min(2.4, cam.z * (dy > 0 ? 0.9 : 1.1)));
      const after = toWorld(p.x, p.y);
      cam.x += before.x - after.x;
      cam.y += before.y - after.y;
      cam.free = true;
      overview = false;
      clampCam();
    },
    key(e) {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') climbUpKey(-1);
      if (k === 'arrowdown' || k === 's') climbUpKey(1);
      if (k === ' ' || k === 'enter') {
        if (mode !== 'play') return;
        const near = B().items
          .filter((it) => it.f === player.f && FURNITURE[it.id].play)
          .map((it) => ({ it, d: Math.abs(it.x + FURNITURE[it.id].w / 2 - player.x) }))
          .sort((a, b) => a.d - b.d)[0];
        if (near && near.d < 2) useOrWalk(near.it);
        else toast('ちかくに つかえる かぐが ないよ');
      }
      if (k === 'z' && (e.ctrlKey || e.metaKey)) doUndo();
      if (k === 'e') setMode(mode === 'edit' ? 'play' : 'edit');
      if (k === 'm') setOverview(!overview);
    },
    // For tests and debug.
    debug: { setMode, get mode() { return mode; }, cam, player, walkTo, tapPlay, tapEdit, tapBuild, toScreen, startDig, takePhoto, get digged() { return digged; } },
  };
}

export { PLAY_LABEL };
