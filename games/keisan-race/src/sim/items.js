import { items, itemWeights } from "../data/items.js";
import { seededRandom, wrap } from "./rng.js";
import { lanesAt, project, sampleTrack, toWorld, updateProgress } from "./track.js";

export function rollItem(position, random) {
  const weights = itemWeights[position <= 2 ? "front" : position <= 5 ? "middle" : position === 6 ? "back" : "last"];
  let value = random() * 100;
  for (let i = 0; i < items.length; i++) {
    value -= weights[i];
    if (value < 0) return items[i].id;
  }
  return "rocket";
}

export function initItems(race) {
  race.itemRandom = seededRandom(race.seed + 9001);
  race.boxes = race.track.itemBoxes.map((box) => ({ ...box, cooldown: 0 }));
  race.hazards = [];
  race.hazardSeq = 0;
  for (const kart of race.karts) {
    Object.assign(kart, {
      item: null, roulette: 0, pendingItem: null, itemHeld: false,
      shield: 0, star: 0, magnet: 0, superBalloon: 0,
      stun: 0, invincible: 0, smoke: 0, lightning: 0,
      hitFlash: 0, lostCoins: 0,
    });
  }
}

export function hitKart(kart, kind, emit = () => {}) {
  if (kart.invincible > 0 || kart.star > 0 || kart.bridge || kart.rescue || kart.finishTime !== null) return false;
  if (kart.shield > 0 || kart.item === "shield") {
    kart.shield = 0;
    if (kart.item === "shield") kart.item = null;
    kart.invincible = 1.5;
    emit("shield_block", kart);
    return false;
  }
  if (kart.skillState?.dodges > 0) {
    // ニンジャ: one automatic dodge per lap.
    kart.skillState.dodges--;
    kart.invincible = 1;
    emit("ninja_dodge", kart);
    return false;
  }
  kart.invincible = 1.5;
  kart.lostCoins = Math.min(2, kart.coins);
  kart.coins = Math.max(0, kart.coins - 2);
  kart.hitFlash = 1.2;
  if (kind === "smoke") kart.smoke = 2.5;
  else {
    kart.stun = kind === "banana" ? 1 : kind === "ice" ? 1.1 : 1.2;
    // ペンギン: slipping on bananas and ice lasts half as long.
    if (kind === "banana" || kind === "ice") kart.stun *= kart.skill?.slipTime ?? 1;
    kart.speed *= kind === "lightning" ? 0.65 : 0.3;
    kart.drift = 0;
    if (kind === "lightning") kart.lightning = 2;
  }
  emit("item_hit", kart, { kind, coins: kart.lostCoins });
  return true;
}

function aheadOf(race, actor) {
  const progress = (kart) => kart.progress.lap * race.track.length + kart.s;
  return race.karts.filter((kart) => kart !== actor && kart.finishTime === null && progress(kart) > progress(actor))
    .sort((a, b) => progress(a) - progress(b));
}

export function useItem(race, kart, emit = () => {}) {
  const item = kart.item;
  if (!item || kart.roulette || kart.bridge || kart.rescue) return false;
  kart.item = null;
  if (item === "rocket") kart.boost = Math.max(kart.boost, 1.5);
  if (item === "balloon") {
    kart.gauge = 100;
    kart.superBalloon = 5;
  }
  if (item === "shield") kart.shield = 8;
  if (item === "magnet") kart.magnet = 5;
  if (item === "star") {
    kart.star = 6;
    kart.boost = Math.max(kart.boost, 6);
  }
  if (item === "banana" || item === "ice") {
    const forward = item === "ice" ? 3 : -4;
    const x = kart.x + Math.sin(kart.yaw) * forward;
    const z = kart.z + Math.cos(kart.yaw) * forward;
    const ground = project(race.track, x, z, kart.s);
    race.hazards.push({
      id: ++race.hazardSeq, kind: item, owner: kart.id, life: item === "ice" ? 5 : 12,
      x, z,
      y: sampleTrack(race.track, ground.s).y + 0.4, yaw: kart.yaw, s: ground.s,
    });
  }
  if (item === "smoke" || item === "lightning") {
    const targets = aheadOf(race, kart);
    for (const other of item === "smoke" ? targets.slice(0, 3) : targets) hitKart(other, item, emit);
  }
  if (item === "warp") {
    const next = aheadOf(race, kart)[0];
    const gap = next ? (next.progress.lap - kart.progress.lap) * race.track.length + next.s - kart.s - 5 : 80;
    const distance = Math.max(0, Math.min(80, gap));
    // Advance ordered checkpoints one metre at a time so a legal warp cannot lose a lap.
    const start = kart.s;
    for (let moved = 1; moved <= distance; moved++) updateProgress(race.track, kart.progress, wrap(start + moved, race.track.length), 0);
    const s = wrap(start + distance, race.track.length);
    const lanes = lanesAt(race.track, s);
    const d = (lanes.find((lane) => lane.side === kart.forkSide) || lanes[0]).d;
    Object.assign(kart, toWorld(race.track, s, d), { s, d, vy: 0, airborne: false, balloon: false });
    kart.progress.previousS = s;
    kart.math.active = null;
  }
  emit("item_use", kart, { item });
  return true;
}

