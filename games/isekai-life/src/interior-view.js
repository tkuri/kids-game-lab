import { FURNITURE, WALLS, FLOORS } from './data/furniture.js';
import { roomSize, roomOf, furnitureCells, canPlaceFurniture } from './sim/interior.js';

const polygon = (points, fill, extra = '') => `<polygon points="${points.map((p) => p.join(',')).join(' ')}" fill="${fill}" ${extra}/>`;

// Furniture uses local coordinates, so its front and all details rotate together.
function furnitureArt(piece, project) {
  const item = FURNITURE[piece.item];
  const point = (x, y, z = 0) => {
    const rotated = [
      [x, y], [item.h - y, x], [item.w - x, item.h - y], [y, item.w - x],
    ][piece.rotation];
    return project(piece.x + rotated[0], piece.y + rotated[1], z);
  };
  const surface = (x, y, w, h, z, color) => polygon([point(x, y, z), point(x + w, y, z), point(x + w, y + h, z), point(x, y + h, z)], color, 'stroke="#574e4a35" stroke-width=".7"');
  const box = (x, y, w, h, z, color) => {
    return polygon([point(x, y + h), point(x + w, y + h), point(x + w, y + h, z), point(x, y + h, z)], color, 'stroke="#574e4a50"')
      + polygon([point(x + w, y), point(x + w, y + h), point(x + w, y + h, z), point(x + w, y, z)], color, 'stroke="#574e4a50"')
      + surface(x, y, w, h, z, color);
  };
  const line = (a, b, color, width = 2) => `<path d="M${point(...a)} L${point(...b)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
  const orb = (x, y, z, rx, ry, color) => {
    const [cx, cy] = point(x, y, z);
    return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${color}"/>`;
  };
  const text = (x, y, z, value, color = '#fff3ca', size = 12) => {
    const [sx, sy] = point(x, y, z);
    return `<text x="${sx}" y="${sy}" text-anchor="middle" fill="${color}" font-size="${size}">${value}</text>`;
  };
  const c = item.color;
  let art = '';
  if (['bed', 'canopy'].includes(item.shape)) {
    art = box(.12, .12, item.w - .24, item.h - .24, 11, '#a58062');
    art += box(.15, .15, item.w - .3, item.h - .3, 16, c);
    art += surface(.24, .24, item.w - .48, .42, 17, '#fff4df');
    art += surface(.18, .85, item.w - .36, item.h - 1.04, 18, c);
    art += line([.2, 1, 19], [item.w - .2, 1, 19], '#ece0c7');
    if (item.shape === 'canopy') {
      for (const x of [.14, item.w - .14]) {
        for (const y of [.14, item.h - .14]) art += line([x, y, 0], [x, y, 58], '#b29565', 2.5);
      }
      art += surface(.05, .05, item.w - .1, item.h - .1, 58, '#e8cfe4cc');
      art += text(1, .2, 59, '✦');
    }
  } else if (['table', 'chair', 'sofa'].includes(item.shape)) {
    for (const x of [.23, item.w - .23]) {
      for (const y of [.23, item.h - .23]) art += line([x, y, 0], [x, y, 19], '#9b7958', 3);
    }
    art += box(.12, .13, item.w - .24, item.h - .26, item.shape === 'table' ? 22 : 13, c);
    if (item.shape !== 'table') art += box(.12, .1, item.w - .24, .18, 32, c);
    if (item.shape === 'sofa') {
      art += box(.1, .15, .2, .7, 23, '#98b9b5');
      art += box(1.7, .15, .2, .7, 23, '#98b9b5');
      art += surface(.4, .36, .46, .45, 15, '#e1d0b2');
      art += surface(1.12, .36, .46, .45, 15, '#bed3ca');
    }
    if (item.shape === 'table') art += orb(1, .5, 24, 7, 3, '#faf0d7') + text(1, .5, 26, '❀', '#b98d9f', 12);
  } else if (item.shape === 'shelf') {
    art = box(.12, .12, 1.76, .65, 44, c);
    for (const z of [12, 25, 38]) {
      art += line([.2, .79, z - 6], [1.8, .79, z - 6], '#f0cf99');
      for (let i = 0; i < 7; i++) art += line([.27 + i * .22, .8, z - 4], [.27 + i * .22, .8, z + 3], ['#d4afb8', '#8bb5b2', '#e8ce92'][i % 3], 4);
    }
  } else if (item.shape === 'rug') {
    art = surface(.08, .08, 1.84, 1.84, 1, c);
    art += surface(.22, .22, 1.56, 1.56, 2, '#d7b9c7');
    art += text(1, 1.2, 3, '❀', '#fff2d8', 26);
  } else if (['plant', 'flowers'].includes(item.shape)) {
    art = box(.25, .25, .5, .5, 10, '#bd8e70');
    art += line([.5, .5, 10], [.5, .5, 34], '#6e9169');
    for (let i = 0; i < 5; i++) art += orb(.5 + Math.cos(i * 2.4) * .2, .5 + Math.sin(i * 2.4) * .2, 22 + i * 3, 7, 4, '#82aa79');
    if (item.shape === 'flowers') art += text(.5, .5, 32, '✿', c, 24);
  } else if (item.shape === 'lamp') {
    art = orb(.5, .5, 1, 10, 4, '#9c815b') + line([.5, .5, 0], [.5, .5, 35], '#a68b5e', 3);
    art += box(.16, .16, .68, .68, 39, '#efda9c') + orb(.5, .5, 39, 8, 4, '#fff2c2');
  } else if (item.shape === 'clock') {
    art = box(.2, .25, .6, .5, 28, c);
    art += orb(.5, .7, 24, 8, 9, '#fff5db');
    art += line([.5, .7, 24], [.5, .7, 30], '#667e79', 1.5);
    art += line([.5, .7, 24], [.7, .7, 24], '#667e79', 1.5);
  } else if (item.shape === 'piano') {
    for (const [x, y] of [[.3, .3], [1.6, .3], [1.3, 1.7]]) art += line([x, y, 0], [x, y, 22], c, 4);
    art += box(.16, .12, 1.65, 1.5, 25, c);
    art += surface(.2, 1.25, 1.55, .35, 26, '#fff3dc');
    for (let i = 0; i < 10; i++) art += line([.25 + i * .15, 1.25, 27], [.25 + i * .15, 1.5, 27], '#536074', 1.5);
    art += polygon([point(.18, .12, 26), point(1.8, .12, 49), point(1.8, 1.18, 49), point(.18, 1.18, 26)], '#617189', 'stroke="#d3ba87"');
  } else if (item.shape === 'aquarium') {
    art = box(.12, .12, 1.76, .76, 8, '#9c856b') + box(.12, .12, 1.76, .76, 36, '#a4daddb8');
    art += surface(.15, .15, 1.7, .7, 37, '#d5f0e7b0');
    art += text(.65, .8, 20, '◂', '#edbc7d', 17) + text(1.3, .8, 16, '▸', '#df9ab0', 16);
    art += line([.3, .7, 8], [.4, .7, 22], '#7baa89', 2);
  } else {
    const middle = item.w / 2;
    art = line([middle, item.h / 2, 65], [middle, item.h / 2, 48], '#bca471', 2);
    art += orb(middle, item.h / 2, 48, item.w * 13, 6, '#bfa9d2');
    const colors = item.shape === 'chandelier' ? ['#e4a7b9', '#e5c987', '#a9cfb0', '#91c7d3', '#b5a4da'] : ['#f7dfa1', '#c3c9eb', '#f7dfa1'];
    colors.forEach((color, i) => {
      const x = .2 + i / Math.max(1, colors.length - 1) * (item.w - .4);
      art += line([x, item.h / 2, 48], [x, item.h / 2, 33], '#c2b18e', 1);
      art += text(x, item.h / 2, 28, '✦', color, 16);
    });
    art += orb(middle, item.h / 2, 45, item.w * 22, 22, '#f9dfaa19');
  }
  return art;
}

