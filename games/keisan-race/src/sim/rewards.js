// Prize money rules. The podium prizes are the child's original rule and stay
// exactly 5,000 / 3,000 / 1,000 yen; coins and difficulty bonuses come on top.

export const PODIUM_PRIZES = [5000, 3000, 1000];
export const COIN_VALUE = 10;
export const MAX_PAID_COINS = 30;
export const DIFFICULTY_BONUS = [0, 0, 500, 1000, 2000];
export const GP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
export const GP_WIN_BONUS = 10000;
export const BEST_TIME_BONUS = 500;
export const GOLD_TIME_BONUS = 2000;

// Modes that pay podium prizes. Time attack pays for records, free drive never pays.
const RACE_MODES = new Set(["keisan", "normal", "gp"]);

// Returns the prize lines for one finished race; the total is their sum.
export function racePrize(race) {
  const lines = [];
  if (RACE_MODES.has(race.mode)) {
    const podium = PODIUM_PRIZES[race.position - 1] || 0;
    if (podium) lines.push({ id: "podium", label: `${race.position}い の しょうきん`, amount: podium });
    const bonus = race.position <= 3 ? DIFFICULTY_BONUS[race.difficulty] || 0 : 0;
    if (bonus) lines.push({ id: "difficulty", label: "むずかしさ ボーナス", amount: bonus });
    const coins = Math.min(MAX_PAID_COINS, Math.max(0, Math.floor(race.coins || 0)));
    if (coins) lines.push({ id: "coins", label: `コイン ${coins}まい`, amount: coins * COIN_VALUE });
  }
  if (race.mode === "ta") {
    if (race.newBest) lines.push({ id: "best", label: "じこベスト こうしん", amount: BEST_TIME_BONUS });
    if (race.firstGold) lines.push({ id: "gold", label: "きんメダル タイム たっせい", amount: GOLD_TIME_BONUS });
  }
  return { lines, total: lines.reduce((sum, line) => sum + line.amount, 0) };
}

// Grand prix standings: points per race, ties broken by the better last race.
export function gpStandings(results) {
  const table = new Map();
  for (const race of results) {
    for (const entry of race) {
      const row = table.get(entry.id) || { id: entry.id, name: entry.name, points: 0, last: 99 };
      row.points += GP_POINTS[entry.position - 1] || 0;
      row.last = entry.position;
      table.set(entry.id, row);
    }
  }
  return [...table.values()].sort((a, b) => b.points - a.points || a.last - b.last);
}
