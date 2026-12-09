import { lightFloorState, dungeonVisible } from '../src/sim/dungeon.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Test/balance driver: observes the rendered room and uses normal movement, attack and actions.
export function walkToward(game, target) {
  const room = game.rooms[game.room];
  const player = game.player;
  if (dungeonVisible(room, player, target, 30)) return direction(player, target);
  const start = { x: Math.round(player.x * 2), y: Math.round(player.y * 2), first: null };
  const queue = [start];
  const seen = new Set([`${start.x},${start.y}`]);
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    const point = { x: current.x / 2, y: current.y / 2 };
    if (distance(point, target) < .65 && current.first) return direction(player, current.first);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: current.x + dx, y: current.y + dy };
      const key = `${next.x},${next.y}`;
      const nextPoint = { x: next.x / 2, y: next.y / 2 };
      if (seen.has(key) || nextPoint.x < 1.2 || nextPoint.x > 14.5 || nextPoint.y < 1.2 || nextPoint.y > 10.5) continue;
      if (room.pillars.some((p) => distance(p, nextPoint) < 1)) continue;
      if (room.door && Math.abs(nextPoint.x - 8) < .8 && (!room.door.open || nextPoint.y < 4.8 || nextPoint.y > 7.2)) continue;
      seen.add(key);
      queue.push({ ...next, first: current.first || nextPoint });
    }
  }
  return direction(player, target);
}

function direction(player, target) {
  const length = Math.max(.01, distance(player, target));
  return { x: (target.x - player.x) / length, y: (target.y - player.y) / length };
}

export function ruinsIntent(game, secrets = true) {
  const room = game.rooms[game.room];
  const player = game.player;
  const go = (target, range = .6) => distance(player, target) < range ? { action: true } : walkToward(game, target);
  if (room.door && !room.door.open) {
    if (!room.switch.on) return go(room.switch, 1.2);
    if (!room.key.taken) return go(room.key, 1.2);
    return go({ x: 7, y: 6 }, .3);
  }
  if (secrets && game.room === 1 && game.rooms[3].exists && !game.rooms[3].opened) return go({ x: 6.5, y: 2 }, .35);
  if (game.room === 3) {
    const chest = room.chests.find((box) => !box.open);
    return chest ? go(chest, 1.4) : go({ x: 8, y: 10 }, .3);
  }
  if (room.lightFloor && player.x < 9.4) {
    const light = lightFloorState(game);
    const waiting = { x: 6.2, y: 6 };
    if (player.x < 6.6 && distance(player, waiting) > .25) return walkToward(game, waiting);
    if (player.x < 6.6 && (!light.solid || light.remaining < 1.2)) return {};
    return walkToward(game, { x: 10, y: 6 });
  }
  const enemies = room.enemies.filter((enemy) => enemy.hp > 0);
  enemies.sort((a, b) => distance(a, player) - distance(b, player));
  const enemy = enemies[0];
  if (enemy) {
    const reach = game.equipment === 'wand' ? 3.8 : 1.7;
    if (dungeonVisible(room, player, enemy, reach)) {
      const facing = direction(player, enemy);
      return { x: facing.x * .03, y: facing.y * .03, attack: true };
    }
    const target = { ...enemy };
    if (room.lightFloor) target.x = Math.max(9.7, target.x);
    return { ...walkToward(game, target), attack: true };
  }
  const chest = room.chests.find((box) => !box.open && (!room.lightFloor || box.x >= 9.3));
  if (chest) return go(chest, 1.4);
  return go({ x: 14, y: 6 }, .5);
}
