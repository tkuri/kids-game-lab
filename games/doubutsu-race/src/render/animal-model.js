import * as THREE from "three";
import { joint } from "./animal-parts.js";
import { setHat } from "./hats.js";
export { setHat };

function pivot(pos, parent) {
  const g = new THREE.Group();
  g.position.set(...pos);
  parent.add(g);
  return g;
}

// Coat colors: base plus two shop variants per animal.
export const COATS = {
  rabbit: { base: ["#ffffff", "#ffd3dc"], alt1: ["#f4d8b8", "#ffd3dc"], alt2: ["#c8d6ff", "#ffe0f0"] },
  lion: { base: ["#f6b938", "#b8611f"], alt1: ["#ffe08a", "#ff8a3d"], alt2: ["#f2f2f2", "#d8a0ff"] },
  cheetah: { base: ["#f4c34f", "#4a3420"], alt1: ["#ffe9b0", "#7a5bd6"], alt2: ["#ffb3c8", "#7a2850"] },
  dog: { base: ["#e9b06c", "#7a4c2a"], alt1: ["#f7f2ea", "#3a3a3a"], alt2: ["#a36a44", "#f0d8b8"] },
  cat: { base: ["#b8bcc4", "#6b707a"], alt1: ["#f3a35c", "#c46a2a"], alt2: ["#3d3d46", "#ffffff"] },
  squirrel: { base: ["#c9773b", "#f5dfb8"], alt1: ["#8f8f99", "#f0f0f0"], alt2: ["#e8a3d8", "#fff0fa"] },
};

const ACCENT = { rabbit: "#e8433f", lion: "#d8352e", cheetah: "#2f6fd6", dog: "#8a4fd0", cat: "#3fa64a", squirrel: "#f0c419" };

const ink = "#321e29";
const snow = "#ffffff";
const pink = "#ff91a5";
const sides = [-1, 1];

function goggles(b, color) {
  const path = [];
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    const y = .144 - .088 * Math.cos(a);
    const k = Math.sqrt(1 - (y / .35) ** 2) * (1 - .1 * y / .35);
    path.push([.41 * k * Math.sin(a), y, .356 * k * Math.cos(a)]);
  }
  b.sweep(color, path, .028, 32, 6, true);
  for (const s of sides) {
    const rot = [.79, -s * .33, 0];
    b.oval(color, [s * .122, .239, -.23], [.134, .102, .041], rot, 12);
    b.oval("#ffe8ad", [s * .13, .257, -.247], [.114, .086, .03], rot, 12);
    b.oval((u, v) => new THREE.Color("#8deaff").lerp(new THREE.Color("#193870"), Math.min(1, v * 2.1)),
      [s * .135, .268, -.26], [.104, .076, .031], rot, 12);
    b.oval(snow, [s * .143 + .026, .304, -.273], [.041, .012, .009], rot, 8);
  }
}

function face(b, animal, fur, mark, light, accent) {
  b.oval(snow, [0, 0, 0], [.407, .35, .354], undefined, 28, .1, 1);
  if (animal === "rabbit" || animal === "cheetah") goggles(b, accent);
  if (animal === "lion") mane(b, mark);
  for (const s of sides) {
    const turn = [0, -s * .4, 0];
    b.oval(light, [s * .067, -.087, -.336], [.105, .078, .078], turn, 12);
    b.sweep(ink, [[0, -.097, -.407], [s * .054, -.132, -.413],
      [s * .114, -.109, -.405]], t => .009 * (1 - t ** 4), 8, 5);
    if (animal === "cheetah") {
      b.sweep(ink, [[s * .126, -.013, -.341], [s * .153, -.096, -.313],
        [s * .207, -.171, -.261]], t => .018 * (1 - t ** 3));
    }
    if (animal === "cat") {
      for (const dy of [-.04, 0, .04]) {
        b.sweep("#554755", [[s * .212, -.116, -.297], [s * .35, -.103 + dy, -.261],
          [s * .465, -.113 + dy * 1.7, -.215]], t => .006 * (1 - t), 5, 4);
      }
    }
    if (animal === "squirrel") {
      b.oval(snow, [s * .024, -.153, -.406], [.022, .045, .014], undefined, 8);
    }
  }
  b.oval(animal === "rabbit" ? "#ed7b89" : ink, [0, -.058, -.415], [.055, .035, .032], undefined, 12, -.4);
  b.oval("#ffffff", [.013, -.045, -.443], [.015, .006, .004], undefined, 6);
}

