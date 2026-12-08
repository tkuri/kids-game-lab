import { nextRandom } from './random.js';

export const DELIVERY_MAP = [
  '.........',
  '.##...##.',
  '....#....',
  '.#.....#.',
  '....#....',
  '.##...##.',
  '.........',
];
export const DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export function deliveryRoute(start, destination) {
  const queue = [{ ...start, route: [] }];
  const seen = new Set([`${start.x},${start.y}`]);
  for (const point of queue) {
    if (point.x === destination.x && point.y === destination.y) return point.route;
    DIRECTIONS.forEach(([dx, dy], direction) => {
      const x = point.x + dx;
      const y = point.y + dy;
      const key = `${x},${y}`;
      if (DELIVERY_MAP[y]?.[x] !== '.' || seen.has(key)) return;
      seen.add(key);
      queue.push({ x, y, route: [...point.route, direction] });
    });
  }
  return [];
}

function roll(game, max) {
  const [seed, random] = nextRandom(game.seed);
  game.seed = seed;
  return Math.floor(random * max);
}

function parcels(game) {
  // Every destination lies on the connected road network, in distinct neighborhoods.
  const spots = [[0, 0], [4, 0], [8, 0], [8, 3], [8, 6], [4, 6], [0, 6], [0, 3]];
  game.parcels = spots.map(([x, y], i) => {
    // A new round starts at a different doorstep, so the nearest destination is never underfoot.
    if (x === game.courier.x && y === game.courier.y) {
      const [dx, dy] = DIRECTIONS.find(([dx, dy]) => DELIVERY_MAP[y + dy]?.[x + dx] === '.');
      x += dx;
      y += dy;
    }
    return { x, y, label: i + 1, delivered: false };
  });
  const offset = roll(game, spots.length);
  game.parcels.forEach((parcel, i) => { parcel.label = (i + offset) % spots.length + 1; });
}

function excavationBoard(game) {
  const cells = Array.from({ length: 30 }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) {
    const j = roll(game, i + 1);
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  game.rocks = Array.from({ length: 30 }, (_, i) => ({
    gem: cells.slice(0, 5).includes(i),
    fragile: cells.slice(5, 11).includes(i),
    dug: false,
    scanned: false,
  }));
  game.tool = 'scan';
}

// 3 means distance 0–1, 2 means distance 2, 1 means distance 3, 0 means farther.
export function rockGlow(game, index) {
  let distance = Infinity;
  game.rocks.forEach((rock, i) => {
    if (rock.gem && !rock.dug) {
      distance = Math.min(distance, Math.abs(i % 6 - index % 6) + Math.abs(Math.floor(i / 6) - Math.floor(index / 6)));
    }
  });
  return Math.max(0, 4 - Math.max(1, distance));
}

export function rotatePipe(mask) {
  return ((mask << 1) & 15) | (mask >> 3);
}

function repairBoard(game) {
  const path = [4];
  let row = 1;
  for (let col = 0; col < 4; col++) {
    const nextRow = col === 3 ? 1 : roll(game, 3);
    while (row !== nextRow) {
      row += Math.sign(nextRow - row);
      path.push(row * 4 + col);
    }
    if (col < 3) path.push(row * 4 + col + 1);
  }
  const solution = Array(12).fill(0);
  solution[4] |= 8;
  solution[7] |= 2;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const direction = b === a + 4 ? 2 : b === a - 4 ? 0 : 1;
    solution[a] |= 1 << direction;
    solution[b] |= 1 << ((direction + 2) % 4);
  }
  game.solution = solution;
  game.pipes = solution.map((mask) => {
    let pipe = mask || (roll(game, 2) ? 3 : 5);
    const turns = roll(game, 4);
    for (let i = 0; i < turns; i++) pipe = rotatePipe(pipe);
    return pipe;
  });
  game.fixed = -1;
}

export function poweredPipes(game) {
  if (!(game.pipes[4] & 8)) return [];
  const powered = [4];
  for (let i = 0; i < powered.length; i++) {
    const cell = powered[i];
    DIRECTIONS.forEach(([dx, dy], direction) => {
      const x = cell % 4 + dx;
      const y = Math.floor(cell / 4) + dy;
      const neighbor = y * 4 + x;
      if (x < 0 || x >= 4 || y < 0 || y >= 3 || powered.includes(neighbor)) return;
      if ((game.pipes[cell] & (1 << direction)) && (game.pipes[neighbor] & (1 << ((direction + 2) % 4)))) powered.push(neighbor);
    });
  }
  return powered;
}

