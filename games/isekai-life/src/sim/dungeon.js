import { randomSource } from './random.js';

export const DUNGEON_LEVELS = [
  { name: 'おさんぽ', hp: 2, damage: 7, speed: 1.4 },
  { name: 'はじめの挑戦', hp: 3, damage: 10, speed: 1.6 },
  { name: 'ふしぎ探検', hp: 4, damage: 13, speed: 1.8 },
  { name: '星の冒険', hp: 5, damage: 16, speed: 2 },
  { name: '達人の道', hp: 6, damage: 19, speed: 2.2 },
];

export function generateFloor(seed, level, floor) {
  const random = randomSource(seed + floor * 7919 + level * 101);
  return Array.from({ length: 4 }, (_, i) => ({
    id: i,
    secret: i === 3,
    opened: i !== 3,
    enemies: Array.from({ length: i === 3 ? 0 : 2 + Math.floor(level / 2) }, (_, j) => ({
      id: `${floor}-${i}-${j}`,
      x: 6 + random() * 7,
      y: 3 + random() * 6,
      hp: DUNGEON_LEVELS[level - 1].hp + Math.floor((floor - 1) / 2),
      phase: 'wander',
      timer: random() * 1.2,
      dx: 0,
      dy: 0,
      loot: Math.min(4, Math.max(0, level - 2) + (random() > 0.7 ? 1 : 0)),
    })),
    chests: i === 3 ? [{ x: 9, y: 5, loot: Math.min(4, level - 1), open: false }] : [],
    pillars: i === 3 ? [] : [{ x: 5 + Math.floor(random() * 4), y: 4 }, { x: 10, y: 8 }],
  }));
}

export function createDungeon(seed, level = 1, equipment = 'stick', hp = 100, help = 0) {
  return {
    seed,
    level,
    floor: 1,
    rooms: generateFloor(seed, level, 1),
    room: 0,
    player: { x: 3, y: 6, hp: Math.max(30, hp), facingX: 1, facingY: 0 },
    equipment,
    help,
    loot: [],
    cooldown: 0,
    dodge: 0,
    dodgeCooldown: 0,
    invulnerable: 0,
    petTimer: 0,
    swing: 0,
    time: 0,
    message: '光る生き物とやさしく力くらべ。出口は右、ひび壁は上。',
    ended: false,
    failed: false,
  };
}

const treasureIds = ['ruby', 'sapphire', 'diamond', 'crown', 'orb'];
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function movable(room, x, y) {
  return x >= 1 && y >= 1 && x <= 15 && y <= 11 && !room.pillars.some((p) => Math.hypot(p.x - x, p.y - y) < 0.8);
}

function move(actor, room, dx, dy) {
  if (movable(room, actor.x + dx, actor.y)) actor.x += dx;
  if (movable(room, actor.x, actor.y + dy)) actor.y += dy;
}

function hurtEnemy(game, enemy, damage) {
  if (enemy.hp <= 0) return;
  enemy.hp -= damage;
  enemy.phase = 'rest';
  enemy.timer = 0.7;
  if (enemy.hp <= 0) {
    game.rooms[game.room].chests.push({ x: enemy.x, y: enemy.y, loot: enemy.loot, open: false });
    game.message = 'なかよしのしるしに宝箱をくれたよ！ 近くでアクション';
  }
}

