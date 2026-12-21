import * as THREE from "three";
import { Batch } from "./animal-parts.js";
import { pendulumHead, spinnerAngle, pusherOffset, malletAngle, malletPhase } from "../sim/hazards.js";

const gold = "#ffbf22";
const red = "#f32c3d";
const cream = "#fff6d6";
const half = Math.PI / 2;
const sides = [-1, 1];

// One indexed mesh per independently moving piece.
function piece(group, b, x, y, z) {
  const mesh = new THREE.Mesh(b.finish(), new THREE.MeshPhongMaterial({
    vertexColors: true, shininess: 26, specular: "#634535",
  }));
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function drum(b, color, pos, radius, length, rotation, bottom = radius) {
  b.add(new THREE.CylinderGeometry(radius, bottom, length, 20), color, pos, [1, 1, 1], rotation);
}

function paw(b, color, x, y, z, k, axis) {
  function pad(u, v, w, h) {
    const p = axis === "x" ? [x, y + v, z + u] : axis === "y" ? [x + u, y, z - v] : [x + u, y + v, z];
    const size = axis === "x" ? [.018, h, w] : axis === "y" ? [w, .009, h] : [w, h, .018];
    if (axis === "x" && !x) {
      p[0] -= .25 * (u * u + v * v);
      size[0] = .047;
    } else if (!axis && z === 1) {
      p[2] = Math.sqrt(1 - v * v);
      size[2] = .046;
    }
    b.oval(color, p, size);
  }
  pad(0, -.19 * k, .43 * k, .32 * k);
  for (const i of [-3, -1, 1, 3]) pad(i * .149 * k, (.43 - i * i * .024) * k, .133 * k, .179 * k);
}

function coil(b, color, radius, height, thickness, turns, y = 0) {
  const path = [];
  for (let i = 0; i <= turns * 8; i++) {
    const a = i * Math.PI / 4;
    path.push([radius * Math.cos(a), y + height * (i / (turns * 8) - .5), radius * Math.sin(a)]);
  }
  b.sweep(color, path, thickness, turns * 12, 6);
}

// The big paw drum shared by the swinging hammers and the mallets. Its axis is x.
function hammerHead(b) {
  const profile = [[0, -1], [.78, -1], [.93, -.86], [1, -.48], [1, .48], [.93, .86], [.78, 1], [0, 1]];
  b.add(new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 24), red,
    [0, 0, 0], [1, 1, 1], [0, 0, half]);
  for (const side of sides) {
    drum(b, gold, [side * .72, 0, 0], .993, .16, [0, 0, half]);
    paw(b, "#ffdeb2", side, 0, 0, 1.06, "x");
  }
  paw(b, cream, 0, 0, 1, .68);
}

function pendulum(group, h, view) {
  const frame = new Batch();
  for (const side of sides) {
    const x = side * 6.2;
    drum(frame, "#995129", [x, h.y / 2, 0], .22, h.y + 1.6, undefined, .31);
    for (const y of [.55, h.y - .32]) {
      for (let i = 0; i < 4; i++) drum(frame, i % 2 ? "#d49143" : "#ffdf85", [x, y + i * .12, 0], .33, .12);
    }
    frame.add(new THREE.BoxGeometry(), side > 0 ? "#159aff" : red, [x + side * .81, h.y + .16, 0], [1.45, 1, .09]);
    paw(frame, cream, x + side * .81, h.y + .16, .05, .68);
  }
  drum(frame, "#ae5a2b", [0, h.y + .2, 0], .21, 12.6, [0, 0, half]);
  view.fade.push(piece(group, frame, h.x, 0, -h.z));
  const arm = new THREE.Group();
  arm.position.set(h.x, h.y, -h.z);
  group.add(arm);
  const rod = new Batch();
  drum(rod, gold, [0, -h.len / 2, 0], .15, h.len);
  for (const y of [-.55, -h.len + h.r + .18]) drum(rod, red, [0, y, 0], .21, .45);
  const rodMesh = piece(arm, rod, 0, 0, 0);
  view.fade.push(rodMesh);
  rodMesh.userData.courseZ = -h.z;
  const b = new Batch();
  if (h.look === "lollipop") {
    drum(b, "#ff5996", [0, 0, 0], 1, .72, [half, 0, 0]);
    for (const side of sides) {
      const swirl = [];
      for (let i = 0; i <= 60; i++) {
        const a = i * .25;
        swirl.push([i * .015 * Math.cos(a), i * .015 * Math.sin(a), side * .36]);
      }
      b.sweep(cream, swirl, .098, 72, 7);
    }
  } else {
    hammerHead(b);
  }
  piece(arm, b, 0, -h.len, 0).scale.setScalar(h.r);
  view.hazards.push({ h, update() {
    arm.rotation.z = pendulumHead(h).angle;
  } });
}

