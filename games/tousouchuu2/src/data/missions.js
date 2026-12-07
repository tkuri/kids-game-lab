export const missions = [
  { id: "stars", kind: "collect", text: "ほしを 5こ あつめよう！", icon: "star", goal: 5, reward: "items", weight: 2 },
  { id: "switches", kind: "touch", text: "スイッチを 3つ おそう！", icon: "switch", goal: 3, reward: "gate", weight: 2 },
  { id: "flower", kind: "stay", text: "まほうのはなを さかせよう！", icon: "flower", goal: 6, reward: "sleep", weight: 2 },
  { id: "bell", kind: "touch", text: "おおきな ベルを ならそう！", icon: "bell", goal: 1, reward: "items", weight: 1 },
  { id: "gather", kind: "gather", text: "みんなで あつまろう！", icon: "heart", goal: 3, reward: "barrier", weight: 3 },
  { id: "rescue", kind: "rescue", text: "ともだちを たすけよう！", icon: "cage", goal: 2, reward: "speed", weight: 2 },
  { id: "drops", kind: "deliver", text: "にじのしずくを はこぼう！", icon: "drop", goal: 3, reward: "bridge", weight: 1 },
];

export const hunterMissions = [
  { id: "catch", kind: "capture", text: "30びょうで 1人 つかまえよう！", icon: "hand", goal: 1, duration: 30 },
  { id: "stop", kind: "prevent", text: "ミッションを とめよう！", icon: "switch", goal: 1 },
  { id: "dodge", kind: "dodge", text: "アイテムを 2かい よけよう！", icon: "cloud", goal: 2 },
  { id: "together", kind: "cooperate", text: "なかまと いっしょに つかまえよう！", icon: "heart", goal: 1 },
];