export function stepDungeon(original, dt, input = {}) {
  const game = structuredClone(original);
  if (game.ended) return game;
  const room = game.rooms[game.room];
  const player = game.player;
  const rules = DUNGEON_LEVELS[game.level - 1];
  game.time += dt;
  for (const field of ['cooldown', 'dodge', 'dodgeCooldown', 'invulnerable', 'swing', 'petTimer']) game[field] = Math.max(0, game[field] - dt);
  let mx = input.x || 0;
  let my = input.y || 0;
  const magnitude = Math.hypot(mx, my);
  if (magnitude > 1) {
    mx /= magnitude;
    my /= magnitude;
  }
  if (magnitude > 0.1) {
    player.facingX = mx;
    player.facingY = my;
  }
  if (input.dodge && game.dodgeCooldown <= 0) {
    game.dodge = 0.28;
    game.invulnerable = 0.45;
    game.dodgeCooldown = 1.2;
  }
  const speed = game.dodge > 0 ? 12 : 4.4;
  move(player, room, mx * speed * dt, my * speed * dt);
  if (input.attack && game.cooldown <= 0) {
    game.cooldown = game.equipment === 'sword' ? 0.35 : 0.48;
    game.swing = 0.23;
    const reach = game.equipment === 'wand' ? 4.5 : 2.3;
    const targets = room.enemies.filter((e) => e.hp > 0 && distance(e, player) < reach);
    for (const enemy of targets) {
      const forward = (enemy.x - player.x) * player.facingX + (enemy.y - player.y) * player.facingY;
      if (forward > -0.6) hurtEnemy(game, enemy, game.equipment === 'sword' ? 2 : 1);
    }
  }
  if (game.help > 0 && game.petTimer <= 0) {
    // The companion only helps with nearby, visible creatures in the current room.
    const target = room.enemies.find((e) => e.hp > 0 && distance(e, player) < 5);
    if (target) {
      hurtEnemy(game, target, 1);
      game.petTimer = Math.max(1.8, 3.8 - game.help * 10);
    }
  }
  for (const enemy of room.enemies) {
    if (enemy.hp <= 0) continue;
    enemy.timer -= dt;
    if (enemy.phase === 'wander' && distance(enemy, player) < 6 && enemy.timer <= 0) {
      const length = Math.max(0.01, distance(enemy, player));
      enemy.dx = (player.x - enemy.x) / length;
      enemy.dy = (player.y - enemy.y) / length;
      enemy.phase = 'warn';
      enemy.timer = 0.8;
    } else if (enemy.phase === 'warn' && enemy.timer <= 0) {
      enemy.phase = 'dash';
      enemy.timer = 0.65;
    } else if (enemy.phase === 'dash') {
      move(enemy, room, enemy.dx * rules.speed * 3 * dt, enemy.dy * rules.speed * 3 * dt);
      if (enemy.timer <= 0) {
        enemy.phase = 'rest';
        enemy.timer = 0.9;
      }
    } else if (enemy.phase === 'rest' && enemy.timer <= 0) {
      enemy.phase = 'wander';
      enemy.timer = 0.4;
    } else if (enemy.phase === 'wander') {
      move(enemy, room, Math.cos(game.time + enemy.x) * dt * 0.4, Math.sin(game.time + enemy.y) * dt * 0.4);
    }
    if (distance(enemy, player) < 0.85 && game.invulnerable <= 0) {
      player.hp -= rules.damage + game.floor - 1;
      game.invulnerable = 1;
      game.message = '突進の前に光るよ。回避して横から近づこう！';
    }
  }
  if (input.action) {
    const chest = room.chests.find((c) => !c.open && distance(c, player) < 2);
    if (chest) {
      chest.open = true;
      game.loot.push(treasureIds[chest.loot]);
      game.message = 'お宝を見つけた！ 帰って売る？ 材料にする？';
    } else if (game.room === 1 && player.y < 2.8 && Math.abs(player.x - 8) < 2) {
      game.rooms[3].opened = true;
      game.room = 3;
      player.x = 8;
      player.y = 10;
      game.message = 'ひび壁の奥に秘密の部屋！';
    } else if (game.room === 3 && player.y > 9.3) {
      game.room = 1;
      player.y = 3;
    } else if (player.x > 13 && room.enemies.every((e) => e.hp <= 0)) {
      if (game.room < 2) {
        game.room++;
        player.x = 2;
        player.y = 6;
        game.message = '次の部屋へ。生き物の光をよく見よう。';
      } else if (game.floor < 5) {
        game.floor++;
        game.rooms = generateFloor(game.seed, game.level, game.floor);
        game.room = 0;
        player.x = 2;
        player.y = 6;
        game.message = `地下${game.floor}階！ 帰還はいつでもできるよ。`;
      } else {
        game.ended = true;
        game.message = '洞窟のいちばん奥に到着！';
      }
    } else if (player.x < 2.7 && game.room > 0 && game.room < 3) {
      game.room--;
      player.x = 13;
    }
  }
  if (input.return) game.ended = true;
  if (player.hp <= 0) {
    game.ended = true;
    game.failed = true;
    game.message = '広場で休もう。今回のお宝は半分持ち帰れたよ。';
  }
  return game;
}