function expression(m, key) {
  const iris = m.animal === "cat" ? "#85db62" : "#ffb352";
  for (const s of sides) {
    const brow = joint(m.head, key + "brow", b => {
      b.oval(m.animal === "rabbit" ? "#aa6b63" : ink, [0, 0, 0], [.05, .013, .014]);
    });
    brow.position.set(s * .174, .137, -.279);
    brow.rotation.set(.3, -s * .46, 0);
    m.brows.push(brow);
    const pivotEye = pivot([s * .17, .016, -.322], m.head);
    pivotEye.rotation.y = -s * .39;
    const eye = joint(pivotEye, key + "eye", b => {
      b.oval(ink, [0, 0, 0], [.081, .101, .033], undefined, 16);
      b.oval((u, v) => new THREE.Color(iris).lerp(new THREE.Color(ink), Math.min(1, v * 1.17)),
        [0, -.003, -.014], [.071, .09, .028], undefined, 16);
      b.oval("#190f20", [0, .011, -.031], [.049, .064, .021], undefined, 12);
      b.oval(snow, [.025, .045, -.05], [.027, .029, .01]);
      b.oval(snow, [-.029, -.032, -.049], [.012, .012, .006], undefined, 8);
      b.sweep(ink, [[-.084, .019, -.01], [0, .1, -.013], [.084, .019, -.01]],
        t => .012 * Math.sin(Math.PI * t), 10, 5);
    });
    const lid = joint(pivotEye, "lid", b => {
      b.sweep(ink, [[-.074, -.014, -.026], [0, .023, -.029], [.074, -.014, -.026]],
        t => .014 * Math.sin(Math.PI * t) ** .4);
    });
    lid.visible = false;
    m.lids.push(lid);
    m.eyes.push(eye);
    const cheek = joint(m.head, "blush", b => b.oval("#ff9e9c", [0, 0, 0], [1, 1, .6]));
    cheek.position.set(s * .249, -.086, -.273);
    cheek.rotation.y = -s * .61;
    cheek.scale.set(.062, .03, .023);
    m.cheeks.push(cheek);
  }
  m.mouth = joint(m.head, "mouth", b => {
    b.oval("#76243d", [0, -.57, 0], [.138, .87, .027], undefined, 22, -.31);
    b.oval("#ff779b", [0, -.97, -.021], [.098, .39, .014], undefined, 18);
    for (const s of sides) {
      b.oval(snow, [s * .092, -.184, -.028], [.014, .174, .009], undefined, 12, -.57);
    }
  });
  m.mouth.position.set(0, -.128, -.39);
  m.mouth.scale.y = .035;
}

function mane(b, mark) {
  // A continuous hood under the swept locks, narrowing into the collar.
  b.oval(mark, [0, .02, .083], [.519, .452, .374], undefined, 24);
  b.oval(mark, [0, -.196, .179], [.361, .24, .246], undefined, 18);
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    const point = (radius, offset, z) => [
      radius * Math.sin(a + offset), .025 + radius * .85 * Math.cos(a + offset), z
    ];
    const shade = new THREE.Color(mark).multiplyScalar(.91 + (i % 3) * .14);
    b.oval(shade, point(.41, .038, -.092), [.131, .129, .137], undefined, 14);
    b.sweep(shade, [
      point(.343, 0, -.099), point(.439, .04, -.093), point(.455, .12, .091),
      point(.385, .21, .271), point(.237, .26, .376), point(.031, .33, .404)
    ], t => .124 * Math.min(1, Math.sqrt(t * 6)) * (1 - t ** 5), 14, 10);
  }
}