// A mallet beside the road: the handle turns on its stand and the head slams onto the floor.
function mallet(group, h, view) {
  const stand = new Batch();
  drum(stand, "#8d5a3a", [0, .45, 0], .62, .9, undefined, .8);
  drum(stand, gold, [0, h.y, 0], .42, 1.2, [half, 0, 0]);
  piece(group, stand, h.x, 0, -h.z);
  const arm = new THREE.Group();
  arm.position.set(h.x, h.y, -h.z);
  group.add(arm);
  const b = new Batch();
  drum(b, "#ffce6b", [0, h.len / 2, 0], .19, h.len);
  for (const y of [.8, h.len - 1.35]) drum(b, red, [0, y, 0], .26, .4);
  piece(arm, b, 0, 0, 0);
  const head = new Batch();
  hammerHead(head);
  piece(arm, head, 0, h.len, 0).scale.setScalar(h.r);
  // A red spot on the floor grows before the head comes down there.
  const spot = new THREE.Mesh(new THREE.CircleGeometry(h.r + .25, 28), new THREE.MeshBasicMaterial({
    color: "#ff3b3b", transparent: true, opacity: 0, depthWrite: false,
  }));
  spot.rotation.x = -half;
  spot.position.set(h.x + h.side * h.len, .035, -h.z);
  group.add(spot);
  view.hazards.push({ h, update() {
    const phase = malletPhase(h);
    arm.rotation.z = h.side * (malletAngle(h) - half);
    const warn = phase < .57 ? Math.max(0, phase - .12) / .45 : 0;
    spot.material.opacity = warn * .55;
    spot.scale.setScalar(.5 + warn * .5);
  } });
}

function spinner(group, h, view) {
  const b = new Batch();
  const candy = h.look === "candy";
  drum(b, "#457ac6", [0, .53, 0], .72, 1.06, undefined, .89);
  drum(b, gold, [0, 1.06, 0], .75, .13);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    drum(b, "#565979", [.6 * Math.cos(a), 1.14, .6 * Math.sin(a)], .065, .05);
  }
  for (const s of sides) {
    b.sweep(red, [[-.44 * s, 1.14, .1 * s], [-.09 * s, 1.14, .31 * s], [.31 * s, 1.14, .18 * s]], .052);
    b.sweep(red, [[.05 * s, 1.14, .12 * s], [.34 * s, 1.14, .16 * s], [.22 * s, 1.14, .43 * s]], .063);
    b.oval(candy ? "#ff5796" : gold, [0, h.h, s * h.len], [h.r, h.r, h.r]);
    if (candy) {
      // The candy curl stays inside the padded end of the collision capsule.
      b.sweep(cream, [[0, h.h + h.r, s * (h.len - .64)], [0, h.h + h.r, s * h.len],
        [.21, h.h + .22, s * (h.len + .12)], [.31, h.h, s * h.len], [.23, h.h - .21, s * (h.len - .22)]], .045);
    }
  }
  const stripes = new THREE.CylinderGeometry(h.r, h.r, h.len * 2, 16, 96);
  const pos = stripes.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setY(i, y + (candy ? .29 * Math.sin(i % 17 * Math.PI / 8) : pos.getX(i) * .85) * Math.min(1, h.len - Math.abs(y)));
  }
  const stripeColor = (u, v) => {
    if (!candy) return Math.round(v * 32) % 2 ? cream : red;
    const phase = Math.round(v * 96) % 8;
    return phase < 3 ? "#ff3362" : phase === 5 ? "#ff8fc8" : cream;
  };
  b.add(stripes, stripeColor,
    [0, h.h, 0], [1, 1, 1], [half, 0, 0]);
  const mesh = piece(group, b, h.x, h.y, -h.z);
  view.hazards.push({ h, update() {
    mesh.rotation.y = -spinnerAngle(h);
  } });
}

