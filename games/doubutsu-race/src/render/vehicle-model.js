// Karts and little sailboats, plus the things a racer holds during events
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
  return { root, color, sword, plate, foods, ball, car: null, boat: null, crawl: 0 };
}

// Positions the gear and bends the animal's pose to match (after the normal animation ran).
export function updateGear(gear, model, r, race, time, dt) {
  for (const kind of ["car", "boat"]) {
    if (r.vehicle === kind && !gear[kind]) {
      gear[kind] = createVehicleModel(kind, gear.color);
      gear.root.add(gear[kind].root);
    }
    if (gear[kind]) gear[kind].root.visible = r.vehicle === kind;
  }
  let lift = 0;
  if (r.vehicle) lift = poseDriver(gear, model, r, time, dt);
  else if (r.swimming && r.state === "run") poseSwimmer(gear, model, r, time, dt);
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
  for (const wheel of vehicle.wheels) wheel.rotation.x -= (speed * dt) / 0.28;
  if (r.vehicle === "boat") {
    vehicle.root.rotation.set(rock * 0.05, 0, -r.vx * 0.03);
    return 0.5 + rock * 0.06;
  }
  vehicle.root.rotation.z = r.vx * 0.012;
  return 0.42;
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
