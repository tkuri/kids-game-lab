import { PACE, RUNNER_SPEED } from "../data.js";
import { distance } from "./common.js";
import { canStand, lineClear } from "../stage.js";
import { findPath } from "../pathfinding.js";
import { selectTarget } from "./ai.js";

export function move(s, a, input, dt) {
  const len = Math.hypot(input.x, input.y),
    scale = len > 1 ? 1 / len : 1;
  let speed = a.role === "hunter" ? s.config.hunterSpeed : RUNNER_SPEED;
  if (a.role === "hunter" && s.mode === "hunter")
    speed = s.config.playerHunterSpeed;
  speed *= PACE;
  if (a.role === "runner" && a.personality === 0) speed *= 1.08;
  if (a.type === "speed" && a.role === "hunter") speed *= 1.13;
  if (a.type === "search" && a.role === "hunter") speed *= 0.96;
  if (a.buffs.dash > s.time) speed *= 1.7;
  if (a.buffs.slow > s.time) speed *= 0.42;
  if (a.buffs.freeze > s.time) speed = 0;
  const ease = 1 - Math.exp(-dt * 13);
  a.vx += (input.x * scale * speed - a.vx) * ease;
  a.vy += (input.y * scale * speed - a.vy) * ease;
  const old = { x: a.x, y: a.y };
  const steps = Math.max(1, Math.ceil((Math.hypot(a.vx, a.vy) * dt) / 0.12));
  for (let i = 0; i < steps; i++) {
    const nx = a.x + (a.vx * dt) / steps,
      ny = a.y + (a.vy * dt) / steps;
    if (canStand(s.stage, nx, a.y, a.role)) a.x = nx;
    if (canStand(s.stage, a.x, ny, a.role)) a.y = ny;
  }
  a.travel += distance(old, a);
  if (s.time - a.lastSample.time >= 1) {
    const displacement = distance(a, a.lastSample),
      intends = len > 0.15 && (!a.target || distance(a, a.target) > 0.8);
    if (intends && displacement < 0.15 && !(a.buffs.freeze > s.time))
      a.stuck += s.time - a.lastSample.time;
    else a.stuck = 0;
    a.maxStuck = Math.max(a.maxStuck, a.stuck);
    a.lastSample = { x: a.x, y: a.y, time: s.time };
    if (a.stuck > 1.5) {
      const alternatives = [];
      for (const radius of [2, 1.2, 0.7])
        for (let i = 0; i < 8; i++) {
          const angle = (i * Math.PI) / 4,
            p = {
              x: a.x + Math.cos(angle) * radius,
              y: a.y + Math.sin(angle) * radius,
            };
          if (
            canStand(s.stage, p.x, p.y, a.role) &&
            lineClear(s.stage, a, p, a.role)
          )
            alternatives.push(p);
        }
      if (alternatives.length) {
        a.target = alternatives[Math.floor(s.rng() * alternatives.length)];
        a.recoveryUntil = s.time + 1.8;
        a.state = "unstuck";
        a.repath = 0;
        a.path = [];
        a.think = 0;
      }
    }
  }
}

export function aiInput(s, a, dt) {
  a.think -= dt;
  a.repath -= dt;
  if (a.think <= 0) {
    selectTarget(s, a);
    a.think =
      a.role === "hunter"
        ? s.mode === "hunter" && s.difficulty === 0
          ? 0.4
          : s.config.reaction
        : 0.45 + (s.mode === "hunter" ? (4 - s.difficulty) * 0.08 : 0);
  }
  if (!a.target) return { x: 0, y: 0 };
  if (
    a.repath <= 0 ||
    !a.path.length ||
    (a.pathGoal && distance(a.pathGoal, a.target) > 1)
  ) {
    a.path = findPath(s.stage, a, a.target, a.role);
    a.pathGoal = { ...a.target };
    a.repath = 0.8;
  }
  while (a.path.length && distance(a, a.path[0]) < 0.26) a.path.shift();
  const p = a.path[0];
  if (!p) return { x: 0, y: 0 };
  let dx = p.x - a.x,
    dy = p.y - a.y,
    len = Math.hypot(dx, dy);
  dx /= len || 1;
  dy /= len || 1;
  // Gentle separation; mission/rescue interaction radii allow cooperative work.
  for (const b of s.actors)
    if (b !== a && b.status === "active" && b.role === a.role) {
      const d = distance(a, b);
      if (d > 0.01 && d < 0.5) {
        dx += ((a.x - b.x) / d) * (0.5 - d) * 1.2;
        dy += ((a.y - b.y) / d) * (0.5 - d) * 1.2;
      }
    }
  return { x: dx, y: dy };
}
