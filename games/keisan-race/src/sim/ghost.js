// Time attack ghosts: the player's best run sampled at 20 Hz.
// Positions are stored as decimetre integers so a 3-lap run fits in ~40 KB.

export const GHOST_HZ = 20;
const MAX_SECONDS = 600;
const GHOST_KEY = "kids-game-lab:keisan-race:ghosts:v1";

export function createRecorder() {
  return { frames: [], next: 0 };
}

// Call every simulation step; it keeps one frame per 1/20 s of race time.
export function recordFrame(recorder, time, kart) {
  if (time + 1e-6 < recorder.next || recorder.frames.length >= MAX_SECONDS * GHOST_HZ) return;
  // Advance on a fixed schedule so frame i always belongs to time i / 20.
  recorder.next += 1 / GHOST_HZ;
  recorder.frames.push([
    Math.round(kart.x * 10),
    Math.round(kart.y * 10),
    Math.round(kart.z * 10),
    Math.round(kart.yaw * 1000),
    kart.balloon ? 1 : 0,
  ]);
}

export function finishGhost(recorder, course, time, look) {
  return { v: 1, course, time, look, frames: recorder.frames };
}

// Interpolated pose at race time `time`, or null once the ghost has finished.
export function ghostPose(ghost, time) {
  if (!ghost?.frames?.length) return null;
  const position = time * GHOST_HZ;
  const index = Math.floor(position);
  if (index >= ghost.frames.length - 1) return null;
  const a = ghost.frames[Math.max(0, index)];
  const b = ghost.frames[Math.max(0, index + 1)];
  const t = Math.min(1, Math.max(0, position - index));
  const mix = (i) => (a[i] + (b[i] - a[i]) * t) / 10;
  let yawDelta = (b[3] - a[3]) / 1000;
  yawDelta = Math.atan2(Math.sin(yawDelta), Math.cos(yawDelta));
  return { x: mix(0), y: mix(1), z: mix(2), yaw: a[3] / 1000 + yawDelta * t, balloon: a[4] === 1 };
}

function validGhost(ghost, course) {
  return ghost && ghost.v === 1 && ghost.course === course && Number.isFinite(ghost.time)
    && Array.isArray(ghost.frames) && ghost.frames.length > GHOST_HZ
    && ghost.frames.every((frame) => Array.isArray(frame) && frame.length === 5 && frame.every(Number.isFinite));
}

// Ghost storage is separate from the main save and may fail silently.
export function loadGhost(course, storageArea = globalThis.localStorage) {
  try {
    const all = JSON.parse(storageArea.getItem(GHOST_KEY)) || {};
    return validGhost(all[course], course) ? all[course] : null;
  } catch {
    return null;
  }
}

export function saveGhost(ghost, storageArea = globalThis.localStorage) {
  try {
    const all = JSON.parse(storageArea.getItem(GHOST_KEY)) || {};
    const current = all[ghost.course];
    if (validGhost(current, ghost.course) && current.time <= ghost.time) return false;
    all[ghost.course] = ghost;
    storageArea.setItem(GHOST_KEY, JSON.stringify(all));
    return true;
  } catch {
    return false;
  }
}
