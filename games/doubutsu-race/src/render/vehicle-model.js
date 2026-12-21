// Karts, little sailboats and bicycles, wings, somersault and handstand poses, plus the things a racer holds during events
// (sponge sword, plate of food, snowball). Models face -Z like the animals.
import * as THREE from "three";
import { createFood } from "./food-model.js";

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const geo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  ball: new THREE.SphereGeometry(1, 16, 12),
  bowl: new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
  tube: new THREE.CylinderGeometry(1, 1, 1, 16),
  ring: new THREE.TorusGeometry(1, 0.12, 8, 24),
  sail: new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0.06, 0), new THREE.Vector2(0.95, 0.1), new THREE.Vector2(0.06, 1.3)])),
};

function add(parent, geometry, material, [x, y, z], [sx, sy, sz], rotation = null) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  if (rotation) mesh.rotation.set(...rotation);
  parent.add(mesh);
  return mesh;
}

export function createVehicleModel(kind, color) {
  if (kind === "bike") return createBike(color);
  return kind === "boat" ? createBoat(color) : createCar(color);
}

function createCar(color) {
  const root = new THREE.Group();
  const paint = lambert(color);
  const dark = lambert("#2f3440");
  const light = lambert("#fff7d0");
  add(root, geo.box, paint, [0, 0.36, 0.05], [1.15, 0.3, 1.9]);
  add(root, geo.ball, paint, [0, 0.42, -0.8], [0.56, 0.28, 0.5]);
  for (const side of [-1, 1]) {
    add(root, geo.box, paint, [side * 0.52, 0.58, 0.2], [0.14, 0.26, 1.2]);
    add(root, geo.ball, light, [side * 0.32, 0.45, -1.24], [0.13, 0.13, 0.08]);
  }
  add(root, geo.box, paint, [0, 0.8, 0.85], [1, 0.6, 0.16], [0.15, 0, 0]);
  add(root, geo.box, lambert("#ffffff"), [0, 0.71, -0.75], [0.3, 0.03, 0.5], [-0.15, 0, 0]);
  const wheels = [];
  for (const [x, z] of [[-0.66, -0.68], [0.66, -0.68], [-0.66, 0.68], [0.66, 0.68]]) {
    const hub = new THREE.Group();
    hub.position.set(x, 0.28, z);
    add(hub, geo.tube, dark, [0, 0, 0], [0.28, 0.24, 0.28], [0, 0, Math.PI / 2]);
    add(hub, geo.box, light, [Math.sign(x) * 0.13, 0, 0], [0.03, 0.3, 0.08]);
    root.add(hub);
    wheels.push(hub);
  }
  return { root, wheels };
}

// The water line is 0.55 above the boat's origin (racers stand on the hidden lake floor).
function createBoat(color) {
  const root = new THREE.Group();
  add(root, geo.bowl, lambert(color, { side: THREE.DoubleSide }), [0, 0.95, 0], [0.82, 0.6, 1.35]);
  add(root, geo.ring, lambert("#ffffff"), [0, 0.95, 0], [0.8, 1.32, 1], [Math.PI / 2, 0, 0]);
  add(root, geo.tube, lambert("#a8693a"), [0, 0.6, 0], [0.5, 0.06, 0.8]);
  add(root, geo.tube, lambert("#8a5a35"), [0, 1.75, 0.75], [0.05, 1.9, 0.05]);
  add(root, geo.sail, lambert("#ffffff", { side: THREE.DoubleSide }), [0, 1.35, 0.75], [1, 1, 1]);
  return { root, wheels: [] };
}

const BIKE_WHEEL = 0.36;

