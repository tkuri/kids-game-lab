// Achievements give a title and a one-time bonus. Each check reads the race
// summary built by rewards.js (and the saved stats for long-term goals).

export const achievements = [
  {
    id: "first-win",
    title: "はじめての 1い",
    text: "レースで はじめて 1いに なった",
    bonus: 1000,
    check: (race) => race.position === 1,
  },
  {
    id: "math-perfect",
    title: "ひらめき チャンピオン",
    text: "けいさんレースで ぜんもん せいかいして 1い",
    bonus: 3000,
    check: (race) => race.mode !== "normal" && race.mathTotal >= 4
      && race.mathCorrect === race.mathTotal && race.position === 1,
  },
  {
    id: "no-items",
    title: "うでまえ いっぽん",
    text: "アイテムを つかわずに 1い",
    bonus: 2000,
    check: (race) => race.position === 1 && race.itemsUsed === 0,
  },
  {
    id: "comeback",
    title: "だいぎゃくてん",
    text: "さいかいから ぬきかえして 1い",
    bonus: 3000,
    check: (race) => race.position === 1 && race.racers > 1 && race.worstPosition === race.racers,
  },
  {
    id: "all-rings",
    title: "そらの たつじん",
    text: "1レースで そらの リングを ぜんぶ くぐった",
    bonus: 2000,
    check: (race) => race.ringTotal > 0 && race.ringsPassed >= race.ringTotal,
  },
  {
    id: "secret-path",
    title: "ひみつの たんけんか",
    text: "コースの ひみつの ちかみちを みつけた",
    bonus: 1000,
    check: (race) => race.secretsFound > 0,
  },
  {
    id: "normal-hard",
    title: "ほんものの レーサー",
    text: "ノーマルスキンで げきムズいじょうに 1い",
    bonus: 5000,
    check: (race) => race.position === 1 && race.difficulty >= 3 && race.skinId === "normal",
  },
  {
    id: "turbo-100",
    title: "ドリフト マスター",
    text: "ミニターボを ぜんぶで 100かい だした",
    bonus: 2000,
    check: (race, stats) => stats.miniturbos >= 100,
  },
  {
    id: "math-100",
    title: "けいさん はかせ",
    text: "けいさんゲートで ぜんぶで 100もん せいかい",
    bonus: 3000,
    check: (race, stats) => stats.mathCorrect >= 100,
  },
  {
    id: "gp-win",
    title: "にじいろカップ ゆうしょう",
    text: "グランプリで そうごう ゆうしょう",
    bonus: 0,
    check: (race) => race.gpWon === true,
  },
  {
    id: "all-courses",
    title: "コース コンプリート",
    text: "すべての コースで 1いに なった",
    bonus: 3000,
    check: (race, stats, progress) => progress.courseWins.length >= 4,
  },
  {
    id: "collector",
    title: "スキン コレクター",
    text: "スキンを 5しゅるい あつめた",
    bonus: 2000,
    check: (race, stats, progress) => progress.owned.skin.length >= 5,
  },
];
