import { PLACES, PETS } from './data/content.js';
import { key, buildingCells } from './sim/life.js';
import { residentScene, RESIDENTS, residentLand } from './sim/residents.js';

const TAU = Math.PI * 2;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = { x: 13, y: 12, zoom: 1, hw: 26, hh: 13 };
  let width = 1;
  let height = 1;
  let dungeonLayout = { ox: 0, oy: 0, scale: 1 };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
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

  function label(text, x, y, color = '#38564b', bg = '#fff9e8ec', font = 10) {
    ctx.font = `600 ${font}px system-ui, sans-serif`;
    const size = ctx.measureText(text).width;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x - size / 2 - 7, y - font, size + 14, font + 10, 5);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(text, x, y + 2);
  }

  function tile(x, y, color, stroke = '#ffffff12', z = 0) {
    polygon([project(x, y, z), project(x + 1, y, z), project(x + 1, y + 1, z), project(x, y + 1, z)], color, stroke);
  }

  function tree(x, y, size = 1, tint = '#64976a') {
    const [sx, sy] = project(x, y);
    const s = camera.zoom * size;
    ellipse(sx, sy + 1, 20 * s, 8 * s, '#365a4024');
    line([[sx, sy], [sx, sy - 34 * s]], '#8b7351', 6 * s);
    ellipse(sx - 10 * s, sy - 35 * s, 18 * s, 21 * s, '#4e815c');
    ellipse(sx + 12 * s, sy - 35 * s, 17 * s, 19 * s, tint);
    ellipse(sx - 2 * s, sy - 49 * s, 21 * s, 22 * s, tint);
    ellipse(sx - 8 * s, sy - 55 * s, 10 * s, 8 * s, '#b4c67a55');
    for (let i = 0; i < 4; i++) ellipse(sx + (i % 2 ? 11 : -7) * s, sy - (32 + i * 6) * s, 2 * s, 2 * s, '#e8d99a');
  }

  function crystal(x, y, size = 1, tint = '#a4cadd') {
    const [sx, sy] = project(x, y);
    const s = camera.zoom * size;
    polygon([[sx - 9 * s, sy - 5 * s], [sx - 7 * s, sy - 26 * s], [sx, sy - 39 * s], [sx + 10 * s, sy - 22 * s], [sx + 8 * s, sy]], tint, '#f0f4ec');
    polygon([[sx, sy - 39 * s], [sx + 10 * s, sy - 22 * s], [sx + 8 * s, sy], [sx, sy - 7 * s]], '#8c9bc1');
    line([[sx - 5 * s, sy - 22 * s], [sx, sy - 33 * s]], '#e1faf6', 2 * s);
  }

  function flowers(x, y, color = '#d6a2b1', amount = 7) {
    const [sx, sy] = project(x, y);
    const s = camera.zoom;
    ellipse(sx, sy, 19 * s, 7 * s, '#769c62');
    for (let i = 0; i < amount; i++) {
      const px = sx + Math.cos(i * 2.4) * (5 + i) * s;
      const py = sy + Math.sin(i * 2.4) * 4 * s;
      line([[px, py], [px, py - 7 * s]], '#507b51', s);
      ellipse(px, py - 8 * s, 3 * s, 3 * s, i % 3 === 0 ? '#f3dda2' : color);
      ellipse(px, py - 8 * s, s, s, '#fff3cd');
    }
  }

  function house(x, y, w = 2, h = 2, options = {}) {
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
    const wall = { crystal: '#a4c7df', brick: '#cc9c87', stone: '#bcc6be', space: '#9baec3', wood: '#efe2c0', timber: '#b9a180', glass: '#bfdcdb', marble: '#eee9df', plant: '#c3d7a7' }[options.wall] || '#efe2c0';
    polygon([[a[0] + 10, a[1] + 7], [b[0] + 10, b[1] + 7], [c[0] + 10, c[1] + 7], [d[0] + 10, d[1] + 7]], '#3a543522');
    polygon([b, c, cz, bz], options.wall === 'crystal' ? '#8eb8d9' : '#d5cba9', '#9ba489');
    polygon([c, d, dz, cz], wall, '#b4b697');
    line([dz, d, c, cz], '#9b805c', 3 * s);
    line([d, c], '#c3b191', 5 * s);
    const beam = options.wall === 'glass' || options.wall === 'space' ? '#9cbbbc' : '#ad956c';
    line([dz, cz], beam, 3 * s);
    const mid = project(x + w * .5, y + h, z);
    const foot = project(x + w * .5, y + h);
    line([mid, foot], beam, 2 * s);
    if (options.wall === 'brick' || options.wall === 'stone') {
      for (let i = 1; i < 4; i++) {
        line([project(x, y + h, z * i / 4), project(x + w, y + h, z * i / 4)], '#a98e7b77', s);
      }
    }
    const roof = options.color || '#5c8eac';
    if (options.roof === 'flat') {
      polygon([az, bz, cz, dz], roof, '#5d8080');
      line([az, bz, cz], '#dce5c4', 3 * s);
    } else if (options.roof === 'dome') {
      const center = project(x + w / 2, y + h / 2, z);
      ellipse(center[0], center[1], (w + h) * 13 * s, 30 * s, roof);
      line([[center[0], center[1] - 30 * s], [center[0], center[1] - 38 * s]], '#d5bc72', 3 * s);
    } else {
      const r1 = project(x + w / 2, y - 0.18, z + 29);
      const r2 = project(x + w / 2, y + h + 0.18, z + 29);
      const e1 = project(x - 0.18, y - 0.18, z - 2);
      const e2 = project(x - 0.18, y + h + 0.18, z - 2);
      const e3 = project(x + w + 0.18, y + h + 0.18, z - 2);
      const e4 = project(x + w + 0.18, y - 0.18, z - 2);
      polygon([e2, e3, r2], wall, '#947e59');
      polygon([e1, r1, r2, e2], roof, '#446574');
      polygon([r1, e4, e3, r2], roof, '#446574');
      for (let i = 1; i < 5; i++) {
        const t = i / 5;
        line([[r1[0] + (e4[0] - r1[0]) * t, r1[1] + (e4[1] - r1[1]) * t], [r2[0] + (e3[0] - r2[0]) * t, r2[1] + (e3[1] - r2[1]) * t]], '#ffffff28', s);
      }
      line([e2, r2, e3], '#e0d8b8', 3 * s);
      line([r1, r2], '#d7dfd1', 2 * s);
    }
    // Timbers and lit windows give the small houses a readable village silhouette.
    const win = options.night ? '#ffdc87' : '#9bbfc7';
    const n = options.windows ?? 2;
    for (let i = 0; i < n; i++) {
      const t = (i + 1) / (n + 1);
      const px = d[0] + (c[0] - d[0]) * t;
      const py = d[1] + (c[1] - d[1]) * t - z * s * 0.6;
      ctx.fillStyle = '#a78c68';
      ctx.fillRect(px - 7 * s, py - 8 * s, 14 * s, 17 * s);
      ctx.fillStyle = win;
      ctx.fillRect(px - 5 * s, py - 6 * s, 10 * s, 13 * s);
      line([[px, py - 6 * s], [px, py + 7 * s]], '#e8d5a7', s);
      line([[px - 5 * s, py], [px + 5 * s, py]], '#e8d5a7', s);
    }
    const door = project(x + w, y + h * 0.5, 0);
    ctx.fillStyle = '#8b7453';
    ctx.beginPath();
    ctx.roundRect(door[0] - 6 * s, door[1] - 26 * s, 12 * s, 27 * s, options.door === 'square' ? 0 : [8 * s, 8 * s, 0, 0]);
    ctx.fill();
    ellipse(door[0] + 2 * s, door[1] - 12 * s, 1.5 * s, 1.5 * s, '#e7ce8d');
    if (options.kind === 'shop') {
      const center = project(x + w * 0.55, y + h, z * 0.75);
      polygon([[center[0] - 26 * s, center[1]], [center[0] + 20 * s, center[1] + 22 * s], [center[0] + 20 * s, center[1] + 30 * s], [center[0] - 26 * s, center[1] + 8 * s]], '#f1d9a3');
      for (let i = 0; i < 5; i++) line([[center[0] + (-23 + i * 9) * s, center[1] + (2 + i * 4.3) * s], [center[0] + (-23 + i * 9) * s, center[1] + (10 + i * 4.3) * s]], roof, 5 * s);
    }
    if (options.wall === 'crystal') {
      ctx.save();
      ctx.globalAlpha = .4;
      ctx.shadowColor = '#bcf8ff';
      ctx.shadowBlur = 22;
      ellipse(cz[0], cz[1] - 12 * s, 9 * s, 9 * s, '#d9faff');
      ctx.restore();
    }
  }

  function character(x, y, color = '#5b86a4', pet = false, time = 0, species = 'dog') {
    const [sx, sy] = project(x, y);
    const s = camera.zoom * (pet ? 0.7 : 1);
    const bob = Math.sin(time * 4) * 1.2 * s;
    ellipse(sx, sy + 2, 9 * s, 4 * s, '#354d4126');
    if (pet) {
      ellipse(sx, sy - 7 * s + bob, 12 * s, 9 * s, color);
      ellipse(sx + 5 * s, sy - 17 * s + bob, 10 * s, 9 * s, color);
      if (species === 'rabbit') {
        ellipse(sx, sy - 30 * s + bob, 3 * s, 10 * s, color);
        ellipse(sx + 8 * s, sy - 30 * s + bob, 3 * s, 10 * s, color);
      } else {
        polygon([[sx - 3 * s, sy - 19 * s], [sx - 5 * s, sy - 31 * s], [sx + 4 * s, sy - 23 * s]], color);
        polygon([[sx + 7 * s, sy - 23 * s], [sx + 15 * s, sy - 30 * s], [sx + 14 * s, sy - 18 * s]], color);
      }
      ellipse(sx + 8 * s, sy - 17 * s + bob, 1.4 * s, 1.8 * s, '#3c4d51');
      ellipse(sx + 1 * s, sy - 17 * s + bob, 1.4 * s, 1.8 * s, '#3c4d51');
      ellipse(sx + 5 * s, sy - 12 * s + bob, 1.3 * s, s, '#b48383');
      return;
    }
    line([[sx - 4 * s, sy], [sx - 4 * s, sy - 10 * s]], '#4d5c65', 4 * s);
    line([[sx + 4 * s, sy], [sx + 4 * s, sy - 10 * s]], '#4d5c65', 4 * s);
    polygon([[sx - 9 * s, sy - 10 * s], [sx - 7 * s, sy - 25 * s + bob], [sx + 7 * s, sy - 25 * s + bob], [sx + 9 * s, sy - 10 * s]], color);
    line([[sx - 8 * s, sy - 21 * s], [sx - 12 * s, sy - 11 * s]], '#e7c9a5', 4 * s);
    line([[sx + 8 * s, sy - 21 * s], [sx + 12 * s, sy - 13 * s]], '#e7c9a5', 4 * s);
    ellipse(sx, sy - 32 * s + bob, 9 * s, 10 * s, '#efd7b5');
    ellipse(sx - 1 * s, sy - 39 * s + bob, 10 * s, 6 * s, '#6b6457');
    ellipse(sx - 4 * s, sy - 31 * s + bob, s, 1.4 * s, '#3c4c4b');
    ellipse(sx + 4 * s, sy - 31 * s + bob, s, 1.4 * s, '#3c4c4b');
    line([[sx - 8 * s, sy - 23 * s], [sx + 7 * s, sy - 23 * s]], '#e8ba69', 3 * s);
  }

  function chest(x, y, open = false) {
    const [sx, sy] = project(x, y);
    const s = camera.zoom;
    ellipse(sx, sy + 3 * s, 15 * s, 6 * s, '#3b51352d');
    ctx.fillStyle = '#9c7949';
    ctx.fillRect(sx - 14 * s, sy - 18 * s, 28 * s, 20 * s);
    ctx.fillStyle = open ? '#5a675c' : '#ceaa61';
    ctx.beginPath();
    ctx.roundRect(sx - 15 * s, sy - (open ? 28 : 22) * s, 30 * s, 12 * s, [8 * s, 8 * s, 0, 0]);
    ctx.fill();
    line([[sx - 9 * s, sy - 20 * s], [sx - 9 * s, sy]], '#e3cd8c', 3 * s);
    line([[sx + 9 * s, sy - 20 * s], [sx + 9 * s, sy]], '#e3cd8c', 3 * s);
    ellipse(sx, sy - 9 * s, 3 * s, 4 * s, '#ffdd87');
  }

  function decor(building, x, y) {
    const [sx, sy] = project(x + .5, y + .5);
    const s = camera.zoom;
    switch (building.recipe) {
      case 'tree': tree(x + .5, y + .5); break;
      case 'flower': flowers(x + .5, y + .5, building.color); break;
      case 'park':
        tree(x + .6, y + .7, .9);
        tree(x + 2, y + 1.2, .7, '#8ca76b');
        flowers(x + 1, y + 2, building.color, 10);
        break;
      case 'pond':
        ellipse(sx + 15 * s, sy + 5 * s, 33 * s, 12 * s, '#c8d8b1');
        ellipse(sx + 15 * s, sy + 5 * s, 28 * s, 9 * s, '#78b7bc');
        line([[sx, sy + 3 * s], [sx + 20 * s, sy + 3 * s]], '#d2eece', s);
        break;
      case 'fence':
        for (let i = 0; i < 4; i++) line([[sx - 15 * s + i * 10 * s, sy - 10 * s + i * 4 * s], [sx - 15 * s + i * 10 * s, sy - 25 * s + i * 4 * s]], '#e7dfba', 4 * s);
        line([[sx - 15 * s, sy - 20 * s], [sx + 15 * s, sy - 8 * s]], '#cabb91', 3 * s);
        break;
      case 'lamp':
        line([[sx, sy], [sx, sy - 42 * s]], '#697a6a', 3 * s);
        ellipse(sx, sy - 43 * s, 7 * s, 9 * s, '#f8db8f');
        break;
      case 'bench':
        line([[sx - 14 * s, sy - 11 * s], [sx + 14 * s, sy + 1 * s]], '#ad8655', 8 * s);
        line([[sx - 12 * s, sy - 18 * s], [sx + 12 * s, sy - 7 * s]], '#cdac7a', 7 * s);
        break;
      case 'star': crystal(x + .5, y + .5, 1.2); break;
      default: break;
    }
  }

  function drawTown(state, view) {
    resize();
    const time = view.reduced ? 0 : view.time;
    const night = view.night ?? Math.floor(view.time / 180) % 2 === 1;
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, night ? '#263b5c' : '#c0dde0');
    sky.addColorStop(1, night ? '#6a8491' : '#e9efcf');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 5; i++) {
      const px = i * width / 4 - 60;
      polygon([[px - 130, height * .46], [px + 50, height * .16 + i % 2 * 40], [px + 260, height * .46]], night ? '#526679' : '#a9c5bd');
      polygon([[px + 20, height * .22 + i % 2 * 40], [px + 50, height * .16 + i % 2 * 40], [px + 95, height * .23 + i % 2 * 40]], '#dce6ce77');
    }
    for (let i = 0; i < 3; i++) {
      ellipse((i * 317 + 170 + time * 2) % (width + 200) - 100, 60 + i * 34, 70, 13, '#fff9df55');
    }
    const edge = [project(0, 0), project(28, 0), project(28, 28), project(0, 28)];
    polygon([edge[1], edge[2], [edge[2][0], edge[2][1] + 65], [edge[1][0], edge[1][1] + 65]], '#7c8e71');
    polygon([edge[2], edge[3], [edge[3][0], edge[3][1] + 65], [edge[2][0], edge[2][1] + 65]], '#98a57b');
    for (let y = 0; y < 28; y++) {
      for (let x = 0; x < 28; x++) {
        const road = x === 6 || x === 21 || y === 6 || y === 21 || (x >= 11 && x <= 16 && y >= 6 && y <= 9);
        const water = y >= 26 && x > 5 && x < 25;
        const reserve = x >= 8 && x < 20 && y >= 10 && y < 20;
        const local = key(x - 8, y - 10);
        const owned = reserve && state.land.includes(local);
        const noise = (x * 17 + y * 31) % 4;
        tile(x, y, water ? ['#8bbfc0', '#92c7c4'][noise % 2] : road ? ['#d6d0b0', '#dcd5b8'][noise % 2] : owned ? '#afc786' : reserve ? '#bcd397' : ['#9fbf87', '#a5c48c', '#acc893', '#a4c18a'][noise]);
        if (water && noise === 1) {
          const [sx, sy] = project(x + .3, y + .5);
          line([[sx - 7, sy], [sx + 7, sy]], '#d3e8d799');
        }
        if (reserve) {
          if (owned) tile(x, y, '#d8e3ad22', '#eff2d08c');
          if (view.landSelection?.includes(local)) tile(x, y, '#f5dea28f', '#fff4b9');
        }
      }
    }
    const objects = [];
    for (let i = 0; i < 40; i++) {
      const x = (i * 7 + 1) % 28;
      const y = (i * 11 + 1) % 26;
      if (x > 5 && x < 25 && y > 1 && y < 24) continue;
      objects.push({ depth: x + y, draw: () => tree(x + .5, y + .5, 1 + i % 3 * .13, i % 3 ? '#739c69' : '#91aa70') });
    }
    const [fx, fy] = project(13.5, 7.5);
    const s = camera.zoom;
    objects.push({ depth: 21, draw: () => {
      ellipse(fx, fy, 44 * s, 19 * s, '#c2c5b0');
      ellipse(fx, fy - 4 * s, 36 * s, 14 * s, '#85b8b7');
      ellipse(fx, fy - 7 * s, 29 * s, 9 * s, '#b1d7cc');
      line([[fx, fy - 8 * s], [fx, fy - 32 * s]], '#dbdfc5', 9 * s);
      ellipse(fx, fy - 31 * s, 20 * s, 6 * s, '#dfe6cc');
      for (let i = 0; i < 4; i++) line([[fx + Math.cos(i * 1.6 + time) * 14 * s, fy - 30 * s], [fx + Math.cos(i * 1.6 + time) * 22 * s, fy - 8 * s]], '#c8e8de', 1.4 * s);
      label('星の広場', fx, fy + 29 * s);
    } });
    for (const place of PLACES) objects.push({ depth: place.x + place.y + 2, draw: () => {
      const [sx, sy] = project(place.x + 1, place.y + 1);
      if (place.type === 'gate') {
        ellipse(sx, sy, 33 * s, 12 * s, '#bdc6b0');
        ctx.save();
        ctx.shadowColor = '#c8bdf6';
        ctx.shadowBlur = 15;
        ellipse(sx, sy - 40 * s, 23 * s, 39 * s, '#8b9cc6');
        ellipse(sx, sy - 40 * s, 16 * s, 31 * s, '#ced9df');
        ctx.restore();
        for (let i = 0; i < 6; i++) ellipse(sx + Math.sin(time + i) * 12 * s, sy - (20 + i * 7) * s, 1.5 * s, 1.5 * s, '#fff5b9');
      } else if (place.type === 'cave') {
        ellipse(sx, sy - 14 * s, 49 * s, 42 * s, '#89968b');
        ellipse(sx, sy - 8 * s, 26 * s, 30 * s, '#465565');
        ellipse(sx, sy - 5 * s, 16 * s, 22 * s, '#7485a4');
        crystal(place.x + .1, place.y + 1.5, .8);
        crystal(place.x + 1.7, place.y + .3, .7);
      } else if (place.type === 'sign') {
        line([[sx, sy], [sx, sy - 30 * s]], '#a38c5d', 5 * s);
        label('土地 1㎡ 2万円', sx, sy - 30 * s);
      } else {
        house(place.x, place.y, 2, 1.6, { color: place.color, kind: 'shop', night });
        flowers(place.x - .2, place.y + 1.5, '#e0a9b1', 5);
      }
      label(place.name, sx, sy + 20 * s, '#3b5a52', '#fff9e8e8', Math.max(9, Math.min(11, 10 * s)));
    } });
    for (let i = 0; i < RESIDENTS.length; i++) {
      const resident = RESIDENTS[i];
      const land = residentLand(i, state.jobs + state.adventures);
      for (const [x, y] of land) tile(x, y, '#c4cf9d55', '#e4eac0aa');
      objects.push({ depth: resident.home[0] + resident.home[1] + 2, draw: () => {
        house(...resident.home, 2, 1.5, { color: resident.color, night });
        if (land.length > 3) tree(resident.home[0] + 2.3, resident.home[1] + 1.2, .6);
      } });
    }
    for (const building of state.buildings) {
      const w = building.rotation % 2 ? building.h : building.w;
      const h = building.rotation % 2 ? building.w : building.h;
      objects.push({ depth: building.x + building.y + 18 + w + h, draw: () => {
        const x = building.x + 8;
        const y = building.y + 10;
        if (['home', 'shop', 'public', 'special'].includes(building.kind) && building.recipe !== 'star') house(x, y, w, h, { ...building, night });
        else decor(building, x, y);
      } });
    }
    if (state.land.length) {
      const [cx, cy] = state.land[0].split(',').map(Number);
      objects.push({ depth: cx + cy + 19, draw: () => chest(cx + 8.5, cy + 10.5) });
    }
    for (const resident of residentScene(state, time)) objects.push({ depth: resident.x + resident.y + .5, draw: () => {
      character(resident.x, resident.y, resident.color, false, time);
      character(resident.x - .5, resident.y + .6, resident.pet, true, time + 1);
    } });
    objects.push({ depth: view.player.x + view.player.y + .4, draw: () => {
      const [px, py] = project(view.player.x, view.player.y);
      ellipse(px, py + 3, 14 * s, 5 * s, '#f5e6a29c');
      character(view.player.x, view.player.y, '#548eae', false, time);
    } });
    const activePet = state.pets.find((p) => p.id === state.activePet);
    if (activePet) {
      const pet = PETS.find((p) => p.id === activePet.species);
      objects.push({ depth: view.player.x + view.player.y, draw: () => character(view.player.x - .7, view.player.y + .4, pet.color, true, time, pet.id) });
    }
    objects.sort((a, b) => a.depth - b.depth).forEach((object) => object.draw());
    if (view.preview) {
      const b = view.preview;
      for (const cell of buildingCells(b)) {
        const [x, y] = cell.split(',').map(Number);
        tile(x + 8, y + 10, view.validPreview ? '#f7e6b580' : '#d2838390', '#fff8d8', 2);
      }
      ctx.save();
      ctx.globalAlpha = .6;
      house(b.x + 8, b.y + 10, b.rotation % 2 ? b.h : b.w, b.rotation % 2 ? b.w : b.h, b);
      ctx.restore();
    }
    if (night) {
      ctx.fillStyle = '#233d672a';
      ctx.fillRect(0, 0, width, height);
      for (let i = 0; i < 28; i++) ellipse((i * 137) % width, (i * 47) % (height * .4), 1, 1, '#fff3b8');
    }
    // A compact map keeps the reserved town and world destinations easy to locate.
    if (height < 350) return;
    const mapX = width - 95;
    const mapY = height - (view.hasControls ? 215 : 107);
    ctx.fillStyle = '#f9f7e6d9';
    ctx.beginPath();
    ctx.roundRect(mapX, mapY, 81, 78, 9);
    ctx.fill();
    ctx.fillStyle = '#a9c294';
    ctx.fillRect(mapX + 9, mapY + 9, 63, 56);
    ctx.fillStyle = '#d8d6ac';
    ctx.fillRect(mapX + 9, mapY + 22, 63, 3);
    ctx.fillStyle = '#628d79';
    ctx.fillRect(mapX + 27, mapY + 30, 27, 20);
    for (const place of PLACES) ellipse(mapX + 9 + place.x * 2.2, mapY + 9 + place.y * 2, 2, 2, '#a48d6b');
    ellipse(mapX + 9 + view.player.x * 2.2, mapY + 9 + view.player.y * 2, 3, 3, '#f6e6b2');
  }

  function drawDungeon(game, reduced = false) {
    resize();
    const room = game.rooms[game.room];
    const top = height < 350 ? 50 : 74;
    const bottom = height < 350 ? 85 : 110;
    const available = Math.max(100, height - top - bottom);
    const scale = Math.min((width - 18) / 17, available / 12);
    const ox = (width - 16 * scale) / 2;
    const oy = top + (available - 12 * scale) / 2;
    dungeonLayout = { ox, oy, scale };
    ctx.fillStyle = '#203642';
    ctx.fillRect(0, 0, width, height);
    for (let y = 0; y < 12; y++) {
      for (let x = 0; x < 16; x++) {
        const wall = x === 0 || y === 0 || x === 15 || y === 11;
        const noise = (x * 17 + y * 31 + game.floor * 7) % 5;
        ctx.fillStyle = wall ? '#5c7774' : ['#435e60', '#466364', '#4b6866', '#486664', '#405e61'][noise];
        ctx.fillRect(ox + x * scale, oy + y * scale, scale - 1, scale - 1);
        if (wall) {
          ctx.fillStyle = '#88a29a';
          ctx.fillRect(ox + x * scale + 2, oy + y * scale + 2, scale - 4, 5);
          ctx.fillStyle = '#344f52';
          ctx.fillRect(ox + x * scale, oy + (y + 1) * scale - 7, scale - 1, 6);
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
      glow.addColorStop(0, '#abd8d526');
      glow.addColorStop(1, '#8fcdd400');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 1.6, y - 1.6, 3.2, 3.2);
      polygon([[x - .23, y + .15], [x - .18, y - .4], [x + .02, y - .7], [x + .24, y - .2], [x + .2, y + .12]], '#9ac3cd', '#cee4d6');
      polygon([[x + .02, y - .7], [x + .24, y - .2], [x + .2, y + .12], [x + .03, y - .04]], '#7894b6');
      polygon([[x - .43, y + .2], [x - .49, y - .1], [x - .35, y - .3], [x - .22, y + .1]], '#b7acd0');
    }
    for (const pillar of room.pillars) {
      ctx.fillStyle = '#76958d';
      ctx.fillRect(pillar.x - .5, pillar.y - .7, 1, 1.1);
      ctx.fillStyle = '#a6b6a0';
      ctx.fillRect(pillar.x - .5, pillar.y - .7, 1, .2);
      ctx.fillStyle = '#4e706a';
      ctx.fillRect(pillar.x + .18, pillar.y - .5, .32, .9);
      ctx.strokeStyle = '#c3d4b788';
      ctx.lineWidth = .035;
      ctx.strokeRect(pillar.x - .23, pillar.y - .38, .3, .3);
    }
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
    if (game.room === 1) {
      ctx.strokeStyle = '#dfd7b4';
      ctx.lineWidth = .08;
      ctx.beginPath();
      ctx.moveTo(7.7, .5);
      ctx.lineTo(8.1, 1);
      ctx.lineTo(7.8, 1.4);
      ctx.lineTo(8.3, 1.8);
      ctx.stroke();
      ellipse(7.3, 1.2, .3, .12, '#93ac8f');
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
      ctx.fillStyle = chest.open ? '#8c8f6f' : '#bd9e64';
      ctx.fillRect(chest.x - .35, chest.y - .25, .7, .5);
      ctx.fillStyle = chest.open ? '#62786e' : '#e4c782';
      ctx.beginPath();
      ctx.roundRect(chest.x - .36, chest.y - .38, .72, .22, [.13, .13, 0, 0]);
      ctx.fill();
      ctx.fillStyle = '#fff1bb';
      ctx.fillRect(chest.x - .05, chest.y - .2, .1, .3);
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
      const bob = reduced ? 0 : Math.sin(game.time * 5 + enemy.x) * .06;
      const body = ctx.createRadialGradient(enemy.x - .2, enemy.y - .35, .05, enemy.x, enemy.y, .6);
      body.addColorStop(0, enemy.phase === 'warn' ? '#f6e7b7' : '#d2e6d3');
      body.addColorStop(1, enemy.phase === 'warn' ? '#b7a778' : '#80b7ae');
      ellipse(enemy.x, enemy.y - .1 + bob, .5, .43, body);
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
    ellipse(player.x, player.y + .25, .4, .18, '#1d394a66');
    line([[player.x - .14, player.y + .2], [player.x - .14, player.y - .05]], '#a0b4b0', .14);
    line([[player.x + .14, player.y + .2], [player.x + .14, player.y - .05]], '#a0b4b0', .14);
    polygon([[player.x - .35, player.y], [player.x - .26, player.y - .45], [player.x + .25, player.y - .45], [player.x + .35, player.y]], game.invulnerable > 0 ? '#d6e6dd' : '#72a8c1');
    line([[player.x - .28, player.y - .31], [player.x - .4, player.y - .05]], '#ecd4ae', .11);
    line([[player.x + .28, player.y - .31], [player.x + .4, player.y - .05]], '#ecd4ae', .11);
    ellipse(player.x, player.y - .65, .27, .28, '#efdab8');
    ellipse(player.x - .025, player.y - .84, .29, .12, '#746f5b');
    ellipse(player.x - .11, player.y - .63, .025, .04, '#34535a');
    ellipse(player.x + .11, player.y - .63, .025, .04, '#34535a');
    line([[player.x - .26, player.y - .4], [player.x + .25, player.y - .4]], '#e2c47c', .09);
    const handX = player.x + .42;
    line([[handX, player.y + .04], [handX + .08, player.y - .65]], '#b8bb98', .06);
    ellipse(handX + .08, player.y - .65, .09, .1, '#d5deae');
    if (game.swing > 0) {
      ctx.strokeStyle = '#f8e6b6';
      ctx.lineWidth = .14;
      ctx.beginPath();
      const angle = Math.atan2(player.facingY, player.facingX);
      ctx.arc(player.x, player.y, game.equipment === 'wand' ? 2.8 : 1.4, angle - 1.2, angle + 1.2);
      ctx.stroke();
    }
    if (game.help > 0) {
      ellipse(player.x - .65, player.y + .3, .3, .25, '#e5d4ad');
      ellipse(player.x - .55, player.y + .16, .2, .19, '#e5d4ad');
      polygon([[player.x - .72, player.y + .1], [player.x - .77, player.y - .1], [player.x - .55, player.y + .06]], '#c6b68f');
      polygon([[player.x - .45, player.y + .07], [player.x - .32, player.y - .1], [player.x - .35, player.y + .2]], '#c6b68f');
      ellipse(player.x - .6, player.y + .24, .04, .05, '#4b6057');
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
    const farm = game.id === 'farm';
    const flower = game.id === 'flowers';
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, farm ? '#3a415d' : '#b7d8d9');
    sky.addColorStop(1, farm ? '#ce957d' : '#e4e3ba');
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
    ellipse(0, 90, 380, 110, farm ? '#b68e72' : '#94b28a');
    polygon([[-330, -40], [-50, -180], [330, -40], [50, 140]], farm ? '#a88875' : '#d4c8a4', '#c0bb99');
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
      ctx.fillStyle = '#b3c9b9';
      ctx.fillRect(-155, -212, 85, 79);
      ctx.fillStyle = '#d6e3ce';
      ctx.fillRect(-150, -207, 75, 69);
      line([[-112, -207], [-112, -138]], '#a5b393', 4);
      line([[-150, -173], [-75, -173]], '#a5b393', 4);
      const awning = flower ? '#b68c9f' : '#b18568';
      polygon([[-240, -242], [190, -242], [220, -200], [-270, -200]], awning);
      for (let i = 0; i < 11; i++) polygon([[-230 + i * 38, -242], [-210 + i * 38, -242], [-200 + i * 42, -200], [-224 + i * 42, -200]], '#f6e6c5');
      line([[-240, -243], [190, -243]], '#d3c39a', 5);
      ctx.fillStyle = '#a88b60';
      ctx.fillRect(0, -202, 125, 48);
      ctx.font = '600 21px system-ui';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff0c8';
      ctx.fillText(flower ? 'FLEUR & STAR' : 'BAKERY 01', 62, -171);
      polygon([[-230, -50], [150, -50], [220, -10], [-160, -10]], '#d8b584', '#a88e64');
      polygon([[-160, -10], [220, -10], [220, 70], [-160, 70]], '#bb9c72', '#9d8866');
      polygon([[-230, -50], [-160, -10], [-160, 70], [-230, 30]], '#a58c66');
      for (let i = 0; i < 7; i++) line([[-140 + i * 50, 3], [-140 + i * 50, 63]], '#e5c99c', 3);
      if (flower) {
        for (let i = 0; i < 5; i++) {
          const x = -170 + i * 70;
          polygon([[x - 16, -55], [x + 16, -55], [x + 10, -25], [x - 10, -25]], '#b6bfa0');
          for (let j = 0; j < 5; j++) {
            const px = x + Math.sin(j * 3.5) * 20;
            const py = -83 - j % 2 * 16;
            line([[x, -40], [px, py]], '#78966d', 3);
            ellipse(px, py, 9, 9, ['#cf91a9', '#e4c76c', '#a5a2d4'][i % 3]);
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
    const bob = reduced ? 0 : Math.sin(game.time * 3) * 2;
    ellipse(100, 130, 18, 6, '#536d5228');
    line([[92, 127], [92, 107]], '#596b6b', 7);
    line([[108, 127], [108, 107]], '#596b6b', 7);
    polygon([[84, 107], [86, 72 + bob], [114, 72 + bob], [118, 107]], '#628ea4');
    ellipse(100, 56 + bob, 18, 21, '#ecd1a8');
    ellipse(98, 41 + bob, 20, 10, '#716752');
    ellipse(94, 56 + bob, 2, 3, '#4b5c54');
    ellipse(106, 56 + bob, 2, 3, '#4b5c54');
    line([[86, 74], [115, 74]], '#e5c17c', 5);
    if (state.pets.length) {
      ellipse(155, 119, 22, 14, '#decba3');
      ellipse(169, 108, 15, 14, '#decba3');
      ellipse(173, 106, 2, 2, '#526351');
    }
    ctx.restore();
    label(game.id === 'farm' ? '赤い星で、小さな命を育てる。' : flower ? '気持ちを束ねて、花束に。' : '焼きたてのしあわせ、お届け。', width / 2, height - (height < 350 ? 18 : 135), '#58745f', '#f9f6e4e6', 13);
  }

  function dungeonPoint(x, y) {
    return { x: (x - dungeonLayout.ox) / dungeonLayout.scale, y: (y - dungeonLayout.oy) / dungeonLayout.scale };
  }

  return { camera, project, unproject, resize, drawTown, drawDungeon, drawJob, dungeonPoint };
}
