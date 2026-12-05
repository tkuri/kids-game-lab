import { angleDiff, clamp, lerp, wrap } from "./rng.js";
import { modValue, skillValue } from "./loadout.js";
import { createProgress, drivingBounds, lanesAt, project, roadAt, sampleTrack, toWorld } from "./track.js";

export const DT = 1 / 60;
export const DRIFT_THRESHOLDS = [0.7, 1.4, 2.3];
export const TURBO_SECONDS = [0, 0.6, 1.0, 1.5];
export const steeringRate = (speed) => 1.65 - Math.min(Math.abs(speed), 40) * 0.012;

export function createKart(track, id, racer, ai) {
  const s = 20 - Math.floor(id / 2) * 4;
  const d = id % 2 ? 3 : -3;
  const p = toWorld(track, s, d);
  return {
    id, racer, ai, ...p, s, d,
    yaw: p.yaw,
    speed: 0, slip: 0, steer: 0, vy: 0, airborne: false,
    drift: 0, driftCharge: 0, driftTier: 0, hop: 0,
    boost: 0, slipstream: 0, draftTime: 0,
    gauge: 50, balloon: false, rescue: 0, safeS: s, safeD: 0,
    coins: 0, earnedCoins: 0, pickups: new Map(),
    trick: false, trickTime: 0, miniturbos: 0,
    progress: createProgress(s), lapTimes: [], lapStart: 0,
    finishTime: null, estimated: false, position: id + 1,
    previousInput: {}, rampCooldown: 0, wallCooldown: 0,
    aiState: { lane: (id % 2 ? 1 : -1) * 2, timer: 0, mistake: 0, fly: false },
    startPressed: null, startHeld: false, startPenalty: 0,
  };
}

export function addBoost(kart, seconds, emit = () => {}, type = "boost") {
  kart.boost = Math.max(kart.boost, seconds);
  emit(type, kart, { duration: seconds });
}

function updateDrift(kart, input, settings, emit, dt) {
  const pressed = input.drift && !kart.previousInput.drift;
  if (pressed && kart.airborne && kart.hop <= 0) {
    kart.trick = true;
    kart.trickTime = 0;
    emit("trick", kart);
  }
  if (pressed && !kart.airborne && kart.speed > 8 && Math.abs(input.steer || 0) > 0.15) {
    kart.drift = Math.sign(input.steer);
    kart.driftCharge = 0;
    kart.driftTier = 0;
    kart.hop = 0.15;
    kart.airborne = true;
    kart.vy = 1.35;
  }
  if (kart.drift && (!input.drift || kart.speed < 5 || kart.balloon)) {
    if (kart.driftTier === 3 && kart.skillState?.goldTurbos > 0) {
      // でんせつのカート: the first pink turbo of each lap becomes a long gold turbo.
      kart.skillState.goldTurbos--;
      addBoost(kart, skillValue(kart, "goldTurboSeconds", 1.5), emit, "miniturbo");
      emit("gold_turbo", kart);
      kart.miniturbos++;
      kart.gauge = Math.min(100, kart.gauge + 15);
    } else if (kart.driftTier) {
      addBoost(kart, TURBO_SECONDS[kart.driftTier], emit, "miniturbo");
      kart.miniturbos++;
      kart.gauge = Math.min(100, kart.gauge + kart.driftTier * 5);
    }
    kart.drift = 0;
    kart.driftCharge = 0;
    kart.driftTier = 0;
  }
  if (!kart.drift) return;
  const tightness = clamp((input.steer || 0) * kart.drift, -1, 1);
  const multiplier = (0.85 + Math.max(0, tightness) * 0.3) * (settings.easyDrift ? 1.18 : 1) * modValue(kart, "drift");
  kart.driftCharge += dt * multiplier;
  kart.gauge = Math.min(100, kart.gauge + dt * 3);
  const tier = DRIFT_THRESHOLDS.filter((threshold) => kart.driftCharge >= threshold).length;
  if (tier > kart.driftTier) {
    kart.driftTier = tier;
    emit("drift_tier", kart, { tier });
  }
}

