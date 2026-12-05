import { town } from "../data/courses.js";
import { angleDiff, clamp, lerp, wrap } from "./rng.js";

function catmullPoint(points, fraction) {
  // Centripetal knots avoid hooks where long and short control spans meet.
  const knots = [0];
  for (let i = 1; i < points.length; i++) {
    knots.push(knots[i - 1] + Math.sqrt(Math.hypot(...points[i].map((v, axis) => v - points[i - 1][axis]))));
  }
  const t = lerp(knots[1], knots[2], fraction);
  const blend = (a, b, from, to) => a.map((value, axis) => lerp(value, b[axis], (t - from) / (to - from)));
  const a = points.slice(0, 3).map((p, i) => blend(p, points[i + 1], knots[i], knots[i + 1]));
  const b = [blend(a[0], a[1], knots[0], knots[2]), blend(a[1], a[2], knots[1], knots[3])];
  return blend(b[0], b[1], knots[1], knots[2]);
}

export function createTrack(data = town) {
  const dense = [];
  const points = data.points;
  let distance = 0;
  for (let i = 0; i <= points.length * 160; i++) {
    const segment = i / 160;
    const index = Math.floor(segment) % points.length;
    const t = segment % 1;
    const controls = [-1, 0, 1, 2].map((offset) => points[wrap(index + offset, points.length)]);
    const [x, z, y] = catmullPoint(controls, t);
    const p = {
      x, z, y,
      s: distance,
    };
    if (dense.length) {
      const previous = dense.at(-1);
      distance += Math.hypot(p.x - previous.x, p.z - previous.z, p.y - previous.y);
      p.s = distance;
    }
    dense.push(p);
  }
  const count = Math.ceil(distance);
  const spacing = distance / count;
  const samples = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const s = i * spacing;
    while (dense[cursor + 1].s < s) cursor++;
    const a = dense[cursor];
    const b = dense[cursor + 1];
    const t = (s - a.s) / (b.s - a.s);
    samples.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t), y: lerp(a.y, b.y, t), s });
  }
  samples.forEach((p, i) => {
    const a = samples[wrap(i - 2, count)];
    const b = samples[(i + 2) % count];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    p.tx = (b.x - a.x) / length;
    p.tz = (b.z - a.z) / length;
    p.yaw = Math.atan2(p.tx, p.tz);
  });
  samples.forEach((p, i) => {
    p.curvature = angleDiff(samples[(i + 4) % count].yaw, samples[wrap(i - 4, count)].yaw) / (8 * spacing);
  });
  const meters = (feature) => ({ ...feature, s: feature.s * distance });
  const intervals = (feature) => ({ ...feature, from: feature.from * distance, to: feature.to * distance });
  const track = {
    ...data,
    length: distance,
    spacing,
    samples,
    sectors: 12,
    sections: data.sections.map(intervals),
    edge: data.edge || "grass",
    // A 64m chord takes 1.6 seconds at the bridge's 40m/s speed.
    forks: data.forks.map((fork, id) => ({ ...intervals(fork), id, to: fork.from * distance + 64 })),
    ramps: data.ramps.map(meters),
    gaps: data.gaps.map(intervals),
    panels: data.panels.map(meters),
    rings: data.rings.map(meters),
    coins: data.coinRows.flatMap((fraction, row) => Array.from({ length: 5 }, (_, i) => ({
      id: row * 5 + i,
      s: fraction * distance + i * 4,
      d: row % 2 ? -3 : 3,
    }))),
  };
  const innerSign = (s) => Math.sign(sampleTrack(track, s).curvature) || 1;
  for (const section of track.sections) {
    if (section.side === "inner") section.side = innerSign((section.from + section.to) / 2);
  }
  for (const ring of track.rings) {
    if (Number.isFinite(ring.inner)) ring.d = innerSign(ring.s) * ring.inner;
  }
  track.itemBoxes = (data.itemRows || [0.15, 0.44, 0.65, 0.88]).flatMap((fraction, row) => [-6, 0, 6].map((d, col) => ({ id: `row-${row}-${col}`, s: fraction * distance, d })));
  for (const fork of track.forks) {
    const s = fork.from + 36;
    for (const lane of lanesAt(track, s)) {
      track.itemBoxes.push({ id: `fork-${fork.id}-${lane.side}`, s, d: lane.d });
      const panelS = fork.from + 47;
      const panelLane = lanesAt(track, panelS).find((value) => value.side === lane.side);
      track.panels.push({ s: panelS, d: panelLane.d, length: 4, width: 8 });
    }
  }
  track.extras = data.extras.map((extra) => {
    const interval = intervals(extra);
    const line = extra.controlOffsets.map((d, i, all) => {
      const s = lerp(interval.from, interval.to, i / (all.length - 1));
      const p = sampleTrack(track, s);
      return { ...toWorld(track, s, Math.sign(p.curvature) * d), s };
    });
    return { ...interval, line };
  });
  return track;
}

