import { randomSource } from './random.js';

export const DUNGEON_LEVELS = [
  { name: 'おさんぽ', hp: 2, damage: 7, speed: 1.4 },
  { name: 'はじめの挑戦', hp: 3, damage: 10, speed: 1.6 },
  { name: 'ふしぎ探検', hp: 4, damage: 13, speed: 1.8 },
  { name: '星の冒険', hp: 5, damage: 16, speed: 2 },
  { name: '達人の道', hp: 6, damage: 19, speed: 2.2 },
  { name: '月の道', hp: 7, damage: 21, speed: 2.3 },
  { name: 'にじの道', hp: 8, damage: 23, speed: 2.4 },
  { name: 'すい星の道', hp: 9, damage: 25, speed: 2.5 },
  { name: '星のきわみ', hp: 11, damage: 27, speed: 2.6 },
  { name: 'たいようの試練', hp: 13, damage: 29, speed: 2.8 },
];

export const DUNGEONS = {
  cave: { name: 'ほしあかりの洞窟', text: '光の予告からまっすぐ突進。ひび壁の奥にひみつ。' },
  forest: { name: 'スライムの森', text: 'ぬかるみは足がゆっくり。スライムは横からぴょん！' },
  ruins: { name: 'そらの遺跡', text: '色のスイッチ → かぎ → とびら。光の床は「わたれる」を見てね。5階にばんにん！', rank: 3 },
};

const treasurePairs = [
  ['ruby', 'sapphire'], ['amber', 'diamond'], ['diamond', 'crown'],
  ['silver', 'orb'], ['crown', 'rainbow'], ['moon', 'dragonOrb'],
  ['rainbow', 'comet'], ['dragonOrb', 'comet'], ['comet', 'starCrystal'],
  ['starCrystal', 'sun'],
];

export function dungeonUnlock(level, kind = 'cave') {
  return Math.max(DUNGEONS[kind]?.rank || 0, level <= 5 ? 0 : level <= 7 ? 3 : level <= 9 ? 4 : 5);
}

export function treasureFor(level, floor, roll, kind = 'cave') {
  const rareChance = Math.min(.8, .15 + level * .035 + (floor - 1) * .06);
  const id = treasurePairs[level - 1][roll < rareChance ? 1 : 0];
  return kind === 'ruins' ? ({ moon: 'skyFeather', dragonOrb: 'windBell', starCrystal: 'skyHeart' }[id] || id) : id;
}

export function generateFloor(seed, level, floor, kind = 'cave') {
  const random = randomSource(seed + floor * 7919 + (kind === 'forest' ? 5101 : kind === 'ruins' ? 9127 : 0));
  const rooms = Array.from({ length: 4 }, (_, i) => ({
    id: i,
    secret: i === 3,
    opened: i !== 3,
    reward: treasureFor(level, floor, random(), kind),
    // Draw every slot before selecting enemies so a difficulty change preserves treasure rolls.
    enemies: Array.from({ length: i === 3 ? 0 : 7 }, (_, j) => ({
      id: `${floor}-${i}-${j}`,
      species: kind === 'ruins' ? (j % 2 ? 'windling' : 'pebble') : kind === 'forest' ? 'slime' : 'mote',
      x: 6 + random() * 7,
      y: 3 + random() * 6,
      hp: DUNGEON_LEVELS[level - 1].hp + Math.floor((floor - 1) / 2) + (kind === 'ruins' ? 4 : 0),
      phase: 'wander',
      timer: random() * 1.2,
      dx: 0,
      dy: 0,
      loot: level === 1 ? 'smallGem' : level === 2 ? 'silverPiece' : 'goldOre',
    })).slice(0, 2 + Math.floor(level / 2)),
    chests: i === 3 ? [{ x: 9, y: 5, loot: treasureFor(level, floor, random(), kind), open: false }] :
      i === 0 ? [{ x: 3, y: 2, loot: treasureFor(level, floor, random(), kind), open: false, locked: true }] : [],
    switch: i === 0 ? { x: 3, y: 9, on: false } : null,
    mud: kind === 'forest' && i !== 3 ? [{ x: 6, y: 5, r: 1.6 }, { x: 11, y: 7, r: 1.4 }] : [],
    pillars: i === 3 ? [] : [{ x: 5 + Math.floor(random() * 4), y: 4 }, { x: 10, y: 8 }],
  }));
  if (kind === 'ruins') prepareRuins(rooms, random, floor);
  return rooms;
}

export const RUIN_COLORS = [
  { name: 'あお・まる', color: '#84d9ef', symbol: '●' },
  { name: 'もも・ひしがた', color: '#efb4d4', symbol: '◆' },
  { name: 'きいろ・ほし', color: '#f7d77f', symbol: '★' },
];

