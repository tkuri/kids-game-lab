import { generateProblem } from "./math.js";
import { seededRandom, lerp, clamp } from "./rng.js";
import { toWorld } from "./track.js";

export function initForks(race) {
  for (const kart of race.karts) {
    kart.mathRandom = seededRandom(race.seed + kart.id * 104729 + 701);
    kart.math = { correct: 0, mistakes: [], answered: [], active: null, result: null };
    kart.forkSide = kart.mathRandom() < 0.5 ? -1 : 1;
    kart.assistSide = 0;
    kart.assistUntil = 0;
    kart.bridge = null;
  }
}

export function prepareFork(race, kart, control) {
  if (kart.assistSide && kart.s > kart.assistUntil) kart.assistSide = 0;
  const upcoming = race.track.forks.find((fork) => kart.s < fork.from && fork.from - kart.s <= race.settings.thinkTime * 40);
  if (control.answerSide && kart.math.active) {
    kart.assistSide = Math.sign(control.answerSide);
    kart.assistUntil = kart.math.active.fork.to + 5;
  }
  if (race.mode !== "keisan" || !upcoming) return;
  const key = `${kart.progress.lap}:${upcoming.id}`;
  if (kart.math.answered.includes(key) || kart.math.active?.key === key) return;
  const problem = generateProblem(kart.mathRandom, {
    level: race.settings.mathLevel,
    practice: race.settings.practice,
    table: race.settings.table,
  });
  kart.math.active = { ...problem, fork: upcoming, key };
  kart.assistSide = 0;
  if (kart.ai) {
    const scholar = kart.racer.type === "hat" ? 0.18 : 0;
    const accuracy = clamp(0.51 + race.difficulty * 0.085 + scholar, 0.4, 0.98);
    kart.forkSide = kart.mathRandom() < accuracy ? problem.correctSide : -problem.correctSide;
  }
}

export function crossFork(race, kart, oldS, emit) {
  for (const fork of race.track.forks) {
    if (!(oldS < fork.from && kart.s >= fork.from && kart.s - oldS < 12)) continue;
    kart.forkSide = -Math.sign(kart.d || 1);
    const problem = kart.math.active;
    if (race.mode !== "keisan" || !problem || problem.fork !== fork) continue;
    const correct = kart.forkSide === problem.correctSide;
    kart.math.answered.push(problem.key);
    kart.math.active = null;
    kart.math.result = { correct, answer: problem.answer, until: race.clock + 2.5 };
    if (correct) {
      kart.math.correct++;
      kart.bridge = { fork, elapsed: 0, startD: kart.d };
      kart.drift = 0;
      kart.slip = 0;
      kart.airborne = true;
      kart.speed = 40;
      kart.coins = Math.min(10, kart.coins + 2);
      kart.earnedCoins += 2;
    } else {
      kart.math.mistakes.push({ question: problem.text, answer: problem.answer, chosen: problem.choices[kart.forkSide < 0 ? 0 : 1] });
    }
    emit(correct ? "correct" : "incorrect", kart, { answer: problem.answer });
  }
}

export function stepBridge(track, kart, dt) {
  const bridge = kart.bridge;
  bridge.elapsed = Math.min(1.6, bridge.elapsed + dt);
  const t = bridge.elapsed / 1.6;
  const s = lerp(bridge.fork.from, bridge.fork.to, t);
  // Ease the lane into the centre; zero vertical slope at both ends.
  const d = bridge.startD * (1 - Math.min(1, t * 3)) ** 2;
  const p = toWorld(track, s, d);
  Object.assign(kart, p, { s, d, y: p.y + Math.sin(Math.PI * t) ** 2 * 5.5, speed: 40, vy: 0, balloon: false });
  if (t === 1) {
    kart.bridge = null;
    kart.airborne = false;
    kart.boost = Math.max(kart.boost, 0.5);
    kart.assistSide = 0;
  }
}