function pusher(group, h, view) {
  const box = new Batch();
  box.add(new THREE.BoxGeometry(), "#455274", [0, 0, 0], [1.4, h.hgt + .6, h.d + .6]);
  for (let i = -1; i <= 1; i++) {
    box.add(new THREE.BoxGeometry(), gold, [i * .42, 0, 0], [.205, h.hgt + .5, h.d + .62], [0, 0, -.14]);
  }
  piece(group, box, h.x - h.side * .7, h.y + (h.hgt + .6) / 2, -h.z);
  const spring = new Batch();
  coil(spring, gold, .47, 1, .049, 5);
  const piston = piece(group, spring, h.x, h.y + h.hgt / 2, -h.z);
  piston.rotation.z = half;
  const b = new Batch();
  b.oval(red, [-.45, .02, 0], [.45, h.hgt * .48, h.d / 2], undefined, 20);
  b.oval("#da172c", [-.57, -.36, .72], [.27, .38, .42]);
  drum(b, "#b31837", [-.89, 0, 0], .63, .22, [0, 0, half]);
  drum(b, cream, [-.86, 0, 0], .64, .07, [0, 0, half]);
  paw(b, cream, 0, .05, 0, .63, "x");
  const glove = piece(group, b, 0, piston.position.y, -h.z);
  view.hazards.push({ h, update() {
    const length = .5 + pusherOffset(h);
    const reach = Math.min(1.54, length);
    glove.position.x = h.x + h.side * (length - .5);
    glove.scale.x = h.side * reach;
    piston.scale.y = length - reach + .15;
    piston.position.x = h.x + h.side * (piston.scale.y / 2 - .5);
  } });
}

// Wrap the burn marks around the trunk so they stay flush while it rolls.
function bark(b, length, radius) {
  for (let i = 0; i < 13; i++) {
    const a = i * Math.PI * 2 / 13;
    const x = Math.sin(i * 15) * length * .26;
    const point = (dx, angle) => [x + dx, radius * Math.cos(angle), radius * Math.sin(angle)];
    b.sweep(i % 3 ? "#763819" : "#cf8742", [
      point(-1.8, a), point(-.4, a + .075), point(.38, a - .023), point(1.86, a)
    ], t => .022 * Math.sin(t * Math.PI), 10, 4);
  }
  const normal = new THREE.Vector3();
  const axis = new THREE.Vector3(1, 0, 0);
  for (const x of [-3.6, 0, 3.6]) {
    for (let i = 0; i < 3; i++) {
      const start = b.position.length;
      paw(b, "#5b2a15", x, 0, 0, radius * 1.15);
      for (let j = start; j < b.position.length; j += 3) {
        const a = b.position[j + 1] / radius + i * Math.PI * 2 / 3;
        const r = radius + b.position[j + 2];
        b.position[j + 1] = r * Math.sin(a);
        b.position[j + 2] = r * Math.cos(a);
        normal.fromArray(b.normal, j).applyAxisAngle(axis, -a).toArray(b.normal, j);
      }
    }
  }
}

function roller(group, h, view) {
  const b = new Batch();
  if (h.log) {
    const length = h.x1 - h.x0;
    bark(b, length, h.r);
    drum(b, (u) => Math.round(u * 20) % 2 ? "#8c4524" : "#b66935", [0, 0, 0], h.r, length, [0, 0, half]);
    for (const s of sides) {
      for (let i = 0; i < 8; i++) {
        drum(b, i % 2 ? "#ae6230" : "#f7c47c", [s * (length / 2 - .01 + i * .003), 0, 0],
          h.r * (.91 - i * .103), .03, [0, 0, half]);
      }
      drum(b, "#e19342", [s * (length / 2 - .45), 0, 0], h.r + .008, .21, [0, 0, half]);
      paw(b, "#572b15", s * (length / 2 + .028), 0, 0, h.r, "x");
    }
  } else if (h.look === "boulder") {
    const g = new THREE.SphereGeometry(h.r, 13, 10);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(p, i);
      v.multiplyScalar(.962 + .045 * Math.sin(v.x * 9 + v.y * 7 + v.z * 11));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    b.add(g, "#ab8166", [0, 0, 0], [1, 1, 1]);
    for (const s of sides) {
      b.sweep("#623e34", [[-.52, .68, s * .99], [.04, .19, s * 1.29], [-.25, -.09, s * 1.31],
        [.23, -.71, s * 1.1]], .044);
    }
  } else {
    drumBall(b, h.r);
  }
  const model = piece(group, b, 0, 0, 0);
  model.visible = false;
  const pool = [model];
  for (let i = 1; i < 24; i++) {
    const copy = model.clone();
    group.add(copy);
    pool.push(copy);
  }
  view.hazards.push({ h, update() {
    for (let i = 0; i < pool.length; i++) {
      const mesh = pool[i];
      const ball = h.balls[i];
      mesh.visible = Boolean(ball);
      if (!ball) continue;
      mesh.position.set(ball.x, ball.y, -ball.z);
      mesh.rotation.x = -ball.spin;
    }
  } });
}

