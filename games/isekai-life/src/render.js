import { PLACES, PETS, CHESTS } from './data/content.js';
import { key, buildingCells, chestProgress, calendar } from './sim/life.js';
import { FESTIVALS, bestRibbon } from './sim/festivals.js';
import { residentScene, townResidents, residentLand } from './sim/residents.js';
import { petScene } from './sim/pets.js';
import { DELIVERY_MAP } from './sim/planet-jobs.js';
import { SEA_LIFE } from './sim/ocean.js';
import { RAINBOW_COLORS } from './sim/rainbow.js';
import { facilityLabel } from './sim/town-guidance.js';
import { WORLD_W, WORLD_H, inLand } from './sim/land.js';
import { lightFloorState, RUIN_COLORS } from './sim/dungeon.js';
import { floorsOf } from './sim/architecture.js';
import { shade } from './art/paint.js';
import { HERO_LOOK, lookFromColor, paintPerson, paintPet } from './art/characters.js';
import { paintSky, paintTree, paintPine, paintFlowerBed, paintCrystal, paintLamp, paintFountain, paintGate, paintCave, paintChest, paintShopSign, paintWares, SHOP_LOOKS } from './art/town.js';

const TAU = Math.PI * 2;
const LARGE_FACILITIES = ['station', 'mansion', 'aquarium', 'amusementPark', 'castle'];

