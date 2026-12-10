// Character controller: running, jumping, climbing and colliding with the course.
// Tuned for feel first: quick acceleration, short coyote time, buffered jumps,
// variable jump height and a forgiving ledge assist.

import { clamp, approach, wrapAngle } from "./rng.js";
import { solidsNear, bounds, topAt, bottomOf, slopeOf, touchCrumble } from "./world.js";

export const DT = 1 / 60;
export const GRAVITY = 28;
export const RADIUS = 0.42;
export const HEIGHT = 1.05;
const STEP = 0.45;
const LEDGE_ASSIST = 0.42;
const COYOTE = 0.12;
const JUMP_BUFFER = 0.14;
const MAX_FALL = 24;
const CLIMB_SPEED = 5.4;

// Moves one animal for one step. `input` is {x, z (desired direction, length<=1), jump, jumpHeld}.
export function stepBody(world, r, input, dt, animal) {
  const prevGround = r.grounded;
  // Ride moving platforms.
  if (r.grounded && r.groundId >= 0) {
    const g = world.solids[r.groundId];
    if (g && g.active) {
      r.x += g.vx * dt;
      r.y += g.vy * dt;
      r.z += g.vz * dt;
      if (g.conv) {
        r.x += g.conv.x * dt;
        r.z += g.conv.z * dt;
      }
    }
  }
  const surface = r.grounded && r.groundId >= 0 ? world.solids[r.groundId] : null;
  const kind = surface ? surface.surface || "normal" : "air";

  // --- Horizontal control ---
  const len = Math.hypot(input.x, input.z);
  const ix = len > 1 ? input.x / len : input.x;
  const iz = len > 1 ? input.z / len : input.z;
  let top = animal.runSpeed * r.speedScale;
  if (r.dash > 0) top = 12.8;
  if (r.boost > 0) top = Math.max(top, 12.5);
  if (r.star > 0) top *= 1.18;
  if (r.carry > 0) top *= 0.86;
  if (r.slow > 0) top *= 0.55;
  let accel = animal.accel;
  if (!r.grounded) accel *= animal.airControl * 0.75;
  if (kind === "ice") accel *= animal.id === "cat" ? 0.35 : 0.14;
  if (kind === "slide") accel *= 0.35;
  let wantX = ix * top;
  let wantZ = iz * top;
  if (r.dash > 0) {
    // Dash keeps running forward; steering is heavy so timing matters.
    const fx = Math.sin(r.yaw);
    const fz = Math.cos(r.yaw);
    wantX = fx * top + ix * top * 0.25;
    wantZ = fz * top + iz * top * 0.25;
    accel = 60;
  }
  if (r.boost > 0 && len < 0.2) {
    wantZ = Math.max(wantZ, top);
  }
  const horizontal = r.state === "run" || r.state === "launched";
  if (horizontal && r.state !== "launched") {
    const step = accel * dt;
    const dvx = wantX - r.vx;
    const dvz = wantZ - r.vz;
    const d = Math.hypot(dvx, dvz);
    // Slides keep their speed: only pull toward the stick when it would not brake downhill.
    if (d > 0) {
      const k = Math.min(1, step / d);
      r.vx += dvx * k;
      r.vz += dvz * (kind === "slide" && wantZ < r.vz ? k * 0.15 : k);
    }
  }
  if (kind === "slide" && surface) {
    // Gravity along the slide.
    const slope = slopeOf(surface);
    r.vz += -slope * GRAVITY * 0.95 * dt;
    r.vz = clamp(r.vz, -6, 17);
  }
  if (surface && surface.tilt) {
    r.vx += Math.sin(surface.angle) * GRAVITY * (animal.id === "cat" ? 0.18 : 0.42) * dt;
  }

  // Face the direction of travel.
  const speed = Math.hypot(r.vx, r.vz);
  if (speed > 0.6 && r.state === "run") {
    const want = Math.atan2(r.vx, r.vz);
    const turn = r.dash > 0 ? 5 : 14;
    r.yaw += clamp(wrapAngle(want - r.yaw), -turn * dt, turn * dt);
  }

  // --- Jumping ---
  if (input.jump) r.jumpBuffer = JUMP_BUFFER;
  else r.jumpBuffer = Math.max(0, r.jumpBuffer - dt);
  if (r.grounded) {
    r.coyote = COYOTE;
    r.airJumps = animal.airJumps + (r.extraAirJump ? 1 : 0);
  } else {
    r.coyote = Math.max(0, r.coyote - dt);
  }
  r.jumped = false;
  r.airJumped = false;
  if (r.state === "run" && r.jumpBuffer > 0) {
    if (r.coyote > 0 || r.climbing) {
      r.vy = animal.jump * (r.springJump ? 1.55 : 1);
      if (r.climbing) {
        // Hop off the wall backwards a little, then the cat can turn and land.
        r.vy = animal.jump * 0.9;
      }
      r.grounded = false;
      r.coyote = 0;
      r.jumpBuffer = 0;
      r.jumped = true;
      r.climbing = false;
      r.groundId = -1;
    } else if (r.airJumps > 0 && r.vy < animal.jump * 0.75) {
      r.vy = animal.airJumpPower || 9.5;
      r.airJumps--;
      r.jumpBuffer = 0;
      r.airJumped = true;
    }
  }

  // --- Gravity, gliding and climbing ---
  if (r.climbing) {
    r.vy = CLIMB_SPEED * (r.climbBoost > 0 ? 1.5 : 1);
  } else if (!r.grounded) {
    let g = GRAVITY;
    // Cannon flights follow a plain arc so they land exactly where aimed.
    if (r.state === "launched") g = GRAVITY;
    else if (r.vy < 0) g *= 1.3;
    else if (!input.jumpHeld && r.state === "run" && !r.bounced) g *= 1.9;
    if (r.balloon > 0) g *= 0.25;
    r.vy -= g * dt;
    let maxFall = MAX_FALL;
    if (animal.glide && input.jumpHeld && r.vy < 0 && r.state === "run") {
      maxFall = 2.4;
      r.gliding = true;
    } else {
      r.gliding = false;
    }
    if (r.balloon > 0) maxFall = 2;
    if (r.vy < -maxFall) r.vy = approach(r.vy, -maxFall, 60 * dt);
  } else {
    r.gliding = false;
  }

  // --- Integrate with collisions ---
  const prevY = r.y;
  r.wall = null;
  r.x += r.vx * dt;
  resolveAxis(world, r, "x", input);
  r.z += r.vz * dt;
  resolveAxis(world, r, "z", input);
  r.y += r.vy * dt;
  resolveVertical(world, r, prevY, prevGround);

  // Cats climb any climbable wall they push into.
  updateClimb(r, input, animal);
  r.landed = !prevGround && r.grounded;
  return r;
}

