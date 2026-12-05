export const items = [
  { id: "rocket", name: "ロケット", color: "#ff825d" },
  { id: "balloon", name: "スーパーバルーン", color: "#f681c5" },
  { id: "banana", name: "バナナ", color: "#ffcf4d" },
  { id: "ice", name: "こおりボール", color: "#71dbf9" },
  { id: "smoke", name: "けむり玉", color: "#c995ed" },
  { id: "shield", name: "シールド", color: "#6de4d7" },
  { id: "magnet", name: "マグネット", color: "#ef6b8d" },
  { id: "star", name: "ミラクルスター", color: "#ffe683" },
  { id: "warp", name: "ワープリング", color: "#bca0ff" },
  { id: "lightning", name: "かみなり", color: "#ffed83" },
];

// Each row totals 100. Thunder remains rare and confined to the last two.
export const itemWeights = {
  front: [14, 8, 25, 18, 5, 24, 6, 0, 0, 0],
  middle: [22, 18, 9, 13, 13, 10, 13, 2, 0, 0],
  back: [24, 14, 3, 7, 9, 7, 10, 14, 12, 0],
  last: [20, 10, 2, 5, 8, 6, 9, 20, 17, 3],
};
