import { createDungeon, stepDungeon, generateFloor } from '../games/isekai-life/src/sim/dungeon.js';
import { TREASURES, RANKS } from '../games/isekai-life/src/data/content.js';
import { dungeonUnlock } from '../games/isekai-life/src/sim/dungeon.js';
import { ruinsIntent } from '../games/isekai-life/tests/ruins-pilot.mjs';

export function compareRuins(equipment = 'wand', help = 0) {
  console.log(`そらの遺跡：5シード×全難度。装備${equipment}・相棒補助${help}、部屋の情報で移動・攻撃。秘密探索あり。薬代を控除。`);
  for (let level = 1; level <= 10; level++) {
    let seconds = 0;
    let net = 0;
    let clears = 0;
    let medicines = 0;
    let maximum = 0;
    for (let seed = 1; seed <= 5; seed++) {
      let game = createDungeon(seed, level, equipment, 100, help, 'ruins');
      let healing = 0;
      for (let step = 0; step < 12000 && !game.ended; step++) {
        if (game.player.hp < 60) {
          game.player.hp = Math.min(100, game.player.hp + 100);
          healing++;
        }
        game = stepDungeon(game, .1, ruinsIntent(game));
      }
      if (!game.ended) throw new Error(`pilot stuck ${JSON.stringify({ seed, level, floor: game.floor, room: game.room, player: game.player, secret: game.rooms[3], enemies: game.rooms[game.room].enemies, intent: ruinsIntent(game) })}`);
      const loot = game.failed ? game.loot.slice(0, Math.ceil(game.loot.length / 2)) : game.loot;
      const gross = loot.reduce((sum, id) => sum + TREASURES.find((treasure) => treasure.id === id).value, 0);
      const profit = gross - healing * 45000;
      maximum = Math.max(maximum, profit / game.time * 60);
      seconds += game.time;
      net += profit;
      medicines += healing;
      clears += Number(Boolean(game.completed));
    }
    const job = RANKS[dungeonUnlock(level, 'ruins')][2];
    console.log(JSON.stringify({ level, clears, meanSeconds: Math.round(seconds / 5), medicines: medicines / 5, netPerMinute: Math.round(net / seconds * 60), maxSeedPerMinute: Math.round(maximum), jobPerMinute: job, ratio: +(net / seconds * 60 / job).toFixed(2) }));
  }
  console.log('撮影向けの第1階に秘密のあるシード：', Array.from({ length: 30 }, (_, i) => i + 1).filter((seed) => generateFloor(seed, 1, 1, 'ruins')[3].exists));
}

if (process.argv[1]?.endsWith('balance-isekai-ruins.mjs')) compareRuins(process.argv[2] || 'wand', Number(process.argv[3] || 0));