function earShape(b, animal, fur, mark) {
  if (animal === "rabbit") {
    b.oval(fur, [0, .245, 0], [.107, .326, .078], undefined, 16, .16);
    b.oval(pink, [0, .253, -.042], [.069, .254, .046], undefined, 14, .17);
  } else if (animal === "dog") {
    b.oval(mark, [0, -.125, 0], [.128, .234, .111], undefined, 16, .25);
  } else {
    const cat = animal === "cat";
    const h = animal === "squirrel" ? .15 : .123;
    const taper = cat ? .74 : .1;
    b.oval(animal === "cheetah" ? mark : fur, [0, .058, 0], [.107, h, .076], undefined, 14, taper);
    b.oval(pink, [0, .062, -.043], [.072, h * .76, .042], undefined, 12, taper);
  }
}

function tailShape(b, animal, fur, mark, light) {
  if (animal === "rabbit") {
    b.oval(light, [0, .04, .062], [.146, .15, .143], undefined, 16);
    for (let i = 0; i < 6; i++) {
      b.oval(light, [.092 * Math.cos(i * 1.047), .04 + .09 * Math.sin(i * 1.047), .104],
        [.064, .066, .065], undefined, 8);
    }
  } else if (animal === "squirrel" || animal === "dog") {
    const big = animal === "squirrel";
    const edge = new THREE.Color(fur).multiplyScalar(.39);
    const k = big ? 1 : .62;
    const curl = [[0, 0, 0], [.1, .14, .24], [.16, .42, .34], [.13, .65, .195],
      [.06, .63, -.01], [0, .48, .01]].map(p => p.map(v => v * k));
    b.sweep((u, v) => {
      if (!big) return u > .68 ? light : fur;
      if (v > .52 && v < .93) return light;
      return v > .11 && v < .31 ? edge : fur;
    }, curl, t => k * (.091 + .11 * Math.sin(t * Math.PI)) * (1 - t ** 10), 26, 12);
  } else {
    const lion = animal === "lion";
    const tip = [.23, .47, .22];
    b.sweep(u => !lion && u > .32 && Math.floor(u * 10) % 2 ? mark : fur,
      [[0, 0, 0], [-.06, .11, .292], [.053, .354, .38], tip],
      t => (lion ? .038 : .068) * Math.min(1, Math.sqrt((1 - t) * 10)), 24, 8);
    if (lion) b.sweep(mark, [[.18, .44, .29], tip, [.29, .59, .14]], t => .095 * Math.sin(Math.PI * t), 10, 8);
  }
}

function paw(b, fur, light) {
  b.oval(fur, [0, -.104, 0], [.103, .163, .104], undefined, 10);
  b.oval(light, [0, -.224, -.014], [.119, .105, .133], undefined, 12);
  b.oval(pink, [0, -.208, .115], [.053, .041, .014], undefined, 8);
  for (const i of [-1, 0, 1]) {
    b.oval(pink, [i * .051, -.267 + .015 * i * i, .102 - i * i * .008],
      [.021, .022, .015], undefined, 6);
  }
}

function emblem(b, animal, y, z) {
  const dot = (x, dy, w, h, color = snow, angle = 0) =>
    b.oval(color, [x, y + dy, z], [w, h, .008], [0, 0, angle], 8);
  if (animal === "dog") {
    dot(0, 0, .058, .058);
    b.oval(ACCENT.dog, [-.021, y + .02, z - .006], [.046, .046, .009]);
  } else if (animal === "squirrel") {
    dot(0, -.007, .042, .048, "#9f4720");
    dot(0, .025, .052, .022);
    dot(.01, .048, .009, .019, "#704430", -.5);
  } else if (animal === "rabbit") {
    const star = [];
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      const r = i % 2 ? .033 : .075;
      star.push([r * Math.sin(a), r * Math.cos(a)]);
    }
    b.patch(star, y, z);
  } else if (animal === "cheetah") {
    b.patch([[.002, .075], [.056, .075], [.009, .014], [.049, .014],
      [-.035, -.078], [-.012, -.013], [-.05, -.013]], y, z);
  } else {
    dot(0, -.019, .045, .034);
    for (const i of [-1, 0, 1]) dot(i * .044, .041 - i * i * .016, .017, .021);
  }
}

