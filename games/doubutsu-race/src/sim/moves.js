// Special ways of moving on the "とんで こいで アスレチック" course: flying with wings, rolling in
// somersaults, walking on the front paws and pedaling. Pure rules and numbers, equal for every
// animal; race.js and physics.js read them, the renderer only looks at `r.move`.

// Wings: nothing happens without tapping. Every press of the jump button is one flap.
export const FLY = { top: 9.8, accel: 26, flap: 6.6, flapWait: 0.14, gravity: 15, maxFall: 7, cloud: 0.55, assistGravity: 0.7 };
// Somersaults: fast and heavy, like a ball. Turn early.
export const ROLL = { top: 10.6, accel: 13, hop: 6.8 };
// Handstand: slow steps, and left and right are swapped.
export const HANDSTAND = { top: 5.8, accel: 24, hop: 6.4 };
// Bicycle pedals: each press adds speed. Coasting loses a share of it per second, so every
// tapping rhythm settles at its own speed (about 6 taps a second reaches the top).
export const PEDAL = { push: 0.15, wait: 0.08, coast: 0.9, assistFloor: 0.4 };

const RING_SPEED = 11.5;
const RING_BOOST = 0.8;
const PIN_REACH = 0.95;
const PIN_DOWN = 5;
const PIN_BOOST = 0.4;

// Extra racer fields used only by these moves.
export function moveFields() {
  return { move: null, ceiling: Infinity, flapWait: 0, flap: 0, pedal: 0, pedalWait: 0, flat: 0 };
}

// Handstand steering is mirrored, except for players who chose the easy "あんしん" mode.
export function isMirrored(race, r) {
  return r.move === "handstand" && !(race.assist && r.isPlayer);
}

export function mirrorInput(race, r, input) {
  return isMirrored(race, r) ? { ...input, x: -input.x } : input;
}

// Runs after the body moved: which zone is the racer in now?
export function stepMove(race, r) {
  const zone = race.course.moves.find((m) => r.z >= m.z0 && r.z < m.z1);
  const move = zone ? zone.move : null;
  if (move !== r.move) {
    r.move = move;
    r.ceiling = zone?.ceiling ?? Infinity;
    r.climbing = false;
    if (move) race.events.push({ type: "move", id: r.index, move });
  }
  if (r.vehicle !== "bike") r.pedal = 0;
  if (move === "roll") knockPins(race, r);
}

// One press of any action button on the bicycle.
export function pushPedal(race, r) {
  if (r.pedalWait > 0) return false;
  r.pedal = Math.min(1, r.pedal + PEDAL.push);
  r.pedalWait = PEDAL.wait;
  race.events.push({ type: "pedal", id: r.index });
  return true;
}

// Coasting: the speed fades until the next press.
export function coast(race, r, dt) {
  const floor = race.assist && r.isPlayer ? PEDAL.assistFloor : 0;
  r.pedal = Math.max(floor, r.pedal * Math.exp(-PEDAL.coast * dt));
}

// Bowling pins on the somersault hill: rolling into them is good, each one gives a little push.
function knockPins(race, r) {
  if (r.state !== "run") return;
  for (const h of race.world.hazards) {
    if (h.type !== "pin" || h.down > 0) continue;
    if (Math.abs(h.z - r.z) > PIN_REACH || Math.abs(h.x - r.x) > PIN_REACH || Math.abs(h.y - r.y) > 1.6) continue;
    h.down = PIN_DOWN;
    h.side = h.x >= r.x ? 1 : -1;
    r.boost = Math.max(r.boost, PIN_BOOST);
    r.stats.pins++;
    race.events.push({ type: "pin", id: r.index });
  }
}

// Hoops in the air push whoever passes through them, flying or bouncing.
export function passRing(race, r) {
  if (r.grounded || r.state !== "run") return;
  if (r.boost <= 0.2) {
    r.stats.rings++;
    race.events.push({ type: "ring", id: r.index });
  }
  r.boost = Math.max(r.boost, RING_BOOST);
  r.vz = Math.max(r.vz, RING_SPEED);
}