function prepareRuins(rooms, random, floor) {
  // Always draw all three mechanism slots, regardless of enemy count or secret presence.
  const secretRoll = random();
  const keyRoll = random();
  const rhythmRoll = random();
  const color = (floor - 1) % RUIN_COLORS.length;
  rooms[0].chests = [];
  rooms[0].switch = { x: 3, y: 9, on: false, color };
  rooms[0].key = { x: 3, y: keyRoll < .5 ? 2 : 3, taken: false, color };
  rooms[0].door = { x: 8, y: 6, open: false, color };
  rooms[0].pillars = [{ x: 11, y: 3 }, { x: 12, y: 9 }];
  rooms[1].lightFloor = { x: 7, w: 2, period: 4, solid: 2.6, offset: Math.floor(rhythmRoll * 4) };
  rooms[1].pillars = [{ x: 4, y: 3 }, { x: 12, y: 9 }];
  rooms[3].exists = secretRoll < .22;
  if (!rooms[3].exists) rooms[3].chests = [];
  else rooms[3].chests[0] = { x: 9, y: 5, loot: 'smallGem', open: false, healing: true };
  for (const room of rooms) {
    // Keep all spawns on stone, clear of the partition, light bridge and pillars.
    room.enemies.forEach((enemy, i) => {
      const [x, y] = [[10, 3], [12, 5], [10, 7], [10, 9], [13, 3], [12, 7], [13, 10]][i];
      enemy.x = x + (enemy.x - 9.5) * .02;
      enemy.y = y + (enemy.y - 6) * .02;
      enemy.loot = 'smallGem';
      enemy.maxHp = enemy.hp;
    });
  }
  if (floor === 5) {
    const guardian = rooms[2].enemies[0];
    guardian.species = 'guardian';
    guardian.hp *= 4;
    guardian.maxHp = guardian.hp;
    guardian.x = 10;
    guardian.y = 6;
    rooms[2].enemies = [guardian];
    rooms[2].pillars = [{ x: 6, y: 3 }, { x: 6, y: 9 }];
  }
}

export function lightFloorState(game, room = game.rooms[game.room]) {
  const floor = room.lightFloor;
  if (!floor) return null;
  const beat = (game.time + floor.offset) % floor.period;
  return { solid: beat < floor.solid, remaining: (beat < floor.solid ? floor.solid : floor.period) - beat };
}