function updateBalloon(kart, input, road, emit, dt) {
  const pressed = input.balloon && !kart.previousInput.balloon;
  if (pressed && !kart.airborne && kart.gauge >= 15) {
    kart.gauge -= 15;
    kart.airborne = true;
    kart.vy = 6;
    kart.y = road.height + 0.1;
    emit("jump", kart);
  }
  const open = Boolean(input.balloon && kart.airborne && kart.gauge > 0);
  if (open && !kart.balloon) emit("balloon_open", kart);
  kart.balloon = open;
  if (open) {
    const capacity = modValue(kart, "flight") * skillValue(kart, "gauge");
    kart.gauge = Math.max(0, kart.gauge - 100 / 3 * dt * (kart.superBalloon > 0 ? 0.5 : 1) / capacity);
    kart.vy += ((-0.5 - kart.vy) * 1.5 - 0.4) * dt;
  } else if (kart.airborne) {
    kart.vy = Math.max(-14, kart.vy - 18 * dt);
  } else {
    kart.gauge = Math.min(100, kart.gauge + dt * (kart.speed > 4 ? 4 : 1));
  }
  if (kart.trick) kart.trickTime += dt;
}

function updateDraft(kart, visible, emit, dt) {
  const behind = visible.some((other) => {
    const dx = other.x - kart.x;
    const dz = other.z - kart.z;
    const forward = dx * Math.sin(kart.yaw) + dz * Math.cos(kart.yaw);
    const side = dx * Math.cos(kart.yaw) - dz * Math.sin(kart.yaw);
    return forward > 2.5 && forward < 12 && Math.abs(side) < forward * Math.tan(Math.PI / 9);
  });
  kart.draftTime = behind ? kart.draftTime + dt : Math.max(0, kart.draftTime - dt * 2);
  if (kart.draftTime >= 1.2) {
    kart.slipstream = 2;
    kart.draftTime = 0;
    emit("slipstream", kart);
  }
}

function pickups(track, kart, emit, dt) {
  for (const [key, value] of kart.pickups) {
    if (value <= dt) kart.pickups.delete(key);
    else kart.pickups.set(key, value - dt);
  }
  for (const panel of track.panels) {
    if (Math.abs(kart.s - panel.s) < panel.length / 2 && Math.abs(kart.d - panel.d) < panel.width / 2
      && !kart.airborne && !kart.pickups.has(panel)) {
      addBoost(kart, 1, emit);
      kart.pickups.set(panel, 1.1);
    }
  }
  for (const coin of track.coins) {
    if (Math.abs(kart.s - coin.s) < 1.7 && Math.abs(kart.d - coin.d) < 1.8
      && !kart.airborne && !kart.pickups.has(coin)) {
      kart.coins = Math.min(10, kart.coins + 1);
      kart.earnedCoins++;
      kart.pickups.set(coin, 10);
      emit("coin", kart);
    }
  }
  for (const ring of track.rings) {
    const height = sampleTrack(track, ring.s).y + ring.height;
    if (Math.abs(kart.s - ring.s) < 2.2 && Math.hypot(kart.d - ring.d, kart.y - height) < 3.2
      && kart.airborne && !kart.pickups.has(ring)) {
      addBoost(kart, 1, emit);
      kart.gauge = Math.min(100, kart.gauge + 32);
      kart.pickups.set(ring, 6);
      emit("ring", kart);
    }
  }
}

function recoveryRoad(track, s, d = 0) {
  const road = roadAt(track, s, d);
  // Keep the entire launch/river/landing approach out of rescue checkpoints.
  const jumping = track.ramps.some((ramp) => {
    const gap = track.gaps.find((value) => value.from >= ramp.s && value.from - ramp.s < 80);
    return s >= ramp.s - ramp.length && s <= (gap ? gap.to + 4 : ramp.s + 4);
  });
  return road.onRoad && !road.gap && !road.ramp && road.edge !== "void" && !jumping;
}

