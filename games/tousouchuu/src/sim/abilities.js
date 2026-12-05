import { ABILITIES } from "../data.js";
import { distance, emit, player } from "./common.js";

export function useAbility(s, a, slot) {
  if (a.cooldowns[slot] > s.time) return false;
  const type = a.abilities[slot],
    def = ABILITIES.find((b) => b.id === type);
  if (!def) return false;
  a.cooldowns[slot] = s.time + def.cooldown;
  a.used++;
  emit(s, "ability", a, { item: type });
  if (type === "dash") a.buffs.dash = s.time + 2.5;
  if (type === "search") a.buffs.radar = s.time + 7;
  if (type === "freeze")
    for (const b of s.actors)
      if (b.role === "runner" && b.status === "active" && distance(a, b) < 4)
        b.buffs.slow = s.time + 4;
  if (type === "warp") {
    a.warpIndex = (a.warpIndex + 1) % s.stage.warps.length;
    Object.assign(a, s.stage.warps[a.warpIndex]);
    a.vx = a.vy = 0;
    a.path = [];
  }
  if (type === "trap")
    s.traps.push({ x: a.x, y: a.y, until: s.time + 32, owner: a.id });
  if (type === "call") callTeam(s, a);

  return true;
}

export function callTeam(s, a) {
  const p = a.memory[0] || a;
  for (const b of s.actors.filter((b) => b.role === "hunter" && b.ai)) {
    b.callTarget = { x: p.x, y: p.y };
    b.callUntil = s.time + 10;
    b.think = 0;
  }
}

export function command(s) {
  const p = player(s);
  if (p.role === "hunter") {
    if (s.time < s.prep || p.callCooldown > s.time) return;
    p.callCooldown = s.time + 18;
    callTeam(s, p);
  } else {
    const kind =
      p.status === "captured"
        ? "help"
        : s.command?.kind === "follow"
          ? "help"
          : "follow";
    s.command = { kind, until: s.time + 15 };
    for (const b of s.actors) if (b.role === "runner" && b.ai) b.think = 0;
  }
  emit(s, "call", p, { kind: s.command?.kind });
}
