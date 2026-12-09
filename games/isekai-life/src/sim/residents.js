import { randomSource } from './random.js';
import { townRoute, routePosition } from './town-paths.js';
import { FESTIVALS } from './festivals.js';

export const RESIDENTS = [
  { id: 'lila', name: 'リラ', color: '#b786aa', home: [7, 23], interest: '花畑', likes: ['flower', 'florist', 'tree', 'waterfall', 'museum', 'mansion'], personality: 'おだやかなお花好き', decor: 'flower', pet: '#eadac5' },
  { id: 'sora', name: 'ソラ', color: '#689ebc', home: [4, 11], interest: '星と冒険', likes: ['observatory', 'spaceport', 'bookstore', 'hall', 'star', 'rocket', 'beacon', 'cafe', 'station', 'castle'], personality: '好奇心いっぱいの冒険好き', decor: 'star', pet: '#acbadb' },
  { id: 'moka', name: 'モカ', color: '#c79d6c', home: [25, 20], interest: '公園とペット', likes: ['petLand', 'school', 'cinema', 'park', 'petHouse', 'cafe', 'bench', 'amusementPark', 'aquarium'], personality: 'にぎやかな世話好き', decor: 'petHouse', pet: '#e4c99d' },
];

export function residentLand(index, progress) {
  const [x, y] = RESIDENTS[index].home;
  const count = Math.min(6, 2 + Math.floor(progress / 3));
  return Array.from({ length: count }, (_, i) => [x + i % 3, y + Math.floor(i / 3)]);
}

export function residentScene(state, time, festivalElapsed = null, count = RESIDENTS.length, festivalKind = 'spring') {
  const random = randomSource(state.seed + 17);
  return Array.from({ length: count }, (_, visitor) => {
    const index = visitor % RESIDENTS.length;
    const resident = RESIDENTS[index];
    const offset = random() * 20 + visitor * 3;
    const celebrating = festivalElapsed !== null && festivalElapsed >= 0;
    const festival = FESTIVALS[festivalKind] || FESTIVALS.spring;
    const gathering = festival.requirements.flatMap((condition) => condition.recipes || []);
    const flowers = state.buildings.filter((b) => gathering.includes(b.recipe));
    const favorites = resident.likes.map((recipe) => state.buildings.find((b) => b.recipe === recipe)).filter(Boolean);
    // Change the destination between complete outings, so return legs stay continuous.
    const outing = Math.floor((time + offset) / (16 * 6));
    const favorite = celebrating ? flowers[index % Math.max(1, flowers.length)] : favorites[outing % Math.max(1, favorites.length)];
    const facility = favorite || state.buildings.find((b) => ['home', 'shop', 'public', 'leisure', 'transport', 'nature', 'special'].includes(b.kind));
    const w = facility?.rotation % 2 ? facility.h : facility?.w;
    const h = facility?.rotation % 2 ? facility.w : facility?.h;
    const plaza = celebrating && ['pets', 'contest'].includes(festivalKind);
    const visit = plaza ? [14.5 + index * .6, 9.5] : facility ? [8 + facility.x + w / 2, 10 + facility.y + h + .15] : [13, 7];
    const use = celebrating ? `${festival.name} ♪` : { mansion: 'おにわをみている ♪', castle: 'おしろ、きらきら ☆', station: 'れっしゃをまつ ♪', aquarium: 'おさかな、みつけた ♪', amusementPark: 'かんらんしゃ、たのしい ♪', bookstore: '読書中 ♪', hall: '読書中 ♪', school: 'おべんきょう ♪', museum: '絵をみている ♪', cinema: '映画たのしい ♪', bus: 'バスをまつ ♪', observatory: '星をみつけた ☆', spaceport: '宇宙へしゅっぱつ ☆', petLand: 'ペットとあそぶ ♪', cafe: 'お茶のじかん ♪' }[facility?.recipe] || 'のんびり ♪';
    const shop = [[16, 4], [20, 5], [23, 17]][index];
    const doorstep = [resident.home[0] + .5, resident.home[1] + 2.5];
    const stops = [doorstep, shop, [3.8, 5], doorstep, visit, [12.5, 8.5]];
    const phase = celebrating ? 4 : Math.floor((time + offset) / 16) % stops.length;
    const target = stops[phase];
    const start = stops[(phase + stops.length - 1) % stops.length];
    const journey = celebrating ? Math.min(1, festivalElapsed / 6) : Math.min(1, ((time + offset) % 16) / 8);
    const land = residentLand(index, state.jobs + state.adventures);
    const route = townRoute(state, RESIDENTS.map((r) => r.home), start, target);
    const position = routePosition(route, journey);
    return {
      ...resident,
      ...position,
      companion: routePosition(route, Math.max(0, journey - .025)),
      activity: journey < 1 ? 'てくてく、おでかけ' : ['おうちでペットと休けい', 'お店でおかいもの', 'ゲートから星へお仕事', land.length > 3 ? 'じぶんのおにわを増築中' : 'おうちのおそうじ', facility ? `${facility.name}で${facility.recipe === 'cafe' ? 'ひと休み' : 'のんびりあそぶ'}` : '広場でひと休み', '広場をおさんぽ'][phase],
      visiting: phase === 4 && journey === 1 ? facility?.id : null,
      use,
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