export function sampleTrack(track, distance) {
  const s = wrap(distance, track.length);
  const index = s / track.spacing;
  const a = track.samples[Math.floor(index)];
  const b = track.samples[(Math.floor(index) + 1) % track.samples.length];
  const t = index % 1;
  const yaw = a.yaw + angleDiff(b.yaw, a.yaw) * t;
  return {
    x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t),
    tx: Math.sin(yaw), tz: Math.cos(yaw), yaw,
    curvature: lerp(a.curvature, b.curvature, t), s,
  };
}

export function forkOffset(t) {
  return 5 * (1 - t) + (36 + 6 * Math.sin(4 * Math.PI * t)) * Math.sin(Math.PI * t) ** 2;
}

export function sectionAt(track, s) {
  const result = {};
  for (const section of track.sections) {
    if (s < section.from || s >= section.to) continue;
    for (const key of ["width", "surface", "edge", "side"]) {
      if (result[key] === undefined && section[key] !== undefined) result[key] = section[key];
    }
  }
  return result;
}

// Edge type on one side of the road (sign of d). One-sided void keeps a rail outside.
export function edgeAt(track, s, sign) {
  const section = sectionAt(track, s);
  const edge = section.edge || track.edge || "grass";
  if (edge === "void" && section.side && Math.sign(sign) !== section.side) return "wall";
  return edge;
}

export function lanesAt(track, s) {
  const section = sectionAt(track, s);
  const width = section?.width || track.width;
  const fork = track.forks.find((f) => s >= f.from && s <= f.to);
  if (!fork) {
    const approach = track.forks.find((f) => s >= f.from - 40 && s < f.from);
    return [{ d: 0, width: approach ? lerp(width, 26, (s - approach.from + 40) / 40) : width }];
  }
  const t = (s - fork.from) / (fork.to - fork.from);
  const offset = forkOffset(t);
  const laneWidth = lerp(12, fork.laneWidth, Math.sin(Math.PI * t));
  // With +Z forward, positive d appears on the left of the follow camera.
  return [-1, 1].map((side) => ({ d: side * offset, width: laneWidth, side: -side, fork }));
}

export function toWorld(track, s, d = 0) {
  const p = sampleTrack(track, s);
  return { x: p.x + p.tz * d, y: p.y, z: p.z - p.tx * d, yaw: p.yaw };
}