function createBike(color) {
  const root = new THREE.Group();
  const paint = lambert(color);
  const dark = lambert("#2f3440");
  const white = lambert("#ffffff");
  const wheels = [];
  for (const z of [-0.68, 0.68]) {
    const hub = new THREE.Group();
    hub.position.set(0, BIKE_WHEEL, z);
    add(hub, geo.ring, dark, [0, 0, 0], [BIKE_WHEEL, BIKE_WHEEL, 0.6], [0, Math.PI / 2, 0]);
    for (let i = 0; i < 2; i++) add(hub, geo.box, white, [0, 0, 0], [0.03, BIKE_WHEEL * 1.9, 0.04], [i * Math.PI / 2, 0, 0]);
    add(hub, geo.ball, paint, [0, 0, 0], [0.08, 0.08, 0.08]);
    root.add(hub);
    wheels.push(hub);
  }
  // Frame, handlebar, saddle and a little basket.
  add(root, geo.tube, paint, [0, 0.53, 0.1], [0.05, 0.95, 0.05], [1.2, 0, 0]);
  add(root, geo.tube, paint, [0, 0.62, -0.52], [0.05, 0.75, 0.05], [0.42, 0, 0]);
  add(root, geo.tube, paint, [0, 0.36, 0.38], [0.045, 0.62, 0.045], [Math.PI / 2, 0, 0]);
  add(root, geo.tube, dark, [0, 0.98, -0.42], [0.045, 0.95, 0.045], [0, 0, Math.PI / 2]);
  for (const side of [-1, 1]) add(root, geo.ball, lambert("#ffd23f"), [side * 0.48, 0.98, -0.42], [0.09, 0.08, 0.08]);
  add(root, geo.ball, dark, [0, 0.7, 0.3], [0.2, 0.08, 0.28]);
  add(root, geo.box, lambert("#e8b56b"), [0, 0.86, -0.78], [0.44, 0.26, 0.28]);
  const crank = new THREE.Group();
  crank.position.set(0, 0.36, 0.05);
  for (const side of [-1, 1]) {
    add(crank, geo.box, dark, [side * 0.14, side * 0.1, 0], [0.05, 0.22, 0.05]);
    add(crank, geo.box, lambert("#ffd23f"), [side * 0.24, side * 0.2, 0], [0.2, 0.05, 0.14]);
  }
  root.add(crank);
  return { root, wheels, crank, radius: BIKE_WHEEL };
}

// A pair of fluffy wings on the back. Each wing turns around its shoulder.
function createWings() {
  const root = new THREE.Group();
  const white = lambert("#ffffff", { emissive: "#b9c8ff", emissiveIntensity: 0.18 });
  const tip = lambert("#ffd9ec");
  const wings = [-1, 1].map((side) => {
    const wing = new THREE.Group();
    wing.position.set(side * 0.16, 0.72, 0.12);
    [[0.42, 0.1, 0.46, 0.15], [0.68, 0.02, 0.44, -0.1], [0.86, -0.12, 0.36, -0.35], [0.5, -0.14, 0.34, -0.25]].forEach(([x, y, size, lean], i) => {
      add(wing, geo.ball, i === 2 ? tip : white, [side * x, y, i * 0.03], [size, 0.17, 0.12], [0, 0, side * lean]);
    });
    root.add(wing);
    return wing;
  });
  return { root, wings };
}

// --- Per-racer gear -------------------------------------------------------------------------

export function createGear(parent, color) {
  const root = new THREE.Group();
  parent.add(root);

  const sword = new THREE.Group();
  const sponge = lambert("#7fe0ff");
  add(sword, geo.box, lambert("#ffd23f"), [0, 0.16, 0], [0.34, 0.07, 0.12]);
  add(sword, geo.tube, sponge, [0, 0.6, 0], [0.09, 0.85, 0.09]);
  add(sword, geo.ball, sponge, [0, 1.03, 0], [0.09, 0.09, 0.09]);
  sword.position.set(0.46, 0.6, -0.25);

  const plate = new THREE.Group();
  add(plate, geo.tube, lambert("#ffffff"), [0, 0, 0], [0.6, 0.05, 0.42]);
  const foods = Array.from({ length: 6 }, (_, i) => {
    const food = createFood(i);
    const upper = i >= 3;
    food.position.set(((i % 3) - 1) * 0.36, upper ? 0.23 : 0.03, upper ? 0 : 0.06);
    plate.add(food);
    return food;
  });
  plate.position.set(0, 0.86, -0.95);

  const ball = add(root, geo.ball, lambert("#f7fbff", { emissive: "#9fb8d8", emissiveIntensity: 0.15 }), [0, 0.4, -1], [0.4, 0.4, 0.4]);
  const speck = lambert("#c9dff2");
  for (let i = 0; i < 6; i++) add(ball, geo.ball, speck, [Math.cos(i * 1.05) * 0.82, Math.sin(i * 2.1) * 0.6, Math.sin(i * 1.05) * 0.7], [0.2, 0.2, 0.2]);

  root.add(sword, plate);
  for (const item of [sword, plate, ball]) item.visible = false;
  return { root, color, sword, plate, foods, ball, car: null, boat: null, bike: null, wings: null, crawl: 0, turn: 0, inverted: false };
}

