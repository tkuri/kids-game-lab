import { simulate } from "../games/tousouchuu2/src/sim/game.js";

function option(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  const inline = process.argv.find((argument) => argument.startsWith(`--${name}=`));
  return inline ? inline.slice(name.length + 3) : index < 0 ? fallback : process.argv[index + 1];
}

const seeds = Number(option("seeds", "20"));
const mode = option("mode", "runner");
const difficulty = option("difficulty", "futsuu");
if (!Number.isInteger(seeds) || seeds < 1 || seeds > 10000) throw new Error("--seeds must be 1..10000");
if (!["runner", "hunter"].includes(mode)) throw new Error("--mode must be runner or hunter");
if (!["nonbiri", "kantan", "futsuu", "muzukashii", "mechamuzu"].includes(difficulty)) throw new Error("Unknown difficulty");
const totals = { runnerWins: 0, hunterWins: 0, captures: 0, rescues: 0, fairies: 0, missions: 0, successes: 0, hunterMissions: 0, hunterSuccesses: 0, stalls: 0, duration: 0 };
const streaks = [];
const rows = [];
for (let seed = 1; seed <= seeds; seed++) {
  const game = simulate({ mode, difficulty, seed, durationSec: 180, runnerCount: mode === "hunter" ? 6 : 5, hunterCount: 2, autoplay: true });
  totals[`${game.outcome}Wins`]++;
  totals.captures += game.stats.captures;
  totals.rescues += game.stats.rescues;
  totals.fairies += game.stats.fairyRescues;
  totals.missions += game.stats.missionsFinished;
  totals.successes += game.stats.missionsSucceeded;
  totals.hunterMissions += game.stats.hunterMissionsFinished;
  totals.hunterSuccesses += game.stats.hunterMissionsSucceeded;
  totals.stalls += game.stats.stalls;
  totals.duration += game.time;
  const first = game.actors.find((actor) => actor.id === "runner0");
  const segments = [...first.stats.cageStreaks, ...game.cages.filter((cage) => cage.actorId === first.id && !cage.open).map((cage) => cage.age)];
  streaks.push(...segments);
  rows.push({ seed, winner: game.outcome, captures: game.stats.captures, rescues: game.stats.rescues, fairies: game.stats.fairyRescues, missions: `${game.stats.missionsSucceeded}/${game.stats.missionsFinished}`, stalls: game.stats.stalls });
  if (seeds >= 20 && seed % 5 === 0) console.log(`${seed}/${seeds} seeds completed`);
}
const percent = (n, d) => d ? `${(n / d * 100).toFixed(1)}%` : "n/a";
const mean = (n) => (n / seeds).toFixed(2);
console.log(`とうそうちゅう2: ${mode} / ${difficulty} / ${seeds} seeds / 180s / runners=${mode === "hunter" ? 6 : 5} hunters=2`);
console.table(rows);
console.log(`逃走者勝率 ${percent(totals.runnerWins, seeds)} / ハンター勝率 ${percent(totals.hunterWins, seeds)}`);
console.log(`1試合平均: 捕獲 ${mean(totals.captures)} / 救出 ${mean(totals.rescues)} (妖精 ${mean(totals.fairies)}) / 停滞 ${mean(totals.stalls)} / 試合秒 ${mean(totals.duration)}`);
console.log(`逃走者1人目の檻連続時間: 平均 ${streaks.length ? (streaks.reduce((sum, n) => sum + n, 0) / streaks.length).toFixed(2) : "n/a"}s / 最大 ${streaks.length ? Math.max(...streaks).toFixed(2) : "n/a"}s / ${streaks.length}区間 (終了時の未救出区間を含む)`);
console.log(`逃走者ミッション達成率 ${percent(totals.successes, totals.missions)} (${totals.successes}/${totals.missions}; 未終了は除外)`);
if (mode === "hunter") console.log(`ハンターミッション達成率 ${percent(totals.hunterSuccesses, totals.hunterMissions)} (${totals.hunterSuccesses}/${totals.hunterMissions}; 未終了は除外)`);