export function createDungeon(seed, level = 1, equipment = 'stick', hp = 100, help = 0, kind = 'cave', entryCache = true) {
  if (!Number.isInteger(level) || level < 1 || level > 10 || !Object.hasOwn(DUNGEONS, kind)) throw new Error('冒険とレベルをえらんでね');
  const rooms = generateFloor(seed, level, 1, kind);
  if (kind === 'ruins') {
    entryCache = false;
  } else if (entryCache) {
    rooms[0].chests[0].loot = kind === 'forest' ? 'sapphire' : 'ruby';
    rooms[0].chests[0].entryCache = true;
  } else {
    rooms[0].chests = [];
    rooms[0].switch = null;
  }
  return {
    seed,
    level,
    kind,
    seen: [],
    floor: 1,
    rooms,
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
    message: entryCache ? '左下のスイッチで、左上の宝箱がひらくよ。近くでアクション！' : DUNGEONS[kind].text,
    ended: false,
    failed: false,
  };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function movable(room, x, y) {
  const doorBlocks = room.door && Math.abs(x - room.door.x) < .6 && (!room.door.open || y < 4.5 || y > 7.5);
  return x >= 1 && y >= 1 && x <= 15 && y <= 11 && !doorBlocks && !room.pillars.some((p) => Math.hypot(p.x - x, p.y - y) < 0.8);
}

function move(actor, room, dx, dy) {
  // Substeps keep dodges and larger simulation steps from crossing locked doors or pillars.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / .25));
  const safe = (x, y) => movable(room, x, y) && !(actor.species && room.lightFloor && x < room.lightFloor.x + room.lightFloor.w + .6);
  for (let i = 0; i < steps; i++) {
    if (safe(actor.x + dx / steps, actor.y)) actor.x += dx / steps;
    if (safe(actor.x, actor.y + dy / steps)) actor.y += dy / steps;
  }
}

export function dungeonVisible(room, observer, target, radius = 7) {
  if (distance(observer, target) >= radius) return false;
  const steps = Math.max(1, Math.ceil(distance(observer, target) / .2));
  for (let i = 1; i < steps; i++) {
    if (!movable(room, observer.x + (target.x - observer.x) * i / steps, observer.y + (target.y - observer.y) * i / steps)) return false;
  }
  return true;
}

function hurtEnemy(game, enemy, damage) {
  if (enemy.hp <= 0) return;
  // The guardian finishes its visible warning and dash, then offers a safe counterattack opening.
  if (enemy.species === 'guardian' && ['warn', 'dash'].includes(enemy.phase)) return;
  enemy.hp -= damage;
  if (enemy.species !== 'guardian') {
    enemy.phase = 'rest';
    enemy.timer = 0.7;
  }
  if (enemy.hp <= 0) {
    const room = game.rooms[game.room];
    room.chests.push({ x: enemy.x, y: enemy.y, loot: enemy.loot, open: false });
    if (game.room === 2 && (game.kind !== 'ruins' || game.floor === 5) && room.enemies.every((e) => e.hp <= 0) && !room.rewardSpawned) {
      room.chests.push({ x: 12, y: 3, loot: room.reward, open: false });
      room.rewardSpawned = true;
    }
    game.message = enemy.species === 'guardian' ? 'ばんにんが おとなしくなった！ おれいの大宝箱をどうぞ。' : 'なかよしのしるしに宝箱をくれたよ！ 近くでアクション';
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
  const muddy = room.mud.some((patch) => distance(patch, player) < patch.r);
  const speed = game.dodge > 0 ? 12 : muddy ? 2.4 : 4.4;
  const beforeMove = { x: player.x, y: player.y };
  move(player, room, mx * speed * dt, my * speed * dt);
  if (room.lightFloor) {
    const samples = Math.max(1, Math.ceil(Math.max(distance(beforeMove, player) / .2, dt / .05)));
    for (let i = 0; i <= samples; i++) {
      const x = beforeMove.x + (player.x - beforeMove.x) * i / samples;
      const time = game.time - dt + dt * i / samples;
      if (x >= room.lightFloor.x && x <= room.lightFloor.x + room.lightFloor.w && !lightFloorState({ ...game, time }, room).solid) {
        player.x = 2;
        player.y = 6;
        game.falls = (game.falls || 0) + 1;
        game.invulnerable = Math.max(1, game.invulnerable);
        game.message = 'ふわっ！ くもが入口へはこんでくれたよ。お宝も体力もそのまま。';
        if (input.return) game.ended = true;
        return game;
      }
    }
  }
  // Ruin barriers also block observation and attacks; a warning remembers only its original direction.
  const visible = (a, b, radius) => game.kind === 'ruins' ? dungeonVisible(room, a, b, radius) : distance(a, b) < radius;
  game.keyHint = game.help > 0 && room.key && !room.key.taken && visible(player, room.key, 5) ? { x: room.key.x, y: room.key.y } : null;
  for (const enemy of room.enemies) {
    if (enemy.hp > 0 && visible(player, enemy, 7) && !game.seen.includes(enemy.species)) game.seen.push(enemy.species);
  }
  if (input.attack && game.cooldown <= 0) {
    game.cooldown = game.equipment === 'sword' ? 0.35 : 0.48;
    game.swing = 0.23;
    const reach = game.equipment === 'wand' ? 4.5 : 2.3;
    const targets = room.enemies.filter((e) => e.hp > 0 && visible(player, e, reach));
    for (const enemy of targets) {
      const forward = (enemy.x - player.x) * player.facingX + (enemy.y - player.y) * player.facingY;
      if (forward > -0.6) hurtEnemy(game, enemy, game.equipment === 'sword' ? 2 : 1);
    }
  }
  if (game.help > 0 && game.petTimer <= 0) {
    // The companion only helps with nearby, visible creatures in the current room.
    const target = room.enemies.find((e) => e.hp > 0 && visible(player, e, 5));
    if (target) {
      hurtEnemy(game, target, 1);
      game.petTimer = Math.max(1.8, 3.8 - game.help * 10);
    }
  }
  for (const enemy of room.enemies) {
    if (enemy.hp <= 0) continue;
    enemy.timer -= dt;
    if (enemy.phase === 'wander' && visible(enemy, player, 6) && enemy.timer <= 0) {
      const length = Math.max(0.01, distance(enemy, player));
      enemy.dx = (player.x - enemy.x) / length;
      enemy.dy = (player.y - enemy.y) / length;
      // Side steps use only the player visible in this room; the warning fixes the dash direction.
      if ((game.kind === 'forest' || enemy.species === 'windling' || game.level >= 6) && length > 2 && enemy.species !== 'guardian') {
        const side = Number(enemy.id.split('-').at(-1)) % 2 ? 1 : -1;
        const angle = Math.atan2(enemy.dy, enemy.dx) + side * .35;
        enemy.dx = Math.cos(angle);
        enemy.dy = Math.sin(angle);
      }
      enemy.phase = 'warn';
      enemy.timer = enemy.species === 'guardian' ? 1.1 : Math.max(.55, .85 - game.level * .025);
    } else if (enemy.phase === 'warn' && enemy.timer <= 0) {
      enemy.phase = 'dash';
      enemy.timer = game.kind === 'forest' || enemy.species === 'windling' ? .4 : .65;
    } else if (enemy.phase === 'dash') {
      move(enemy, room, enemy.dx * rules.speed * 3 * dt, enemy.dy * rules.speed * 3 * dt);
      if (enemy.timer <= 0) {
        enemy.phase = 'rest';
        enemy.timer = Math.max(.45, 1 - game.level * .05);
      }
    } else if (enemy.phase === 'rest' && enemy.timer <= 0) {
      enemy.phase = 'wander';
      enemy.timer = 0.4;
    } else if (enemy.phase === 'wander') {
      if (game.level >= 6 && visible(enemy, player, 7) && distance(enemy, player) > 3) {
        const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
        move(enemy, room, Math.cos(angle) * dt * .9, Math.sin(angle) * dt * .9);
      } else {
        move(enemy, room, Math.cos(game.time + enemy.x) * dt * .4, Math.sin(game.time + enemy.y) * dt * .4);
      }
    }
    if (visible(enemy, player, .85) && game.invulnerable <= 0) {
      player.hp -= rules.damage + game.floor - 1;
      game.invulnerable = 1;
      game.message = '突進の前に光るよ。回避して横から近づこう！';
    }
  }
  if (input.action) {
    const chest = room.chests.find((c) => !c.open && distance(c, player) < 2);
    if (room.key && !room.key.taken && distance(room.key, player) < 1.7) {
      room.key.taken = true;
      game.keyHint = null;
      game.message = `${RUIN_COLORS[room.key.color].name}の かぎ！ 同じしるしの とびらへ。`;
    } else if (room.door && !room.door.open && distance(room.door, player) < 2) {
      if (room.switch.on && room.key.taken) {
        room.door.open = true;
        game.message = 'カチッ！ 色の力とかぎで とびらがひらいた！';
      } else {
        game.message = `${RUIN_COLORS[room.door.color].name}の スイッチと かぎをさがそう！`;
      }
    } else if (room.switch && !room.switch.on && distance(room.switch, player) < 1.7) {
      room.switch.on = true;
      for (const box of room.chests) box.locked = false;
      game.message = room.door ? `${RUIN_COLORS[room.switch.color].name}の力が とびらにつながった！ かぎも持っていこう。` : 'カチッ！ 左上の宝箱のとびらがひらいたよ。';
    } else if (chest && chest.locked) {
      game.message = '葉っぱのかぎ。左下のスイッチをさがそう！';
    } else if (chest) {
      chest.open = true;
      game.loot.push(chest.loot);
      if (chest.healing) player.hp = 100;
      if (chest.entryCache) game.cacheFound = true;
      game.message = chest.healing ? 'ひみつのいずみ！ 体力がまんたん。小さな宝石も見つけたよ。' : 'お宝を見つけた！ 帰って売る？ 材料にする？';
    } else if (game.room === 1 && player.y < 2.8 && Math.abs(player.x - 8) < 2 && game.rooms[3].exists !== false) {
      game.rooms[3].opened = true;
      game.room = 3;
      player.x = 8;
      player.y = 10;
      game.keyHint = null;
      game.message = 'ひび壁の奥に秘密の部屋！';
    } else if (game.room === 3 && player.y > 9.3) {
      game.room = 1;
      if (game.kind === 'ruins') player.x = 6;
      player.y = 3;
    } else if (game.room < 3 && player.x > 13 && room.enemies.every((e) => e.hp <= 0)) {
      if (game.room < 2) {
        game.room++;
        player.x = 2;
        player.y = 6;
        game.message = '次の部屋へ。生き物の光をよく見よう。';
      } else if (game.floor < 5) {
        game.floor++;
        game.rooms = generateFloor(game.seed, game.level, game.floor, game.kind);
        game.room = 0;
        player.x = 2;
        player.y = 6;
        game.message = `${game.kind === 'ruins' ? 'そらの' : '地下'}${game.floor}階！ 帰還はいつでもできるよ。`;
      } else {
        game.ended = true;
        game.completed = true;
        game.message = 'いちばん奥に到着！ すてきな冒険だったね。';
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