// Positions the gear and bends the animal's pose to match (after the normal animation ran).
export function updateGear(gear, model, r, race, time, dt, reduced = false) {
  for (const kind of ["car", "boat", "bike"]) {
    if (r.vehicle === kind && !gear[kind]) {
      gear[kind] = createVehicleModel(kind, gear.color);
      gear.root.add(gear[kind].root);
    }
    if (gear[kind]) gear[kind].root.visible = r.vehicle === kind;
  }
  let lift = 0;
  if (r.vehicle) lift = poseDriver(gear, model, r, time, dt);
  else if (r.swimming && r.state === "run") poseSwimmer(gear, model, r, time, dt);
  updateWings(gear, model, r, time);
  const upright = r.vehicle || r.state !== "run";
  if (!upright && r.move === "roll") poseSomersault(gear, model, r, time, dt, reduced);
  poseHandstand(gear, model, r, time, !upright && r.move === "handstand");
  model.root.position.y = lift;
  updateSword(gear, r);
  updatePlate(gear, model, r, time);
  updateSnowball(gear, model, r, race, dt);
}

// Sitting in a kart or boat. Returns how high the seat is.
function poseDriver(gear, model, r, time, dt) {
  const speed = Math.hypot(r.vx, r.vz);
  const rock = Math.sin(time * 2.5 + r.index);
  model.body.position.y = 0;
  model.body.rotation.set(-0.05, 0, 0);
  model.legs.forEach((leg, i) => {
    leg.rotation.x = i < 2 ? -1.1 : -0.5;
  });
  const vehicle = gear[r.vehicle];
  for (const wheel of vehicle.wheels) wheel.rotation.x -= (speed * dt) / (vehicle.radius ?? 0.28);
  if (r.vehicle === "bike") return poseCyclist(gear, model, r, time, dt, vehicle);
  if (r.vehicle === "boat") {
    vehicle.root.rotation.set(rock * 0.05, 0, -r.vx * 0.03);
    return 0.5 + rock * 0.06;
  }
  vehicle.root.rotation.z = r.vx * 0.012;
  return 0.42;
}

// Legs go round with the pedals; faster taps, faster legs. Returns the saddle height.
function poseCyclist(gear, model, r, time, dt, bike) {
  gear.crawl += dt * (3 + r.pedal * 17);
  bike.crank.rotation.x = -gear.crawl;
  model.body.rotation.x = -0.12 - r.pedal * 0.18;
  model.body.rotation.z = Math.sin(gear.crawl) * 0.07 * (0.4 + r.pedal);
  bike.root.rotation.z = -model.body.rotation.z * 0.4;
  model.legs.forEach((leg, i) => {
    if (i < 2) leg.rotation.x = -1.35;
    else leg.rotation.x = -0.35 + Math.sin(gear.crawl + i * Math.PI) * 0.75;
  });
  return 0.56;
}

// The middle of the body, which somersaults and handstands turn around.
const BODY_CENTER = 0.56;

function poseSomersault(gear, model, r, time, dt, reduced) {
  // Reduced motion: rock gently instead of spinning.
  gear.turn += (Math.hypot(r.vx, r.vz) * dt) / 0.95;
  const angle = reduced ? -0.35 + Math.sin(time * 4) * 0.2 : -gear.turn;
  model.body.rotation.set(angle, 0, 0);
  model.body.position.set(0, BODY_CENTER * (1 - Math.cos(angle)), -BODY_CENTER * Math.sin(angle));
  model.head.rotation.x = -0.75;
  model.legs.forEach((leg, i) => {
    leg.rotation.x = i < 2 ? -1.15 : 1.15;
  });
}

// Upside down on the front paws, hind legs wiggling in the air.
function poseHandstand(gear, model, r, time, active) {
  if (!active) {
    if (gear.inverted) {
      model.legs.forEach((leg, i) => leg.position.set(...gear.legRest[i]));
      model.legs.forEach((leg) => leg.scale.setScalar(1));
      gear.inverted = false;
    }
    return;
  }
  if (!gear.inverted) {
    gear.legRest = model.legs.map((leg) => leg.position.toArray());
    gear.inverted = true;
  }
  const height = 1.52;
  const step = Math.sin(model.phase);
  const sway = Math.sin(time * 5 + r.index) * 0.07;
  model.body.position.set(0, height + Math.abs(step) * 0.04, 0);
  model.body.rotation.set(0, 0, Math.PI + sway);
  model.head.rotation.x = 0.25;
  for (const ear of model.ears) ear.rotation.x = 1.1;
  model.legs.forEach((leg, i) => {
    const side = Math.sign(gear.legRest[i][0]);
    if (i < 2) {
      // The front paws reach past the head to the floor and step in turn.
      leg.position.set(side * 0.5, 1.08, -0.2 + step * side * 0.16);
      leg.rotation.set(0, 0, Math.PI + side * 0.12);
      leg.scale.set(1, 1.35, 1);
    } else {
      leg.rotation.x = Math.sin(time * 9 + i * 2) * 0.45;
    }
  });
}