export function aiUseItem(race, kart, observed) {
  if (!kart.item || kart.roulette || kart.stun || kart.bridge) return false;
  const curve = Math.abs(sampleTrack(race.track, kart.s + 18).curvature);
  const front = observed.some((other) => {
    const dx = other.x - kart.x;
    const dz = other.z - kart.z;
    const along = dx * Math.sin(kart.yaw) + dz * Math.cos(kart.yaw);
    const side = dx * Math.cos(kart.yaw) - dz * Math.sin(kart.yaw);
    return along > 4 && Math.abs(side) < 3;
  });
  if (kart.item === "shield") return false;
  if (kart.item === "rocket") return curve < 0.008 && !kart.boost;
  if (kart.item === "banana") return observed.some((other) => {
    const dx = other.x - kart.x;
    const dz = other.z - kart.z;
    return Math.hypot(dx, dz) < 12 && dx * Math.sin(kart.yaw) + dz * Math.cos(kart.yaw) < 0;
  });
  if (kart.item === "ice") return front;
  if (kart.item === "balloon") return kart.gauge < 60;
  if (["smoke", "lightning", "magnet"].includes(kart.item)) return front;
  if (kart.item === "warp") return !kart.math.active && curve < 0.01;
  return !kart.star;
}

export function updateItems(race, dt, emit) {
  for (const box of race.boxes) box.cooldown = Math.max(0, box.cooldown - dt);
  for (const kart of race.karts) {
    for (const timer of ["shield", "star", "magnet", "superBalloon", "stun", "invincible", "smoke", "lightning", "hitFlash"]) {
      kart[timer] = Math.max(0, kart[timer] - dt);
    }
    if (kart.finishTime !== null || kart.rescue || kart.bridge) continue;
    if (kart.roulette > 0) {
      kart.roulette = Math.max(0, kart.roulette - dt);
      if (!kart.roulette) {
        kart.item = kart.pendingItem;
        kart.pendingItem = null;
      }
    }
    for (const box of race.boxes) {
      const ds = wrap(kart.s - box.s + race.track.length / 2, race.track.length) - race.track.length / 2;
      if (!box.cooldown && !kart.item && !kart.roulette && !kart.airborne
        && Math.hypot(ds, kart.d - box.d) < (kart.magnet ? 10 : 2.5)) {
        box.cooldown = 5;
        kart.roulette = 1.2;
        kart.pendingItem = rollItem(kart.position, race.itemRandom);
        emit("item_box", kart);
      }
    }
    if (kart.magnet) {
      for (const coin of race.track.coins) {
        if (Math.hypot(kart.s - coin.s, kart.d - coin.d) < 12 && !kart.pickups.has(coin)) {
          kart.pickups.set(coin, 10);
          kart.coins = Math.min(10, kart.coins + 1);
          kart.earnedCoins++;
          emit("coin", kart);
        }
      }
    }
  }
  for (const hazard of race.hazards) {
    hazard.life -= dt;
    if (hazard.kind === "ice") {
      hazard.x += Math.sin(hazard.yaw) * 46 * dt;
      hazard.z += Math.cos(hazard.yaw) * 46 * dt;
      hazard.s = project(race.track, hazard.x, hazard.z, hazard.s).s;
      hazard.y = sampleTrack(race.track, hazard.s).y + 0.4;
    }
    for (const kart of race.karts) {
      if (kart.id === hazard.owner || kart.finishTime !== null || kart.airborne) continue;
      if (Math.hypot(kart.x - hazard.x, kart.z - hazard.z) < 2.1 && Math.abs(kart.y - hazard.y) < 2) {
        hitKart(kart, hazard.kind, emit);
        hazard.life = 0;
        break;
      }
    }
  }
  race.hazards = race.hazards.filter((hazard) => hazard.life > 0);
  for (const star of race.karts.filter((kart) => kart.star > 0)) {
    for (const other of race.karts) {
      if (other !== star && Math.hypot(other.x - star.x, other.z - star.z, other.y - star.y) < 3) hitKart(other, "star", emit);
    }
  }
}