function scarf(b, animal, color) {
  const loop = [];
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    loop.push([.31 * Math.sin(a), .655 + .102 * Math.cos(a), -.063 + .34 * Math.cos(a)]);
  }
  b.sweep(color, loop, .057, 24, 6, true);
  b.oval(color, [0, .51, -.427], [.174, .144, .047], undefined, 14, -.65);
  emblem(b, animal, .502, -.477);
  b.oval(color, [0, .756, .296], [.09, .076, .072]);
}

function cloth(b, animal, color, s) {
  if (animal === "lion") {
    b.oval(color, [0, .02, .245], [.383, .045, .322], [.13, 0, 0], 18);
    const badge = new THREE.Matrix4().makeRotationX(Math.PI / 2 + .13);
    badge.multiply(new THREE.Matrix4().makeRotationZ(Math.PI));
    const start = b.position.length;
    emblem(b, animal, 0, 0);
    for (let i = start; i < b.position.length; i += 3) {
      for (const values of [b.position, b.normal]) {
        const v = new THREE.Vector3().fromArray(values, i).applyMatrix4(badge);
        if (values === b.position) {
          v.multiplyScalar(2.18);
          v.y += .052;
          v.z += .347;
        }
        v.toArray(values, i);
      }
    }
  } else {
    b.fabric(color, s);
  }
}
export function createAnimalModel(animal, look = {}) {
  const coat = COATS[animal][look.color] || COATS[animal].base;
  const [fur, mark] = coat;
  const key = animal + fur;
  const light = animal === "rabbit" || animal === "dog" ? snow : animal === "squirrel" ? mark : "#fff3da";
  const accent = ACCENT[animal];
  const root = new THREE.Group();
  // Forward is -Z. A standing paw reaches y = 0.
  const body = pivot([0, 0, 0], root);
  const head = pivot([0, .91, -.235], body);
  const m = {
    animal, root, body, head, ears: [], legs: [], tail: [], eyes: [], brows: [], cheeks: [], lids: [], cloth: [],
    phase: Math.random() * 6, squash: 0, earVel: [0, 0], earAng: [0, 0],
    blink: 2 + Math.random() * 3, spin: 0,
  };
  const atlas = [animal, fur, mark];
  const slim = animal === "cheetah" ? .88 : 1;
  m.torso = joint(body, key + "body", b => {
    b.oval(snow, [0, .48, .04], [.342 * slim, .351, .438], undefined, 20, .19, 0);
    b.oval(light, [0, .408, -.232], [.245 * slim, .253, .192], undefined, 16);
    scarf(b, animal, accent);
  }, atlas);
  joint(head, key + "face", b => face(b, animal, fur, mark, light, accent), atlas);
  expression(m, key);
  const dog = animal === "dog";
  const lion = animal === "lion";
  for (const s of sides) {
    const x = dog ? .36 : lion ? .322 : animal === "rabbit" ? .199 : .245;
    const ear = joint(head, key + "ear", b => earShape(b, animal, fur, mark));
    ear.position.set(s * x, dog ? .137 : lion ? .286 : .242, lion ? -.156 : .032);
    ear.rotation.z = s * (dog ? .32 : -.34);
    m.ears.push(ear);
    if (!lion || s === 1) {
      const ribbon = joint(body, key + "cloth" + s, b => cloth(b, animal, accent, s));
      ribbon.position.set(0, .755, .286);
      m.cloth.push(ribbon);
    }
  }
  const tail = joint(body, key + "tail", b => tailShape(b, animal, fur, mark, light));
  tail.position.set(0, .474, .434);
  m.tail.push(tail);
  for (const z of [-.211, .231]) {
    for (const s of sides) {
      const leg = joint(body, key + "paw", b => paw(b, fur, light));
      leg.position.set(s * .184 * slim, .329, z);
      m.legs.push(leg);
    }
  }
  m.hatAnchor = pivot([0, lion ? .47 : .345, -.01], head);
  setHat(m, look.hat);
  return m;
}

