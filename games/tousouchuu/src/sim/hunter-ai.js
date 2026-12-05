import { distance, bestPoint } from "./common.js";
import { canStand, lineClear } from "../stage.js";

/** Chase only observed enemies or their expiring memories. */
export function selectHunterTarget(s, a, seen) {
  if (s.difficulty >= 2) {
    for (const ally of s.actors.filter((b) => b.role === "hunter" && b !== a))
      for (const m of ally.memory)
        if (
          s.time - m.time < 1.8 &&
          !a.memory.some((own) => own.id === m.id && own.time >= m.time)
        )
          a.memory.push({ ...m });
  }
  const pursuitCost = (b) =>
    distance(a, b) +
    (s.difficulty >= 2
      ? s.actors.filter(
          (ally) =>
            ally.role === "hunter" &&
            ally !== a &&
            ally.state === "chase" &&
            ally.quarryId === b.id,
        ).length * 4
      : 0);
  const target = seen.sort((b, c) => pursuitCost(b) - pursuitCost(c))[0];
  if (target) {
    a.quarryId = target.id;
    a.state = "chase";
    const lead =
        distance(a, target) < 2
          ? 0
          : s.config.predict *
            Math.min(0.7, distance(a, target) / 7) *
            (a.id % 2 ? 1.2 : 0.55),
      p = { x: target.x + target.vx * lead, y: target.y + target.vy * lead };
    a.target = canStand(s.stage, p.x, p.y, "hunter")
      ? p
      : { x: target.x, y: target.y };
    if (!canStand(s.stage, a.target.x, a.target.y, "hunter"))
      a.target = bestPoint(s, a, (p) => -distance(p, target));
    return;
  }
  const lure = s.decoys.find(
    (d) => d.until > s.time && distance(a, d) < 8 && lineClear(s.stage, a, d),
  );
  if (lure) {
    a.quarryId = null;
    a.state = "chase";
    a.target = { x: lure.x, y: lure.y };
    return;
  }
  const last = a.memory.sort((b, c) => c.time - b.time)[0];
  if (last && distance(a, last) > 0.5) {
    a.state = "search";
    a.target = canStand(s.stage, last.x, last.y, "hunter")
      ? { x: last.x, y: last.y }
      : bestPoint(s, a, (p) => -distance(p, last));
    return;
  }
  if (a.callTarget && s.time < a.callUntil) {
    a.target = { ...a.callTarget };
    a.state = "call";
    return;
  }
  if (
    a.target &&
    distance(a, a.target) > 1 &&
    a.state === "patrol" &&
    a.stuck < 1.5
  )
    return;
  a.state = "patrol";
  const nodes = s.mission.open
    ? [s.goal]
    : s.mission.nodes.filter((n) => !n.done);
  const p =
    s.rng() < (s.difficulty >= 2 ? 0.65 : 0.4)
      ? nodes[
          s.difficulty >= 2
            ? a.id % nodes.length
            : Math.floor(s.rng() * nodes.length)
        ]
      : s.stage.points[Math.floor(s.rng() * s.stage.points.length)];
  a.target = p ? { x: p.x, y: p.y } : s.stage.points[0];
  // No permanent cage camping: patrol targets never use captives' positions.
  return;
}
