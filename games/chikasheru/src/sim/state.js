// A new save. Normal mode starts small; creator mode has everything.
import { FURNITURE, WALLS, FLOORS, LIGHTS, CONNECTORS, TOOLS } from '../data/catalog.js';
import { OUTFITS, ACCESSORIES, SHOES, BLUEPRINT_ORDER } from '../data/world.js';
import { createBase, placeVeins } from './base.js';
import { createSky } from './sky.js';

export const SAVE_VERSION = 1;

export function defaultLook() {
  return {
    hair: 'pony', hairColor: '#6b4128', outfit: 'hoodie', outfitColor: '#fff4e6',
    acc: 'none', shoes: 'sneakers', name: '',
  };
}

export function createState(mode = 'normal', seed = 1) {
  const creator = mode === 'creator';
  const state = {
    version: SAVE_VERSION,
    mode,
    seed: seed >>> 0,
    money: creator ? 0 : 1000,
    day: 1,
    hour: 8,
    base: createBase(),
    sky: createSky(),
    ownShops: [],
    inv: {
      furniture: {},
      treasures: {},
      connectors: {},
      secretDoors: 0,
      walls: ['cream'],
      floors: ['wood'],
      lights: ['warm', 'white'],
      tools: ['shovel'],
      outfits: ['hoodie'],
      accs: ['none'],
      shoes: ['sneakers'],
      dishes: {},
      blueprints: [],
      seeds: 2,
      map: null,
    },
    player: { look: defaultLook(), f: 0, x: 14.5, where: 'base', townX: 260 },
    garage: { cars: [], current: null, riding: false },
    pets: [],
    people: {},
    jobs: {},
    dig: { count: 0, found: {} },
    missions: { done: [] },
    collection: { furniture: [], treasures: [], dishes: [], flowers: [], pets: [], outfits: ['hoodie'] },
    achievements: [],
    stats: {
      driveDistance: 0, jobs: 0, played: 0, photos: 0, heists: 0, invites: 0, crafted: 0,
      gameBest: 0, danceBest: 0, sleeps: 0, skyVisits: 0, flights: 0, skyExpanded: 0,
      goodsMade: 0, staffHired: 0,
    },
    daily: { day: 1, park: [], islands: [], puffs: [], puffOrigin: null, heist: false, radar: false, visitors: [], talked: [] },
    garden: {},
  };
  if (creator) unlockEverything(state);
  state.dig.veins = placeVeins(state.seed, state.base);
  for (const it of state.base.items) addToCollection(state, 'furniture', it.id);
  return state;
}

export function unlockEverything(state) {
  state.inv.walls = Object.keys(WALLS);
  state.inv.floors = Object.keys(FLOORS);
  state.inv.lights = Object.keys(LIGHTS);
  state.inv.tools = TOOLS.map((t) => t.id);
  state.inv.outfits = Object.keys(OUTFITS);
  state.inv.accs = Object.keys(ACCESSORIES);
  state.inv.shoes = Object.keys(SHOES);
  state.inv.blueprints = BLUEPRINT_ORDER.slice();
  state.inv.secretDoors = 99;
  for (const id of Object.keys(CONNECTORS)) state.inv.connectors[id] = 99;
  void FURNITURE;
}

export function addToCollection(state, kind, id) {
  const list = state.collection[kind];
  if (list && !list.includes(id)) {
    list.push(id);
    return true;
  }
  return false;
}

// Creator mode never runs out; normal mode counts what you own.
export function ownedCount(state, id) {
  if (state.mode === 'creator') return Infinity;
  return state.inv.furniture[id] || 0;
}