// Nearest segment projection is constrained by the previous arc position.
export function project(track, x, z, previousS) {
  const count = track.samples.length;
  const local = Number.isFinite(previousS);
  const center = Math.floor(wrap(previousS || 0, track.length) / track.spacing);
  const radius = local ? 81 : count;
  let best = null;
  for (let offset = local ? -radius : 0; offset < radius; offset++) {
    const index = wrap(center + offset, count);
    const a = track.samples[index];
    const b = track.samples[(index + 1) % count];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    const px = a.x + dx * t;
    const pz = a.z + dz * t;
    const squared = (px - x) ** 2 + (pz - z) ** 2;
    if (!best || squared < best.squared) {
      const length = Math.hypot(dx, dz);
      best = {
        s: wrap((index + t) * track.spacing, track.length),
        d: ((x - px) * dz - (z - pz) * dx) / length,
        squared,
      };
    }
  }
  if (local && best.squared > 80 ** 2) return project(track, x, z);
  // Invert the interpolated normal used by toWorld, including tight bends.
  let s = best.s;
  for (let i = 0; i < 5; i++) {
    const p = sampleTrack(track, s);
    const along = (x - p.x) * p.tx + (z - p.z) * p.tz;
    if (Math.abs(along) < 0.00001) break;
    const next = sampleTrack(track, s + 0.01);
    const nextAlong = (x - next.x) * next.tx + (z - next.z) * next.tz;
    const derivative = (nextAlong - along) / 0.01;
    if (Math.abs(derivative) < 0.1) break;
    s = wrap(s - clamp(along / derivative, -track.spacing, track.spacing), track.length);
  }
  const p = sampleTrack(track, s);
  best.s = s;
  best.d = (x - p.x) * p.tz - (z - p.z) * p.tx;
  best.squared = (x - p.x) ** 2 + (z - p.z) ** 2;
  return best;
}

// The grass shoulder includes the alley; buildings stay beyond this fence.
// Open-sky edges have no fence at all, so a flying kart can cross them.
export function drivingBounds(track, s) {
  const lanes = lanesAt(track, s);
  const min = Math.min(...lanes.map((lane) => lane.d - lane.width / 2)) - 14;
  const max = Math.max(...lanes.map((lane) => lane.d + lane.width / 2)) + 14;
  return {
    min: edgeAt(track, s, -1) === "void" ? -Infinity : min,
    max: edgeAt(track, s, 1) === "void" ? Infinity : max,
    fenceMin: min,
    fenceMax: max,
  };
}

function extraSurface(track, x, z) {
  for (const extra of track.extras) {
    for (let i = 0; i < extra.line.length - 1; i++) {
      const a = extra.line[i];
      const b = extra.line[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      if (Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < extra.width / 2) {
        return { surface: extra.surface, height: lerp(a.y, b.y, t), extra: extra.id };
      }
    }
  }
  return null;
}

export function roadAt(track, s, d, x, z) {
  const p = sampleTrack(track, s);
  const section = sectionAt(track, s);
  const lanes = lanesAt(track, s);
  const nearest = lanes.reduce((a, b) => Math.abs(a.d - d) < Math.abs(b.d - d) ? a : b);
  const onRoad = Math.abs(d - nearest.d) <= nearest.width / 2;
  const gap = track.gaps.some((v) => s >= v.from && s < v.to);
  const ramp = track.ramps.find((v) => s >= v.s - v.length && s <= v.s);
  const height = p.y + (ramp ? ramp.height * (s - ramp.s + ramp.length) / ramp.length : 0);
  const extra = !onRoad && x !== undefined ? extraSurface(track, x, z) : null;
  return {
    height,
    surface: onRoad ? section.surface || "asphalt" : "grass",
    edge: edgeAt(track, s, d - nearest.d),
    onRoad,
    gap: gap && !extra,
    lane: nearest,
    ramp,
    ...extra,
  };
}

export function createProgress(s = 0) {
  return { previousS: s, sector: 0, nextSector: 1, lap: 0, reverseTime: 0, wrongWay: false };
}

export function updateProgress(track, progress, s, dt) {
  const delta = wrap(s - progress.previousS + track.length / 2, track.length) - track.length / 2;
  progress.reverseTime = delta < -0.025 ? progress.reverseTime + dt : Math.max(0, progress.reverseTime - dt * 2);
  progress.wrongWay = progress.reverseTime >= 1.5;
  const sector = Math.floor(wrap(s, track.length) / track.length * track.sectors);
  let lap = false;
  if (delta > 0 && delta < 12 && sector !== progress.sector) {
    if (sector === progress.nextSector) {
      if (sector === 0) {
        progress.lap++;
        lap = true;
      }
      progress.nextSector = (sector + 1) % track.sectors;
    }
  }
  progress.previousS = s;
  progress.sector = sector;
  return lap;
}
