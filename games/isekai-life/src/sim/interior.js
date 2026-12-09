import { FURNITURE, WALLS, FLOORS } from '../data/furniture.js';

export function roomSize(building) {
  if (building.kind !== 'home') return 0;
  const side = Math.max(building.w, building.h);
  return side >= 4 ? 8 : side >= 3 ? 7 : 5;
}

export function roomOf(building) {
  return building.interior || { wall: 'cream', floor: 'oak', furniture: [] };
}

export function furnitureCells(piece) {
  const item = FURNITURE[piece.item];
  if (!item) return [];
  const w = piece.rotation % 2 ? item.h : item.w;
  const h = piece.rotation % 2 ? item.w : item.h;
  const cells = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) cells.push([piece.x + x, piece.y + y]);
  }
  return cells;
}

export function canPlaceFurniture(building, piece, ignoreId = null) {
  const size = roomSize(building);
  if (!size || !Object.hasOwn(FURNITURE, piece.item) || !Number.isInteger(piece.x) || !Number.isInteger(piece.y) || !Number.isInteger(piece.rotation) || piece.rotation < 0 || piece.rotation > 3) return false;
  const occupied = new Set(roomOf(building).furniture.filter((p) => p.id !== ignoreId).flatMap((p) => furnitureCells(p).map(String)));
  return furnitureCells(piece).every(([x, y]) => x >= 0 && y >= 0 && x < size && y < size && !occupied.has(String([x, y])));
}

// Validation also runs on import: no overlapping, out-of-room, or unknown pieces.
export function validInterior(building) {
  const room = building.interior;
  if (!room || typeof room !== 'object' || Array.isArray(room) || !roomSize(building)) return false;
  if (!Object.hasOwn(WALLS, room.wall) || !Object.hasOwn(FLOORS, room.floor) || !Array.isArray(room.furniture) || room.furniture.length > 64) return false;
  const ids = new Set();
  const occupied = new Set();
  for (const piece of room.furniture) {
    if (!piece || !Number.isSafeInteger(piece.id) || piece.id <= 0 || ids.has(piece.id) || !canPlaceFurniture({ ...building, interior: undefined }, piece)) return false;
    ids.add(piece.id);
    for (const cell of furnitureCells(piece).map(String)) {
      if (occupied.has(cell)) return false;
      occupied.add(cell);
    }
  }
  return true;
}

export function roomStyle(building) {
  const room = roomOf(building);
  const types = new Set(room.furniture.map((p) => p.item));
  if (!types.size) return 0;
  const special = [...types].filter((id) => FURNITURE[id]?.rank).length;
  const coordinated = { cream: 'oak', rose: 'pearl', sky: 'blue', mint: 'walnut' }[room.wall] === room.floor;
  return Math.min(100, types.size * 7 + special * 8 + (coordinated ? 6 : 0));
}

export function interiorBonus(state) {
  const total = state.buildings.reduce((sum, b) => sum + (b.kind === 'home' ? roomStyle(b) : 0), 0);
  return Math.min(4, Math.floor(total / 20));
}

export function interiorComment(building) {
  const room = roomOf(building);
  if (room.furniture.some((p) => FURNITURE[p.item]?.rank)) return 'きらきらの家具！ ここでお茶をのみたいな。';
  if (new Set(room.furniture.map((p) => p.item)).size >= 3) return 'すきなものがいっぱい。あなたらしいおへやだね！';
  return 'ほっとするおへやだね。またあそびにくるね！';
}

export function editInterior(state, action) {
  const fail = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const building = state.buildings.find((b) => b.id === action.buildingId);
  fail(building && roomSize(building), 'おうちをえらんでね');
  const room = structuredClone(roomOf(building));
  building.interior = room;
  state.furniture ??= {};
  const piece = room.furniture.find((p) => p.id === action.id);
  if (action.operation === 'place') {
    fail(Object.hasOwn(FURNITURE, action.item) && state.furniture[action.item] > 0, '宝箱の家具をえらんでね');
    const next = { id: state.nextId, item: action.item, x: action.x, y: action.y, rotation: action.rotation };
    fail(canPlaceFurniture(building, next), '家具がかさなるか、へやの外だよ');
    state.nextId++;
    state.furniture[action.item]--;
    room.furniture.push(next);
    const record = `furnished:${action.item}`;
    if (!state.collection.includes(record)) state.collection.push(record);
  } else if (action.operation === 'move') {
    fail(piece, 'うごかす家具をえらんでね');
    const next = { ...piece, x: action.x, y: action.y, rotation: action.rotation };
    fail(canPlaceFurniture(building, next, piece.id), '家具がかさなるか、へやの外だよ');
    Object.assign(piece, next);
  } else if (action.operation === 'store') {
    fail(piece, 'しまう家具をえらんでね');
    state.furniture[piece.item] = (state.furniture[piece.item] || 0) + 1;
    room.furniture = room.furniture.filter((p) => p.id !== piece.id);
  } else fail(action.operation === 'style', 'もようがえをえらんでね');
  room.wall = action.wall ?? room.wall;
  room.floor = action.floor ?? room.floor;
  fail(validInterior(building), 'へやの色と家具をたしかめてね');
}