function prepareRescue(track, kart) {
  const behind = wrap(kart.s - kart.safeS, track.length);
  if (behind > 0.5 && behind < track.length / 2 && recoveryRoad(track, kart.safeS, kart.safeD)) return;
  for (let back = 3; back < track.length; back += 2) {
    const s = wrap(kart.s - back, track.length);
    const lane = lanesAt(track, s).reduce((a, b) => Math.abs(a.d - kart.d) < Math.abs(b.d - kart.d) ? a : b);
    if (!recoveryRoad(track, s, lane.d)) continue;
    kart.safeS = s;
    kart.safeD = lane.d;
    return;
  }
}

export function stepKart(track, kart, input = {}, settings = {}, visible = [], emit = () => {}, dt = DT) {
  if (kart.rescue > 0) {
    kart.rescue = Math.max(0, kart.rescue - dt);
    const target = toWorld(track, kart.safeS, kart.safeD);
    const t = Math.min(1, dt * 5);
    kart.x = lerp(kart.x, target.x, t);
    kart.z = lerp(kart.z, target.z, t);
    kart.y = lerp(kart.y, target.y + 3, t);
    if (!kart.rescue) {
      Object.assign(kart, target, { s: kart.safeS, d: kart.safeD, speed: 12, vy: 0, airborne: false, balloon: false, rampCooldown: 0, slip: 0 });
      kart.progress.previousS = kart.s;
    }
    kart.previousInput = { ...input };
    return;
  }
  const road = roadAt(track, kart.s, kart.d, kart.x, kart.z);
  if (road.surface === "boost" && !kart.airborne && kart.boost < 0.2) addBoost(kart, 1, emit);
  kart.boost = Math.max(0, kart.boost - dt);
  kart.slipstream = Math.max(0, kart.slipstream - dt);
  kart.rampCooldown = Math.max(0, kart.rampCooldown - dt);
  kart.wallCooldown = Math.max(0, kart.wallCooldown - dt);
  kart.hop = Math.max(0, kart.hop - dt);
  kart.startPenalty = Math.max(0, kart.startPenalty - dt);
  updateDrift(kart, input, settings, emit, dt);
  updateBalloon(kart, input, road, emit, dt);
  updateDraft(kart, visible, emit, dt);

  const grass = road.surface === "grass" && !kart.airborne;
  const sticky = road.surface === "choco" && !kart.airborne;
  const baseTop = (30 + kart.coins * 0.3) * (input.pace || 1) * modValue(kart, "topSpeed");
  let top = kart.boost > 0 ? 40 : baseTop + (kart.slipstream > 0 ? 4 : 0);
  // ドラゴン: speed keeps building while the balloons are open.
  if (kart.skillState) kart.skillState.flightTime = kart.balloon ? kart.skillState.flightTime + dt : 0;
  if (kart.balloon && kart.skill?.flightAccel) top += Math.min(kart.skill.flightAccel, kart.skillState.flightTime * 2.5);
  if (grass) top *= 0.55;
  if (sticky) top *= 0.7;
  if (kart.stun > 0) top = Math.min(top, 8);
  if (kart.lightning > 0) top *= 0.7;
  if (kart.magnet > 0 && visible.some((other) => other.s > kart.s && other.s - kart.s < 30)) top += 2;
  const throttle = (input.accel || settings.autoAccel) && !input.brake;
  const acceleration = kart.boost > 0 ? 26 : 21 * modValue(kart, "accel") * Math.max(0.1, 1 - (kart.speed / Math.max(top, 1)) ** 2);
  if (throttle && !kart.startPenalty) kart.speed += acceleration * dt;
  else kart.speed -= (input.brake ? 24 : 6) * dt;
  if (kart.speed > top) kart.speed = Math.max(top, kart.speed - (grass ? 24 : 10) * dt);
  kart.speed = clamp(kart.speed, 0, 40);

  let steer = clamp(input.steer || 0, -1, 1);
  if (kart.smoke > 0) steer = clamp(steer + Math.sin(kart.smoke * 12 + kart.id) * 0.3, -1, 1);
  if ((settings.steerAssist || kart.assistSide) && !kart.ai) {
    const inFork = track.forks.some((fork) => kart.s >= fork.from - 12 && kart.s < fork.to);
    const lookAhead = inFork ? 5 + kart.speed * 0.18 : 9 + kart.speed * 0.45;
    const targetS = wrap(kart.s + lookAhead, track.length);
    const lanes = lanesAt(track, targetS);
    const lane = lanes.find((value) => value.side === (kart.assistSide || -Math.sign(kart.d || steer || 1))) || lanes[0];
    const curve = sampleTrack(track, targetS).curvature;
    const approachD = kart.assistSide && kart.math?.active && targetS < kart.math.active.fork.from ? -kart.assistSide * 5 : lane.d;
    const offset = approachD + clamp(curve * 230, -lane.width * 0.18, lane.width * 0.18);
    const target = toWorld(track, targetS, offset);
    const targetYaw = Math.atan2(target.x - kart.x, target.z - kart.z);
    const rate = steeringRate(kart.speed) * (kart.airborne ? 0.8 : 1);
    const assist = clamp((angleDiff(targetYaw, kart.yaw) * 2.8 - kart.drift * 0.15) / rate, -1, 1);
    // Full guidance with no input; leave deliberate steering in the driver's hands.
    steer = lerp(assist, steer, Math.abs(steer));
    if (kart.assistSide && kart.math?.active && !steer) steer = -kart.assistSide * 0.35;
  }
  kart.steer = lerp(kart.steer, clamp(steer, -1, 1), Math.min(1, dt * 13));
  const rate = steeringRate(kart.speed) * (kart.airborne ? 0.8 : 1) * modValue(kart, "steer") * skillValue(kart, "steer");
  kart.yaw += (kart.steer * rate + kart.drift * 0.15) * Math.min(1, kart.speed / 7) * dt;
  const slipTarget = kart.drift ? -kart.drift * kart.speed * 0.10 : 0;
  // ネコ keeps more grip on ice (iceGrip 0.5 = half the sliding).
  const grip = road.surface === "ice" ? 2.5 / skillValue(kart, "iceGrip") : 8;
  kart.slip = lerp(kart.slip, slipTarget, dt * grip);
  const oldS = kart.s;
  kart.x += (Math.sin(kart.yaw) * kart.speed + Math.cos(kart.yaw) * kart.slip) * dt;
  kart.z += (Math.cos(kart.yaw) * kart.speed - Math.sin(kart.yaw) * kart.slip) * dt;
  const projection = project(track, kart.x, kart.z, oldS);
  kart.s = projection.s;
  kart.d = projection.d;
  const nextRoad = roadAt(track, kart.s, kart.d, kart.x, kart.z);

  for (const ramp of track.ramps) {
    if (oldS <= ramp.s && kart.s > ramp.s && kart.s - oldS < 5 && (!kart.airborne || kart.hop > 0) && !kart.rampCooldown) {
      kart.airborne = true;
      kart.vy = ramp.impulse * skillValue(kart, "jump");
      // Ramps over a gap act as launch pads: a slow kart still clears the river.
      if (ramp.minSpeed) kart.speed = Math.max(kart.speed, ramp.minSpeed);
      kart.y = sampleTrack(track, ramp.s).y + ramp.height;
      kart.rampCooldown = 2;
      emit("jump", kart);
    }
  }
  if (kart.airborne || nextRoad.gap) {
    kart.airborne = true;
    const previousY = kart.y;
    kart.y += kart.vy * dt;
    // Rising ground (hops and glides on uphills) catches the kart instead of swallowing it.
    const caught = kart.y <= nextRoad.height && kart.y > nextRoad.height - 3 && (kart.vy <= 0 || previousY < nextRoad.height);
    if (!nextRoad.gap && caught && kart.hop <= 0) {
      kart.y = nextRoad.height;
      kart.vy = 0;
      kart.airborne = false;
      kart.balloon = false;
      emit("land", kart);
      if (kart.trick) {
        addBoost(kart, 0.6 * skillValue(kart, "trickBoost"), emit);
        kart.gauge = Math.min(100, kart.gauge + 18);
        kart.trick = false;
      }
    }
  } else {
    kart.y = nextRoad.height;
  }
  const outside = Math.abs(kart.d - nextRoad.lane.d) > nextRoad.lane.width / 2;
  const bounds = drivingBounds(track, kart.s);
  const beyondFence = kart.d < bounds.min + 0.8 || kart.d > bounds.max - 0.8;
  if (beyondFence || (outside && nextRoad.edge === "wall" && kart.y < nextRoad.height + 1.6)) {
    const d = beyondFence ? clamp(kart.d, bounds.min + 0.8, bounds.max - 0.8)
      : nextRoad.lane.d + Math.sign(kart.d - nextRoad.lane.d) * (nextRoad.lane.width / 2 - 0.8);
    const target = toWorld(track, kart.s, d);
    kart.x = target.x;
    kart.z = target.z;
    kart.d = d;
    kart.yaw = target.yaw - angleDiff(kart.yaw, target.yaw) * 0.25;
    if (!kart.wallCooldown) {
      kart.speed *= 0.82;
      kart.wallCooldown = 0.35;
      emit("wall", kart);
    }
  }
  if (!kart.airborne && recoveryRoad(track, kart.s, kart.d)) {
    kart.safeS = kart.s;
    kart.safeD = nextRoad.lane.d;
  }
  if (kart.y < nextRoad.height - 5 || Math.abs(kart.d) > 65
    || (outside && nextRoad.edge === "void" && !kart.airborne)) {
    prepareRescue(track, kart);
    kart.rescue = 1.8;
    kart.speed = 0;
    kart.drift = 0;
    kart.balloon = false;
    emit("rescue", kart);
  }
  pickups(track, kart, emit, dt);
  kart.yaw = wrap(kart.yaw + Math.PI, Math.PI * 2) - Math.PI;
  kart.previousInput = { ...input };
}

