// The spring ledger predates the other festivals and keeps its original key.
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

export const FESTIVALS = {
  spring: { name: '花祭り', season: 'はる', reward: { rainbow: 2 }, decoration: '花のアーチ', requirements: [{ recipes: ['flower'], name: '花畑', required: 2 }] },
  summer: { name: 'なつの花火大会', season: 'なつ', reward: { crystal: 1 }, decoration: 'ちょうちん', requirements: [{ recipes: ['pond', 'waterfall'], name: '池・滝', required: 1 }, { recipes: ['lamp'], name: '街灯', required: 1 }] },
  autumn: { name: 'あきの収穫祭', season: 'あき', reward: { timber: 6 }, decoration: 'かかし', requirements: [{ recipes: ['bakery', 'cafe'], name: 'パン屋・カフェ', required: 1 }, { recipes: ['tree'], name: '木', required: 2 }] },
  winter: { name: 'ふゆの雪祭り', season: 'ふゆ', reward: { glass: 3 }, decoration: '雪だるま', any: true, requirements: [{ recipes: ['park'], name: '公園', required: 1 }, { recipes: ['bench'], name: 'ベンチ', required: 2 }] },
  meteor: { name: 'ながれぼしの夜', reward: { crystal: 1 }, decoration: 'ほしのオブジェ', requirements: [{ recipes: ['observatory', 'rocket'], name: '天文台・星見の塔', required: 1 }] },
  pets: { name: 'ペットのおまつり', reward: { plant: 6 }, decoration: 'ペットのアーチ', requirements: [{ source: 'pets', name: 'なかまのペット', required: 2 }, { recipes: ['petHouse', 'petLand'], name: 'ペットのおうち・ペットランド', required: 1 }] },
  contest: { name: 'けんちくコンテスト', reward: { marble: 1 }, decoration: 'トロフィー', requirements: [{ source: 'buildings', name: 'たてもの', required: 10 }] },
};

export const RIBBONS = [
  { id: 'bronze', name: 'どうのリボン', score: 0, marble: 1, color: '#c79169', message: 'ひとつずつのくふうが、すてきな街になったね！' },
  { id: 'silver', name: 'ぎんのリボン', score: 50, marble: 2, color: '#a2bfce', message: 'いろいろなくらしが、街いっぱいにひろがったね！' },
  { id: 'gold', name: 'きんのリボン', score: 75, marble: 3, color: '#e1b954', message: 'みんなのえがおがあつまる、かがやく街だね！' },
];

export function contestRibbon(score) {
  return RIBBONS.findLast((ribbon) => score >= ribbon.score) || RIBBONS[0];
}

export function bestRibbon(state) {
  return RIBBONS.findLast((ribbon) => state.collection.includes(`contest:ribbon:${ribbon.id}`)) || null;
}

export function festivalKey(id, year) {
  return id === 'spring' ? `festival:${year}` : `festival:${id}:${year}`;
}

export function festivalHeld(state, id) {
  if (!Object.hasOwn(FESTIVALS, id)) return false;
  const pattern = id === 'spring' ? /^festival:[1-9]\d*$/ : new RegExp(`^festival:${id}:[1-9]\\d*$`);
  return state.collection.some((entry) => pattern.test(entry));
}

export function calendar(state) {
  const elapsed = state.jobs + state.adventures;
  const year = 1 + Math.floor(elapsed / 28);
  const seasonId = SEASONS[Math.floor(elapsed % 28 / 7)];
  return {
    year,
    day: 1 + elapsed % 28,
    season: FESTIVALS[seasonId].season,
    seasonId,
    flowers: state.buildings.filter((b) => b.recipe === 'flower').length,
    celebrated: state.collection.includes(festivalKey('spring', year)),
  };
}

export function festivalStatus(state, id) {
  if (!Object.hasOwn(FESTIVALS, id)) return null;
  const festival = FESTIVALS[id];
  const today = calendar(state);
  const conditions = festival.requirements.map((condition) => {
    const count = condition.source === 'pets' ? state.pets.length : condition.source === 'buildings' ? state.buildings.length : state.buildings.filter((b) => condition.recipes.includes(b.recipe)).length;
    return { ...condition, count, met: count >= condition.required };
  });
  return {
    ...festival,
    conditions,
    ready: festival.any ? conditions.some((condition) => condition.met) : conditions.every((condition) => condition.met),
    celebrated: state.collection.includes(festivalKey(id, today.year)),
    current: today.seasonId === id,
  };
}
