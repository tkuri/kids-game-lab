export const items = [
  { id: "ball", name: "ふわふわボール", icon: "cloud", duration: 2.8, range: 8, weight: 3 },
  { id: "wand", name: "ねむねむステッキ", icon: "wand", duration: 3.2, range: 3.5, weight: 2 },
  { id: "shoes", name: "にじいろシューズ", icon: "shoes", duration: 5, multiplier: 1.55, weight: 2 },
  { id: "barrier", name: "シャボンバリア", icon: "bubble", duration: 20, weight: 2 },
  { id: "hammer", name: "おたすけハンマー", icon: "hammer", weight: 2 },
  { id: "cookie", name: "へんしんクッキー", icon: "flower", duration: 6, weight: 1 },
  { id: "decoy", name: "おとりぬいぐるみ", icon: "doll", duration: 5, weight: 1 },
];
export const itemById = Object.fromEntries(items.map((item) => [item.id, item]));