export function resolveCollisions(karts) {
  for (let i = 0; i < karts.length; i++) {
    const a = karts[i];
    if (a.rescue || a.bridge || a.finishTime !== null) continue;
    for (let j = i + 1; j < karts.length; j++) {
      const b = karts[j];
      if (b.rescue || b.bridge || b.finishTime !== null || Math.abs(a.y - b.y) > 1.8) continue;
      let dx = b.x - a.x;
      let dz = b.z - a.z;
      let distance = Math.hypot(dx, dz);
      if (distance >= 2.8) continue;
      if (distance < 0.001) {
        dx = 0.001;
        dz = 0;
        distance = 0.001;
      }
      const amount = (2.8 - distance) * 0.5;
      const massA = modValue(a, "weight") * (a.racer.type === "crown" ? 1.2 : 1);
      const massB = modValue(b, "weight") * (b.racer.type === "crown" ? 1.2 : 1);
      a.x -= dx / distance * amount * massB;
      a.z -= dz / distance * amount * massB;
      b.x += dx / distance * amount * massA;
      b.z += dz / distance * amount * massA;
      const mean = (a.speed + b.speed) / 2;
      a.speed = lerp(a.speed, mean, 0.12);
      b.speed = lerp(b.speed, mean, 0.12);
    }
  }
}
