// 動物レース: AIだけのレースを大量に回して、動物ごと・コースごとの順位・タイム・落下・能力使用を集計する。
// 使い方: npm run balance:doubutsu -- --seeds 10 [--course wakuwaku] [--difficulty futsuu]
import { simulate, standings } from "../games/doubutsu-race/src/sim/race.js";
import { COURSE_ORDER } from "../games/doubutsu-race/src/sim/courses.js";
import { STARTER_ANIMALS } from "../games/doubutsu-race/src/sim/animals.js";

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? fallback : process.argv[index + 1];
}

const seeds = Number(option("seeds", "6"));
const courses = option("course", "") ? [option("course")] : COURSE_ORDER;
const difficulty = option("difficulty", "futsuu");
const interference = option("interference", "on") !== "off";
let failed = false;
for (const course of courses) {
  const rows = {};
  for (const animal of STARTER_ANIMALS) rows[animal] = { animal, races: 0, wins: 0, placeSum: 0, timeSum: 0, finished: 0, falls: 0, abilities: 0, retries: 0, best: Infinity };
  for (let seed = 1; seed <= seeds; seed++) {
    // Five of each animal across the eight slots rotates with the seed.
    const order = STARTER_ANIMALS.map((_, i) => STARTER_ANIMALS[(i + seed) % 5]);
    const lineup = [...order, ...order].slice(0, 8);
    const race = simulate({ course, seed, difficulty, interference, animal: lineup[0], rivalAnimals: lineup.slice(1) }, 300);
    const table = standings(race);
    for (const s of table) {
      const r = race.racers[s.index];
      const row = rows[r.animal];
      row.races++;
      row.placeSum += s.place;
      if (s.place === 1) row.wins++;
      if (r.finished) {
        row.finished++;
        row.timeSum += r.finishTime;
        row.best = Math.min(row.best, r.finishTime);
      }
      row.falls += r.stats.falls;
      row.abilities += r.stats.abilities;
      row.retries += r.ai?.forcedRetry || 0;
    }
  }
  console.log(`\n${course} / ${difficulty} / ${seeds} seeds / interference ${interference ? "on" : "off"}`);
  console.table(Object.values(rows).map((r) => ({
    animal: r.animal,
    winRate: `${Math.round((r.wins / r.races) * 100)}%`,
    avgPlace: (r.placeSum / r.races).toFixed(2),
    finish: `${r.finished}/${r.races}`,
    avgTime: r.finished ? (r.timeSum / r.finished).toFixed(1) : "-",
    best: r.best === Infinity ? "-" : r.best.toFixed(1),
    falls: (r.falls / r.races).toFixed(2),
    ability: (r.abilities / r.races).toFixed(1),
    stuckRetry: (r.retries / r.races).toFixed(2),
  })));
  if (Object.values(rows).some((r) => r.finished < r.races)) failed = true;
}
if (failed) process.exitCode = 1;
