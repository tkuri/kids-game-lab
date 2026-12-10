// Small special stages: the survival arena and the animal plaza (free play hub).

import { createBuilder } from "./builder.js";
import { changeGates } from "./sections.js";

// いきのこりバトル: a field of tiles over water. Tiles drop when stepped on and come back,
// but the outer rings sink for good as time passes, and a sweeper turns in the middle.
export function buildArena(seed = 1) {
  const b = createBuilder("arena");
  const size = 7;
  const step = 3.1;
  const center = 12;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const x = (col - 3) * step;
      const z = center + (row - 3) * step;
      const ring = Math.max(Math.abs(col - 3), Math.abs(row - 3));
      // Ring 3 sinks at 25 s, ring 2 at 50 s; the middle stays.
      const vanishAt = ring === 3 ? 28 : ring === 2 ? 53 : null;
      // The middle is a sturdy hub the sweeper turns on (a safe but crowded perch).
      if (ring === 0) continue;
      b.box(x - 1.4, x + 1.4, -0.7, 0, z - 1.4, z + 1.4, { mat: ring % 2 ? "tile" : "tile2", crumble: true, vanishAt });
    }
  }
  b.box(-1.65, 1.65, -0.7, 0.95, center - 1.65, center + 1.65, { mat: "block" });
  b.hazard({ type: "spinner", x: 0, y: 0, z: center, len: 7.6, h: 0.55, r: 0.32, period: 9, dir: 1, offset: 0, reach: 11, jumpable: true, soft: true, look: "bar" });
  b.hazard({ type: "pendulum", x: 0, y: 7, z: center + 6.2, len: 6.2, amp: 1.1, period: 3.4, offset: seed % 3, r: 1.2, reach: 2, look: "hammer" });
  b.hazard({ type: "pendulum", x: 0, y: 7, z: center - 6.2, len: 6.2, amp: 1.1, period: 3.4, offset: (seed % 3) + 1.7, r: 1.2, reach: 2, look: "hammer" });
  b.itemRow(center, 0, [-6.2, 6.2]);
  b.item(0, 0, center + 9.3);
  b.item(0, 0, center - 9.3);
  b.checkpoint(center - 2, 0, -4, 4);
  b.deco("water", 0, -2.6, center, { w: 60, d: 60 });
  b.deco("crowdRing", 0, 0, center, { r: 18 });
  return b.finish(30, { id: "arena", name: "いきのこり アリーナ", startZ: center - 9, center, killY: -2.4, crumbleAfter: 8 });
}

// アニマルひろば: a calm playground to try every ability with friendly animals around.
export function buildPlaza() {
  const b = createBuilder("plaza");
  b.floor(-24, 24, -14, 44, 0, { mat: "ground" });
  b.checkpoint(-6, 0, -6, 6);
  // Trampolines.
  for (const x of [-16, -12.5]) b.box(x - 1.5, x + 1.5, -1, 0.42, 10, 13, { mat: "bouncy", surface: "bouncy", bounce: 17 });
  b.box(-22, -10, -3, 5.2, 16, 22, { mat: "block" });
  b.ramp(-21, -11, 22, 34, 5.2, 0.05, { mat: "slide", surface: "slide" });
  // Cat tower.
  b.box(10, 16, -3, 6, 12, 18, { mat: "climb", climb: true });
  b.ramp(10.5, 15.5, 18, 32, 6, 0.05, { mat: "slide", surface: "slide" });
  // Rabbit steps.
  b.box(18, 22, -3, 1.2, 0, 4, { mat: "block" });
  b.box(18, 22, -3, 4.1, 6.5, 10.5, { mat: "block2" });
  b.box(18, 22, -3, 6, 13, 17, { mat: "block" });
  // A gentle sweeper to hop over.
  b.hazard({ type: "spinner", x: 0, y: 0, z: 30, len: 6, h: 0.55, r: 0.32, period: 5, dir: 1, reach: 7, jumpable: true, look: "bar" });
  // A short speed strip.
  b.trigger("boost", -3, 3, -0.5, 1.5, 18, 21);
  // Change pedestals: run through an arch to become that animal.
  changeGates(b, 4, 7);
  b.itemRow(38, 0, [-8, 0, 8]);
  b.deco("water", 0, -3, 15, { w: 120, d: 120 });
  b.deco("trophyShelf", 0, 0, 42);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.deco("side", Math.sin(a) * 28, 0, 15 + Math.cos(a) * 32, { k: i % 5 });
  }
  b.sign("どうぶつ チェンジ ゲート", 0, 0, 1.5);
  b.sign("ねこの とう", 13, 0, 9.5, { icon: "🐾" });
  b.sign("トランポリン", -14, 0, 7.5);
  b.sign("うさぎの だんだん", 20, 0, -2.5, { icon: "⤒" });
  return b.finish(44, { id: "plaza", name: "アニマルひろば", startZ: -6, killY: -3 });
}
