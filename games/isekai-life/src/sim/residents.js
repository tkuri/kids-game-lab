import { randomSource } from './random.js';

export const RESIDENTS = [
  { id: 'lila', name: 'リラ', color: '#b786aa', home: [7, 23], interest: '花畑', likes: ['flower', 'florist', 'tree'], personality: 'おだやかなお花好き', decor: 'flower', pet: '#eadac5' },
  { id: 'sora', name: 'ソラ', color: '#689ebc', home: [4, 11], interest: '星と冒険', likes: ['star', 'rocket', 'beacon', 'cafe'], personality: '好奇心いっぱいの冒険好き', decor: 'star', pet: '#acbadb' },
  { id: 'moka', name: 'モカ', color: '#c79d6c', home: [25, 20], interest: '公園とペット', likes: ['park', 'petHouse', 'cafe', 'bench'], personality: 'にぎやかな世話好き', decor: 'petHouse', pet: '#e4c99d' },
];

export function residentLand(index, progress) {
  const [x, y] = RESIDENTS[index].home;
  const count = Math.min(6, 2 + Math.floor(progress / 3));
  return Array.from({ length: count }, (_, i) => [x + i % 3, y + Math.floor(i / 3)]);
}

export function residentScene(state, time) {
  const random = randomSource(state.seed + 17);
  return RESIDENTS.map((resident, index) => {
    const offset = random() * 20;
    const favorite = resident.likes.map((recipe) => state.buildings.find((b) => b.recipe === recipe)).find(Boolean);
    const facility = favorite || state.buildings.find((b) => ['park', 'cafe', 'flower'].includes(b.recipe));
    const visit = facility ? [8 + facility.x + facility.w / 2, 10 + facility.y + facility.h / 2] : [13, 7];
    const shop = [[16, 4], [20, 5], [23, 17]][index];
    const stops = [resident.home, shop, [3.8, 5], resident.home, visit, [13, 7]];
    const phase = Math.floor((time + offset) / 16) % stops.length;
    const target = stops[phase];
    const start = stops[(phase + stops.length - 1) % stops.length];
    const journey = Math.min(1, ((time + offset) % 16) / 8);
    const land = residentLand(index, state.jobs + state.adventures);
    return {
      ...resident,
      x: start[0] + (target[0] - start[0]) * journey,
      y: start[1] + (target[1] - start[1]) * journey,
      activity: journey < 1 ? 'てくてく、おでかけ' : ['おうちでペットと休けい', 'お店でおかいもの', 'ゲートから星へお仕事', land.length > 3 ? 'じぶんのおにわを増築中' : 'おうちのおそうじ', facility ? `${facility.name}で${facility.recipe === 'cafe' ? 'ひと休み' : 'のんびりあそぶ'}` : '広場でひと休み', '広場をおさんぽ'][phase],
      visiting: phase === 4 && journey === 1 ? facility?.id : null,
      land,
      additions: Math.max(0, land.length - 3),
    };
  });
}

export function residentComment(resident, state) {
  const favorite = state.buildings.find((b) => resident.likes.includes(b.recipe));
  if (favorite) return `${favorite.name}、お気に入り！ またあそびにくるね。`;
  if (state.buildings.some((b) => b.kind === 'nature')) return `緑があって、きもちのいい街だね。わたしは${resident.interest}が好き！`;
  return `わたしは${resident.interest}が好き！ あなたはどんな街にしたい？`;
}