const emptyInfo = {};
export function animateAnimal(m, r, dt, time, info = emptyInfo) {
  const speed = Math.hypot(r.vx, r.vz);
  const grounded = r.grounded;
  const sleeping = r.state === "sleep";
  const stunned = r.state === "stun";
  const dancing = r.state === "finished" && r.stateTime > 1.2;
  m.phase += dt * (grounded ? Math.min(speed, 16) * 1.72 : 4);
  const amp = grounded ? Math.min(1, speed / 6) : 0;
  const s = Math.sin(m.phase);
  const breath = Math.sin(time * 3) * (1 - amp);
  const stride = Math.sin(m.phase - .65) * amp;
  const body = m.body;

  // Squash and stretch.
  if (info.landed) m.squash = Math.min(0.32, 0.08 + Math.abs(info.impact || 0) * 0.018);
  if (info.jumped) m.squash = -0.22;
  m.squash *= Math.exp(-10 * dt);
  const sq = m.squash;
  body.scale.set(1 + sq * 0.5, 1 - sq + breath * .014, 1 + sq * 0.5);

  // Base pose.
  body.position.set(0, (.046 + s * .042) * amp, stride * .034);
  body.rotation.set(0, 0, 0);
  m.head.rotation.set(stride * .095 + amp * .105, 0, .08 * Math.sin(time * 1.9) * (1 - amp));
  for (let i = 0; i < m.cloth.length; i++) {
    const flap = m.cloth[i];
    const cape = m.animal === "lion";
    const flutter = Math.sin(time * 5 + m.phase * .65 - i * 1.7);
    flap.rotation.x = cape ? .29 + flutter * .055 : .06 - amp * .33 + flutter * (.09 + amp * .21);
    flap.rotation.y = Math.sin(time * 4 + i) * .105;
    if (sleeping) flap.rotation.x = cape ? .42 : .91;
  }
  let lean = -Math.min(0.28, speed * 0.022);
  if (r.dash > 0) lean = -0.33;

  // Legs.
  const legSwing = r.dash > 0 ? 1.3 : 0.95;
  for (let i = 0; i < 4; i++) {
    const leg = m.legs[i];
    const front = i < 2;
    const phase = m.phase + (i % 2) * .61 + (front ? 0 : 2.72);
    leg.rotation.z = 0;
    if (r.climbing) leg.rotation.x = Math.sin(time * 14 + i * 1.6) * .7;
    else if (grounded) leg.rotation.x = Math.sin(phase) * legSwing * amp;
    else leg.rotation.x = (front ? 1 : -1) * (r.vy > 0 ? .98 : .44);
    leg.position.y = .329 - .037 * amp + .048 * amp * Math.max(0, Math.cos(phase));
    if (r.gliding) {
      leg.rotation.z = (i % 2 ? 1 : -1) * 1.1;
      leg.rotation.x = 0;
    }
  }

  if (r.climbing) {
    lean = 1.15;
    body.position.y = 0.25;
  }
  if (r.gliding) lean = -.2;
  body.rotation.x = lean + stride * .06;

  // Ears: springy, reacting to vertical speed.
  const earTarget = Math.max(-.32, Math.min(.76, -r.vy * .05 + amp * .52));
  for (let i = 0; i < 2; i++) {
    const rest = m.animal === "rabbit" ? 1.12 : .06;
    const target = sleeping ? rest : earTarget + stride * .2 + breath * .04;
    m.earVel[i] += ((target - m.earAng[i]) * 78 - m.earVel[i] * 9) * dt;
    m.earAng[i] += m.earVel[i] * dt;
    m.ears[i].rotation.x = m.earAng[i] * (m.animal === "dog" ? -1 : 1);
  }
  const tail = m.tail[0];
  tail.rotation.y = sleeping ? 1.52 : Math.sin(time * 5 + stride) * .23;
  if (m.animal === "lion") tail.rotation.y += .85;
  tail.rotation.z = m.animal === "dog" ? Math.sin(time * 15) * .57 : stride * .13;
  tail.rotation.x = .095 * Math.sin(time * 4 + m.phase - 1) + (grounded ? 0 : .23);

  // Face: blinking, mouth.
  m.blink -= dt;
  let eyeOpen = 1;
  if (m.blink < 0) {
    eyeOpen = 0.12;
    if (m.blink < -0.12) m.blink = 2 + Math.random() * 3;
  }
  let mouthOpen = 0.039;
  if (!grounded && r.vy > 2) mouthOpen = 0.05;
  if (r.chomp > 0) mouthOpen = .105;
  if (r.state === "stun") mouthOpen = 0.07;
  const cheek = r.carry > 0 ? 2.2 : 1;
  for (let i = 0; i < 2; i++) {
    m.cheeks[i].scale.set(.062 * cheek, .031 * cheek, .025 * cheek);
  }
  if (r.carry > 0) {
    mouthOpen = 0.02;
    m.head.rotation.z = Math.sin(time * 18) * 0.12;
  }

  if (sleeping) {
    // Curled up into a ball, breathing slowly.
    eyeOpen = 0.1;
    mouthOpen = 0.02;
    body.rotation.x = 0;
    body.position.y = -.16 + breath * .016;
    body.scale.set(1.08, .84, .95);
    m.head.rotation.set(-.41, .71, -.24);
    for (let i = 0; i < 4; i++) {
      m.legs[i].rotation.x = i < 2 ? -1.33 : 1.33;
    }
  }
  if (stunned) {
    m.spin += dt * 16;
    body.rotation.x = Math.sin(m.spin) * 0.5;
    body.rotation.z = Math.cos(m.spin * 0.7) * 0.4;
    eyeOpen = 0.3;
  } else {
    m.spin = 0;
  }
  if (dancing) {
    const dance = info.dance || "hop";
    const t = time * 6;
    if (dance === "spin") {
      body.rotation.y = t * 1.3;
      body.position.y = Math.abs(Math.sin(t)) * 0.2;
    } else if (dance === "wave") {
      body.position.y = Math.abs(Math.sin(t)) * 0.12;
      body.rotation.x = 0.35;
      m.legs[0].rotation.x = 2.4 + Math.sin(t * 1.5) * 0.4;
      m.legs[1].rotation.x = 2.4 - Math.sin(t * 1.5) * 0.4;
    } else {
      body.position.y = Math.abs(Math.sin(t)) * 0.4;
      body.rotation.z = Math.sin(t) * 0.25;
      m.legs[0].rotation.x = 2;
      m.legs[1].rotation.x = 2;
    }
    eyeOpen = 1;
    mouthOpen = 0.08;
  }
  for (let i = 0; i < 2; i++) {
    const alert = eyeOpen > .15 && (r.dash > 0 || r.chomp > 0);
    m.brows[i].rotation.z = sides[i] * (alert ? .21 : -.11);
    m.eyes[i].visible = eyeOpen > .15;
    m.lids[i].visible = eyeOpen <= .15;
    m.eyes[i].scale.y = eyeOpen;
  }
  m.mouth.scale.set(r.chomp > 0 ? 1.44 : .76, mouthOpen, 1);
}