function updateClimb(r, input, animal) {
  if (!animal.climb || r.state !== "run") {
    r.climbing = false;
    return;
  }
  const w = r.wall;
  if (w && w.solid.climb) {
    const pushing = input.x * w.nx + input.z * w.nz < -0.35;
    if (pushing && (r.climbing || r.vy < 6)) {
      if (!r.climbing) r.climbStart = r.y;
      r.climbing = true;
      r.climbNx = w.nx;
      r.climbNz = w.nz;
      // Face the wall.
      r.yaw = Math.atan2(-w.nx, -w.nz);
      return;
    }
  }
  if (r.climbing) {
    // Keep climbing while still pressing toward the wall's side.
    const pushing = input.x * r.climbNx + input.z * r.climbNz < -0.35;
    if (!pushing || !w) {
      r.climbing = false;
      if (r.vy > 0) r.vy = 3;
    }
  }
}

function resolveAxis(world, r, axis, input) {
  for (const s of solidsNear(world, r.z)) {
    if (!s.active) continue;
    const b = bounds(s);
    if (r.x + RADIUS <= b.x0 || r.x - RADIUS >= b.x1) continue;
    if (r.z + RADIUS <= b.z0 || r.z - RADIUS >= b.z1) continue;
    const top = topAt(s, clamp(r.x, b.x0, b.x1), clamp(r.z, b.z0, b.z1));
    const bottom = bottomOf(s);
    if (r.y >= top - 0.001) continue;
    if (r.y + HEIGHT <= bottom) continue;
    const rise = top - r.y;
    // Small steps and ramps are climbed automatically; a near miss on a ledge is forgiven.
    const climbOver = r.climbing && rise <= 0.7;
    // Ramps rise under a jumping animal too, so small rises always lift instead of blocking.
    const small = r.grounded ? rise <= STEP : rise <= LEDGE_ASSIST && (r.vy > 0 || r.vy <= 3) && (!s.noAssist || rise < 0.12);
    if (small || climbOver) {
      if (climbOver) {
        r.climbing = false;
        r.climbedTo = top;
        r.vy = Math.min(r.vy, 2.5);
      }
      r.y = top;
      if (!r.grounded && r.vy < 0) r.vy = 0;
      continue;
    }
    if (axis === "x") {
      const pushLeft = r.x + RADIUS - b.x0;
      const pushRight = b.x1 - (r.x - RADIUS);
      if (pushLeft < pushRight) {
        r.x = b.x0 - RADIUS;
        if (r.vx > 0) r.vx = 0;
        r.wall = { solid: s, nx: -1, nz: 0 };
      } else {
        r.x = b.x1 + RADIUS;
        if (r.vx < 0) r.vx = 0;
        r.wall = { solid: s, nx: 1, nz: 0 };
      }
    } else {
      const pushBack = r.z + RADIUS - b.z0;
      const pushFront = b.z1 - (r.z - RADIUS);
      if (pushBack < pushFront) {
        r.z = b.z0 - RADIUS;
        if (r.vz > 0) r.vz = 0;
        r.wall = { solid: s, nx: 0, nz: -1 };
      } else {
        r.z = b.z1 + RADIUS;
        if (r.vz < 0) r.vz = 0;
        r.wall = { solid: s, nx: 0, nz: 1 };
      }
    }
  }
}

