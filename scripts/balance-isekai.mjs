import { createLife, transact, rank } from '../games/isekai-life/src/sim/life.js';

const targets = [
  ['土地20㎡', 400000],
  ['土地＋最初の家＋ペット', 900000],
  ['土地60㎡＋家＋カフェ＋庭＋ペット', 2200000],
  ['予約地120㎡＋多様な街の材料', 6000000],
];
console.log('仕事だけで貯めた場合（買い物はランクを下げないため、支出しても到達回数は同じ）');
for (const quality of [.5, 1, 1.2]) {
  let state = createLife(42);
  let count = 0;
  let next = 0;
  while (next < targets.length && count < 1000) {
    state = transact(state, { type: 'job', job: count % 2 ? 'flowers' : 'bakery', quality });
    count++;
    while (next < targets.length && state.earned >= targets[next][1]) {
      console.log(JSON.stringify({ quality, goal: targets[next][0], jobs: count, minutes: count, earned: state.earned, rank: rank(state)[0] }));
      next++;
    }
  }
}
console.log('ランク到達（標準、相棒なし、1回60秒）');
let state = createLife();
let previous = rank(state)[0];
for (let i = 1; i < 2000; i++) {
  state = transact(state, { type: 'job', job: 'bakery', quality: 1 });
  if (rank(state)[0] !== previous) {
    previous = rank(state)[0];
    console.log(JSON.stringify({ rank: previous, jobs: i, earned: state.earned }));
  }
  if (previous === 'ワールドクリエイター') break;
}
