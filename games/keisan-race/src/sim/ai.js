import { difficulties } from "../data/racers.js";
import { angleDiff, clamp, wrap } from "./rng.js";
import { lanesAt, sampleTrack, toWorld } from "./track.js";
import { steeringRate } from "./kart.js";

// Only nearby, forward-facing rivals are observable to the controller.
export function visibleRivals(kart, karts) {
  return karts.filter((other) => {
    if (other.id === kart.id || other.finishTime !== null) return false;
    const dx = other.x - kart.x;
    const dz = other.z - kart.z;
    return Math.hypot(dx, dz) < 42
      && dx * Math.sin(kart.yaw) + dz * Math.cos(kart.yaw) > -5;
  });
}

export function aiInput(track, kart, observed, difficulty, random, time, dt, hazards = []) {
  const level = difficulties[difficulty];
  const state = kart.aiState;
  state.timer -= dt;
  state.mistake = Math.max(0, state.mistake - dt);
  if (state.timer <= 0) {
    state.timer = 1.1 + random() * 1.8;
    state.lane = (random() - 0.5) * 4.8;
    state.fly = random() < kart.racer.fly * (0.35 + difficulty * 0.15);
    if (random() < level.mistake) state.mistake = 0.7 + random() * 0.6;
  }
  const p = sampleTrack(track, kart.s);
  const ahead = sampleTrack(track, kart.s + 22);
  const inFork = track.forks.some((fork) => kart.s >= fork.from - 12 && kart.s < fork.to);
  const lookDistance = inFork ? 5 + kart.speed * 0.18 : 9 + kart.speed * 0.45;
  const targetS = wrap(kart.s + lookDistance, track.length);
  const lanes = lanesAt(track, targetS);
  let offset = state.lane + clamp(ahead.curvature * 230, -3, 3);
  if (lanes.length === 2) {
    const side = kart.forkSide || (kart.id % 2 ? 1 : -1);
    offset = lanes.find((lane) => lane.side === side).d + state.lane * 0.35;
    if (state.fly && kart.gauge > 48 && !kart.math?.active) offset *= 0.3;
  }
  if (kart.math?.active && targetS < kart.math.active.fork.from && kart.math.active.fork.from - targetS < 60) offset = -kart.forkSide * 5;
  for (const other of observed) {
    const forward = wrap(other.s - kart.s + track.length / 2, track.length) - track.length / 2;
    if (forward > 0 && forward < 14 && Math.abs(other.d - offset) < 3) {
      offset += other.d > kart.d ? -3 : 3;
    }
  }
  for (const hazard of hazards) {
    const dx = hazard.x - kart.x;
    const dz = hazard.z - kart.z;
    const forward = dx * Math.sin(kart.yaw) + dz * Math.cos(kart.yaw);
    const side = dx * Math.cos(kart.yaw) - dz * Math.sin(kart.yaw);
    if (hazard.owner !== kart.id && forward > 2 && forward < 18 && Math.abs(side) < 4) offset += side >= 0 ? -3.5 : 3.5;
  }
  offset = clamp(offset, -48, 48);
  const target = toWorld(track, targetS, offset);
  const targetYaw = Math.atan2(target.x - kart.x, target.z - kart.z);
  const desiredTurn = angleDiff(targetYaw, kart.yaw) * 2.8;
  const rate = steeringRate(kart.speed) * (kart.airborne ? 0.8 : 1);
  let steer = (desiredTurn - kart.drift * 0.15) / rate;
  if (state.mistake > 0) steer += Math.sin(time * 5 + kart.id) * 0.3;
  steer = clamp(steer, -1, 1);
  const curvature = Math.max(Math.abs(p.curvature), Math.abs(ahead.curvature));
  const cornerSpeed = clamp(Math.sqrt(8 / Math.max(curvature, 0.003)), 18, 34);
  const visibleGap = observed.length ? Math.max(...observed.map((other) => {
    return (other.progress.lap - kart.progress.lap) * track.length + other.s - kart.s;
  })) : 0;
  const rubber = difficulty === 4 ? 1 : 1 + clamp(visibleGap / 1200, -0.04, 0.04);
  const pace = level.pace * kart.racer.pace * rubber;
  const desiredSpeed = Math.min(30 * pace, cornerSpeed * level.skill);
  const driftCurve = curvature > 0.009 && Math.abs(steer) > 0.14;
  const holdDrift = kart.drift && kart.driftCharge < (kart.racer.drift > 1.2 ? 2.4 : 1.5)
    && Math.abs(steer) > 0.05;
  const drift = !kart.airborne && !state.mistake && kart.speed > 14
    && (holdDrift || (!kart.drift && driftCurve && kart.boost < 0.1));
  const currentFork = track.forks.find((f) => kart.s > f.from + 5 && kart.s < f.to - 12);
  const balloon = !kart.math?.active && state.fly && kart.gauge > (kart.balloon ? 0 : 45)
    && Boolean(currentFork || (kart.airborne && kart.s < track.rings[0].s));
  if (kart.smoke > 0) steer = clamp(steer + Math.sin(time * 9 + kart.id) * 0.35, -1, 1);
  return {
    steer, accel: kart.speed < desiredSpeed + 0.8 || kart.boost > 0,
    brake: kart.speed > desiredSpeed + 4 && !kart.boost,
    drift: kart.airborne ? !kart.trick : Boolean(drift),
    balloon,
    pace,
  };
}
