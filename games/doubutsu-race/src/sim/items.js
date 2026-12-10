// Items from the boxes on the course. One can be held at a time.
// Racers further back get more helpful items, so a fall is never the end of the race.

export const ITEMS = {
  rocket: { id: "rocket", name: "ロケットシューズ", icon: "🚀", help: "しばらく はやく はしる" },
  spring: { id: "spring", name: "バネ", icon: "🌀", help: "その場で ちょうジャンプ" },
  barrier: { id: "barrier", name: "バリア", icon: "🛡️", help: "じゃまを 1かい ふせぐ" },
  banana: { id: "banana", name: "バナナ", icon: "🍌", help: "うしろに おいて すべらせる" },
  balloon: { id: "balloon", name: "ふうせん", icon: "🎈", help: "ふわっと うかぶ。おちそうな ときに！" },
  star: { id: "star", name: "スター", icon: "⭐", help: "むてきで はやくなる" },
  bomb: { id: "bomb", name: "びっくりボール", icon: "💥", help: "まわりの ライバルを ポーンと とばす" },
  warp: { id: "warp", name: "ワープ", icon: "🌈", help: "つぎの チェックポイントへ ワープ" },
  fruit: { id: "fruit", name: "パワーフルーツ", icon: "🍎", help: "とくぎが すぐに つかえる" },
  bell: { id: "bell", name: "めざましベル", icon: "🔔", help: "ねむり・ぱっくんから すぐ ぬけだす" },
};

const TABLE = {
  front: { banana: 24, barrier: 18, spring: 16, fruit: 16, balloon: 10, bomb: 10, bell: 6 },
  middle: { rocket: 20, spring: 15, fruit: 15, banana: 9, bomb: 10, barrier: 10, star: 5, bell: 6, balloon: 10 },
  back: { rocket: 24, star: 14, warp: 12, spring: 16, fruit: 14, bomb: 8, bell: 6, balloon: 6 },
};

const MEAN = new Set(["banana", "bomb"]);

// Picks an item for a racer at the given rank (1 = leading).
export function rollItem(rng, rank, racerCount, { interference = true, solo = false } = {}) {
  let band = "middle";
  if (racerCount <= 1 || solo) band = "middle";
  else if (rank <= Math.max(1, Math.round(racerCount * 0.25))) band = "front";
  else if (rank > Math.round(racerCount * 0.62)) band = "back";
  const table = Object.entries(TABLE[band]).filter(([id]) => (interference && !solo) || !MEAN.has(id));
  const filtered = solo ? table.filter(([id]) => id !== "warp" && id !== "bell") : table;
  const total = filtered.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng.next() * total;
  for (const [id, weight] of filtered) {
    roll -= weight;
    if (roll <= 0) return id;
  }
  return filtered[0][0];
}
