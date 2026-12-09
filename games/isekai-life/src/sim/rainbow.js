import { nextRandom } from './random.js';

// Numbers and names accompany colors so the order never depends on color alone.
export const RAINBOW_COLORS = [
  { name: 'あか', color: '#e87885' },
  { name: 'だいだい', color: '#e9a35f' },
  { name: 'きいろ', color: '#edcf65' },
  { name: 'みどり', color: '#75bd94' },
  { name: 'あお', color: '#69b6d8' },
  { name: 'あい', color: '#898bd0' },
  { name: 'むらさき', color: '#bb8bcb' },
];

function shuffle(game, values) {
  for (let i = values.length - 1; i > 0; i--) {
    const [seed, random] = nextRandom(game.seed);
    game.seed = seed;
    const j = Math.floor(random * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

function populate(game) {
  const spots = shuffle(game, Array.from({ length: 9 }, (_, i) => i).filter((i) => i !== game.island));
  game.fragments = Array(9).fill(null);
  shuffle(game, RAINBOW_COLORS.map((_, i) => i)).forEach((color, i) => {
    game.fragments[spots[i]] = color;
  });
  game.colorOrder = shuffle(game, RAINBOW_COLORS.map((_, i) => i));
  game.collected = 0;
}

export function setupRainbow(game) {
  game.island = 4;
  game.hopFrom = 4;
  game.hopRemaining = 0;
  game.hopDuration = Math.max(.3, .48 - game.help * .6);
  game.rainbows = 0;
  game.celebration = 0;
  game.rainbowRoute = [];
  populate(game);
  game.message = 'つぎの色の小島へ、ぴょん！ まちがえてもだいじょうぶ。';
}

function collect(game) {
  const color = game.fragments[game.island];
  if (color === null) return;
  if (color !== game.colorOrder[game.collected]) {
    game.message = 'ちがう色だよ。つぎの色を見てみよう！';
    return;
  }
  game.fragments[game.island] = null;
  game.collected++;
  game.success++;
  game.combo++;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.message = `${RAINBOW_COLORS[color].name}をみつけた！ つぎの色へ、ぴょん！`;
  if (game.collected === game.colorOrder.length) {
    game.rainbows++;
    game.celebration = 1.8;
    game.rainbowRoute = [];
    game.message = `にじが かんせい！ ${game.rainbows}本めのにじだよ！`;
  }
}

// Every island connects to its horizontal/vertical neighbors. There is no falling state.
export function stepRainbow(game, dt, action) {
  game.hopRemaining = Math.max(0, game.hopRemaining - dt);
  if (game.celebration > 0) {
    game.celebration = Math.max(0, game.celebration - dt);
    if (game.celebration === 0) {
      populate(game);
      game.message = 'つぎのにじをつくろう！ 色のじゅんを見てね。';
    }
    return;
  }
  if (action.type === 'island' && Number.isInteger(action.value) && action.value >= 0 && action.value < 9) {
    const destination = action.value;
    let position = game.island;
    game.rainbowRoute = [];
    while (position !== destination) {
      position += position % 3 !== destination % 3 ? Math.sign(destination % 3 - position % 3) : Math.sign(destination - position) * 3;
      game.rainbowRoute.push(position);
    }
  }
  if (game.hopRemaining > 0) return;
  let next = game.rainbowRoute.shift();
  if (action.type === 'hop') {
    game.rainbowRoute = [];
    if (!Number.isInteger(action.value) || action.value < 0 || action.value > 3) return;
    const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const direction = directions[action.value];
    if (!direction) return;
    const x = game.island % 3 + direction[0];
    const y = Math.floor(game.island / 3) + direction[1];
    if (x < 0 || x > 2 || y < 0 || y > 2) return;
    next = y * 3 + x;
  }
  if (next === undefined) return;
  game.hopFrom = game.island;
  game.island = next;
  game.hopRemaining = game.hopDuration;
  collect(game);
}

export function spaceportReady(state) {
  return state.buildings.some((building) => building.recipe === 'spaceport');
}
