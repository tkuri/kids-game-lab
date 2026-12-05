import { distance, emit, player } from "./common.js";
import { lineClear } from "../stage.js";
import { collectItem } from "./items.js";
import { updateMissions } from "./missions.js";

export function capture(s, hunter, runner) {
  if (runner.status !== "active" || runner.buffs.invincible > s.time)
    return false;
  if (runner.buffs.barrier > s.time) {
    runner.buffs.barrier = 0;
    runner.buffs.invincible = s.time + 2;
    emit(s, "barrier", runner);
    return false;
  }
  runner.status = "captured";
  runner.vx = runner.vy = 0;
  runner.items = [];
  runner.path = [];
  runner.rescue = 0;
  hunter.captures++;
  if (!s.firstCaptures.includes(runner.id)) s.firstCaptures.push(runner.id);
  emit(s, "capture", runner, { actor: runner.id });
  return true;
}

export function updateInteractions(s, dt, input = {}) {
  const runners = s.actors.filter((a) => a.role === "runner"),
    hunters = s.actors.filter((a) => a.role === "hunter");
  if (s.time >= s.prep)
    for (const h of hunters)
      for (const r of runners)
        if (
          s.time >= (h.releaseAt ?? s.prep) &&
          r.status === "active" &&
          distance(h, r) < 0.57 &&
          lineClear(s.stage, h, r)
        )
          capture(s, h, r);
  for (const r of runners) {
    if (r.status === "captured") {
      const helpers = runners.filter(
        (b) =>
          b.status === "active" &&
          distance(b, r) < 1.25 &&
          lineClear(s.stage, b, r),
      );
      const effort = helpers.reduce(
        (n, b) =>
          n +
          (b.buffs.rescue > s.time ? 2.5 : 1) *
            (b.id === s.playerId && input.action ? 1.6 : 1),
        0,
      );
      r.rescue = Math.max(0, Math.min(6, r.rescue + dt * (effort || -0.7)));
      if (r.rescue >= 6) {
        r.status = "active";
        r.rescue = 0;
        r.buffs.invincible = s.time + 3;
        r.think = 0;
        r.path = [];
        r.stuck = 0;
        r.lastSample = { x: r.x, y: r.y, time: s.time };
        s.totalRescues++;
        for (const h of helpers) h.rescues++;
        emit(s, "rescue", r);
      }
      continue;
    }
    if (r.status !== "active") continue;
    for (const item of s.items)
      if (distance(r, item) < 0.65) collectItem(s, r, item);
    if (
      distance(r, s.stage.secret) < 0.9 &&
      r.id === s.playerId &&
      !s.secretFound
    ) {
      s.secretFound = true;
      s.bonus += 75;
      emit(s, "secret", r);
    }
    for (const trap of s.traps)
      if (trap.until > s.time && distance(r, trap) < 0.6) {
        r.buffs.slow = s.time + 3;
        r.buffs.reveal = s.time + 7;
        trap.until = 0;
        emit(s, "trap", r);
      }
  }
  updateMissions(s, dt, input, runners, hunters);
  const m = s.mission;
  if (m.open) {
    const goals = runners.filter(
      (r) => r.status === "active" && distance(r, s.goal) < 1.05,
    );
    if (goals.length) {
      for (const r of goals) r.status = "escaped";
      finish(s, "runner", "escape");
      return;
    }
  }
  if (runners.every((r) => r.status === "captured"))
    finish(s, "hunter", "complete");
  else if (s.time >= s.duration + s.prep) finish(s, "hunter", "timeout");
}

function finish(s, winner, reason) {
  s.phase = "result";
  s.winner = winner;
  s.reason = reason;
  emit(s, "finish", player(s));
}
