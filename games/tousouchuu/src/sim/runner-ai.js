import { distance, bestPoint, player } from "./common.js";
import { tileAt, lineClear } from "../stage.js";
import { activeMissionNodes } from "./missions.js";

/** Danger scores use remembered threats, never hidden hunter coordinates. */
export function selectRunnerTarget(s, a) {
  const threats = a.memory.filter((m) => s.time - m.time < 3.5),
    danger = threats.sort((b, c) => distance(a, b) - distance(a, c))[0];
  if (
    danger &&
    distance(a, danger) <
      (a.personality === 5
        ? 3.3
        : s.mode === "hunter" && s.difficulty === 0
          ? 4.2
          : 5.5)
  ) {
    a.state = "flee";
    if (
      a.target &&
      distance(a, a.target) > 1.2 &&
      s.time - (a.fleeAt ?? 0) < 1.6
    )
      return;
    a.fleeAt = s.time;
    a.target = bestPoint(s, a, (p) => {
      const d = distance(a, p);
      if (d < 2 || d > 10) return -1000;
      const safety = Math.min(...threats.map((t) => distance(p, t))),
        cover = !lineClear(s.stage, p, danger) ? 3 : 0;
      const grass = tileAt(s.stage, p.x, p.y) === 3 ? 2 : 0;
      return (
        safety * 1.8 +
        cover +
        grass -
        d * 0.5 +
        (a.personality === 5 ? -0.3 : 0)
      );
    });
    return;
  }
  if (s.mission.open) {
    a.state = "goal";
    a.target = { ...s.goal };
    return;
  }
  const captives = s.actors.filter(
    (b) => b.role === "runner" && b.status === "captured",
  );
  const rescue = captives.sort((b, c) => distance(a, b) - distance(a, c))[0];
  // Scores use only remembered threats, never hidden hunter coordinates.
  const options = [];
  if (rescue) {
    const unsafe = threats.some((t) => distance(t, rescue) < 4);
    options.push({
      score:
        (a.personality === 1 ? 19 : 12) +
        (s.command?.kind === "help" && s.time < s.command.until ? 14 : 0) -
        distance(a, rescue) * 0.65 -
        (unsafe ? 25 : 0),
      target: rescue,
      state: "rescue",
    });
  }
  const nodes = activeMissionNodes(s.mission),
    node = nodes[a.id % nodes.length];
  if (node)
    options.push({
      score: 14 + (a.personality === 2 ? 5 : 0) - distance(a, node) * 0.3,
      target: node,
      state: "mission",
    });
  if (a.items.length < 2) {
    const item = s.items
      .filter((i) => i.active)
      .sort((b, c) => distance(a, b) - distance(a, c))[0];
    if (item)
      options.push({
        score: 7 + (a.personality === 4 ? 4 : 0) - distance(a, item),
        target: item,
        state: "item",
      });
  }
  if (s.special && !s.special.done && !s.special.failed)
    options.push({
      score: 12 - distance(a, s.special) * 0.5,
      target: s.special,
      state: "special",
    });
  if (
    s.command?.kind === "follow" &&
    s.time < s.command.until &&
    a.id !== s.playerId
  ) {
    const p = player(s);
    if (distance(a, p) > 2)
      options.push({
        score: 18 - distance(a, p) * 0.2,
        target: p,
        state: "follow",
      });
  }
  const choice = options.sort((b, c) => c.score - b.score)[0];
  if (choice) {
    a.state = choice.state;
    a.target = { x: choice.target.x, y: choice.target.y };
  } else {
    a.state = "hide";
    a.target = bestPoint(s, a, (p) =>
      tileAt(s.stage, p.x, p.y) === 3 ? 10 - distance(a, p) : s.rng() * 3,
    );
  }
}