function updateWings(gear, model, r, time) {
  const active = r.move === "fly" && r.state !== "eaten";
  if (active && !gear.wings) {
    gear.wings = createWings();
    gear.root.add(gear.wings.root);
  }
  if (!gear.wings) return;
  gear.wings.root.visible = active;
  if (!active) return;
  const beat = r.flap > 0 ? Math.sin((1 - r.flap / 0.3) * Math.PI) : 0;
  const angle = 0.5 + Math.sin(time * 3 + r.index) * 0.1 - beat * 1.35;
  gear.wings.wings.forEach((wing, i) => {
    wing.rotation.z = (i ? 1 : -1) * angle;
  });
  if (r.grounded || r.state !== "run") return;
  // Gliding: lean forward with the legs trailing behind.
  model.body.rotation.x = -0.42 + beat * 0.2;
  model.legs.forEach((leg, i) => {
    leg.rotation.x = i < 2 ? -0.9 : 1.1;
  });
}

// Crawl: flat in the water, front paws reaching forward in turn.
function poseSwimmer(gear, model, r, time, dt) {
  gear.crawl += dt * (r.stroke > 0 ? 16 : 5);
  model.body.rotation.x = -0.35;
  model.body.rotation.z = Math.sin(gear.crawl) * 0.16;
  model.body.position.y = 0.06 + Math.sin(time * 3 + r.index) * 0.05;
  model.legs.forEach((leg, i) => {
    const turn = gear.crawl * (i < 2 ? 1 : 1.6) + i * Math.PI;
    leg.rotation.x = i < 2 ? -1.5 + Math.sin(turn) * 1.3 : 0.9 + Math.sin(turn) * 0.4;
  });
}

function updateSword(gear, r) {
  gear.sword.visible = r.duel >= 0 && !r.vehicle && r.state !== "eaten" && r.state !== "finished";
  if (!gear.sword.visible) return;
  const swinging = r.swing > 0;
  const t = 1 - r.swing / 0.22;
  gear.sword.rotation.set(swinging ? 0.7 - t * 2.4 : -0.25, 0, swinging ? 0.5 - t : -0.2);
}

function updatePlate(gear, model, r, time) {
  const eating = r.state === "eating";
  gear.plate.visible = eating;
  if (!eating) return;
  const left = 1 - (r.tasks[r.taskId]?.amount ?? 0);
  gear.foods.forEach((food, i) => {
    food.visible = i < Math.ceil(left * 6);
  });
  model.head.rotation.x = r.biteWait > 0 ? -0.5 : -0.18 - Math.sin(time * 12) * 0.08;
  model.mouth.scale.y = 0.03 + Math.abs(Math.sin(time * 14)) * 0.07;
  model.legs[0].rotation.x = -1.5 + Math.sin(time * 14) * 0.3;
  model.legs[1].rotation.x = -1.5 - Math.sin(time * 14) * 0.3;
}

function updateSnowball(gear, model, r, race, dt) {
  const task = race.course.tasks.find((t) => t.type === "snow");
  const progress = task && r.tasks[task.id];
  gear.ball.visible = Boolean(progress && !progress.done && progress.amount > 0 && r.z > task.z0 && r.z < task.gateZ && r.state === "run");
  if (!gear.ball.visible) return;
  // The second ball (the head) stays smaller than the body.
  const growth = progress.amount >= 1 ? 0.42 : 0.6;
  const size = 0.22 + (progress.amount % 1) * growth;
  gear.ball.scale.setScalar(size);
  gear.ball.position.set(0, size, -0.5 - size);
  if (r.rolling) gear.ball.rotation.x -= (Math.hypot(r.vx, r.vz) * dt) / size;
  model.legs[0].rotation.x = -1.3;
  model.legs[1].rotation.x = -1.3;
}
