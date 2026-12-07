import test from "node:test";
import assert from "node:assert/strict";
import { createGame, simulate } from "../src/sim/game.js";
import { navigationMap, findPath } from "../src/sim/nav.js";
import { isWalkable, lineClear, traversalLinks } from "../src/sim/world.js";

test("candy's entire walkable grid is connected for both teams, with every destination reachable", () => {
  const game = createGame({ stageId: "candy" });
  const stage = game.world.stage;
  for (const role of ["runner", "hunter"]) {
    const map = navigationMap(game.world, role);
    const start = map.walkable.findIndex(Boolean);
    const queue = [start];
    const visited = new Set(queue);
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const index = queue[cursor];
      const x = index % map.width;
      const y = Math.floor(index / map.width);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const next = index + dx + dy * map.width;
        if (x + dx < 0 || x + dx >= map.width || y + dy < 0 || y + dy >= map.height) continue;
        if (!map.walkable[next] || visited.has(next)) continue;
        visited.add(next);
        queue.push(next);
      }
    }
    assert.equal(
      visited.size,
      map.walkable.reduce((sum, n) => sum + n, 0),
      role,
    );
    const destinations = [
      ...stage.buds,
      ...Object.values(stage.missionPoints).flat(),
      ...stage.runnerSpawns,
      ...stage.hunterSpawns,
      ...traversalLinks(game.world, role).flatMap((link) => [link.from, link.to]),
    ];
    const origin = stage.runnerSpawns[0];
    for (const destination of destinations) {
      assert.ok(
        isWalkable(game.world, destination.x, destination.y, map.radius),
        JSON.stringify(destination),
      );
      const path = findPath(game.world, role, origin, destination);
      assert.ok(path.length, `${role}: ${JSON.stringify(destination)}`);
      assert.ok(Math.hypot(path.at(-1).x - destination.x, path.at(-1).y - destination.y) < 0.1);
    }
    for (const x of [10, 24, 38]) {
      assert.ok(lineClear(game.world, { x, y: 14 }, { x, y: 20 }, map.radius));
      assert.ok(!stage.slowZones.some((zone) => Math.abs(zone.x - x) < zone.width / 2));
    }
  }
});

for (const mode of ["runner", "hunter"]) {
  test(`candy ${mode} AI crosses the river, captures and rescues without stalls`, () => {
    for (const seed of [2, 8]) {
      const game = simulate({ stageId: "candy", mode, seed, durationSec: 60, events: false });
      assert.equal(game.stats.stalls, 0, JSON.stringify(game.stats.stallLog));
      assert.ok(game.stats.captures > 0);
      assert.ok(game.stats.rescues > 0);
      for (const actor of game.actors) {
        assert.ok(actor.stats.distance > 5);
        assert.ok(isWalkable(game.world, actor.x, actor.y, actor.radius) || actor.travel);
      }
    }
  });
}
