// Course list. Each course is a sequence of sections with its own theme, so the obstacles,
// routes and needed skills change from course to course (not only the colors).

import { createBuilder } from "./builder.js";
import * as S from "./sections.js";
import * as E from "./event-sections.js";
import * as K from "./sky-sections.js";

export const COURSES = {
  wakuwaku: {
    id: "wakuwaku",
    name: "わくわくアスレチック",
    short: "わくわく",
    level: "はじめて",
    blurb: "ハンマー・トランポリン・すべりだい。まずは ここから！",
    theme: "meadow",
    best: ["rabbit", "cat"],
    build(b, o) {
      let z = S.start(b, 0);
      z = S.straight(b, z, 18, { items: true });
      z = S.hammers(b, z);
      z = S.stones(b, z);
      z = S.straight(b, z, 14, { items: true });
      if (o.changeGates) S.changeGates(b, z - 6);
      z = S.bigFork(b, z);
      z = S.bounceSlide(b, z);
      z = S.straight(b, z, 12, { items: true });
      z = S.conveyors(b, z);
      z = S.spinners(b, z);
      z = S.crumble(b, z, { rows: 5 });
      z = S.straight(b, z, 22, { items: true, boost: true });
      return S.goal(b, z);
    },
  },
  jungle: {
    id: "jungle",
    name: "ジャングルだいぼうけん",
    short: "ジャングル",
    level: "ふつう",
    blurb: "まるたを とびこえ、おおきな きに のぼろう。",
    theme: "jungle",
    best: ["cat", "rabbit"],
    build(b, o) {
      let z = S.start(b, 0);
      z = S.straight(b, z, 14, { items: true });
      z = S.rollingLogs(b, z);
      z = S.riverLogs(b, z);
      z = S.straight(b, z, 12, { items: true });
      if (o.changeGates) S.changeGates(b, z - 6);
      z = S.treeFork(b, z);
      z = S.tiltBridges(b, z);
      z = S.crumble(b, z, { rows: 7, tileMat: "moss" });
      z = S.straight(b, z, 16, { items: true });
      if (o.changeGates) S.changeGates(b, z - 6);
      z = S.bounceSlide(b, z, { padMat: "mushroom", climbMat: "trunk" });
      z = S.straight(b, z, 10, { items: true });
      z = S.stones(b, z);
      z = S.rollingLogs(b, z);
      z = S.straight(b, z, 14, { items: true, boost: true });
      return S.goal(b, z);
    },
  },
  savanna: {
    id: "savanna",
    name: "サバンナだいきょうそう",
    short: "サバンナ",
    level: "ふつう",
    blurb: "ながい まっすぐと だいジャンプ。いわが ころがってくるぞ！",
    theme: "savanna",
    best: ["cheetah", "cat"],
    build(b, o) {
      let z = S.start(b, 0);
      z = S.straight(b, z, 40, { items: true, boost: true });
      z = S.rollingBalls(b, z, { look: "boulder", rampMat: "path" });
      z = S.straight(b, z, 12, { items: true });
      if (o.changeGates) S.changeGates(b, z - 6);
      z = S.canyonFork(b, z);
      z = S.cannonField(b, z, { tileMat: "rockTile" });
      z = S.punchCorridor(b, z, { look: "rock" });
      z = S.straight(b, z, 14, { items: true });
      z = S.tiltBridges(b, z);
      z = S.spinners(b, z);
      z = S.straight(b, z, 30, { items: true, boost: true });
      return S.goal(b, z);
    },
  },
  sweets: {
    id: "sweets",
    name: "おかしの アスレチック",
    short: "おかし",
    level: "むずかしい",
    blurb: "プリンで ジャンプ、チョコの ベルト、ケーキの かべ。",
    theme: "sweets",
    best: ["dog", "lion"],
    build(b, o) {
      let z = S.start(b, 0);
      z = S.straight(b, z, 12, { items: true });
      z = S.bounceSlide(b, z, { padMat: "pudding", climbMat: "cake" });
      z = S.conveyors(b, z, { beltMat: "choco" });
      z = S.spinners(b, z, { look: "candy", floorMat: "biscuit" });
      z = S.straight(b, z, 12, { items: true });
      if (o.changeGates) S.changeGates(b, z - 6);
      z = S.bigFork(b, z, { climbMat: "cake", hammerLook: "lollipop" });
      z = S.crumble(b, z, { rows: 7, tileMat: "biscuit" });
      z = S.hammers(b, z, { look: "lollipop", period: 2.7 });
      z = S.straight(b, z, 10, { items: true });
      z = S.tiltBridges(b, z);
      z = S.stones(b, z);
      z = S.straight(b, z, 14, { items: true, boost: true });
      return S.goal(b, z);
    },
  },
  // Drawn by a child as one long snake of events, in the same order.
  zenbu: {
    id: "zenbu",
    name: "ぜんぶいり アスレチック",
    short: "ぜんぶいり",
    level: "ながい だいぼうけん",
    blurb: "くるま・けん・たべもの・やま・ちか・ふね・ゆきだるま！ 14しゅもくに ちょうせん",
    theme: "grand",
    wide: true,
    best: ["dog", "lion", "cheetah"],
    build(b, o) {
      let z = S.start(b, 0);
      b.stage(-99, "🚩", "スタート", "");
      z = E.steppingBlocks(b, z);
      b.stage(z, "🏃", "はしる", "まっすぐ ダッシュ！");
      z = S.straight(b, z, 24, { items: true, boost: true });
      z = E.shapeLanes(b, z);
      z = S.straight(b, z, 10, { items: true });
      z = E.carRoad(b, z);
      z = E.swordDuel(b, z);
      z = E.eatingContest(b, z);
      z = S.straight(b, z, 12, { items: true });
      if (o.changeGates) S.changeGates(b, z - 5);
      z = E.mountain(b, z);
      const cave = z + 26;
      z = E.undergroundSlide(b, z);
      z = E.undergroundSwim(b, z);
      z = E.geysers(b, z);
      E.caveShell(b, cave, z - 8);
      z = E.swordDuel(b, z, { rows: 2 });
      z = E.boatBay(b, z);
      z = S.straight(b, z, 12, { items: true });
      if (o.changeGates) S.changeGates(b, z - 5);
      z = E.tightropes(b, z);
      z = E.snowmanField(b, z);
      z = E.carRoad(b, z, { len: 56, finale: true, through: 16.5 });
      return S.goal(b, z);
    },
  },
  // Drawn by a child too: eight events from the start, with wings in the middle and a bicycle at the end.
  tonde: {
    id: "tonde",
    name: "とんで こいで アスレチック",
    short: "とんでこいで",
    level: "ふつう",
    blurb: "はねで とんで、でんぐりがえし、さかだち、さいごは じてんしゃ！",
    theme: "sky",
    wide: true,
    best: ["lion", "cheetah"],
    build(b, o) {
      let z = S.start(b, 0);
      b.stage(-99, "🚩", "スタート", "");
      z = K.slidingFloors(b, z);
      z = K.backwardFloor(b, z);
      z = K.malletRoad(b, z);
      z = S.straight(b, z, 14, { items: true });
      if (o.changeGates) S.changeGates(b, z - 4);
      z = K.skyFlight(b, z);
      z = K.somersaultHill(b, z);
      z = K.handstandWalk(b, z);
      z = S.straight(b, z, 14, { items: true });
      if (o.changeGates) S.changeGates(b, z - 4);
      z = K.trampolineRow(b, z);
      z = K.bikeRoad(b, z, 16.5);
      return S.goal(b, z);
    },
  },
};

export const COURSE_ORDER = ["wakuwaku", "jungle", "savanna", "sweets", "zenbu", "tonde"];
// The grand prix keeps its original four races; the drawn event courses are raced on their own.
export const GP_ORDER = ["wakuwaku", "jungle", "savanna", "sweets"];

const cache = new Map();

// Builds (and caches) the plain data for a course.
export function buildCourse(id, options = {}) {
  const key = `${id}:${options.changeGates ? 1 : 0}`;
  if (cache.has(key)) return cache.get(key);
  const def = COURSES[id] || COURSES.wakuwaku;
  const b = createBuilder(def.theme, options);
  const { end, finishZ } = def.build(b, options);
  const course = b.finish(end, { id: def.id, name: def.name, finishZ, startZ: 2, cave: b.cave || null });
  cache.set(key, course);
  return course;
}
