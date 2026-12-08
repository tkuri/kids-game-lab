import { createLife, transact, rank, jobReward } from '../games/isekai-life/src/sim/life.js';
import { JOBS, PLANETS, MATERIALS, jobPlanet } from '../games/isekai-life/src/data/content.js';
import { createJob, stepJob, jobQuality } from '../games/isekai-life/src/sim/jobs.js';
import { deliveryRoute } from '../games/isekai-life/src/sim/planet-jobs.js';

// A common rank isolates job efficiency from rank progression. Materials use their resale value.
const comparison = { ...createLife(), earned: 5000000 };
console.log('仕事の比較：シルバー・相棒なし。金額は円。素材は1個の買取額を加算。');
for (const [id, job] of Object.entries(JOBS)) {
  const material = PLANETS[jobPlanet(id)].material;
  const materialValue = material ? MATERIALS[material].price * .4 : 0;
  console.log(JSON.stringify({
    job: job.name,
    seconds: job.seconds,
    target: job.target,
    minimum: jobReward(comparison, id, .5),
    standard: jobReward(comparison, id, 1),
    skilled: jobReward(comparison, id, 1.2),
    cashPerMinute: jobReward(comparison, id, 1) * 60 / job.seconds,
    material,
    standardWithMaterialPerMinute: (jobReward(comparison, id, 1) + materialValue) * 60 / job.seconds,
  }));
}

console.log('配達の道順比較：目的地を選ぶ前に1.5秒考えるモデル、50シード。未観測情報は使わない。');
for (const strategy of ['near', 'far']) {
  let total = 0;
  let totalQuality = 0;
  for (let seed = 1; seed <= 50; seed++) {
    let game = createJob('delivery', seed);
    while (!game.ended) {
      const destinations = game.parcels.map((p, i) => ({ ...p, index: i })).filter((p) => !p.delivered);
      destinations.sort((a, b) => (deliveryRoute(game.courier, a).length - deliveryRoute(game.courier, b).length) * (strategy === 'near' ? 1 : -1));
      game = stepJob(game, 1.5);
      game = stepJob(game, 0, { type: 'destination', value: destinations[0].index });
      while (game.route.length && !game.ended) game = stepJob(game, .65);
    }
    total += game.success;
    totalQuality += jobQuality(game);
  }
  console.log(JSON.stringify({ strategy, deliveries: total / 50, quality: totalQuality / 50 }));
}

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