export function createRenderer(canvas) {
  let chestState = null;
  let season = 'spring';
  let chestLook = CHESTS[0];
  let ctx = canvas.getContext('2d');
  const houseSprites = new Map();
  const stamps = new Map();
  const skyLayer = canvas.ownerDocument.createElement('canvas');
  let skyKey = '';
  const camera = { x: 13, y: 12, zoom: 1, hw: 26, hh: 13 };
  let width = 1;
  let height = 1;
  let sized = false;
  const scenery = canvas.ownerDocument.createElement('canvas');
  let sceneryKey = '';
  let dungeonLayout = { ox: 0, oy: 0, scale: 1 };
  let deliveryLayout = { ox: 0, oy: 0, size: 1 };
  let oceanLayout = { ox: 0, oy: 0, size: 1 };
  let rainbowLayout = { ox: 0, oy: 0, sx: 1, sy: 1 };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    if (!sized) {
      camera.zoom = width < 600 ? .62 : .86;
      sized = true;
    }
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function project(x, y, z = 0) {
    const scale = camera.zoom;
    return [width / 2 + ((x - camera.x) - (y - camera.y)) * camera.hw * scale, height * 0.49 + ((x - camera.x) + (y - camera.y)) * camera.hh * scale - z * scale];
  }

  function unproject(sx, sy) {
    const a = (sx - width / 2) / (camera.hw * camera.zoom);
    const b = (sy - height * 0.49) / (camera.hh * camera.zoom);
    return { x: camera.x + (a + b) / 2, y: camera.y + (b - a) / 2 };
  }

  function polygon(points, fill, stroke) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      const transform = ctx.getTransform();
      ctx.lineWidth = Math.min(2, globalThis.devicePixelRatio || 1) / Math.hypot(transform.a, transform.b);
      ctx.stroke();
    }
  }

  function ellipse(x, y, rx, ry, fill) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function line(points, color, thickness = 1) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  function label(text, x, y, color = '#3f3442', bg = '#fffaf0f2', font = 10) {
    ctx.font = `700 ${font}px system-ui, sans-serif`;
    const size = ctx.measureText(text).width;
    ctx.fillStyle = '#3f344222';
    ctx.beginPath();
    ctx.roundRect(x - size / 2 - 7, y - font + 2, size + 14, font + 10, 7);
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x - size / 2 - 7, y - font, size + 14, font + 10, 7);
    ctx.fill();
    if (bg.length < 8 || !bg.endsWith('00')) {
      ctx.strokeStyle = '#d9b77a';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y + 2);
  }

  function tile(x, y, color, stroke, z = 0) {
    polygon([project(x, y, z), project(x + 1, y, z), project(x + 1, y + 1, z), project(x, y + 1, z)], color, stroke);
  }

  // Coordinate noise keeps decoration stable across frames, saves, and reduced motion.
  function grain(x, y, salt = 0) {
    const value = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453;
    return value - Math.floor(value);
  }

  // Public streets of the original town; the south district only has the bridge road.
  function townRoad(x, y) {
    return (y < 26 && (x === 6 || x === 21 || y === 6 || y === 21 || (x >= 11 && x <= 16 && y >= 6 && y <= 9))) || (y >= 21 && y < 26 && x >= 13 && x < 15);
  }

  // Ground details are collected per color and painted in a few calls, which keeps
  // camera movement smooth even though every tile has stones or grass.
  let groundBatch = null;
  function batchPath(kind, color) {
    const id = `${kind}${color}`;
    if (!groundBatch.has(id)) groundBatch.set(id, { kind, color, path: new Path2D() });
    return groundBatch.get(id).path;
  }

  function batchEllipse(color, x, y, rx, ry) {
    const path = batchPath('fill', color);
    path.moveTo(x + rx, y);
    path.ellipse(x, y, rx, ry, 0, 0, TAU);
  }

  function batchLine(color, a, b) {
    const path = batchPath('stroke', color);
    path.moveTo(...a);
    path.lineTo(...b);
  }

  function flushGround() {
    const order = ['#b4a588', '#d9cdb0', '#e3d8bd', '#efe6cf', '#fbf6e8aa'];
    const entries = [...groundBatch.values()].sort((a, b) => (order.indexOf(a.color) + 1 || 9) - (order.indexOf(b.color) + 1 || 9));
    for (const { kind, color, path } of entries) {
      if (kind === 'fill') {
        ctx.fillStyle = color;
        ctx.fill(path);
      } else {
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.1 * camera.zoom;
        ctx.lineCap = 'round';
        ctx.stroke(path);
      }
    }
    groundBatch = null;
  }

  function cobbles(x, y) {
    const s = camera.zoom;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        const jitter = (grain(x * 3 + col, y * 3 + row, 4) - .5) * .08;
        const [cx, cy] = project(x + (col + .5) / 3 + jitter, y + (row + .5) / 3 - jitter);
        const tone = grain(x * 3 + col, y * 3 + row);
        batchEllipse(tone > .66 ? '#efe6cf' : tone > .33 ? '#e3d8bd' : '#d9cdb0', cx, cy, 7 * s, 3.6 * s);
        batchEllipse('#fbf6e8aa', cx - 1.4 * s, cy - .9 * s, 3.4 * s, 1.4 * s);
      }
    }
  }

  function grassTufts(x, y) {
    const s = camera.zoom;
    for (let i = 0; i < 3; i++) {
      const [sx, sy] = project(x + .1 + grain(x, y, i) * .8, y + .1 + grain(y, x, i + 7) * .8);
      batchLine('#4f9136aa', [sx - 2.6 * s, sy - 3 * s], [sx - .6 * s, sy]);
      batchLine('#5ea03faa', [sx, sy - 4.2 * s], [sx, sy]);
      batchLine('#c9ef8daa', [sx + 2.6 * s, sy - 2.8 * s], [sx + .6 * s, sy]);
      if (grain(x, y, i + 3) > .93) {
        const petal = ['#ffffff', '#fff07a', '#ffb8d2'][i];
        for (const [dx, dy] of [[-1.3, 0], [1.3, 0], [0, -1], [0, 1]]) batchEllipse(petal, sx + 4 * s + dx * s, sy - 2 * s + dy * s, 1.2 * s, s);
      }
    }
  }

  function groundDetail(x, y, road, water, time) {
    const s = camera.zoom;
    if (road) {
      cobbles(x, y);
    } else if (water) {
      const [sx, sy] = project(x + .5, y + .5);
      const shimmer = Math.sin(time * 2 + x * 1.7 + y);
      if (grain(x, y, 2) > .45) line([[sx - 9 * s, sy + shimmer * s], [sx - 2 * s, sy - 1.5 * s + shimmer * s], [sx + 6 * s, sy + shimmer * s]], '#e6fbff99', 1.3 * s);
      if (grain(x, y, 6) > .8) ellipse(sx + 6 * s, sy - 3 * s, 1.4 * s, 1.4 * s, '#ffffffcc');
    } else {
      if (grain(x, y, 5) > .78) {
        const [px, py] = project(x + .5, y + .5);
        ellipse(px, py, 30 * s, 13 * s, grain(x, y, 8) > .5 ? '#ffffff12' : '#2a5a1a10');
      }
      grassTufts(x, y);
    }
  }

  // Grass color by district: tended lawn on owned land, a paler meadow for land on sale.
  function groundColor(x, y, owned, reserve, variant) {
    const south = y >= 28;
    if (owned) return x % 2 ? '#93d062' : '#9dd76c';
    if (reserve) return south ? '#bddb96' : '#b4da86';
    if (south) return ['#a4cc87', '#a9d08b', '#add38f', '#a0c883'][variant];
    return ['#86c559', '#89c75c', '#8cc95e', '#85c358'][variant];
  }

  // Curbs and river banks give streets and water a clean, readable edge.
  function groundEdges(x, y, road, water) {
    const s = camera.zoom;
    if (road) {
      const sides = [[0, -1, [x, y], [x + 1, y]], [0, 1, [x, y + 1], [x + 1, y + 1]], [-1, 0, [x, y], [x, y + 1]], [1, 0, [x + 1, y], [x + 1, y + 1]]];
      for (const [dx, dy, a, b] of sides) {
        const nx = x + dx;
        const ny = y + dy;
        if (townRoad(nx, ny) || (ny >= 26 && ny < 28) || nx < 0 || ny < 0 || nx >= WORLD_W || ny >= WORLD_H) continue;
        line([project(...a), project(...b)], '#a89878', 2.4 * s);
      }
    }
    if (water && (y === 26 || y === 27)) {
      const bank = y === 26 ? y : y + 1;
      const inward = y === 26 ? .2 : -.2;
      polygon([project(x, bank), project(x + 1, bank), project(x + 1, bank + inward), project(x, bank + inward)], '#ecdca8');
      line([project(x, bank + inward), project(x + 1, bank + inward)], '#ffffffcc', 1.6 * s);
    }
  }

  // The whole town floats: the land ends in a grassy lip, earth layers and a rocky underside.
  function islandEdge(night) {
    const s = camera.zoom;
    const e1 = project(WORLD_W, 0);
    const e2 = project(WORLD_W, WORLD_H);
    const e3 = project(0, WORLD_H);
    const down = (p, depth) => [p[0], p[1] + depth * s];
    const along = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    // The rocky underside fades into the sky haze as it tapers away.
    const underside = (base, tone) => {
      const fade = ctx.createLinearGradient(0, base[1] + 44 * s, 0, base[1] + 330 * s);
      fade.addColorStop(0, tone);
      fade.addColorStop(.55, shade(tone, -.18));
      fade.addColorStop(1, night ? '#3b4a78' : '#b8cfe6');
      return fade;
    };
    const rockLeft = night ? '#5c4f66' : '#a58466';
    const rockRight = night ? '#4a3f55' : '#866752';
    polygon([down(e3, 44), down(e2, 44), down(e2, 330), down(along(e3, e2, .62), 250), down(along(e3, e2, .3), 170), down(e3, 90)], underside(e2, rockLeft));
    polygon([down(e2, 44), down(e1, 44), down(e1, 80), down(along(e2, e1, .35), 230), down(e2, 330)], underside(e2, rockRight));
    line([down(e2, 44), down(e2, 330)], '#00000018', 2 * s);
    for (const [a, b, tone] of [[e3, e2, rockLeft], [e2, e1, rockRight]]) {
      for (const depth of [70, 105, 145]) {
        const points = [];
        for (let i = 0; i <= 12; i++) points.push(down(along(a, b, i / 12), depth + (i % 2 ? 6 : -4) + grain(i, depth) * 8));
        line(points, shade(tone, -.28) + '88', 1.6 * s);
      }
      // Boulders bulge just under the soil, catching light on top.
      for (let i = 0; i < 8; i++) {
        const p = down(along(a, b, (i + .5) / 8), 52 + grain(i, a[0]) * 14);
        const r = (9 + grain(a[0], i) * 8) * s;
        ellipse(p[0], p[1], r * 1.3, r, shade(tone, .06));
        ellipse(p[0] - r * .3, p[1] - r * .4, r * .7, r * .35, shade(tone, .22));
      }
    }
    for (const [a, b, top, bottom] of [[e3, e2, '#b27c4c', '#8f5f3a'], [e2, e1, '#8f6040', '#704a31']]) {
      const soil = ctx.createLinearGradient(0, a[1], 0, a[1] + 44 * s);
      soil.addColorStop(0, night ? shade(top, -.35) : top);
      soil.addColorStop(1, night ? shade(bottom, -.35) : bottom);
      polygon([a, b, down(b, 44), down(a, 44)], soil, '#3f3442');
      for (const depth of [18, 31]) line([down(a, depth), down(b, depth)], '#00000022', 2 * s);
      for (let i = 0; i < 26; i++) {
        const p = along(a, b, (i + .5) / 26);
        ellipse(p[0], p[1] + (12 + grain(i, a[0]) * 24) * s, 3 * s, 1.6 * s, '#ffffff1c');
      }
      const lip = night ? '#4f8a48' : '#6dbb4c';
      polygon([a, b, down(b, 8), down(a, 8)], lip);
      for (let i = 0; i <= 28; i++) {
        const p = along(a, b, i / 28);
        ellipse(p[0], p[1] + 8 * s, 9 * s, (3.5 + grain(i, a[0]) * 3) * s, lip);
      }
      // Roots and vines hang over the edge.
      for (let i = 0; i < 7; i++) {
        const p = down(along(a, b, (i + .3 + grain(i, 1) * .4) / 7), 10);
        const length = (24 + grain(i, a[0], 2) * 40) * s;
        line([p, [p[0] + 3 * s, p[1] + length * .5], [p[0] - 1 * s, p[1] + length]], night ? '#3c6b3c' : '#4f9a45', 1.6 * s);
        for (let leaf = 1; leaf < 4; leaf++) ellipse(p[0] + (leaf % 2 ? 3 : -2) * s, p[1] + length * leaf / 4, 2.6 * s, 1.6 * s, night ? '#4f8a48' : '#7bd05a');
      }
    }
    paintCrystal(ctx, ...down(along(e3, e2, .45), 120), .7 * s, '#c3a6ff');
    paintCrystal(ctx, ...down(along(e2, e1, .2), 140), .6 * s, '#8fe3f0');
  }

  // Static props are painted once per zoom into a small canvas, then stamped each frame.
  function stamp(key, sx, sy, box, paint) {
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const id = `${key}|${camera.zoom}|${dpr}`;
    let sprite = stamps.get(id);
    if (!sprite) {
      const [left, top, right, bottom] = box;
      const image = canvas.ownerDocument.createElement('canvas');
      image.width = Math.max(1, Math.ceil((right - left) * dpr));
      image.height = Math.max(1, Math.ceil((bottom - top) * dpr));
      const painter = image.getContext('2d');
      painter.setTransform(dpr, 0, 0, dpr, -left * dpr, -top * dpr);
      paint(painter);
      // Zoom steps create new variants; bound memory during long play.
      if (stamps.size >= 500) stamps.clear();
      sprite = { image, left, top, width: right - left, height: bottom - top };
      stamps.set(id, sprite);
    }
    ctx.drawImage(sprite.image, sx + sprite.left, sy + sprite.top, sprite.width, sprite.height);
  }

  function lamp(x, y, night) {
    const [sx, sy] = project(x, y);
    const s = camera.zoom;
    stamp(`lamp:${night}`, sx, sy, [-56 * s, -122 * s, 56 * s, 14 * s], (painter) => paintLamp(painter, 0, 0, s, night));
  }

  function tree(x, y, size = 1, kind = 'round') {
    const [sx, sy] = project(x, y);
    const s = camera.zoom * size;
    // A few leaf patterns are enough variety and keep the cache small.
    const variant = (Math.floor(grain(x, y) * 6) + .5) / 6;
    stamp(`tree:${kind}:${season}:${size}:${variant}`, sx, sy, [-46 * s, -84 * s, 46 * s, 12 * s], (painter) => {
      if (kind === 'pine') paintPine(painter, 0, 0, s, season);
      else paintTree(painter, 0, 0, s, season, variant);
    });
  }

  function crystal(x, y, size = 1, tint = '#9fd8f0') {
    const [sx, sy] = project(x, y);
    const s = camera.zoom * size;
    stamp(`crystal:${tint}:${size}`, sx, sy, [-20 * s, -50 * s, 20 * s, 8 * s], (painter) => paintCrystal(painter, 0, 0, s, tint));
  }

  function flowers(x, y, color = '#f08fb0', amount = 7) {
    const [sx, sy] = project(x, y);
    const s = camera.zoom;
    stamp(`flowers:${color}:${amount}`, sx, sy, [-27 * s, -22 * s, 27 * s, 10 * s], (painter) => paintFlowerBed(painter, 0, 0, s, color, amount));
  }

  function house(x, y, w = 2, h = 2, options = {}) {
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const appearance = ['recipe', 'kind', 'wall', 'roof', 'windows', 'door', 'color', 'rotation', 'night', 'style', 'floors'].map((field) => options[field]);
    const spriteKey = JSON.stringify([w, h, appearance, camera.zoom, dpr, season]);
    const [sx, sy] = project(x, y);
    const z = ((options.kind === 'special' ? 53 : 38) + (w > 2 ? 8 : 0)) * (options.recipe === 'custom' ? floorsOf(options).length : 1);
    const left = sx - h * camera.hw * camera.zoom - 30;
    const top = sy - (z + 65) * camera.zoom - 30;
    let sprite = houseSprites.get(spriteKey);
    if (!sprite) {
      const image = canvas.ownerDocument.createElement('canvas');
      const spriteWidth = (w + h) * camera.hw * camera.zoom + 60;
      const spriteHeight = ((w + h) * camera.hh + z + 65) * camera.zoom + 60;
      image.width = Math.ceil(spriteWidth * dpr);
      image.height = Math.ceil(spriteHeight * dpr);
      const destination = ctx;
      ctx = image.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, -left * dpr, -top * dpr);
      if (LARGE_FACILITIES.includes(options.recipe)) paintFacility(x, y, w, h, options);
      else if (options.recipe === 'custom') paintStack(x, y, w, h, options);
      else paintHouse(x, y, w, h, options);
      ctx = destination;
      sprite = { image, width: image.width / dpr, height: image.height / dpr };
      // Camera zoom and edits can create variants; bound memory during long play.
      if (houseSprites.size >= 64) houseSprites.clear();
      houseSprites.set(spriteKey, sprite);
    }
    ctx.drawImage(sprite.image, left, top, sprite.width, sprite.height);
  }

  function paintStack(x, y, w, h, options) {
    const floors = floorsOf(options);
    const rise = 38 + (w > 2 ? 8 : 0);
    for (const [index, floor] of floors.entries()) {
      ctx.save();
      ctx.translate(0, -index * rise * camera.zoom);
      paintHouse(x, y, w, h, { ...options, ...floor, noRoof: index < floors.length - 1, upper: index > 0 });
      ctx.restore();
    }
  }

  function stationPoint(x, y, w, h, rotation, u, v, z = 0) {
    // Use the same rotated platform coordinates for the roof, rails and train.
    const [rx, ry] = [[u, v], [v, 1 - u], [1 - u, 1 - v], [1 - v, u]][rotation ?? 0];
    return project(x + rx * w, y + ry * h, z);
  }

  function paintFacility(x, y, w, h, options) {
    const s = camera.zoom;
    const roof = options.color;
    const point = (u, v, z = 0) => project(x + u * w, y + v * h, z);
    const slab = (fill) => polygon([point(0, 0), point(1, 0), point(1, 1), point(0, 1)], fill, '#a8bba6');
    const starShape = (center, radius, fill) => polygon(Array.from({ length: 10 }, (_, i) => {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      return [center[0] + Math.cos(angle) * radius * (i % 2 ? .45 : 1), center[1] + Math.sin(angle) * radius * (i % 2 ? .45 : 1)];
    }), fill, '#c7a76e');
    if (options.recipe === 'amusementPark') {
      slab('#ded4b0');
      for (const [u, v] of [[.15, .2], [.85, .2], [.15, .85], [.85, .85]]) flowers(x + u * w, y + v * h, '#e5a9c0', 5);
      const [cx, cy] = point(.28, .7, 13);
      ellipse(cx, cy, 26 * s, 12 * s, '#b5d9d0');
      for (let i = 0; i < 5; i++) {
        const angle = i / 5 * TAU;
        line([[cx + Math.cos(angle) * 18 * s, cy + Math.sin(angle) * 6 * s], [cx + Math.cos(angle) * 18 * s, cy - 30 * s]], '#dfbd78', 2 * s);
      }
      polygon([[cx - 29 * s, cy - 26 * s], [cx, cy - 50 * s], [cx + 29 * s, cy - 26 * s]], roof, '#b47a93');
      starShape([cx, cy - 49 * s], 7 * s, '#ffe7a0');
      const foot = point(.63, .38);
      const hub = point(.63, .38, 60);
      line([[foot[0] - 26 * s, foot[1]], hub, [foot[0] + 26 * s, foot[1]]], '#98afb7', 5 * s);
      const gate = point(.55, 1);
      line([[gate[0] - 28 * s, gate[1]], [gate[0] - 28 * s, gate[1] - 26 * s], [gate[0] + 28 * s, gate[1] - 26 * s], [gate[0] + 28 * s, gate[1]]], '#ddad79', 4 * s);
      starShape([gate[0], gate[1] - 28 * s], 10 * s, '#ffe7a0');
      return;
    }
    if (options.recipe === 'station') {
      const platformPoint = (u, v, z = 0) => stationPoint(x, y, w, h, options.rotation, u, v, z);
      slab('#c6c9bc');
      for (const v of [.7, .92]) line([platformPoint(0, v, 3), platformPoint(1, v, 3)], '#74868a', 2 * s);
      for (let i = 0; i < 10; i++) line([platformPoint(i / 10, .65, 2), platformPoint(i / 10, .98, 2)], '#9d8266', 3 * s);
      for (const u of [.08, .45, .92]) line([platformPoint(u, .35), platformPoint(u, .35, 39)], '#a58d73', 5 * s);
      polygon([platformPoint(0, .05, 41), platformPoint(1, .05, 41), platformPoint(1, .6, 41), platformPoint(0, .6, 41)], roof, '#668b9b');
      line([platformPoint(0, .6, 41), platformPoint(1, .6, 41)], '#f4dfac', 4 * s);
      const clock = platformPoint(.5, .6, 49);
      ellipse(...clock, 11 * s, 11 * s, '#f6e8bd');
      line([[clock[0], clock[1] - 6 * s], clock, [clock[0] + 5 * s, clock[1]]], '#667d82', 2 * s);
      return;
    }
    if (options.recipe === 'aquarium') {
      paintHouse(x, y, w, h, { ...options, recipe: undefined, wall: 'seaGlass', roof: 'dome', windows: 0 });
      const tank = [point(.06, 1, 6), point(.94, 1, 6), point(.94, 1, 34), point(.06, 1, 34)];
      polygon(tank, '#287f9d', '#d5f1d7');
      for (let i = 0; i < 5; i++) {
        const [fx, fy] = point(.16 + i * .15, 1, 12 + i % 2 * 13);
        ellipse(fx, fy, 5 * s, 3 * s, i % 2 ? '#f7d391' : '#9fe4d4');
        polygon([[fx - 4 * s, fy], [fx - 9 * s, fy - 4 * s], [fx - 9 * s, fy + 4 * s]], '#c5e6db');
        ellipse(fx + 2 * s, fy - s, .8 * s, .8 * s, '#275e70');
        ellipse(fx + 6 * s, fy - 7 * s, 1.5 * s, 1.5 * s, '#d0fbef');
      }
      const crest = point(.5, .5, 84);
      ellipse(...crest, 15 * s, 7 * s, '#f5d299');
      polygon([[crest[0] - 12 * s, crest[1]], [crest[0] - 22 * s, crest[1] - 8 * s], [crest[0] - 22 * s, crest[1] + 8 * s]], '#f5d299');
      return;
    }
    slab('#d8dfbe');
    if (options.recipe === 'mansion') {
      paintHouse(x + .15, y + .15, w - .3, h * .6, { ...options, recipe: undefined, wall: 'marble', windows: 4 });
      for (const u of [.2, .4, .6, .8]) line([point(u, .75), point(u, .75, 33)], '#f6eddb', 5 * s);
      line([point(.12, .75, 34), point(.88, .75, 34)], '#d9c394', 5 * s);
      flowers(x + .3, y + h - .2, '#e2adc0', 8);
      flowers(x + w - .3, y + h - .2, '#e2adc0', 8);
      const pool = point(.5, .92);
      ellipse(...pool, 17 * s, 7 * s, '#a4ced0');
      ellipse(pool[0], pool[1] - 7 * s, 6 * s, 4 * s, '#f1e6c8');
      return;
    }
    // Four corner towers make the castle readable from every footprint rotation.
    paintHouse(x + .3, y + .2, w - .6, h - .55, { ...options, recipe: undefined, wall: 'marble', roof: 'flat', windows: 4 });
    for (const [u, v] of [[.1, .12], [.9, .12], [.1, .9], [.9, .9]]) {
      const base = point(u, v);
      const top = point(u, v, 62);
      polygon([[base[0] - 11 * s, base[1]], [base[0] + 11 * s, base[1]], [top[0] + 11 * s, top[1]], [top[0] - 11 * s, top[1]]], '#e9e2d8', '#ada7ae');
      ellipse(...top, 11 * s, 5 * s, '#f6eedc');
      polygon([[top[0] - 15 * s, top[1]], [top[0], top[1] - 29 * s], [top[0] + 15 * s, top[1]]], roof, '#597b9d');
      line([[top[0], top[1] - 27 * s], [top[0], top[1] - 43 * s]], '#dbbd79', 2 * s);
      polygon([[top[0], top[1] - 43 * s], [top[0] + 14 * s, top[1] - 38 * s], [top[0], top[1] - 33 * s]], '#e8b1cd');
      ellipse(top[0], top[1] + 16 * s, 3 * s, 7 * s, options.night ? '#ffe1a0' : '#82b4cd');
    }
    const gate = point(.5, 1);
    ctx.fillStyle = '#89719d';
    ctx.beginPath();
    ctx.roundRect(gate[0] - 13 * s, gate[1] - 31 * s, 26 * s, 32 * s, [13 * s, 13 * s, 0, 0]);
    ctx.fill();
    starShape([gate[0], gate[1] - 46 * s], 10 * s, '#ffe6a0');
    for (let i = 0; i < 4; i++) crystal(x + .6 + i * (w - 1.2) / 3, y + h - .15, .3, ['#efb6cd', '#a1d9cc', '#abc9ef', '#c9b6ec'][i]);
  }

  function facilityMotion(building, x, y, w, h, time, reduced) {
    const s = camera.zoom;
    if (building.recipe === 'amusementPark') {
      const hub = project(x + w * .63, y + h * .38, 60);
      ctx.beginPath();
      ctx.ellipse(...hub, 34 * s, 36 * s, 0, 0, TAU);
      ctx.strokeStyle = '#eee0af';
      ctx.lineWidth = 3 * s;
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const angle = i / 8 * TAU + (reduced ? 0 : time * .16);
        const car = [hub[0] + Math.cos(angle) * 34 * s, hub[1] + Math.sin(angle) * 36 * s];
        line([hub, car], '#b4c6c9', 1.5 * s);
        ellipse(car[0], car[1] + 4 * s, 6 * s, 7 * s, ['#d997b2', '#edc779', '#83b9c4', '#a9c791'][i % 4]);
      }
      ellipse(...hub, 5 * s, 5 * s, '#f8d582');
    }
    if (building.recipe === 'station') {
      const phase = reduced ? .5 : time % 18 / 4;
      if (phase > 1) return;
      const u = (.25 + phase * (building.w - .8)) / building.w;
      const [sx, sy] = stationPoint(x, y, w, h, building.rotation, u, .81, 9);
      ctx.fillStyle = '#d4b379';
      ctx.beginPath();
      ctx.roundRect(sx - 17 * s, sy - 19 * s, 34 * s, 20 * s, 5 * s);
      ctx.fill();
      line([[sx - 15 * s, sy - 19 * s], [sx + 14 * s, sy - 19 * s]], '#7da5ad', 4 * s);
      for (const offset of [-9, 3]) {
        ctx.fillStyle = '#d1f0e6';
        ctx.fillRect(sx + offset * s, sy - 14 * s, 8 * s, 7 * s);
        ellipse(sx + offset * s, sy + 2 * s, 3 * s, 3 * s, '#687b7e');
      }
    }
  }

  function paintStyleRoof(x, y, w, h, z, options) {
    const s = camera.zoom;
    const roof = options.color || '#548eae';
    const peak = project(x + w / 2, y + h / 2, z + (options.roof === 'flat' ? 8 : 34));
    if (options.style === 'japanese') {
      const edge = [project(x - .24, y + h + .24, z), project(x + w + .24, y + h + .24, z)];
      line([[edge[0][0] - 5 * s, edge[0][1] - 6 * s], ...edge, [edge[1][0] + 5 * s, edge[1][1] - 6 * s]], '#455962', 5 * s);
      for (let i = 0; i <= w * 6; i++) {
        const p = project(x + w * i / (w * 6), y + h + .24, z);
        ellipse(p[0], p[1], 2.3 * s, 1.6 * s, '#acbbc0');
      }
    } else if (options.style === 'castle') {
      polygon([[peak[0] - 15 * s, peak[1] + 7 * s], [peak[0], peak[1] - 18 * s], [peak[0] + 15 * s, peak[1] + 7 * s]], roof, '#e8d7b5');
      line([[peak[0], peak[1] - 16 * s], [peak[0], peak[1] - 32 * s]], '#d4b26d', 2 * s);
      polygon([[peak[0], peak[1] - 32 * s], [peak[0] + 16 * s, peak[1] - 27 * s], [peak[0], peak[1] - 22 * s]], '#e8aac0', '#fff0c0');
    } else if (options.style === 'space') {
      if (options.roof !== 'dome') ellipse(peak[0], peak[1] + 4 * s, 19 * s, 12 * s, '#b5e2df');
      line([[peak[0], peak[1]], [peak[0] + 6 * s, peak[1] - 23 * s]], '#7b91ab', 2 * s);
      ellipse(peak[0] + 6 * s, peak[1] - 23 * s, 4 * s, 4 * s, '#e9b2cc');
      ellipse(peak[0] + 5 * s, peak[1] - 11 * s, 10 * s, 3 * s, '#e1ede6');
    }
  }

  function paintHouse(x, y, w = 2, h = 2, options = {}) {
    const s = camera.zoom;
    const z = (options.kind === 'special' ? 53 : 38) + (w > 2 ? 8 : 0);
    const a = project(x, y);
    const b = project(x + w, y);
    const c = project(x + w, y + h);
    const d = project(x, y + h);
    const az = project(x, y, z);
    const bz = project(x + w, y, z);
    const cz = project(x + w, y + h, z);
    const dz = project(x, y + h, z);
    const wall = { seaGlass: '#81d9cd', crystal: '#a4c7df', brick: '#cc9c87', stone: '#bcc6be', space: '#9baec3', wood: '#d6b585', timber: '#98704f', glass: '#8bd9e0', marble: '#eee9df', plant: '#c3d7a7', rainbow: '#d9a3e8' }[options.wall] || '#efe2c0';
    if (!options.upper) polygon([[a[0] + 10, a[1] + 7], [b[0] + 10, b[1] + 7], [c[0] + 10, c[1] + 7], [d[0] + 10, d[1] + 7]], '#3a543522');
    const plaster = ctx.createLinearGradient(dz[0], dz[1], c[0], c[1]);
    plaster.addColorStop(0, options.wall === 'rainbow' ? '#f8b3bd' : wall);
    if (options.wall === 'rainbow') {
      plaster.addColorStop(.25, '#f8da8c');
      plaster.addColorStop(.5, '#94dbba');
      plaster.addColorStop(.75, '#91c7f1');
    }
    plaster.addColorStop(1, wall);
    const side = ctx.createLinearGradient(bz[0], bz[1], c[0], c[1]);
    if (options.wall === 'rainbow') {
      ['#efa9bf', '#f6d884', '#9bd7b0', '#91c6e8', '#c3a0e4'].forEach((color, i) => side.addColorStop(i / 4, color));
    } else {
      // Light comes from the upper left, so the right-hand wall sits in soft shade.
      side.addColorStop(0, shade(wall, -.12));
      side.addColorStop(1, shade(wall, -.22));
    }
    polygon([b, c, cz, bz], side, '#4f4048');
    polygon([c, d, dz, cz], plaster, '#4f4048');
    if (!options.upper) {
      const footing = (p, q) => polygon([p, q, [q[0], q[1] - 5 * s], [p[0], p[1] - 5 * s]], '#b9b2a8', '#4f404866');
      footing(d, c);
      footing(c, b);
    }
    // A soft eave shadow under the roof line.
    polygon([dz, cz, [cz[0], cz[1] + 6 * s], [dz[0], dz[1] + 6 * s]], '#3a2a2a1c');
    polygon([cz, bz, [bz[0], bz[1] + 6 * s], [cz[0], cz[1] + 6 * s]], '#3a2a2a26');
    line([dz, d, c, cz], '#4f4048', 1.2 * s);
    const beam = options.wall === 'glass' || options.wall === 'space' ? '#9cbbbc' : '#ad956c';
    line([dz, cz], beam, 3 * s);
    const mid = project(x + w * .5, y + h, z);
    const foot = project(x + w * .5, y + h);
    line([mid, foot], beam, 2 * s);
    if (options.wall === 'brick' || options.wall === 'stone') {
      for (let i = 1; i < 4; i++) {
        line([project(x, y + h, z * i / 4), project(x + w, y + h, z * i / 4)], '#a98e7b77', s);
        line([project(x + w, y, z * i / 4), project(x + w, y + h, z * i / 4)], '#8f796b88', s);
        for (let j = 0; j < w * 3; j++) {
          const offset = (j + (i % 2) * .5) / 3;
          if (offset < w) line([project(x + offset, y + h, z * (i - 1) / 4), project(x + offset, y + h, z * i / 4)], '#8f796b77', s);
        }
        for (let j = 0; j < h * 2; j++) {
          const offset = (j + (i % 2) * .5) / 2;
          if (offset < h) line([project(x + w, y + offset, z * (i - 1) / 4), project(x + w, y + offset, z * i / 4)], '#8f796b77', s);
        }
      }
    }
    if (['wood', 'timber'].includes(options.wall)) {
      for (let i = 1; i < 7; i++) {
        line([project(x, y + h, z * i / 7), project(x + w, y + h, z * i / 7)], '#704c3288', s);
        line([project(x + w, y, z * i / 7), project(x + w, y + h, z * i / 7)], '#704c3288', s);
      }
      const knot = project(x + w * .25, y + h, z * .55);
      ellipse(knot[0], knot[1], 5 * s, 2 * s, '#76523988');
    }
    if (options.wall === 'marble') {
      for (let i = 0; i < 3; i++) line([project(x + w * i / 3, y + h, 3), project(x + w * (i + .3) / 3, y + h, z * .4), project(x + w * (i + .8) / 3, y + h, z)], '#b6afc188', 1.5 * s);
      for (let i = 0; i < 3; i++) line([project(x + w, y + h * i / 3, 3), project(x + w, y + h * (i + .3) / 3, z * .4), project(x + w, y + h * (i + .8) / 3, z)], '#b6afc188', 1.5 * s);
    }
    if (['glass', 'space', 'crystal', 'seaGlass'].includes(options.wall)) {
      for (let i = 1; i <= 3; i++) line([project(x + w * i / 4, y + h, 3), project(x + w * i / 4, y + h, z - 3)], options.wall === 'space' ? '#b3ffff' : '#e8ffffaa', 2 * s);
      for (let i = 1; i <= 3; i++) line([project(x + w, y + h * i / 4, 3), project(x + w, y + h * i / 4, z - 3)], options.wall === 'space' ? '#b3ffff' : '#e8ffffaa', 2 * s);
      line([project(x + w * .15, y + h, z * .2), project(x + w * .7, y + h, z * .85)], '#edffffbb', 3 * s);
      if (options.wall === 'space') line([project(x, y + h, z * .3), project(x + w, y + h, z * .3)], '#6bf3e6', 3 * s);
      if (options.wall === 'space') line([project(x + w, y, z * .3), project(x + w, y + h, z * .3)], '#6bf3e6', 3 * s);
    }
    const roof = options.color || '#5c8eac';
    if (!options.noRoof) {
      if (options.roof === 'flat') {
        polygon([az, bz, cz, dz], roof, '#5d8080');
        if (season === 'winter') polygon([az, bz, cz, dz], '#f0f7e5bb');
        line([az, bz, cz], '#dce5c4', 3 * s);
      } else if (options.roof === 'dome') {
        const center = project(x + w / 2, y + h / 2, z);
        ellipse(center[0], center[1], (w + h) * 13 * s, 30 * s, roof);
        if (season === 'winter') ellipse(center[0], center[1] - 16 * s, (w + h) * 10 * s, 12 * s, '#f0f7e5cc');
        line([[center[0], center[1] - 30 * s], [center[0], center[1] - 38 * s]], '#d5bc72', 3 * s);
      } else {
        const r1 = project(x + w / 2, y - 0.18, z + 29);
        const r2 = project(x + w / 2, y + h + 0.18, z + 29);
        const e1 = project(x - 0.18, y - 0.18, z - 2);
        const e2 = project(x - 0.18, y + h + 0.18, z - 2);
        const e3 = project(x + w + 0.18, y + h + 0.18, z - 2);
        const e4 = project(x + w + 0.18, y - 0.18, z - 2);
        polygon([e2, e3, r2], wall, '#4f4048');
        polygon([e1, r1, r2, e2], shade(roof, .12), '#3f3442');
        polygon([r1, e4, e3, r2], shade(roof, -.1), '#3f3442');
        for (let i = 1; i < 5; i++) {
          const t = i / 5;
          line([[r1[0] + (e4[0] - r1[0]) * t, r1[1] + (e4[1] - r1[1]) * t], [r2[0] + (e3[0] - r2[0]) * t, r2[1] + (e3[1] - r2[1]) * t]], '#ffffff28', s);
        }
        line([e2, r2, e3], '#f3ead2', 3 * s);
        line([r1, r2], shade(roof, .45), 2.4 * s);
        if (season === 'winter') {
          const snowEdge = (ridge, eave) => [ridge[0] + (eave[0] - ridge[0]) * .42, ridge[1] + (eave[1] - ridge[1]) * .42];
          polygon([r1, snowEdge(r1, e1), snowEdge(r2, e2), r2], '#f0f7e5cc');
          polygon([r1, snowEdge(r1, e4), snowEdge(r2, e3), r2], '#f0f7e5dd');
        }
        // Short staggered seams read as roof tiles rather than a single flat plane.
        for (let row = 1; row < 6; row++) {
          const t = row / 6;
          for (let col = 0; col < Math.ceil(h * 3); col++) {
            const u = (col + (row % 2) * .5) / (h * 3);
            if (u >= 1) continue;
            const px = r1[0] + (r2[0] - r1[0]) * u + (e4[0] - r1[0]) * t;
            const py = r1[1] + (r2[1] - r1[1]) * u + (e4[1] - r1[1]) * t;
            line([[px, py], [px + (e4[0] - r1[0]) / 7, py + (e4[1] - r1[1]) / 7]], '#224c6840', s);
          }
        }
        if (!options.style || options.style === 'normal') {
          const chimney = project(x + w * .78, y + .35, z + 21);
          ctx.fillStyle = '#e5d8bc';
          ctx.fillRect(chimney[0] - 5 * s, chimney[1] - 21 * s, 11 * s, 25 * s);
          ctx.fillStyle = '#ac9e8c';
          ctx.fillRect(chimney[0] - 7 * s, chimney[1] - 23 * s, 15 * s, 5 * s);
          for (let i = 0; i < 3; i++) line([[chimney[0] - 5 * s, chimney[1] - (3 + i * 6) * s], [chimney[0] + 5 * s, chimney[1] - (3 + i * 6) * s]], '#bbac9699', s);
        }
      }
      paintStyleRoof(x, y, w, h, z, options);
    }
    // Timbers and lit windows give the small houses a readable village silhouette.
    const win = options.night ? '#ffdc87' : '#91c9d7';
    const n = options.windows ?? 2;
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / (n + 1);
      const px = d[0] + (c[0] - d[0]) * t;
      const py = d[1] + (c[1] - d[1]) * t - z * s * 0.6;
      if (options.night) {
        const glow = ctx.createRadialGradient(px, py, 0, px, py, 19 * s);
        glow.addColorStop(0, '#ffdf9344');
        glow.addColorStop(1, '#ffdf9300');
        ellipse(px, py, 19 * s, 19 * s, glow);
      }
      if (options.style === 'space') {
        ellipse(px, py, 8 * s, 9 * s, '#6d8c9e');
        ellipse(px, py, 5.5 * s, 6.5 * s, win);
        line([[px - 2 * s, py - 3 * s], [px + 3 * s, py + 2 * s]], '#e8ffff', s);
        continue;
      }
      ctx.fillStyle = '#a78c68';
      ctx.fillRect(px - 7 * s, py - 8 * s, 14 * s, 17 * s);
      ctx.fillStyle = options.style === 'japanese' ? options.night ? '#ffe9ae' : '#f6ecd0' : win;
      ctx.fillRect(px - 5 * s, py - 6 * s, 10 * s, 13 * s);
      line([[px - 4 * s, py + 4 * s], [px + 2 * s, py - 5 * s]], '#f3fbdf99', 2 * s);
      ctx.fillStyle = shade(roof, -.08);
      ctx.fillRect(px - 11 * s, py - 7 * s, 3 * s, 16 * s);
      ctx.fillRect(px + 8 * s, py - 7 * s, 3 * s, 16 * s);
      if (!options.style || options.style === 'normal') {
        // Window boxes with flowers make each home feel lived in.
        ctx.fillStyle = '#9a6a40';
        ctx.fillRect(px - 8 * s, py + 8 * s, 16 * s, 3.5 * s);
        for (let f = 0; f < 4; f++) ellipse(px + (-5.5 + f * 3.7) * s, py + 7.5 * s, 1.8 * s, 1.6 * s, ['#f08fb0', '#fff07a', '#ffffff', '#f6a13a'][(f + i) % 4]);
      }
      line([[px, py - 6 * s], [px, py + 7 * s]], '#e8d5a7', s);
      line([[px - 5 * s, py], [px + 5 * s, py]], '#e8d5a7', s);
      if (options.style === 'japanese') {
        for (const offset of [-3, 3]) line([[px + offset * s, py - 6 * s], [px + offset * s, py + 7 * s]], '#8e7856', .8 * s);
        for (const offset of [-3, 3]) line([[px - 5 * s, py + offset * s], [px + 5 * s, py + offset * s]], '#8e7856', .8 * s);
      }
    }
    const entrances = [[x + w / 2, y + h], [x + w, y + h / 2], [x + w / 2, y], [x, y + h / 2]];
    const door = project(...entrances[options.rotation ?? 1]);
    if (!options.upper) {
      ellipse(door[0], door[1] + 1.5 * s, 11 * s, 3.4 * s, '#c9c3b6');
      ctx.fillStyle = '#efe6d6';
      ctx.beginPath();
      ctx.roundRect(door[0] - 8 * s, door[1] - 28 * s, 16 * s, 29 * s, options.door === 'square' ? 0 : [10 * s, 10 * s, 0, 0]);
      ctx.fill();
      ctx.fillStyle = '#8a5a3a';
      ctx.strokeStyle = '#3f3442';
      ctx.lineWidth = s;
      ctx.beginPath();
      ctx.roundRect(door[0] - 6 * s, door[1] - 26 * s, 12 * s, 27 * s, options.door === 'square' ? 0 : [8 * s, 8 * s, 0, 0]);
      ctx.fill();
      ctx.stroke();
      line([[door[0], door[1] - 24 * s], [door[0], door[1]]], '#6f452b', s);
      ellipse(door[0] + 3 * s, door[1] - 12 * s, 1.5 * s, 1.5 * s, '#f2c14e');
      if (options.style === 'japanese') {
        for (const offset of [-8, 0]) {
          polygon([[door[0] + offset * s, door[1] - 28 * s], [door[0] + (offset + 7) * s, door[1] - 28 * s], [door[0] + (offset + 7) * s, door[1] - 15 * s], [door[0] + offset * s, door[1] - 16 * s]], roof, '#e6d4b0');
        }
      }
    }
    if (options.kind === 'shop') {
      // Striped awning with a scalloped edge over the shop window.
      const stripes = 6;
      for (let i = 0; i < stripes; i++) {
        const u0 = .1 + .8 * i / stripes;
        const u1 = .1 + .8 * (i + 1) / stripes;
        polygon([project(x + w * u0, y + h, z * .92), project(x + w * u1, y + h, z * .92), project(x + w * u1, y + h + .32, z * .66), project(x + w * u0, y + h + .32, z * .66)], i % 2 ? '#fff6e4' : roof, '#3f3442aa');
        const [ex, ey] = project(x + w * (u0 + u1) / 2, y + h + .32, z * .66);
        ellipse(ex, ey, 6.4 * s, 3.4 * s, i % 2 ? '#fff6e4' : roof);
      }
      line([project(x + w * .1, y + h, z * .92), project(x + w * .9, y + h, z * .92)], '#3f3442', 1.2 * s);
    }
    if (options.wall === 'crystal') {
      ctx.save();
      ctx.globalAlpha = .4;
      ctx.shadowColor = '#bcf8ff';
      ctx.shadowBlur = 22;
      ellipse(cz[0], cz[1] - 12 * s, 9 * s, 9 * s, '#d9faff');
      ctx.restore();
    }
    const emblems = { hall: '本', bookstore: '本', school: '学', museum: '絵', cinema: '★' };
    if (emblems[options.recipe]) {
      const sign = project(x + w / 2, y + h, z * .8);
      label(emblems[options.recipe], sign[0], sign[1], '#45636d', '#fff5d9', 12);
    }
    if (options.recipe === 'school') {
      const flag = project(x + w / 2, y + h / 2, z + 47);
      line([[flag[0], flag[1]], [flag[0], flag[1] - 22 * s]], '#c6b78d', 2 * s);
      polygon([[flag[0], flag[1] - 22 * s], [flag[0] + 15 * s, flag[1] - 16 * s], [flag[0], flag[1] - 10 * s]], roof);
    }
    if (options.recipe === 'observatory' || options.recipe === 'rocket') {
      const scope = project(x + w / 2, y + h / 2, z + 28);
      line([[scope[0], scope[1]], [scope[0] + 27 * s, scope[1] - 18 * s]], '#809aaf', 9 * s);
      ellipse(scope[0] + 27 * s, scope[1] - 18 * s, 5 * s, 7 * s, '#b9e8ee');
    }
    if (options.recipe === 'spaceport') {
      const p = project(x + w / 2, y + h / 2, z + 6);
      polygon([[p[0] - 11 * s, p[1]], [p[0] - 9 * s, p[1] - 28 * s], [p[0], p[1] - 45 * s], [p[0] + 9 * s, p[1] - 28 * s], [p[0] + 11 * s, p[1]]], '#d8eef1', '#789dad');
      ellipse(p[0], p[1] - 25 * s, 5 * s, 5 * s, '#83b8d4');
    }
  }

  // Remember where each actor was last frame, so walkers face and step the way they move.
  const actorMotion = new Map();
  function motionOf(id, x, y) {
    const last = actorMotion.get(id) || { x, y, facing: 1 };
    const dx = x - last.x;
    const dy = y - last.y;
    // Screen-right in the isometric view is +x and -y.
    const across = dx - dy;
    const next = { x, y, facing: Math.abs(across) > .002 ? Math.sign(across) : last.facing, walking: Math.hypot(dx, dy) > .004 };
    actorMotion.set(id, next);
    return next;
  }

  function character(x, y, color = '#5b86a4', pet = false, time = 0, species = 'dog', options = {}) {
    const [sx, sy] = project(x, y);
    const motion = options.id ? motionOf(options.id, x, y) : { facing: 1, walking: false };
    const pose = { time, walking: motion.walking, facing: motion.facing };
    if (pet) paintPet(ctx, sx, sy, camera.zoom * .95, species, color, pose);
    else paintPerson(ctx, sx, sy, camera.zoom * 1.08, options.look || lookFromColor(color), pose);
  }

  function chest(x, y, open = false, appearance = CHESTS[0]) {
    const [sx, sy] = project(x, y);
    const crystals = appearance === CHESTS[3] || appearance === CHESTS[4] ? appearance.color : null;
    const body = appearance === CHESTS[0] ? '#b9733f' : appearance.color;
    const s = camera.zoom * 1.05;
    const arch = appearance === CHESTS[4];
    stamp(`chest:${body}:${crystals}:${arch}`, sx, sy, [-36 * s, -62 * s, 40 * s, 14 * s], (painter) => paintChest(painter, 0, 0, s, body, { crystals, arch }));
  }

  function decor(building, x, y) {
    const [sx, sy] = project(x + .5, y + .5);
    const s = camera.zoom;
    switch (building.motif || building.recipe) {
      case 'petArch':
        line([[sx - 16 * s, sy], [sx - 16 * s, sy - 28 * s], [sx - 10 * s, sy - 39 * s], [sx + 10 * s, sy - 39 * s], [sx + 16 * s, sy - 28 * s], [sx + 16 * s, sy]], '#d9b67f', 5 * s);
        ellipse(sx, sy - 36 * s, 6 * s, 5 * s, '#bf8c9e');
        for (let i = 0; i < 3; i++) ellipse(sx + (i - 1) * 6 * s, sy - (43 + i % 2 * 3) * s, 3 * s, 4 * s, '#bf8c9e');
        flowers(x, y + .5, '#e6acc0', 4);
        break;
      case 'starObject':
        ellipse(sx, sy, 13 * s, 5 * s, '#bcc9cc');
        line([[sx, sy], [sx, sy - 24 * s]], '#b1a1c4', 5 * s);
        polygon(Array.from({ length: 10 }, (_, i) => {
          const angle = -Math.PI / 2 + i * Math.PI / 5;
          const radius = (i % 2 ? 7 : 16) * s;
          return [sx + Math.cos(angle) * radius, sy - 30 * s + Math.sin(angle) * radius];
        }), '#f7db87', '#b7a0bf');
        break;
      case 'trophy':
        line([[sx - 9 * s, sy], [sx + 9 * s, sy]], '#a49e9c', 6 * s);
        line([[sx, sy - 3 * s], [sx, sy - 22 * s]], '#c9a261', 5 * s);
        line([[sx - 10 * s, sy - 33 * s], [sx - 18 * s, sy - 31 * s], [sx - 14 * s, sy - 19 * s], [sx, sy - 17 * s], [sx + 14 * s, sy - 19 * s], [sx + 18 * s, sy - 31 * s], [sx + 10 * s, sy - 33 * s]], '#d7b471', 3 * s);
        polygon([[sx - 12 * s, sy - 35 * s], [sx + 12 * s, sy - 35 * s], [sx + 8 * s, sy - 19 * s], [sx, sy - 15 * s], [sx - 8 * s, sy - 19 * s]], '#edca7f', '#bb995c');
        break;
      case 'flowerArch':
        line([[sx - 16 * s, sy], [sx - 16 * s, sy - 30 * s], [sx - 10 * s, sy - 42 * s], [sx + 10 * s, sy - 42 * s], [sx + 16 * s, sy - 30 * s], [sx + 16 * s, sy]], '#d6bb83', 4 * s);
        for (let i = 0; i < 9; i++) {
          const angle = Math.PI + i / 8 * Math.PI;
          const px = sx + Math.cos(angle) * 16 * s;
          const py = sy - 28 * s + Math.sin(angle) * 14 * s;
          ellipse(px, py, 5 * s, 5 * s, i % 2 ? '#eaa5bd' : '#fff0c7');
          ellipse(px, py, 1.5 * s, 1.5 * s, '#dcb653');
        }
        break;
      case 'lantern':
        line([[sx - 10 * s, sy], [sx - 10 * s, sy - 48 * s], [sx + 9 * s, sy - 48 * s]], '#8f7554', 3 * s);
        line([[sx + 6 * s, sy - 48 * s], [sx + 6 * s, sy - 41 * s]], '#c6ae7c', 2 * s);
        ellipse(sx + 6 * s, sy - 30 * s, 11 * s, 14 * s, '#f0bd7277');
        ellipse(sx + 6 * s, sy - 30 * s, 8 * s, 12 * s, '#e8a16e');
        line([[sx + 6 * s, sy - 39 * s], [sx + 6 * s, sy - 21 * s]], '#ffe1a0', 3 * s);
        line([[sx + 1 * s, sy - 42 * s], [sx + 11 * s, sy - 42 * s]], '#91694e', 2 * s);
        line([[sx + 1 * s, sy - 18 * s], [sx + 11 * s, sy - 18 * s]], '#91694e', 2 * s);
        break;
      case 'scarecrow':
        line([[sx, sy], [sx, sy - 37 * s]], '#b18d5c', 3 * s);
        line([[sx - 16 * s, sy - 27 * s], [sx + 16 * s, sy - 27 * s]], '#b18d5c', 3 * s);
        polygon([[sx - 8 * s, sy - 31 * s], [sx + 8 * s, sy - 31 * s], [sx + 10 * s, sy - 13 * s], [sx - 10 * s, sy - 13 * s]], '#a5b990');
        ellipse(sx, sy - 40 * s, 8 * s, 8 * s, '#efdaac');
        ellipse(sx, sy - 46 * s, 14 * s, 3 * s, '#d1b473');
        polygon([[sx - 8 * s, sy - 46 * s], [sx, sy - 57 * s], [sx + 8 * s, sy - 46 * s]], '#d1b473');
        ellipse(sx - 3 * s, sy - 40 * s, s, s, '#6f7564');
        ellipse(sx + 3 * s, sy - 40 * s, s, s, '#6f7564');
        line([[sx - 3 * s, sy - 36 * s], [sx, sy - 35 * s], [sx + 3 * s, sy - 36 * s]], '#b98b6b', s);
        break;
      case 'snowman':
        ellipse(sx, sy - 11 * s, 14 * s, 15 * s, '#e7f0e9');
        ellipse(sx, sy - 31 * s, 10 * s, 10 * s, '#f6f8e9');
        line([[sx - 9 * s, sy - 22 * s], [sx + 8 * s, sy - 22 * s], [sx + 9 * s, sy - 13 * s]], '#ca8d90', 4 * s);
        ellipse(sx - 4 * s, sy - 32 * s, s, 1.5 * s, '#58717c');
        ellipse(sx + 3 * s, sy - 32 * s, s, 1.5 * s, '#58717c');
        polygon([[sx, sy - 30 * s], [sx + 9 * s, sy - 28 * s], [sx, sy - 27 * s]], '#dba36e');
        break;
      case 'path':
        tile(x, y, '#bcad8d', '#bcad8d');
        groundBatch = new Map();
        groundDetail(x, y, true, false, 0);
        flushGround();
        break;
      case 'bridge': {
        const w = building.rotation % 2 ? building.h : building.w;
        const h = building.rotation % 2 ? building.w : building.h;
        polygon([project(x, y), project(x + w, y), project(x + w, y + h), project(x, y + h)], '#81bdc8');
        for (let i = 0; i < 7; i++) {
          const t = (i + .5) / 7;
          const points = building.rotation % 2 ? [project(x + .1, y + h * t, 6), project(x + w - .1, y + h * t, 6)] : [project(x + w * t, y + .1, 6), project(x + w * t, y + h - .1, 6)];
          line(points, '#b9915e', 6 * s);
        }
        break;
      }
      case 'bus':
        line([[sx, sy], [sx, sy - 45 * s]], '#768d93', 4 * s);
        ellipse(sx, sy - 43 * s, 11 * s, 11 * s, building.color);
        label('バス', sx, sy - 43 * s, '#365656', '#fff9e8', 9);
        break;
      case 'waterfall':
        ellipse(sx, sy + 5 * s, 30 * s, 12 * s, '#7bbcc7');
        polygon([[sx - 18 * s, sy], [sx - 17 * s, sy - 45 * s], [sx + 14 * s, sy - 39 * s], [sx + 22 * s, sy]], '#9cafa5');
        line([[sx - 3 * s, sy - 40 * s], [sx + 4 * s, sy + 2 * s]], '#b2f1ec', 14 * s);
        line([[sx - 3 * s, sy - 40 * s], [sx + 4 * s, sy + 2 * s]], '#f0ffef', 3 * s);
        break;
      case 'petLand':
        tile(x, y, '#a8c595');
        house(x + .2, y + .2, .8, .7, { color: building.color, night: building.night });
        ellipse(sx + 25 * s, sy + 7 * s, 9 * s, 9 * s, '#e8be77');
        line([[sx + 15 * s, sy - 10 * s], [sx + 30 * s, sy - 3 * s]], '#f5e5b9', 4 * s);
        flowers(x + 1.6, y + 1.6, building.color, 5);
        break;
      case 'rainbowGate':
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.ellipse(sx + 14 * s, sy - 6 * s, (33 - i * 4) * s, (44 - i * 4) * s, 0, Math.PI, Math.PI * 2);
          ctx.strokeStyle = ['#e6a4bb', '#e9c67e', '#9fc6a1', '#95bedc', '#bba3db'][i];
          ctx.lineWidth = 4 * s;
          ctx.stroke();
        }
        flowers(x + 1.5, y + 1.5, building.color);
        break;
      case 'tree': tree(x + .5, y + .5); break;
      case 'flower': flowers(x + .5, y + .5, building.color); break;
      case 'park':
        tree(x + .6, y + .7, .9);
        tree(x + 2, y + 1.2, .7, '#8ca76b');
        flowers(x + 1, y + 2, building.color, 10);
        break;
      case 'pond': {
        const w = building.rotation % 2 ? building.h : building.w;
        const h = building.rotation % 2 ? building.w : building.h;
        for (const [scale, color] of [[1, '#c8d8b1'], [.85, '#78b7bc']]) {
          const points = Array.from({ length: 24 }, (_, i) => {
            const angle = i / 24 * TAU;
            return project(x + w / 2 + Math.cos(angle) * w * .48 * scale, y + h / 2 + Math.sin(angle) * h * .48 * scale);
          });
          polygon(points, color);
        }
        const center = project(x + w / 2, y + h / 2);
        line([[center[0] - 8 * s, center[1]], [center[0] + 8 * s, center[1]]], '#d2eece', s);
        break;
      }
      case 'fence':
        for (let i = 0; i < 4; i++) line([[sx - 15 * s + i * 10 * s, sy - 10 * s + i * 4 * s], [sx - 15 * s + i * 10 * s, sy - 25 * s + i * 4 * s]], '#e7dfba', 4 * s);
        line([[sx - 15 * s, sy - 20 * s], [sx + 15 * s, sy - 8 * s]], '#cabb91', 3 * s);
        break;
      case 'lamp': lamp(x + .5, y + .5, building.night); break;
      case 'petHouse':
        house(x + .15, y + .15, .7, .65, { color: building.color || '#b58d9f', night: building.night });
        ellipse(sx + 15 * s, sy + 4 * s, 5 * s, 4 * s, '#e6c77d');
        break;
      case 'gem':
        ellipse(sx, sy + 4 * s, 17 * s, 7 * s, '#9aafaa');
        crystal(x + .5, y + .5, .85, '#c4b3e4');
        break;
      case 'beacon':
        ellipse(sx, sy + 2 * s, 17 * s, 8 * s, '#79a8ba');
        line([[sx, sy], [sx, sy - 28 * s]], '#7ca9b8', 7 * s);
        crystal(x + .5, y + .5, .7);
        ellipse(sx, sy - 35 * s, 12 * s, 12 * s, '#e9dcff88');
        break;
      case 'bench':
        line([[sx - 14 * s, sy - 11 * s], [sx + 14 * s, sy + 1 * s]], '#ad8655', 8 * s);
        line([[sx - 12 * s, sy - 18 * s], [sx + 12 * s, sy - 7 * s]], '#cdac7a', 7 * s);
        break;
      case 'star': crystal(x + .5, y + .5, 1.2); break;
      case 'seaLight':
        ellipse(sx, sy + 3 * s, 17 * s, 7 * s, '#9fc8bb');
        crystal(x + .5, y + .5, .85, '#81d9cd');
        line([[sx - 9 * s, sy - 17 * s], [sx + 7 * s, sy - 25 * s]], '#effff5', 2 * s);
        break;
      default: break;
    }
  }

  function drawFestival(id, elapsed, reduced) {
    const ribbon = id === 'contest' ? bestRibbon(chestState) : null;
    if (id === 'meteor') {
      for (let i = 0; i < 4; i++) {
        const phase = reduced ? .5 : (elapsed * .15 + i * .27) % 1;
        const px = width * (.15 + i * .2) + (phase - .5) * 60;
        const py = height * (.08 + i % 2 * .14) + phase * 32;
        if (!reduced) line([[px - 34, py - 16], [px, py]], '#d5eeff', 2);
        polygon([[px - 5, py], [px, py - 7], [px + 5, py], [px, py + 7]], '#fff1bb');
      }
    } else if (id === 'contest') {
      for (let i = 0; i < 18; i++) {
        const px = grain(i, 7) * width;
        const py = reduced ? height * (.1 + grain(i, 9) * .35) : (grain(i, 9) * height + elapsed * 16) % height;
        polygon([[px - 3, py], [px, py - 4], [px + 3, py], [px, py + 4]], ['#edc779', '#d6b4df', '#96cfbe'][i % 3]);
      }
    } else if (id === 'pets') {
      const ball = project(16.5 + (reduced ? 0 : Math.sin(elapsed) * .7), 9.3, 3);
      ellipse(...ball, 5 * camera.zoom, 5 * camera.zoom, '#e6b375');
    } else if (id === 'summer') {
      for (let i = 0; i < 3; i++) {
        const phase = reduced ? .6 : (elapsed * .22 + i * .31) % 1;
        const radius = 10 + phase * Math.min(58, width * .12);
        const mobileBursts = [[.18, .3], [.52, .1], [.85, .43]];
        const cx = width * (width < 600 ? mobileBursts[i][0] : .22 + i * .28);
        const cy = height * (width < 600 ? mobileBursts[i][1] : i === 1 ? .08 : .18);
        const color = ['#f7d389', '#e5b5d9', '#a7e0d9'][i];
        ctx.save();
        ctx.globalAlpha = reduced ? .95 : Math.sin(phase * Math.PI) * .5 + .45;
        for (let ray = 0; ray < 16; ray++) {
          const angle = ray / 16 * TAU;
          const end = [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
          line([[cx + Math.cos(angle) * radius * .55, cy + Math.sin(angle) * radius * .55], end], color, 1.8);
          ellipse(...end, 2, 2, '#fff2c9');
        }
        ctx.restore();
      }
    } else {
      // Coordinate noise gives a repeatable pattern; reduced motion never drifts.
      for (let i = 0; i < 42; i++) {
        const drift = reduced ? 0 : elapsed;
        const px = (grain(i, 2) * width + Math.sin(drift * .6 + i) * 12 + width) % width;
        const py = reduced ? height * (.45 + grain(i, 3) * .5) : (grain(i, 3) * height + drift * (12 + i % 5)) % height;
        if (id === 'winter') {
          ellipse(px, py, reduced ? 4 : 2 + i % 2, reduced ? 1.5 : 2 + i % 2, '#f6fff0d9');
        } else {
          polygon([[px - 5, py], [px, py - 4], [px + 5, py], [px, py + 7]], ['#d99b59cc', '#ebc872dd', '#b98050cc'][i % 3]);
          line([[px, py - 2], [px, py + 5]], '#a78255', .7);
        }
      }
    }
    label(ribbon ? `コンテスト・${ribbon.name} ♪` : `${FESTIVALS[id].name} ♪`, width / 2, height - 32, '#6e6577', '#fff3e7', 12);
  }

  function drawTown(state, view) {
    if (chestState !== state) {
      chestState = state;
      chestLook = CHESTS[chestProgress(state).style];
    }
    resize();
    season = calendar(state).seasonId;
    const time = view.reduced ? 0 : view.time;
    const celebrating = view.festivalElapsed !== null && view.festivalElapsed !== undefined;
    const festivalKind = view.festivalKind || 'spring';
    const night = (celebrating && ['summer', 'meteor'].includes(festivalKind)) || (view.night ?? Math.floor((view.reduced ? 0 : view.time) / 180) % 2 === 1);
    // Cache the landscape; actors, fountain jets and lamps still animate every frame.
    const nextSceneryKey = JSON.stringify([width, height, canvas.width, canvas.height, camera, night, season, view.showGrid, state.land, view.landSelection, Math.floor(time * 2)]);
    if (sceneryKey === nextSceneryKey) {
      ctx.drawImage(scenery, 0, 0, width, height);
    } else {
      // The sky does not move with the camera, so it has its own cache.
      const nextSkyKey = JSON.stringify([width, height, canvas.width, canvas.height, night, Math.floor(time * 2)]);
      if (skyKey !== nextSkyKey) {
        paintSky(ctx, width, height, night, time);
        skyLayer.width = canvas.width;
        skyLayer.height = canvas.height;
        skyLayer.getContext('2d').drawImage(canvas, 0, 0);
        skyKey = nextSkyKey;
      } else {
        ctx.drawImage(skyLayer, 0, 0, width, height);
      }
      islandEdge(night);
      // One base layer under the tiles hides hairline seams without stroking every tile.
      polygon([project(0, 0), project(WORLD_W, 0), project(WORLD_W, WORLD_H), project(0, WORLD_H)], '#89c75c');
      polygon([project(0, 26), project(WORLD_W, 26), project(WORLD_W, 28), project(0, 28)], '#4fb6da');
      const edges = [];
      groundBatch = new Map();
      for (let y = 0; y < WORLD_H; y++) {
        for (let x = 0; x < WORLD_W; x++) {
          const [tx, ty] = project(x + .5, y + .5);
          if (tx < -70 || tx > width + 70 || ty < -40 || ty > height + 40) continue;
          const road = townRoad(x, y);
          const water = y >= 26 && y < 28;
          const reserve = inLand(x - 8, y - 10);
          const local = key(x - 8, y - 10);
          const owned = reserve && state.land.includes(local);
          const variant = Math.floor(grain(x, y) * 4);
          const color = water ? ['#4cb3d8', '#53b9dc'][variant % 2] : road ? '#bcad8d' : groundColor(x, y, owned, reserve, variant);
          tile(x, y, color);
          groundDetail(x, y, road, water, time);
          if (season === 'winter' && !water) tile(x, y, road ? '#eff6e63d' : '#eef6f080');
          if (road || water) edges.push([x, y, road, water]);
          if (reserve) {
            if (view.showGrid) tile(x, y, '#d8e3ad0a', '#f4f4c666');
            if (view.landSelection?.includes(local)) tile(x, y, '#f5dea28f', '#fff4b9');
          }
        }
      }
      flushGround();
      for (const [x, y, road, water] of edges) groundEdges(x, y, road, water);
      // A permanent public bridge leaves both banks in the original coordinate space.
      for (let y = 25; y < 28; y++) {
        for (let x = 13; x < 15; x++) tile(x, y, '#c99a63', '#8a5b3a', 3);
        for (let step = 0; step < 5; step++) {
          line([project(13, y + step / 5, 3), project(15, y + step / 5, 3)], '#9a6a40', 1.2 * camera.zoom);
        }
      }
      for (const x of [13, 15]) {
        for (let y = 25; y <= 28; y++) line([project(x, y, 0), project(x, y, 18)], '#7c5236', 3.4 * camera.zoom);
        line([project(x, 25, 15), project(x, 28, 15)], '#c99a63', 3.4 * camera.zoom);
        line([project(x, 25, 17), project(x, 28, 17)], '#f0cf98', 1.2 * camera.zoom);
      }
      scenery.width = canvas.width;
      scenery.height = canvas.height;
      scenery.getContext('2d').drawImage(canvas, 0, 0);
      sceneryKey = nextSceneryKey;
    }
    const objects = [];
    for (let i = 0; i < 12; i++) {
      const x = 7.4 + i;
      objects.push({ depth: x + 38.5, draw: () => flowers(x, 38.5, ['#d1b5e5', '#fff1bf', '#e9bace'][i % 3], 5) });
    }
    for (const [x, y] of [[5, 31], [22, 34], [6, 38], [23, 38]]) {
      objects.push({ depth: x + y, draw: () => tree(x, y, .9, x > 20 ? 'pine' : 'round') });
    }
    for (const [x, y] of [[7, 7], [19.7, 7], [7, 20.5], [21.7, 14], [10, 22]]) {
      objects.push({ depth: x + y, draw: () => lamp(x, y, night) });
    }
    for (let i = 0; i < 20; i++) {
      const x = i < 10 ? 7.3 + i * 1.25 : 7.3 + (i - 10) * 1.25;
      const y = i < 10 ? 9.5 : 20.5;
      objects.push({ depth: x + y, draw: () => flowers(x, y, ['#e7a8bc', '#ae9cdb', '#fff0bb'][i % 3], 6) });
    }
    for (let i = 0; i < 40; i++) {
      const x = (i * 7 + 1) % 28;
      const y = (i * 11 + 1) % 26;
      if (x > 5 && x < 25 && y > 1 && y < 24) continue;
      objects.push({ depth: x + y, draw: () => tree(x + .5, y + .5, 1 + i % 3 * .13, i % 4 === 1 ? 'pine' : 'round') });
    }
    const [fx, fy] = project(13.5, 7.5);
    const s = camera.zoom;
    objects.push({ depth: 21, draw: () => {
      paintFountain(ctx, fx, fy, s, time, view.reduced);
      if (!view.showGrid && Math.hypot(view.player.x - 13.5, view.player.y - 7.5) < 4) label('星の広場', fx, fy + 29 * s);
    } });
    for (const place of PLACES) objects.push({ depth: place.x + place.y + 2, draw: () => {
      const [sx, sy] = project(place.x + 1, place.y + 1);
      if (place.type === 'gate') {
        paintGate(ctx, sx, sy, s, time, view.reduced);
      } else if (place.type === 'cave') {
        stamp('cave', sx, sy, [-72 * s, -84 * s, 72 * s, 24 * s], (painter) => paintCave(painter, 0, 0, s));
      } else if (place.type === 'sign') {
        const board = place.id === 'southLand' ? '#e4d4f2' : '#f3dca6';
        ellipse(sx + 3 * s, sy + 2 * s, 14 * s, 4 * s, '#2f402f33');
        line([[sx, sy + 1 * s], [sx, sy - 30 * s]], '#3f3442', 6.4 * s);
        line([[sx, sy + 1 * s], [sx, sy - 30 * s]], '#9a6a40', 4.4 * s);
        ctx.fillStyle = board;
        ctx.strokeStyle = '#3f3442';
        ctx.lineWidth = 1.2 * s;
        ctx.beginPath();
        ctx.roundRect(sx - 17 * s, sy - 42 * s, 34 * s, 20 * s, 3 * s);
        ctx.fill();
        ctx.stroke();
        line([[sx - 14 * s, sy - 39 * s], [sx + 14 * s, sy - 39 * s]], '#ffffff88', 1.2 * s);
        if (place.id === 'southLand') {
          polygon(Array.from({ length: 10 }, (_, i) => {
            const angle = -Math.PI / 2 + i * Math.PI / 5;
            const radius = (i % 2 ? 3 : 7) * s;
            return [sx + Math.cos(angle) * radius, sy - 32 * s + Math.sin(angle) * radius];
          }), '#f2c14e', '#3f3442');
        } else {
          line([[sx - 5 * s, sy - 25 * s], [sx - 5 * s, sy - 39 * s]], '#6b4a2a', 1.4 * s);
          polygon([[sx - 5 * s, sy - 39 * s], [sx + 8 * s, sy - 35.5 * s], [sx - 5 * s, sy - 32 * s]], '#e9473f', '#3f3442');
        }
      } else {
        const look = SHOP_LOOKS[place.id] || {};
        house(place.x, place.y, 2, 1.6, { color: place.color, kind: 'shop', night, ...look });
        flowers(place.x - .2, place.y + 1.5, '#f08fb0', 5);
        // A hanging sign and goods out front say what each shop sells without reading.
        const [signX, signY] = project(place.x + 2, place.y + .32, 36);
        const signScale = s * 1.2;
        stamp(`sign:${place.id}`, signX + 10 * s, signY, [-14 * signScale, -8 * signScale, 16 * signScale, 22 * signScale], (painter) => paintShopSign(painter, 0, 0, signScale, place.id, place.color));
        const front = project(place.x + .45, place.y + 2);
        const side = project(place.x + 1.55, place.y + 2.1);
        const offset = [side[0] - front[0], side[1] - front[1]];
        const wareScale = s * 1.35;
        stamp(`wares:${place.id}`, front[0], front[1], [-40 * wareScale, -48 * wareScale, offset[0] + 40 * wareScale, offset[1] + 16 * wareScale], (painter) => paintWares(painter, place.id, [0, 0], offset, wareScale));
      }
    } });
    const residents = townResidents(state);
    for (let i = 0; i < residents.length; i++) {
      const resident = residents[i];
      const land = residentLand(i, state.jobs + state.adventures);
      for (const [x, y] of land) tile(x, y, '#c4cf9d55', '#e4eac0aa');
      objects.push({ depth: resident.home[0] + resident.home[1] + 2, draw: () => {
        house(...resident.home, 2, 1.5, { color: resident.color, night });
        if (land.length > 3) decor({ recipe: resident.decor, color: resident.color, night }, resident.home[0] + 2, resident.home[1]);
        if (land.length > 4) tree(resident.home[0] + 2.3, resident.home[1] + 1.2, .6);
        if (land.length > 5) flowers(resident.home[0] + .4, resident.home[1] + 1.5, resident.color, 5);
      } });
    }
    for (const building of state.buildings) {
      const w = building.rotation % 2 ? building.h : building.w;
      const h = building.rotation % 2 ? building.w : building.h;
      const [bx, by] = project(building.x + 8, building.y + 10);
      // Include tower tops and shadows; distant districts need no building pixels.
      const top = building.recipe === 'custom' ? floorsOf(building).length * (38 + (w > 2 ? 8 : 0)) + 65 : 140;
      if (bx + w * camera.hw * s + 60 < 0 || bx - h * camera.hw * s - 60 > width || by + (w + h) * camera.hh * s + 60 < 0 || by - top * s - 60 > height) continue;
      objects.push({ depth: building.x + building.y + 18 + w + h, draw: () => {
        const x = building.x + 8;
        const y = building.y + 10;
        if ((LARGE_FACILITIES.includes(building.recipe) || ['home', 'shop', 'public', 'leisure', 'special'].includes(building.kind)) && !['star', 'petLand', 'rainbowGate'].includes(building.recipe)) house(x, y, w, h, { ...building, night });
        else decor({ ...building, night }, x, y);
        facilityMotion(building, x, y, w, h, time, view.reduced);
      } });
    }
    if (state.land.length) {
      const [cx, cy] = state.land[0].split(',').map(Number);
      objects.push({ depth: cx + cy + 19, draw: () => chest(cx + 8.5, cy + 10.5, false, chestLook) });
    }
    const gatheringTime = celebrating && view.reduced ? 7 : view.festivalElapsed ?? null;
    residentScene(state, time, gatheringTime, view.residentCount ?? residents.length, festivalKind).forEach((resident, index) => objects.push({ depth: resident.x + resident.y + .5, draw: () => {
      character(resident.x, resident.y, resident.color, false, time + index * .7, 'dog', { id: `resident${index}` });
      character(resident.companion.x, resident.companion.y, resident.pet, true, time + 1, 'dog', { id: `companion${index}` });
      if (resident.visiting && !(celebrating && festivalKind === 'pets')) {
        const [rx, ry] = project(resident.x, resident.y, 1.2);
        label(celebrating && festivalKind !== 'spring' ? '♪' : resident.use || '♪', rx, ry - 35 * s, '#597c60', '#fff9e8e0', 10);
      }
    } }));
    objects.push({ depth: view.player.x + view.player.y + .4, draw: () => {
      const [px, py] = project(view.player.x, view.player.y);
      ellipse(px, py + 3, 14 * s, 5 * s, '#f5e6a29c');
      character(view.player.x, view.player.y, '#548eae', false, time, 'dog', { id: 'player', look: HERO_LOOK });
    } });
    for (const pet of petScene(state, time, view.player, view.moving, celebrating && festivalKind === 'pets' ? gatheringTime : null)) {
      const species = PETS.find((p) => p.id === pet.species);
      objects.push({ depth: pet.x + pet.y + .3, draw: () => {
        const reacting = view.petMoment?.id === pet.id && view.petMoment.until > time;
        const bounce = reacting && !view.reduced ? Math.abs(Math.sin(time * 6)) * .15 : 0;
        character(pet.x, pet.y - bounce, species.color, true, time, species.id, { id: `pet${pet.id}` });
        if (reacting || pet.visiting) {
          const [px, py] = project(pet.x, pet.y, .9);
          label(pet.celebrating ? '♪' : reacting ? (view.petMoment.care === 'toy' ? '● ♪' : '♥') : 'ボールあそび ♪', px, py - 35 * s, '#b66c8e', '#fff9eb', 10);
        }
      } });
    }
    objects.sort((a, b) => a.depth - b.depth).forEach((object) => object.draw());
    if (celebrating && festivalKind === 'spring') {
      for (const b of state.buildings.filter((building) => building.recipe === 'flower')) {
        const [fx, fy] = project(b.x + 8.5, b.y + 10.5);
        for (let i = 0; i < 8; i++) {
          const angle = i / 8 * TAU + (view.reduced ? 0 : time * .35);
          ellipse(fx + Math.cos(angle) * 27 * s, fy + Math.sin(angle) * 12 * s - 15 * s, 3 * s, 2 * s, ['#f2c5d9', '#f3d67d', '#c1c5ed'][i % 3]);
        }
      }
      label('花祭り ♪ 花畑にあつまろう！', width / 2, height * .23, '#87647c', '#fff3e7', 12);
    }
    if (view.preview) {
      const b = view.preview;
      for (const cell of buildingCells(b)) {
        const [x, y] = cell.split(',').map(Number);
        tile(x + 8, y + 10, view.validPreview ? '#f7e6b580' : '#d2838390', '#fff8d8', 2);
      }
      ctx.save();
      ctx.globalAlpha = .6;
      if ((LARGE_FACILITIES.includes(b.recipe) || ['home', 'shop', 'public', 'leisure', 'special'].includes(b.kind)) && !['star', 'petLand', 'rainbowGate'].includes(b.recipe)) {
        house(b.x + 8, b.y + 10, b.rotation % 2 ? b.h : b.w, b.rotation % 2 ? b.w : b.h, b);
        facilityMotion(b, b.x + 8, b.y + 10, b.rotation % 2 ? b.h : b.w, b.rotation % 2 ? b.w : b.h, 0, true);
      } else decor({ ...b, night }, b.x + 8, b.y + 10);
      ctx.restore();
      const w = b.rotation % 2 ? b.h : b.w;
      const h = b.rotation % 2 ? b.w : b.h;
      const directions = [[w / 2, h + .3], [w + .3, h / 2], [w / 2, -.3], [-.3, h / 2]];
      const [dx, dy] = directions[b.rotation];
      const tip = project(b.x + 8 + dx, b.y + 10 + dy, 3);
      label(['↙', '↘', '↗', '↖'][b.rotation], tip[0], tip[1], '#59492d', '#fff0bb', 16);
    }
    if (night) {
      ctx.fillStyle = '#233d6755';
      ctx.fillRect(0, 0, width, height);
      for (let i = 0; i < 28; i++) ellipse((i * 137) % width, (i * 47) % (height * .4), 1, 1, '#fff3b8');
    }
    if (celebrating && festivalKind !== 'spring') drawFestival(festivalKind, view.reduced ? 0 : view.festivalElapsed, view.reduced);
    // Facility signs are an overlay, so nearer roofs cannot hide their prices or names.
    for (const place of PLACES) {
      if (view.showGrid) continue;
      const nearby = facilityLabel(place, view.player, camera.zoom, view.focusedPlace);
      const [sx, sy] = project(place.x + 1, place.y + 1);
      if (place.type === 'sign' && ((place.id === 'land' && !state.land.length) || nearby)) label(place.id === 'southLand' && state.earned < 10000000 ? 'ゴールド・累計1000万円でひらく' : '土地 1㎡ 2万円', sx, sy - 52 * s);
      if (nearby) label(place.name, sx, sy + 20 * s, '#3b5a52', '#fff9e8ee', Math.max(9, Math.min(11, 10 * s)));
    }
    // A compact map keeps the reserved town and world destinations easy to locate.
    // Phones skip it: the stick, action and camera buttons already share the small map view.
    if (height < 350 || width < 500) return;
    const mapX = width - 95;
    const mapY = height - (view.hasControls ? 215 : 107);
    // Paper frame with the same gold trim as the page's panels.
    ctx.save();
    ctx.shadowColor = '#3a2c1433';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#fffaf0f0';
    ctx.beginPath();
    ctx.roundRect(mapX, mapY, 81, 78, 14);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#dcc08a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(mapX + 8, mapY + 8, 65, 58, 8);
    ctx.clip();
    ctx.fillStyle = '#9fcf7f';
    ctx.fillRect(mapX + 8, mapY + 8, 65, 58);
    ctx.fillStyle = '#d8d6ac';
    ctx.fillRect(mapX + 9, mapY + 22, 63, 3);
    ctx.fillStyle = '#628d79';
    ctx.fillRect(mapX + 27, mapY + 23, 27, 14);
    ctx.fillStyle = '#8dbac0';
    ctx.fillRect(mapX + 9, mapY + 45.4, 63, 2.8);
    ctx.fillStyle = '#d7b995';
    ctx.fillRect(mapX + 37.6, mapY + 44, 4.4, 5.6);
    ctx.fillStyle = state.earned >= 10000000 ? '#8f9f80' : '#b2adbb';
    ctx.fillRect(mapX + 27, mapY + 48.2, 27, 14);
    ctx.restore();
    for (const place of PLACES) ellipse(mapX + 9 + place.x * 2.2, mapY + 9 + place.y * 1.4, 1.8, 1.8, '#9a7b4f');
    ellipse(mapX + 9 + view.player.x * 2.2, mapY + 9 + view.player.y * 1.4, 4, 4, '#ffffff');
    ellipse(mapX + 9 + view.player.x * 2.2, mapY + 9 + view.player.y * 1.4, 2.8, 2.8, '#d9534f');
  }

  function drawRuinMechanisms(game, scale) {
    const room = game.rooms[game.room];
    ctx.textAlign = 'center';
    ctx.font = `bold ${Math.max(.42, 11 / scale)}px sans-serif`;
    if (game.room === 3) {
      ellipse(9, 5, 1.9, 1.4, '#86aeb8');
      ellipse(9, 5, 1.6, 1.1, '#b7e8e0');
      ellipse(9, 5, 1.15, .7, '#d5f9eb');
      ctx.fillStyle = '#315d76';
      ctx.fillText('ひみつの いずみ', 9, 2.9);
      ctx.fillText('いちどだけ 体力まんたん', 9, 7.2);
    }
    if (room.door) {
      const door = room.door;
      const color = RUIN_COLORS[door.color];
      // A full stone partition makes the collision barrier readable; the door opens its center.
      ctx.fillStyle = '#668a9c';
      ctx.fillRect(door.x - .5, 1, 1, 3.5);
      ctx.fillRect(door.x - .5, 7.5, 1, 3.5);
      for (let y = 1; y < 11; y++) line([[7.5, y], [8.5, y]], '#a4c4cc', .05);
      if (!door.open) {
        ctx.fillStyle = '#3e617c';
        ctx.fillRect(7.5, 4.5, 1, 3);
        ctx.strokeStyle = color.color;
        ctx.lineWidth = .12;
        ctx.strokeRect(7.5, 4.5, 1, 3);
        ctx.fillStyle = color.color;
        ctx.fillText(color.symbol, 8, 5.8);
        ellipse(8, 6.25, .12, .12, color.color);
        line([[8, 6.25], [8, 6.65]], color.color, .12);
      }
      ctx.fillStyle = '#244a65';
      ctx.fillText(door.open ? 'ひらいた！' : color.name, 8, 4);
    }
    if (room.key && !room.key.taken) {
      const key = room.key;
      const color = RUIN_COLORS[key.color];
      ellipse(key.x, key.y, .55, .35, '#effaffaa');
      ctx.strokeStyle = '#b17f35';
      ctx.lineWidth = .12;
      ctx.beginPath();
      ctx.arc(key.x - .18, key.y - .15, .21, 0, TAU);
      ctx.stroke();
      line([[key.x, key.y], [key.x + .45, key.y + .3], [key.x + .48, key.y + .1]], '#b17f35', .12);
      ctx.fillStyle = '#244a65';
      ctx.fillText(`${color.symbol} かぎ`, key.x, key.y + .9);
      if (game.keyHint) {
        ctx.strokeStyle = '#fff5a1';
        ctx.lineWidth = .1;
        ctx.beginPath();
        ctx.arc(key.x, key.y, .85, 0, TAU);
        ctx.stroke();
        ctx.fillText('相棒のヒント', key.x + 1.8, key.y - .4);
      }
    }
    const light = lightFloorState(game);
    if (light) {
      const floor = room.lightFloor;
      ctx.fillStyle = '#6d96b2';
      ctx.fillRect(floor.x, 1, floor.w, 10);
      for (let y = 1; y < 11; y++) {
        if (light.solid) {
          ctx.fillStyle = '#e0f7e7';
          ctx.fillRect(floor.x + .08, y + .08, floor.w - .16, .84);
          line([[floor.x + .4, y + .5], [floor.x + 1, y + .5], [floor.x + .8, y + .3]], '#518b87', .07);
        } else {
          ellipse(floor.x + .5, y + .5, .08, .08, '#d1e7f4');
          ellipse(floor.x + 1.5, y + .5, .08, .08, '#d1e7f4');
        }
      }
      ctx.fillStyle = '#244a65';
      ctx.fillText(light.solid ? '▰ わたれる' : '⋯ まってね', 8, .65);
      // A shrinking bar communicates timing without flashing, including reduced motion mode.
      ctx.fillStyle = '#315d76';
      ctx.fillRect(6.7, 11.35, 2.6, .14);
      ctx.fillStyle = '#edf9e8';
      ctx.fillRect(6.7, 11.35, 2.6 * light.remaining / (light.solid ? floor.solid : floor.period - floor.solid), .14);
    }
  }

  function drawRuinCreature(enemy, bob) {
    const boss = enemy.species === 'guardian';
    const wind = enemy.species === 'windling';
    ctx.save();
    ctx.translate(enemy.x, enemy.y + bob);
    const size = boss ? 1.6 : 1;
    ctx.scale(size, size);
    if (wind) {
      ellipse(0, -.2, .52, .42, '#e4f8ef');
      polygon([[-.45, -.15], [-.85, -.65], [-.2, -.5], [.3, -.8], [.4, -.4]], '#c7efe8');
      line([[-.7, .15], [-.35, .35], [.3, .3], [.65, .05]], '#70a5b1', .07);
    } else {
      ctx.fillStyle = enemy.phase === 'warn' ? '#ecd9a6' : '#a2b9c4';
      ctx.beginPath();
      ctx.roundRect(-.47, -.62, .94, .85, .23);
      ctx.fill();
      ellipse(-.53, -.04, .18, .24, '#8ea4b3');
      ellipse(.53, -.04, .18, .24, '#8ea4b3');
      ellipse(-.25, .28, .23, .13, '#829aa8');
      ellipse(.25, .28, .23, .13, '#829aa8');
      polygon([[-.15, -.6], [0, -.88], [.16, -.6]], '#e3f6bf');
      line([[-.2, -.02], [0, -.15], [.2, -.02]], '#d3f3f0', .06);
    }
    ellipse(-.16, -.32, .05, .08, '#31566c');
    ellipse(.16, -.32, .05, .08, '#31566c');
    ellipse(-.29, -.15, .08, .04, '#edbbc5');
    ellipse(.29, -.15, .08, .04, '#edbbc5');
    line([[-.07, -.16], [0, -.11], [.07, -.16]], '#446f7b', .035);
    ctx.fillStyle = '#3d617c';
    ctx.fillRect(-.5, -1.05, 1, .08);
    ctx.fillStyle = '#f5d889';
    ctx.fillRect(-.5, -1.05, Math.min(1, enemy.hp / enemy.maxHp), .08);
    if (boss) {
      ctx.font = 'bold .32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#254b68';
      ctx.fillText('いせきの ばんにん', 0, -1.25);
      const guarding = ['warn', 'dash'].includes(enemy.phase);
      if (guarding) {
        ctx.strokeStyle = '#fff0b6';
        ctx.lineWidth = .07;
        ctx.beginPath();
        ctx.arc(0, -.15, .85, 0, TAU);
        ctx.stroke();
      }
      ctx.fillText(guarding ? 'まもり中' : 'いま！', 0, .85);
    }
    ctx.restore();
  }

  function drawDungeon(game, reduced = false, companion = 'dog') {
    resize();
    const room = game.rooms[game.room];
    const forest = game.kind === 'forest';
    const ruins = game.kind === 'ruins';
    const top = height < 350 ? 50 : 74;
    const bottom = height < 350 ? 85 : 110;
    const available = Math.max(100, height - top - bottom);
    const scale = Math.min((width - 18) / 17, available / 12);
    const ox = (width - 16 * scale) / 2;
    const oy = top + (available - 12 * scale) / 2;
    dungeonLayout = { ox, oy, scale };
    const cavern = ctx.createLinearGradient(0, 0, width, height);
    cavern.addColorStop(0, ruins ? '#9dc9de' : forest ? '#244b47' : '#162f48');
    cavern.addColorStop(.5, ruins ? '#d7e9ec' : forest ? '#61906b' : '#32565c');
    cavern.addColorStop(1, ruins ? '#95b4cd' : forest ? '#305c55' : '#243953');
    ctx.fillStyle = cavern;
    ctx.fillRect(0, 0, width, height);
    if (ruins) {
      for (let i = 0; i < 10; i++) {
        const x = (i * 197 + 30) % width;
        const y = 70 + i * 53 % Math.max(100, height - 120);
        ellipse(x, y, 68, 18, '#f4faff99');
        ellipse(x - 25, y - 10, 30, 18, '#f4faff99');
      }
    }
    for (let y = 0; y < 12; y++) {
      for (let x = 0; x < 16; x++) {
        const wall = x === 0 || y === 0 || x === 15 || y === 11;
        const noise = (x * 17 + y * 31 + game.floor * 7) % 5;
        ctx.fillStyle = ruins ? (wall ? '#719caf' : ['#b3cdd1', '#bad4d5', '#c2d9d8', '#b6d0d1', '#adc9cf'][noise]) : forest ? (wall ? '#3a6656' : ['#779868', '#7b9f6e', '#729263', '#86a476', '#7e996b'][noise]) : wall ? '#5c7774' : ['#456668', '#476b6e', '#4c706e', '#496b69', '#426368'][noise];
        ctx.fillRect(ox + x * scale, oy + y * scale, scale - 1, scale - 1);
        if (!wall) {
          // A soft bevel makes each floor stone read as a raised slab.
          ctx.fillStyle = '#ffffff12';
          ctx.fillRect(ox + x * scale, oy + y * scale, scale - 1, 3);
          ctx.fillStyle = '#0000001c';
          ctx.fillRect(ox + x * scale, oy + (y + 1) * scale - 4, scale - 1, 3);
        }
        if (wall) {
          ctx.fillStyle = '#88a29a';
          ctx.fillRect(ox + x * scale + 2, oy + y * scale + 2, scale - 4, 5);
          ctx.fillStyle = '#344f52';
          ctx.fillRect(ox + x * scale, oy + (y + 1) * scale - 7, scale - 1, 6);
          // Tiny starlight specks in the cave walls.
          if (!forest && !ruins && noise > 2) ellipse(ox + (x + .3 + noise * .1) * scale, oy + (y + .45) * scale, 1.4, 1.4, '#fff6c2cc');
        } else if (noise < 2) {
          const sx = ox + (x + .15) * scale;
          const sy = oy + (y + .8) * scale;
          line([[sx, sy], [sx + scale * .3, sy - scale * .07], [sx + scale * .4, sy - scale * .25]], '#a3b49a19', 1);
          ellipse(sx + scale * .5, sy - scale * .3, 2, 1, '#91ac8c33');
        }
      }
    }
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    if (ruins) drawRuinMechanisms(game, scale);
    for (const patch of room.mud) {
      ellipse(patch.x, patch.y, patch.r, patch.r * .7, '#746b4c');
      ellipse(patch.x - .2, patch.y - .15, patch.r * .7, patch.r * .35, '#9a9167');
      line([[patch.x - .6, patch.y], [patch.x + .5, patch.y + .1]], '#c3bd8a', .06);
    }
    if (forest) {
      for (let i = 0; i < 14; i++) {
        const x = 1 + i;
        ellipse(x, .55, .8, .6, i % 2 ? '#3e7858' : '#559467');
        ellipse(x, 11.3, .8, .5, i % 2 ? '#386d54' : '#50815d');
        ellipse(x - .2, .35, .35, .2, '#a2be7855');
      }
    }
    if (room.switch) {
      const plate = room.switch;
      ctx.fillStyle = ruins ? RUIN_COLORS[plate.color].color : plate.on ? '#b6e2a2' : '#d9b779';
      ctx.fillRect(plate.x - .5, plate.y - .3, 1, .6);
      ellipse(plate.x, plate.y - .1, .26, .18, plate.on ? '#5b9b73' : '#8c7fa8');
      line([[plate.x, plate.y - .1], [plate.x + (plate.on ? .2 : -.2), plate.y - .6]], '#fff1b6', .1);
      if (ruins) {
        ctx.fillStyle = '#244a65';
        ctx.font = 'bold .42px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(RUIN_COLORS[plate.color].symbol + (plate.on ? ' ✓' : ''), plate.x, plate.y + .7);
      } else if (!plate.on) {
        line([[plate.x, plate.y - .8], [plate.x, 2.7]], '#ead38f66', .04);
      }
    }
    // Light falls from openings above the ruins without masking combat warnings.
    for (const x of [3, 12]) {
      const beam = ctx.createLinearGradient(x, 0, x + 2, 10);
      beam.addColorStop(0, '#c5edda1f');
      beam.addColorStop(1, '#c5edda00');
      polygon([[x, .8], [x + .8, .8], [x + 4, 10.7], [x + 1, 10.7]], beam);
    }
    // Moss, carved rings, and luminous stone clusters give the ruins a quiet, living character.
    for (let i = 0; i < 24; i++) {
      const x = 1.2 + (i * 37 % 134) / 10;
      const y = i % 2 ? 1.3 + i % 3 * .3 : 10.5 - i % 4 * .16;
      ellipse(x, y, .4, .16, '#71977444');
      for (let j = 0; j < 3; j++) ellipse(x + j * .12 - .1, y - j % 2 * .1, .06, .08, '#9ab38a88');
    }
    ctx.strokeStyle = '#b9c5a91c';
    ctx.lineWidth = .025;
    ctx.beginPath();
    ctx.arc(8, 6, 2.8, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, 6, 2.5, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const angle = i * TAU / 8;
      const x = 8 + Math.cos(angle) * 2.65;
      const y = 6 + Math.sin(angle) * 2.65;
      polygon([[x, y - .1], [x + .1, y], [x, y + .1], [x - .1, y]], '#c6d1ad33');
    }
    for (let i = 0; i < 8; i++) {
      const x = i < 4 ? .65 : 15.25;
      const y = 2 + i % 4 * 2.4;
      const glow = ctx.createRadialGradient(x, y, .05, x, y, 1.6);
      glow.addColorStop(0, i % 2 ? '#c9afff69' : '#7ff1e778');
      glow.addColorStop(1, '#8fcdd400');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 1.6, y - 1.6, 3.2, 3.2);
      polygon([[x - .23, y + .15], [x - .18, y - .4], [x + .02, y - .7], [x + .24, y - .2], [x + .2, y + .12]], '#a4e4e9', '#e5ffe6');
      polygon([[x + .02, y - .7], [x + .24, y - .2], [x + .2, y + .12], [x + .03, y - .04]], '#7894b6');
      polygon([[x - .43, y + .2], [x - .49, y - .1], [x - .35, y - .3], [x - .22, y + .1]], '#b7acd0');
    }
    for (const pillar of room.pillars) {
      ellipse(pillar.x + .25, pillar.y + .45, .8, .25, '#142f4144');
      ctx.fillStyle = '#76958d';
      ctx.fillRect(pillar.x - .5, pillar.y - .7, 1, 1.1);
      ctx.fillStyle = '#a6b6a0';
      ctx.fillRect(pillar.x - .5, pillar.y - .7, 1, .2);
      ctx.fillStyle = '#4e706a';
      ctx.fillRect(pillar.x + .18, pillar.y - .5, .32, .9);
      ctx.strokeStyle = '#c3d4b788';
      ctx.lineWidth = .035;
      ctx.strokeRect(pillar.x - .23, pillar.y - .38, .3, .3);
      line([[pillar.x - .5, pillar.y + .05], [pillar.x + .5, pillar.y + .05]], '#3d625c', .04);
      line([[pillar.x, pillar.y - .45], [pillar.x, pillar.y + .05]], '#3d625c', .025);
    }
    for (const x of [3.3, 12.2]) {
      line([[x - .6, 1.15], [x + .6, 1.15]], '#c8b788', .07);
      polygon([[x - .45, 1.2], [x + .45, 1.2], [x + .45, 2.2], [x, 2.55], [x - .45, 2.2]], '#8175a7');
      polygon([[x, 1.4], [x + .2, 1.8], [x, 2.2], [x - .2, 1.8]], '#e1d5a2');
    }
    if (game.room < 3) {
      const clear = room.enemies.every((e) => e.hp <= 0);
      ctx.fillStyle = clear ? '#c1cdae' : '#718580';
      ctx.fillRect(14.5, 5.1, 1, 1.8);
      ctx.strokeStyle = clear ? '#e0d19a' : '#93a99a';
      ctx.lineWidth = .13;
      ctx.beginPath();
      ctx.roundRect(14.5, 5, 1, 1.9, [.5, .5, 0, 0]);
      ctx.stroke();
      if (clear) {
        for (let i = 0; i < 4; i++) line([[14.7, 5.6 + i * .28], [15.2, 5.6 + i * .28]], '#f0e4b0', .05);
      }
    }
    if (game.room === 1 && game.rooms[3].exists !== false) {
      const wallX = ruins ? 6.5 : 8;
      ctx.strokeStyle = '#dfd7b4';
      ctx.lineWidth = .08;
      ctx.beginPath();
      ctx.moveTo(wallX - .3, .5);
      ctx.lineTo(wallX + .1, 1);
      ctx.lineTo(wallX - .2, 1.4);
      ctx.lineTo(wallX + .3, 1.8);
      ctx.stroke();
      ellipse(wallX - .7, 1.2, .3, .12, '#93ac8f');
    }
    if (game.room === 3) {
      ctx.fillStyle = '#9ab7a6';
      ctx.fillRect(7, 10, 2, 1.5);
    }
    for (const chest of room.chests) {
      ctx.fillStyle = chest.open ? '#8c8f6f' : '#dfbd74';
      if (!chest.open) {
        const glow = ctx.createRadialGradient(chest.x, chest.y, .05, chest.x, chest.y, 1.1);
        glow.addColorStop(0, '#f1d79644');
        glow.addColorStop(1, '#f1d79600');
        ctx.fillStyle = glow;
        ctx.fillRect(chest.x - 1.1, chest.y - 1.1, 2.2, 2.2);
      }
      if (chest.open) {
        ctx.fillStyle = '#8c8f6f';
        ctx.fillRect(chest.x - .35, chest.y - .25, .7, .5);
        ctx.fillStyle = '#62786e';
        ctx.beginPath();
        ctx.roundRect(chest.x - .36, chest.y - .38, .72, .22, [.13, .13, 0, 0]);
        ctx.fill();
      } else {
        paintChest(ctx, chest.x - .05, chest.y + .25, .021, '#b9733f');
      }
      if (chest.locked) {
        ctx.strokeStyle = '#b6a6dd';
        ctx.lineWidth = .07;
        ctx.strokeRect(chest.x - .13, chest.y - .47, .26, .35);
      }
    }
    for (const enemy of room.enemies) {
      if (enemy.hp <= 0) continue;
      if (enemy.phase === 'warn') {
        ctx.strokeStyle = '#efd39899';
        ctx.lineWidth = .35;
        ctx.beginPath();
        ctx.moveTo(enemy.x, enemy.y);
        ctx.lineTo(enemy.x + enemy.dx * 3.5, enemy.y + enemy.dy * 3.5);
        ctx.stroke();
      }
      ellipse(enemy.x, enemy.y + .12, .52, .25, '#253d4944');
      const bob = reduced ? 0 : forest && enemy.phase === 'dash' ? -.3 * Math.abs(Math.sin(enemy.timer * 8)) : Math.sin(game.time * 5 + enemy.x) * .06;
      if (ruins) {
        drawRuinCreature(enemy, bob);
        continue;
      }
      const body = ctx.createRadialGradient(enemy.x - .2, enemy.y - .35, .05, enemy.x, enemy.y, .6);
      body.addColorStop(0, enemy.phase === 'warn' ? '#f6e7b7' : forest ? '#d3efad' : '#d2e6d3');
      body.addColorStop(1, enemy.phase === 'warn' ? '#b7a778' : forest ? '#67ae6d' : '#80b7ae');
      ellipse(enemy.x, enemy.y - .1 + bob, .5, .43, body);
      ctx.strokeStyle = '#24434c';
      ctx.lineWidth = .045;
      ctx.stroke();
      ellipse(enemy.x - .3, enemy.y + .18, .18, .12, '#b6d4ba');
      ellipse(enemy.x + .3, enemy.y + .18, .18, .12, '#b6d4ba');
      ellipse(enemy.x - .15, enemy.y - .32 + bob, .1, .06, '#f7f7deaa');
      ellipse(enemy.x - .17, enemy.y - .13 + bob, .05, .08, '#34535a');
      ellipse(enemy.x + .17, enemy.y - .13 + bob, .05, .08, '#34535a');
      ellipse(enemy.x - .29, enemy.y + .02 + bob, .07, .035, '#dfb4a6aa');
      ellipse(enemy.x + .29, enemy.y + .02 + bob, .07, .035, '#dfb4a6aa');
      line([[enemy.x - .06, enemy.y + .04 + bob], [enemy.x, enemy.y + .07 + bob], [enemy.x + .06, enemy.y + .04 + bob]], '#527969', .025);
      ctx.fillStyle = '#e5c886';
      ctx.fillRect(enemy.x - .35, enemy.y - .75, Math.max(0, enemy.hp) * .12, .06);
    }
    const player = game.player;
    const handX = player.x + .42;
    // The held item matches the chosen equipment: stick, star wand or sword.
    if (game.equipment === 'wand') {
      line([[handX, player.y + .04], [handX + .08, player.y - .65]], '#7a4fa8', .06);
      polygon(Array.from({ length: 10 }, (_, i) => {
        const angle = -Math.PI / 2 + i * Math.PI / 5;
        const radius = i % 2 ? .06 : .14;
        return [handX + .08 + Math.cos(angle) * radius, player.y - .72 + Math.sin(angle) * radius];
      }), '#ffd95a');
    } else if (game.equipment === 'sword') {
      line([[handX, player.y], [handX + .12, player.y - .7]], '#dfe6ef', .08);
      line([[handX - .1, player.y - .12], [handX + .12, player.y - .08]], '#c9a04a', .06);
    } else {
      line([[handX, player.y + .04], [handX + .1, player.y - .6]], '#9a6a40', .08);
    }
    ctx.save();
    // A soft blink shows the short safe time after being bumped.
    if (game.invulnerable > 0 && !reduced) ctx.globalAlpha = Math.sin(game.time * 30) > 0 ? .55 : 1;
    paintPerson(ctx, player.x, player.y + .25, .021, HERO_LOOK, { time: reduced ? 0 : game.time, walking: false, facing: player.facingX < 0 ? -1 : 1 });
    ctx.restore();
    if (game.swing > 0) {
      ctx.strokeStyle = '#f8e6b6';
      ctx.lineWidth = .14;
      ctx.beginPath();
      const angle = Math.atan2(player.facingY, player.facingX);
      ctx.arc(player.x, player.y, game.equipment === 'wand' ? 2.8 : 1.4, angle - 1.2, angle + 1.2);
      ctx.stroke();
    }
    if (game.help > 0) {
      const helper = PETS.find((pet) => pet.id === companion) || PETS[0];
      paintPet(ctx, player.x - .62, player.y + .42, .022, helper.id, helper.color, { time: reduced ? 0 : game.time, facing: 1 });
    }
    ctx.restore();
    const vignette = ctx.createRadialGradient(width / 2, height / 2, height * .15, width / 2, height / 2, width * .75);
    vignette.addColorStop(0, '#18384400');
    vignette.addColorStop(1, '#142d4266');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 4; i++) {
      const cx = ox + (2 + i * 3.5) * scale;
      const cy = oy + .4 * scale;
      polygon([[cx - 4, cy + 6], [cx, cy - 10], [cx + 6, cy + 4]], '#b8d4d6');
    }
  }

  function drawJob(game, state, reduced = false) {
    resize();
    if (game.id === 'rainbow') {
      drawRainbow(game, state, reduced);
      return;
    }
    if (game.id === 'ocean') {
      drawOcean(game, reduced);
      return;
    }
    if (['delivery', 'excavation', 'repair'].includes(game.id)) {
      drawPlanetJob(game, reduced);
      return;
    }
    const farm = game.id === 'farm';
    const flower = game.id === 'flowers';
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, farm ? '#3a415d' : '#7cc6ef');
    sky.addColorStop(.6, farm ? '#9a6f84' : '#cdeef0');
    sky.addColorStop(1, farm ? '#ce957d' : '#fbf1d6');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    if (farm) {
      ellipse(width * .72, height * .22, 65, 65, '#e1b390');
      ellipse(width * .7, height * .2, 62, 62, '#be826d');
      ellipse(width * .5, height * .12, 15, 15, '#d8dbb4');
      for (let i = 0; i < 50; i++) ellipse(i * 131 % width, i * 53 % (height * .5), i % 3 === 0 ? 1.5 : .8, 1, '#e9dfba');
    }
    const scale = Math.min(width / 760, height / 590);
    ctx.save();
    ctx.translate(width / 2, height * .59);
    ctx.scale(scale, scale);
    ellipse(0, 96, 384, 112, farm ? '#8f6a55' : '#5ea84a');
    ellipse(0, 90, 380, 110, farm ? '#b68e72' : '#86c559');
    polygon([[-330, -40], [-50, -180], [330, -40], [50, 140]], farm ? '#a88875' : '#eadfc4', farm ? '#c0bb99' : '#3f344255');
    for (let i = 0; i < 10; i++) line([[-320 + i * 30, -35 + i * 15], [-40 + i * 30, -175 + i * 15]], '#b9b08d66', 1);
    if (farm) {
      ctx.strokeStyle = '#cad7ceaa';
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(0, -20, 300 - i * 40, 190, 0, Math.PI, TAU);
        ctx.stroke();
      }
      line([[-300, -20], [300, -20]], '#cad7ceaa', 3);
      game.plots.forEach((plot, i) => {
        const x = -170 + i % 3 * 135 + Math.floor(i / 3) * 55;
        const y = -50 + Math.floor(i / 3) * 80 + i % 3 * 15;
        polygon([[x - 45, y], [x + 10, y - 20], [x + 65, y + 4], [x + 5, y + 27]], '#725e50', '#c6ab85');
        if (plot.phase !== 'empty') {
          const growth = plot.phase === 'ready' ? 40 : plot.phase === 'growing' ? 25 : 12;
          line([[x + 5, y], [x + 5, y - growth]], '#89a477', 5);
          ellipse(x - 4, y - growth + 6, 15, 7, '#a9bd80');
          ellipse(x + 16, y - growth, 14, 6, '#83a382');
          if (plot.phase === 'ready') ellipse(x + 6, y - growth - 10, 14, 13, i % 2 ? '#d7a68a' : '#ead485');
          if (plot.phase === 'thirsty') ellipse(x + 6, y - growth - 25, 5, 8, '#afd9e1');
        }
      });
    } else {
      polygon([[-220, -80], [-220, -240], [170, -240], [170, -80]], '#efe0bc', '#b9b58d');
      for (let i = 0; i < 5; i++) {
        line([[-215, -225 + i * 28], [165, -225 + i * 28]], '#d3bf992e', 1);
      }
      for (const x of [-218, -45, 168]) line([[x, -235], [x, -78]], '#a3845a', 6);
      ctx.fillStyle = '#8baea7';
      ctx.fillRect(-155, -212, 85, 79);
      const glass = ctx.createLinearGradient(-150, -207, -75, -138);
      glass.addColorStop(0, '#8ec9d7');
      glass.addColorStop(1, '#ebf7d8');
      ctx.fillStyle = glass;
      ctx.fillRect(-150, -207, 75, 69);
      line([[-145, -148], [-100, -203]], '#ffffff88', 7);
      line([[-122, -145], [-80, -196]], '#ffffff66', 3);
      line([[-112, -207], [-112, -138]], '#a5b393', 4);
      line([[-150, -173], [-75, -173]], '#a5b393', 4);
      ctx.fillStyle = '#a48d65';
      ctx.fillRect(-163, -131, 100, 9);
      for (let i = 0; i < 7; i++) {
        const px = -151 + i * 12;
        ellipse(px, -132, 9, 6, '#6a9b6f');
        ellipse(px, -138, 4, 4, i % 2 ? '#f6d779' : '#d898b2');
      }
      const awning = flower ? '#ea7aa2' : '#e48b4a';
      polygon([[-240, -242], [190, -242], [220, -200], [-270, -200]], awning);
      for (let i = 0; i < 11; i++) polygon([[-230 + i * 38, -242], [-210 + i * 38, -242], [-200 + i * 42, -200], [-224 + i * 42, -200]], '#f6e6c5');
      line([[-240, -243], [190, -243]], '#d3c39a', 5);
      ctx.fillStyle = '#8a5a3a';
      ctx.fillRect(0, -202, 125, 48);
      ctx.strokeStyle = '#f2c14e';
      ctx.lineWidth = 3;
      ctx.strokeRect(4, -198, 117, 40);
      ctx.font = '600 21px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff0c8';
      ctx.fillText(flower ? 'ほしの花屋' : 'ほしのパン屋', 62, -171);
      polygon([[-230, -50], [150, -50], [220, -10], [-160, -10]], '#d8b584', '#a88e64');
      polygon([[-160, -10], [220, -10], [220, 70], [-160, 70]], '#bb9c72', '#9d8866');
      polygon([[-230, -50], [-160, -10], [-160, 70], [-230, 30]], '#a58c66');
      for (let i = 0; i < 7; i++) line([[-140 + i * 50, 3], [-140 + i * 50, 63]], '#e5c99c', 3);
      for (let i = 0; i < 7; i++) {
        const px = -138 + i * 50;
        line([[px + 8, 13], [px + 4, 37], [px + 9, 56]], '#9e7d533b', 1);
        ellipse(px + 20, 34, 3, 6, '#a2845c44');
      }
      if (flower) {
        for (let i = 0; i < 5; i++) {
          const x = -170 + i * 70;
          polygon([[x - 16, -55], [x + 16, -55], [x + 10, -25], [x - 10, -25]], '#b6bfa0');
          for (let j = 0; j < 5; j++) {
            const px = x + Math.sin(j * 3.5) * 20;
            const py = -83 - j % 2 * 16;
            line([[x, -40], [px, py]], '#78966d', 3);
            ellipse(px - 5, py + 13, 8, 3, '#6b986a');
            for (let petal = 0; petal < 5; petal++) ellipse(px + Math.cos(petal * TAU / 5) * 7, py + Math.sin(petal * TAU / 5) * 7, 6, 6, ['#df8eae', '#f2cb65', '#ad9fdf'][i % 3]);
            ellipse(px, py, 3, 3, '#f5dfad');
          }
        }
      } else {
        for (let i = 0; i < 10; i++) {
          const x = -170 + i % 5 * 66 + Math.floor(i / 5) * 18;
          const y = -62 + Math.floor(i / 5) * 22;
          ellipse(x, y, 24, 14, '#d6a865');
          line([[x - 9, y - 5], [x - 4, y + 3]], '#f5d89a', 3);
          line([[x + 3, y - 7], [x + 8, y + 1]], '#f5d89a', 3);
        }
      }
    }
    // The same traveler and companion are present in every workshop.
    const jobTime = reduced ? 0 : game.time;
    paintPerson(ctx, 100, 132, 1.6, HERO_LOOK, { time: jobTime });
    const partner = state.pets.find((pet) => pet.id === state.activePet) || state.pets[0];
    if (partner) {
      const species = PETS.find((pet) => pet.id === partner.species) || PETS[0];
      paintPet(ctx, 158, 128, 1.7, species.id, species.color, { time: jobTime, facing: -1 });
    }
    ctx.restore();
    label(game.id === 'farm' ? '赤い星で、小さな命を育てる。' : flower ? '気持ちを束ねて、花束に。' : '焼きたてのしあわせ、お届け。', width / 2, height - (height < 350 ? 18 : 135), '#58745f', '#f9f6e4e6', 13);
  }

  function drawPlanetJob(game, reduced) {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, game.id === 'delivery' ? '#c3dfdd' : '#23344f');
    sky.addColorStop(1, game.id === 'excavation' ? '#8a72aa' : game.id === 'repair' ? '#78a1a6' : '#e9e2bd');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    if (game.id === 'delivery') {
      const size = Math.min((width - 32) / 9, (height - 112) / 7, 70);
      const ox = (width - size * 9) / 2;
      const oy = 84 + Math.max(0, (height - 112 - size * 7) / 2);
      deliveryLayout = { ox, oy, size };
      DELIVERY_MAP.forEach((row, y) => [...row].forEach((tile, x) => {
        const px = ox + x * size;
        const py = oy + y * size;
        ctx.fillStyle = tile === '#' ? '#9ebd87' : '#ece5ce';
        ctx.fillRect(px + 1, py + 1, size - 2, size - 2);
        if (tile === '#') {
          ellipse(px + size * .5, py + size * .55, size * .3, size * .25, '#739b72');
          ellipse(px + size * .42, py + size * .4, size * .22, size * .19, '#87aa75');
        } else {
          line([[px + size * .45, py + size * .5], [px + size * .55, py + size * .5]], '#c9c4ac', 2);
        }
      }));
      let routeX = game.courier.x;
      let routeY = game.courier.y;
      const route = [[ox + (routeX + .5) * size, oy + (routeY + .5) * size]];
      for (const direction of game.route) {
        routeX += [0, 1, 0, -1][direction];
        routeY += [-1, 0, 1, 0][direction];
        route.push([ox + (routeX + .5) * size, oy + (routeY + .5) * size]);
      }
      if (route.length > 1) line(route, '#d7ac51', Math.max(3, size * .12));
      for (const parcel of game.parcels) {
        const x = ox + (parcel.x + .5) * size;
        const y = oy + (parcel.y + .5) * size;
        const r = size * .34;
        ctx.fillStyle = parcel.delivered ? '#9fb4a1' : '#fff7dc';
        ctx.fillRect(x - r, y - r * .45, r * 2, r * 1.35);
        polygon([[x - r * 1.1, y - r * .45], [x, y - r * 1.05], [x + r * 1.1, y - r * .45]], parcel.delivered ? '#89a592' : '#b57d68');
        ctx.font = `700 ${Math.max(12, size * .29)}px system-ui`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#3e625b';
        ctx.fillText(parcel.delivered ? '✓' : String(parcel.label), x, y + r * .6);
      }
      const x = ox + (game.courier.x + .5) * size;
      const y = oy + (game.courier.y + .5) * size;
      ellipse(x, y + size * .22, size * .24, size * .12, '#50695644');
      ellipse(x, y, size * .23, size * .26, '#538bab');
      ellipse(x, y - size * .2, size * .15, size * .16, '#f3d6a3');
      ctx.fillStyle = '#b98a51';
      ctx.fillRect(x + size * .12, y - size * .05, size * .2, size * .2);
      label('番号の家を、まとめてまわろう', width / 2, height - 15, '#426556', '#fff8e5', 11);
      return;
    }
    for (let i = 0; i < 40; i++) ellipse(i * 137 % width, 80 + i * 53 % Math.max(1, height - 80), 1, 1, '#ecdfb6');
    const compact = height < 250;
    const s = Math.min(width / 500, (height - (compact ? 30 : 100)) / 240);
    ctx.save();
    ctx.translate(compact ? width * .72 : width / 2, compact ? height * .59 : 90 + (height - 100) * .55);
    ctx.scale(s, s);
    ellipse(0, 75, 180, 42, game.id === 'excavation' ? '#65597d' : '#567b81');
    if (game.id === 'excavation') {
      for (let i = 0; i < 9; i++) {
        const x = (i - 4) * 38;
        const y = (i % 3) * 18;
        const h = 50 + i % 4 * 22;
        polygon([[x - 20, y + 40], [x - 13, y - h], [x + 2, y - h - 20], [x + 24, y + 35]], i % 2 ? '#b7a5dc' : '#8e9ece', '#d4d5ef');
        line([[x + 2, y - h - 20], [x + 2, y + 34]], '#e8e7ff', 2);
      }
    } else {
      const bob = reduced ? 0 : Math.sin(game.time * 2) * 3;
      ctx.fillStyle = '#b8d0cd';
      ctx.beginPath();
      ctx.roundRect(-85, -100 + bob, 170, 125, 24);
      ctx.fill();
      ctx.fillStyle = '#2b4c60';
      ctx.beginPath();
      ctx.roundRect(-66, -78 + bob, 132, 65, 18);
      ctx.fill();
      for (const x of [-34, 34]) ellipse(x, -46 + bob, 10, 14, game.success ? '#f5d67c' : '#9ce9df');
      line([[-40, 25], [-50, 65]], '#a1c1bf', 17);
      line([[40, 25], [50, 65]], '#a1c1bf', 17);
      line([[-85, -20], [-117, 10]], '#a1c1bf', 17);
      line([[85, -20], [117, -40]], '#a1c1bf', 17);
      ellipse(0, 7 + bob, 9, 5, '#d68c76');
    }
    ctx.restore();
    label(game.id === 'excavation' ? `見つけた宝石 ${game.success}こ` : `なおしたロボット ${game.success}たい`, width / 2, height - 15, '#eee8ff', '#3a365a', compact ? 11 : 13);
  }

  function rainbowScreen(index) {
    return [rainbowLayout.ox + index % 3 * rainbowLayout.sx, rainbowLayout.oy + Math.floor(index / 3) * rainbowLayout.sy];
  }

  function rainbowPoint(x, y) {
    for (let i = 0; i < 9; i++) {
      const [ix, iy] = rainbowScreen(i);
      if (Math.abs(ix - x) <= rainbowLayout.sx * .44 && y >= iy - 42 && y <= iy + 30) return i;
    }
    return -1;
  }

  function drawRainbow(game, state, reduced) {
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#7caad2');
    sky.addColorStop(.55, '#c5dce1');
    sky.addColorStop(1, '#f4d9df');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    const sx = Math.min(205, (width - 65) / 3);
    const sy = Math.min(140, (height - 140) / 2.8);
    rainbowLayout = { ox: width / 2 - sx, oy: 110 + Math.max(0, (height - 160 - sy * 3) / 2), sx, sy };
    for (let i = 0; i < 9; i++) {
      const drift = reduced ? 0 : Math.sin(game.time * .15 + i) * 8;
      const x = (i * 139 + 30) % width + drift;
      const y = (i * 89 + 50) % height;
      ellipse(x, y, 64, 13, '#ffffff50');
      ellipse(x + 27, y - 6, 34, 17, '#ffffff50');
    }
    // The growing arch stays visible between rounds; completion needs no animation to read.
    const bands = game.celebration > 0 || game.rainbows > 0 ? 7 : game.collected;
    for (let i = 0; i < bands; i++) {
      ctx.beginPath();
      ctx.ellipse(width / 2, height - 10, width * .46 - i * 5, height * .73 - i * 5, 0, Math.PI, TAU);
      ctx.strokeStyle = `${RAINBOW_COLORS[i].color}99`;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const [x, y] = rainbowScreen(i);
      for (const neighbor of [i % 3 < 2 ? i + 1 : -1, i < 6 ? i + 3 : -1]) {
        if (neighbor < 0) continue;
        const [nx, ny] = rainbowScreen(neighbor);
        ctx.setLineDash([3, 7]);
        line([[x, y], [nx, ny]], '#ffffff90', 3);
        ctx.setLineDash([]);
      }
    }
    const radius = Math.min(48, sx * .4);
    const nextColor = game.colorOrder[game.collected];
    for (let i = 0; i < 9; i++) {
      const [x, y] = rainbowScreen(i);
      const color = game.fragments[i];
      polygon([[x - radius, y + 2], [x + radius, y + 2], [x + radius * .5, y + 27], [x, y + 39], [x - radius * .6, y + 22]], '#a3a3bb');
      ellipse(x, y + 1, radius, radius * .3, '#6d9c98');
      ellipse(x, y - 3, radius, radius * .28, '#d8efd0');
      if (color !== null) {
        if (color === nextColor) {
          ctx.beginPath();
          ctx.ellipse(x, y - 8, radius + 4, radius * .45, 0, 0, TAU);
          ctx.strokeStyle = '#fff8d2';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        const gem = RAINBOW_COLORS[color];
        polygon([[x, y - 35], [x + 11, y - 22], [x, y - 9], [x - 11, y - 22]], gem.color);
        line([[x, y - 32], [x - 6, y - 22]], '#ffffffb0', 2);
        label(`${color + 1} ${gem.name}`, x, y + 20, '#31465c', '#fffdf0ed', width < 600 ? 10 : 12);
      }
    }
    const [fromX, fromY] = rainbowScreen(game.hopFrom);
    const [toX, toY] = rainbowScreen(game.island);
    const progress = reduced ? 1 : 1 - game.hopRemaining / game.hopDuration;
    const x = fromX + (toX - fromX) * progress;
    const y = fromY + (toY - fromY) * progress - (reduced ? 0 : Math.sin(progress * Math.PI) * 26);
    ellipse(x, y + 4, 13, 4, '#57768c44');
    ellipse(x, y - 10, 9, 12, '#6486ad');
    ellipse(x, y - 25, 9, 9, '#f6dfbc');
    ellipse(x + 3, y - 26, 2, 2, '#394b61');
    polygon([[x - 9, y - 30], [x + 10, y - 30], [x + 3, y - 38]], '#f0ce7e');
    if (game.help > 0) {
      const companion = state.pets.find((pet) => pet.id === state.activePet);
      const species = PETS.find((pet) => pet.id === companion?.species);
      const color = species?.color || '#fff0cf';
      ellipse(x - 22, y - 7, 8, 7, color);
      if (species?.id === 'dog') {
        ellipse(x - 29, y - 8, 3, 6, '#b7895f');
        ellipse(x - 15, y - 8, 3, 6, '#b7895f');
      } else if (species?.id === 'rabbit') {
        ellipse(x - 26, y - 15, 3, 6, color);
        ellipse(x - 19, y - 15, 3, 6, color);
      } else {
        polygon([[x - 29, y - 11], [x - 28, y - 20], [x - 22, y - 12]], color);
        polygon([[x - 22, y - 12], [x - 16, y - 20], [x - 15, y - 11]], color);
      }
      if (['dragon', 'starbird'].includes(species?.id)) {
        polygon([[x - 27, y - 5], [x - 40, y - 18], [x - 34, y - 3]], '#d5e8cb');
      }
      ellipse(x - 19, y - 8, 1.5, 1.5, '#544d65');
    }
    if (game.fromSpaceport && game.time < 3) {
      const rx = width - 24;
      const ry = reduced ? 100 : 130 - game.time * 15;
      ellipse(rx, ry, 10, 23, '#fff8e9');
      ellipse(rx, ry - 5, 5, 7, '#94c5de');
      polygon([[rx - 7, ry + 21], [rx, ry + 32], [rx + 7, ry + 21]], '#edc578');
    }
    let caption = `つぎ：${nextColor + 1} ${RAINBOW_COLORS[nextColor]?.name || ''}`;
    if (game.celebration > 0) caption = `にじが かんせい！ ${game.rainbows}本め`;
    else if (game.fromSpaceport && game.time < 3) caption = '宇宙港から とうちゃく！';
    label(caption, width / 2, height - 20, '#37516c', '#fff7dfef', width < 600 ? 13 : 18);
  }

  function drawOcean(game, reduced) {
    const sea = ctx.createLinearGradient(0, 0, 0, height);
    sea.addColorStop(0, '#91dfdb');
    sea.addColorStop(.5, '#398eac');
    sea.addColorStop(1, '#20465f');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, width, height);
    const size = Math.min((width - 36) / 10, (height - 110) / 6);
    oceanLayout = { ox: (width - size * 10) / 2, oy: 85, size };
    for (let i = 0; i < 6; i++) {
      const x = width * i / 5;
      polygon([[x, 0], [x + 15, 0], [x + 100, height], [x + 30, height]], '#e4fff21a');
    }
    const point = (x, y) => [oceanLayout.ox + x * size, oceanLayout.oy + y * size];
    for (let i = 0; i < 20; i++) {
      const [x, y] = point(i * 1.7 % 10, 5.6 + i % 3 * .1);
      line([[x, y], [x - 4, y - 10 - i % 4 * 6], [x + 2, y - 27 - i % 3 * 4]], i % 2 ? '#8bcdb6' : '#dfacbf', 4);
    }
    for (let i = 0; i < 12; i++) {
      const rise = reduced ? i * 13 : (game.time * 14 + i * 29) % Math.max(1, height - 100);
      const x = i * 127 % width;
      ctx.strokeStyle = '#d6fff84d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, height - rise, 3 + i % 3, 0, TAU);
      ctx.stroke();
    }
    for (const creature of game.creatures) {
      const species = SEA_LIFE[creature.species];
      const [x, baseY] = point(creature.x, creature.y);
      const y = baseY + (reduced ? 0 : Math.sin(game.time * 2 + creature.x) * 2);
      ctx.save();
      ctx.globalAlpha = creature.recorded ? .35 : 1;
      if (species.shape === 'fish') {
        polygon([[x - 11, y], [x - 24, y - 10], [x - 24, y + 10]], species.color);
        ellipse(x, y, 17, 10, species.color);
        line([[x - 3, y - 7], [x + 2, y + 4]], '#bc8e5c', 2);
      } else if (species.shape === 'turtle') {
        ellipse(x, y, 16, 12, species.color);
        ellipse(x + 20, y, 7, 6, '#bde2b2');
        for (const dx of [-8, 8]) {
          ellipse(x + dx, y - 13, 5, 7, '#9acb9e');
          ellipse(x + dx, y + 13, 5, 7, '#9acb9e');
        }
        ellipse(x, y, 9, 8, '#679e8e');
      } else {
        ellipse(x, y - 3, 16, 13, species.color);
        for (let i = -1; i <= 1; i++) line([[x + i * 9, y + 4], [x + i * 11 + 3, y + 19]], '#e9cff2', 3);
      }
      ellipse(x + (species.shape === 'turtle' ? 22 : 8), y - 2, 2, 2, '#304e62');
      ctx.restore();
      label(creature.recorded ? '記録ずみ' : species.name, x, y + 32, '#e6fff2', '#24576bc9', 11);
    }
    const [x, y] = point(game.diver.x, game.diver.y);
    ctx.beginPath();
    ctx.arc(x, y, size * (1 + game.help * 2), 0, TAU);
    ctx.strokeStyle = '#e9fff7aa';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    line([[x - 7, y + 4], [x - 19, y + 12]], '#f0ce6d', 6);
    line([[x - 7, y - 4], [x - 19, y - 12]], '#f0ce6d', 6);
    ellipse(x, y, 14, 8, '#e9c269');
    ellipse(x + 13, y, 9, 9, '#efd6b4');
    ellipse(x + 17, y - 2, 7, 5, '#a6e4df');
    label(`さがす：${SEA_LIFE[game.targetSpecies].name}`, width / 2, height - 16, '#f4ffe7', '#24576be6', 14);
  }

  function oceanPoint(x, y) {
    return { x: (x - oceanLayout.ox) / oceanLayout.size, y: (y - oceanLayout.oy) / oceanLayout.size };
  }

  function dungeonPoint(x, y) {
    return { x: (x - dungeonLayout.ox) / dungeonLayout.scale, y: (y - dungeonLayout.oy) / dungeonLayout.scale };
  }

  function deliveryPoint(x, y) {
    return { x: Math.floor((x - deliveryLayout.ox) / deliveryLayout.size), y: Math.floor((y - deliveryLayout.oy) / deliveryLayout.size) };
  }

  return { camera, project, unproject, resize, drawTown, drawDungeon, drawJob, dungeonPoint, deliveryPoint, oceanPoint, rainbowPoint, rainbowScreen };
}