export function furnitureIcon(id) {
  const project = (x, y, z = 0) => [52 + (x - y) * 20, 48 + (x + y) * 10 - z * .6];
  return `<svg viewBox="0 0 110 90" aria-hidden="true">${furnitureArt({ item: id, x: 0, y: 0, rotation: 0 }, project)}</svg>`;
}

export function roomView(building, draft, visitor) {
  const size = roomSize(building);
  const room = roomOf(building);
  const wall = WALLS[draft.wall].color;
  const floor = FLOORS[draft.floor].color;
  const scale = 230 / size;
  const project = (x, y, z = 0) => [320 + (x - y) * scale, 174 + (x + y) * scale * .5 - z];
  const surface = (x, y, w, h, color, extra = '') => polygon([project(x, y), project(x + w, y), project(x + w, y + h), project(x, y + h)], color, extra);
  let art = `<ellipse cx="320" cy="410" rx="245" ry="66" fill="#556e6512"/>`;
  art += polygon([project(0, 0), project(size, 0), project(size, 0, 110), project(0, 0, 110)], wall, 'stroke="#bcbaa9"');
  art += polygon([project(0, 0), project(0, size), project(0, size, 110), project(0, 0, 110)], wall, 'stroke="#bcbaa9"');
  // A window, skirting boards and a thick foundation make the empty room a home.
  art += polygon([project(size * .56, 0, 34), project(size * .84, 0, 34), project(size * .84, 0, 90), project(size * .56, 0, 90)], '#c7e4e2', 'stroke="#fff8e6" stroke-width="6"');
  art += `<path d="M${project(size * .7, 0, 34)} L${project(size * .7, 0, 90)}" stroke="#fff8e6" stroke-width="3"/>`;
  art += polygon([project(0, size), project(size, size), project(size, 0), project(size, 0, -12), project(size, size, -12), project(0, size, -12)], '#a88b71');
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      art += surface(x, y, 1, 1, floor, `stroke="#795e4633" stroke-width=".8" data-action="roomCell" data-id="${x},${y}"`);
      art += `<path d="M${project(x + .15, y + .35)} L${project(x + .8, y + .35)}" stroke="#fff9e71c" pointer-events="none"/>`;
    }
  }
  art += `<path d="M${project(0, size, 4)} L${project(0, 0, 4)} L${project(size, 0, 4)}" stroke="#fff3df" stroke-width="5" fill="none" pointer-events="none"/>`;
  const pieces = room.furniture.filter((p) => p.id !== draft.piece?.id);
  if (draft.piece && !draft.store) pieces.push(draft.piece);
  if (draft.piece && !draft.store) {
    const valid = canPlaceFurniture(building, draft.piece, draft.piece.id);
    for (const [x, y] of furnitureCells(draft.piece)) art += surface(x, y, 1, 1, valid ? '#a3d8b6' : '#e8a7a1', 'stroke="#fff5de" stroke-width="2" pointer-events="none"');
  }
  pieces.sort((a, b) => a.x + a.y - b.x - b.y).forEach((piece) => {
    const selected = piece === draft.piece;
    art += `<g ${selected ? 'opacity=".75" pointer-events="none"' : `data-action="roomSelect" data-id="${piece.id}" class="room-piece"`}><title>${FURNITURE[piece.item].name}</title>${furnitureArt(piece, project)}</g>`;
  });
  if (visitor) {
    const [x, y] = project(size - .5, size - .5);
    art += `<g class="room-visitor"><ellipse cx="${x}" cy="${y}" rx="13" ry="5" fill="#6a715927"/><path d="M${x - 10} ${y - 4} Q${x} ${y - 42} ${x + 10} ${y - 4}" fill="#b786aa"/><circle cx="${x}" cy="${y - 35}" r="10" fill="#f2d3ad"/><path d="M${x - 11} ${y - 36} Q${x - 10} ${y - 56} ${x + 10} ${y - 37}" fill="#795e65"/><text x="${x + 14}" y="${y - 40}" fill="#ac86a0" font-size="16">♪</text></g>`;
  }
  return `<svg viewBox="0 0 640 495" aria-label="${size}かける${size}マスのへや。家具をえらんで床をタップ" role="img">${art}</svg>`;
}
