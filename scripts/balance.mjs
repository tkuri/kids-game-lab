import { simulate } from "../games/tousouchuu/src/simulation.js";
import { DIFFICULTIES } from "../games/tousouchuu/src/data.js";
export function measure({
  seeds = 8,
  levels = [0, 1, 2, 3, 4],
  startSeed = 1,
  modes = ["runner", "hunter"],
} = {}) {
  const rows = [];
  for (const mode of modes)
    for (const difficulty of levels) {
      let runnerWins = 0,
        seconds = 0,
        maxStuck = 0,
        undecided = 0;
      for (let seed = startSeed; seed < startSeed + seeds; seed++) {
        const s = simulate({ mode, difficulty, seed });
        runnerWins += s.winner === "runner";
        seconds += s.time;
        undecided += s.phase !== "result";
        maxStuck = Math.max(maxStuck, ...s.actors.map((a) => a.maxStuck));
      }
      rows.push({
        mode,
        difficulty: DIFFICULTIES[difficulty].name,
        level: difficulty,
        matches: seeds,
        runnerWins,
        hunterWins: seeds - runnerWins,
        playerWinRate: Math.round(
          ((mode === "runner" ? runnerWins : seeds - runnerWins) / seeds) * 100,
        ),
        averageSeconds: Math.round(seconds / seeds),
        maxStuckSeconds: Number(maxStuck.toFixed(1)),
        undecided,
      });
    }
  return rows;
}
if (process.argv[1]?.replaceAll("\\", "/").endsWith("/balance.mjs")) {
  const i = process.argv.indexOf("--seeds"),
    seeds =
      i >= 0
        ? Math.max(1, Math.min(200, Number(process.argv[i + 1]) || 30))
        : 30;
  // --levels 0,1 and --modes runner narrow a run, so separate processes can share the work.
  const list = (name) => {
    const at = process.argv.indexOf(name);
    return at >= 0 ? process.argv[at + 1].split(",") : undefined;
  };
  const rows = measure({
    seeds,
    levels: list("--levels")?.map(Number),
    modes: list("--modes"),
  });
  console.table(rows);
  console.log(JSON.stringify(rows));
  if (rows.some((r) => r.undecided || r.maxStuckSeconds > 12))
    process.exitCode = 1;
}
