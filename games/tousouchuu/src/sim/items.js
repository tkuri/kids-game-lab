import { distance, emit, bestPoint } from "./common.js";
import { useAbility } from "./abilities.js";

export function collectItem(s, a, item) {
  if (
    a.role !== "runner" ||
    a.status !== "active" ||
    a.items.length >= 2 ||
    !item.active
  )
    return false;
  a.items.push(item.type);
  item.active = false;
  item.respawn = s.time + 35;
  emit(s, "pickup", a);
  return true;
}

export function useSlot(s, a, slot) {
  if (
    s.phase !== "playing" ||
    a.status !== "active" ||
    (a.role === "hunter" && s.time < (a.releaseAt ?? s.prep))
  )
    return false;
  if (a.role === "hunter") return useAbility(s, a, slot);
  return useItem(s, a, slot);
}

function useItem(s, a, slot) {
  const type = a.items[slot];
  if (!type) return false;
  a.items.splice(slot, 1);
  a.used++;
  emit(s, "item", a, { item: type });
  if (type === "dash") a.buffs.dash = s.time + 4.5;
  if (type === "freeze")
    for (const b of s.actors)
      if (b.role === "hunter" && distance(a, b) < 4)
        b.buffs.freeze = s.time + 3;
  if (type === "smoke")
    s.smoke.push({ x: a.x, y: a.y, radius: 2.8, until: s.time + 7 });
  if (type === "barrier") a.buffs.barrier = s.time + 35;
  if (type === "radar") a.buffs.radar = s.time + 10;
  if (type === "decoy") s.decoys.push({ x: a.x, y: a.y, until: s.time + 9 });
  if (type === "rescue") a.buffs.rescue = s.time + 25;
  if (type === "warp") {
    const safe = bestPoint(
      s,
      a,
      (p) =>
        Math.min(12, ...a.memory.map((t) => distance(p, t))) +
        distance(a, p) * 0.2 +
        s.rng(),
    );
    if (safe) {
      Object.assign(a, { x: safe.x, y: safe.y, vx: 0, vy: 0 });
      a.path = [];
      a.buffs.invincible = s.time + 1;
    }
  }

  return true;
}
