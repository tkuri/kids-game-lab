import * as THREE from "three";
import { joint } from "./animal-parts.js";

function buildHat(b, hat) {
  const gold = "#ffbf24";
  const blue = "#2e61db";
  const dark = "#342448";
  const red = "#fd3676";
  const white = "#ffffff";
  const cylinder = (color, y, r, h) =>
    b.add(new THREE.CylinderGeometry(r, r * .9, h, 20), color, [0, y, 0], [1, 1, 1]);
  if (hat === "ribbon") {
    for (const s of [-1, 1]) {
      b.oval(red, [s * .076, .055, 0], [.084, .067, .046], [0, 0, s * .26], 12);
      b.oval("#c21660", [s * .068, .052, -.039], [.04, .014, .01]);
    }
    b.oval(gold, [0, .044, -.025], [.046, .05, .045]);
  } else if (hat === "cap") {
    b.oval(blue, [0, .019, 0], [.154, .122, .14], undefined, 16);
    b.oval(blue, [0, .031, -.131], [.144, .019, .096], [-.15, 0, 0], 14);
    b.oval(white, [0, .14, 0], [.025, .019, .025]);
    b.oval(gold, [0, .088, -.116], [.031, .031, .011]);
  } else if (hat === "flower") {
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      b.oval(gold, [.067 * Math.sin(a), .06 + .055 * Math.cos(a), 0], [.047, .049, .03]);
    }
    b.oval(red, [0, .06, -.019], [.055, .055, .04]);
  } else if (hat === "crown") {
    cylinder(gold, .036, .131, .092);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const x = .11 * Math.sin(a);
      const z = .11 * Math.cos(a);
      b.add(new THREE.ConeGeometry(.061, .11, 8), gold, [x, .119, z], [1, 1, 1]);
      b.oval(red, [x, .169, z], [.023, .023, .023], undefined, 8);
    }
  } else if (hat === "party") {
    b.add(new THREE.ConeGeometry(.126, .31, 20), red, [0, .142, 0], [1, 1, 1]);
    cylinder(gold, .108, .087, .037);
    b.oval(white, [0, .299, 0], [.046, .046, .046]);
  } else if (hat === "glasses") {
    for (const s of [-1, 1]) {
      b.oval(dark, [s * .172, .017, -.383], [.123, .104, .019], [0, -s * .35, 0], 16);
      b.oval("#977ced", [s * .179, .052, -.406], [.066, .011, .006], [0, -s * .35, .3]);
    }
    b.oval(dark, [0, .037, -.411], [.089, .012, .012]);
  } else if (hat === "tophat") {
    cylinder(dark, .008, .16, .032);
    cylinder(dark, .115, .122, .209);
    cylinder(red, .058, .119, .046);
  } else if (hat === "leaf") {
    b.oval("#60b637", [0, .023, 0], [.141, .038, .084], [0, 0, -.27], 14);
    b.sweep("#c8ef67", [[-.12, .06, 0], [0, .063, 0], [.12, -.005, 0]], .007);
  }
}

export function setHat(m, hat) {
  m.hatAnchor.clear();
  m.glasses = null;
  if (!hat || hat === "none") return;
  const mesh = joint(m.hatAnchor, "hat:" + hat, b => buildHat(b, hat));
  if (hat === "glasses") {
    mesh.position.copy(m.hatAnchor.position).negate();
    m.glasses = mesh;
  } else {
    mesh.scale.setScalar(m.animal === "rabbit" ? 1.03 : 1.35);
    // The leaf is flat, so it must sit on top of the lion's mane instead of inside it.
    mesh.position.y = hat === "leaf" && m.animal === "lion" ? .05 : -.038;
  }
}