function resolveVertical(world, r, prevY, prevGround) {
  const foot = RADIUS * 0.8;
  let landTop = -Infinity;
  let landSolid = null;
  let ceiling = Infinity;
  for (const s of solidsNear(world, r.z)) {
    if (!s.active) continue;
    const b = bounds(s);
    if (r.x + foot <= b.x0 || r.x - foot >= b.x1) continue;
    if (r.z + foot <= b.z0 || r.z - foot >= b.z1) continue;
    const top = topAt(s, clamp(r.x, b.x0, b.x1), clamp(r.z, b.z0, b.z1));
    const bottom = bottomOf(s);
    // Landing (also snapping down gentle slopes while walking).
    const snap = prevGround && r.vy <= 0 && s.surface !== "bouncy" ? 0.5 : 0;
    if (r.vy <= 0.01 && top <= Math.max(prevY, r.y) + 0.06 + Math.max(0, s.vy) * DT && top >= r.y - snap - 0.001) {
      if (top > landTop) {
        landTop = top;
        landSolid = s;
      }
    }
    if (r.vy > 0 && bottom >= prevY + HEIGHT - 0.05 && bottom < r.y + HEIGHT) {
      ceiling = Math.min(ceiling, bottom);
    }
  }
  if (ceiling < Infinity) {
    r.y = ceiling - HEIGHT;
    r.vy = 0;
  }
  if (landSolid) {
    r.y = landTop;
    const impact = r.vy;
    r.vy = 0;
    r.grounded = true;
    r.groundId = landSolid.index;
    r.climbing = false;
    r.lastImpact = impact;
    if (landSolid.surface === "bouncy") {
      r.vy = landSolid.bounce || 17;
      r.grounded = false;
      r.groundId = -1;
      r.bounced = true;
    }
    touchCrumble(world, landSolid);
  } else {
    r.grounded = false;
    r.groundId = -1;
  }
}