function drumBall(b, r) {
  const colors = [red, cream, "#30aaff", cream, gold, cream];
  b.oval(u => colors[Math.floor(u * 6) % 6], [0, 0, 0], [r, r, r], undefined, 36);
  for (const side of sides) drum(b, gold, [0, side * r * .977, 0], r * .22, .04);
}

export function trampolines(group, solids) {
  for (const s of solids) {
    if (!["bouncy", "mushroom", "pudding"].includes(s.mat)) continue;
    const b = new Batch();
    const pudding = s.mat === "pudding";
    const mushroom = s.mat === "mushroom";
    if (pudding || mushroom) {
      drum(b, pudding ? "#ffcc43" : cream, [0, -.82, 0], pudding ? .81 : .38, 1.18, undefined, pudding ? .98 : .54);
    } else {
      coil(b, "#465576", .63, .94, .078, 3, -.8);
      drum(b, red, [0, -1.36, 0], .85, .1);
    }
    // Keep the rectangular landing area, with a circular inset and a white lip.
    b.add(new THREE.BoxGeometry(), pudding ? "#ffdf76" : red, [0, -.16, 0], [2, .32, 2]);
    drum(b, cream, [0, -.119, 0], 1, .248);
    drum(b, pudding ? "#bc5525" : red, [0, -.05, 0], .92, .12);
    paw(b, cream, 0, .012, 0, .99, "y");
    if (mushroom) {
      for (let i = 0; i < 9; i++) drum(b, cream, [.77 * Math.sin(i * .698), .01, .77 * Math.cos(i * .698)], .094, .01);
    }
    const mesh = piece(group, b, (s.x0 + s.x1) / 2, s.y1, -(s.z0 + s.z1) / 2);
    mesh.scale.set((s.x1 - s.x0) / 2, 1, (s.z1 - s.z0) / 2);
    mesh.receiveShadow = true;
  }
}

export function hazards(group, world, view) {
  const builders = { pendulum, spinner, pusher, roller, mallet };
  for (const h of world.hazards) builders[h.type]?.(group, h, view);
}

export function archFrame(group, d) {
  const b = new Batch();
  for (const s of sides) {
    const x = s * 8.6;
    drum(b, "#a75b29", [x, 3, 0], .41, 6, undefined, .51);
    for (const y of [.48, 4.35, 6.18]) drum(b, gold, [x, y, 0], .55, .24);
    b.oval(s < 0 ? red : "#169cff", [x, 6.6, 0], [.61, .61, .61]);
    if (d.type !== "goalArch") continue;
    b.add(new THREE.TorusGeometry(.63, .14, 7, 16), gold, [s * .88, 7.92, 0], [1, 1, 1]);
    for (let i = 0; i < 3; i++) {
      const points = [];
      for (let j = 0; j < 10; j++) {
        const r = j % 2 ? .27 : .58;
        points.push(new THREE.Vector2(r * Math.sin(j * .628), r * Math.cos(j * .628)));
      }
      b.add(new THREE.ShapeGeometry(new THREE.Shape(points)), gold, [s * (2.7 + i * 1.5), 7.55 - i * .31, 0], [1, 1, 1]);
    }
  }
  if (d.type === "goalArch") {
    drum(b, "#9e4831", [0, 6.5, 0], .82, .39);
    drum(b, gold, [0, 6.93, 0], .28, .58);
    drum(b, gold, [0, 7.95, 0], 1.09, 1.57, undefined, .43);
    drum(b, cream, [0, 8.74, 0], 1.12, .11);
  }
  return piece(group, b, d.x, 0, -d.z);
}