export function setupPlanetJob(game) {
  game.cooldown = 0;
  game.helpTimer = 0;
  if (game.id === 'delivery') {
    game.courier = { x: 4, y: 3 };
    game.steps = 0;
    game.route = [];
    parcels(game);
  }
  if (game.id === 'excavation') excavationBoard(game);
  if (game.id === 'repair') repairBoard(game);
}

function complete(game, message) {
  game.success++;
  game.combo++;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.message = message;
}

function miss(game, message) {
  game.mistakes++;
  game.combo = 0;
  game.message = message;
}

export function stepPlanetJob(game, dt, action) {
  game.cooldown = Math.max(0, game.cooldown - dt);
  game.helpTimer += dt;
  if (game.id === 'delivery' && action.type === 'destination') {
    const parcel = game.parcels[action.value];
    if (parcel && !parcel.delivered) game.route = deliveryRoute(game.courier, parcel);
  }
  if (game.id === 'delivery' && action.type === 'move') game.route = [];
  if (game.id === 'delivery' && game.route.length && game.cooldown === 0) action = { type: 'move', value: game.route.shift() };
  if (game.id === 'delivery' && action.type === 'move' && game.cooldown === 0) {
    const direction = DIRECTIONS[action.value];
    if (!direction) return;
    const x = game.courier.x + direction[0];
    const y = game.courier.y + direction[1];
    game.cooldown = Math.max(.35, .65 - game.help);
    if (DELIVERY_MAP[y]?.[x] !== '.') {
      game.message = '緑の区画は通れないよ。道をまわろう';
      return;
    }
    game.courier = { x, y };
    game.steps++;
    const parcel = game.parcels.find((p) => !p.delivered && p.x === x && p.y === y);
    if (parcel) {
      parcel.delivered = true;
      complete(game, `${parcel.label}ばんへお届け！ 次はどこへ行こう？`);
      if (game.parcels.every((p) => p.delivered)) {
        parcels(game);
        game.message = 'ひと回り、おつかれさま！ 新しい荷物がとどいたよ';
      }
    }
  }
  if (game.id === 'excavation') {
    if (action.type === 'tool' && ['scan', 'dig'].includes(action.value)) game.tool = action.value;
    const rock = game.rocks[action.value];
    if (action.type === 'rock' && rock && !rock.dug && game.cooldown === 0) {
      game.cooldown = game.tool === 'scan' ? .4 : 1;
      if (game.tool === 'scan') {
        rock.scanned = true;
        game.message = `光${rockGlow(game, action.value)}。近くの光とくらべてみよう`;
      } else if (rock.fragile) {
        rock.dug = true;
        game.remaining = Math.max(0, game.remaining - 3);
        miss(game, 'ひびの岩がくずれた！ おそうじに3秒。次はさけよう');
      } else {
        rock.dug = true;
        if (rock.gem) complete(game, 'きらり！ 宝石を発見！');
        else game.message = 'ここは空っぽ。まわりの光をくらべよう';
        if (game.rocks.filter((r) => r.gem).every((r) => r.dug)) {
          excavationBoard(game);
          game.message = '5この宝石を発見！ 次の岩場へすすもう';
        }
      }
    }
    if (game.help > 0 && game.helpTimer >= 20 - game.help * 50) {
      const gem = game.rocks.find((r) => r.gem && !r.dug && !r.scanned);
      if (gem) gem.scanned = true;
      game.helpTimer = 0;
      game.message = '相棒が光のつよい場所をしらべてくれたよ！';
    }
  }
  if (game.id === 'repair') {
    if (action.type === 'pipe' && Number.isInteger(action.value) && action.value >= 0 && action.value < 12 && game.cooldown === 0) {
      game.pipes[action.value] = rotatePipe(game.pipes[action.value]);
    }
    if (action.type === 'power' && game.cooldown === 0) {
      if (poweredPipes(game).includes(7) && (game.pipes[7] & 2)) {
        complete(game, '電気がとおった！ ロボットもにっこり。次の修理へ！');
        repairBoard(game);
        game.cooldown = 1;
      } else miss(game, 'まだつながっていないよ。金色の電気の先を見てみよう');
    }
    if (game.help > 0 && game.helpTimer >= 20 - game.help * 50) {
      const index = game.solution.findIndex((mask, i) => mask && game.pipes[i] !== mask);
      if (index >= 0) {
        game.pipes[index] = game.solution[index];
        game.fixed = index;
      }
      game.helpTimer = 0;
      game.message = '相棒が部品を1こ、つないでくれたよ！';
    }
  }
}
