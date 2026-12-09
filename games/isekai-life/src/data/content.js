export const RANKS = [
  ['ビギナー', 0, 400000],
  ['ブロンズ', 2000000, 500000],
  ['シルバー', 5000000, 600000],
  ['ゴールド', 10000000, 800000],
  ['プラチナ', 30000000, 1000000],
  ['ダイヤモンド', 100000000, 1500000],
  ['マスター', 300000000, 2000000],
  ['レジェンド', 1000000000, 3000000],
  ['ワールドクリエイター', 3000000000, 5000000],
];

export const MATERIALS = {
  wood: { name: 'ふつうの木材', price: 5000, shop: 'basic', quality: 'ふつう・小', color: '#b77e4b' },
  stone: { name: '石材セット', price: 30000, shop: 'basic', quality: '丈夫・大', color: '#a5afbf' },
  brick: { name: 'レンガ', price: 10000, shop: 'basic', quality: 'ふつう・小', color: '#cf816a' },
  timber: { name: '高級木材', price: 20000, shop: 'luxury', quality: '上質・小', color: '#775848' },
  glass: { name: '大きなガラス', price: 50000, shop: 'luxury', quality: '透明・大', color: '#a0e1e9' },
  marble: { name: '高級大理石', price: 100000, shop: 'luxury', quality: '上質・大', color: '#f3e9d3' },
  plant: { name: '花と苗セット', price: 5000, shop: 'garden', quality: '元気・小', color: '#88b969' },
  crystal: { name: '光るクリスタル', price: 200000, shop: 'magic', quality: '魔法・大', color: '#ab8ee8' },
  space: { name: '宇宙金属', price: 80000, shop: 'magic', quality: '火星・小', color: '#7fc6d4' },
  rainbow: { name: 'にじのクリスタル', price: 200000, shop: 'magic', quality: 'にじ色・大', color: '#df9ed0', rank: 2 },
  seaGlass: { name: '海のガラス', price: 80000, shop: 'magic', quality: '海底星・透明', color: '#81d9cd', rank: 2 },
};

export const RECIPES = {
  house: { name: '小さな家', w: 2, h: 2, cost: { wood: 44, stone: 6 }, kind: 'home', unlock: 0 },
  bakery: { name: 'パン屋', w: 2, h: 2, cost: { wood: 30, brick: 12 }, kind: 'shop', unlock: 0 },
  cafe: { name: 'カフェ', w: 2, h: 2, cost: { wood: 30, glass: 3 }, kind: 'shop', unlock: 0 },
  florist: { name: '花屋', w: 2, h: 1, cost: { wood: 20, plant: 8 }, kind: 'shop', unlock: 0 },
  park: { name: '公園', w: 3, h: 3, cost: { plant: 15, wood: 10 }, kind: 'nature', unlock: 12 },
  hall: { name: '星の図書館', w: 3, h: 2, cost: { stone: 10, glass: 4, wood: 30 }, kind: 'public', unlock: 25 },
  path: { name: 'こみち', w: 1, h: 1, cost: { stone: 1 }, kind: 'path', unlock: 0 },
  flower: { name: '花畑', w: 1, h: 1, cost: { plant: 2 }, kind: 'nature', unlock: 0 },
  tree: { name: '木', w: 1, h: 1, cost: { plant: 3 }, kind: 'nature', unlock: 0 },
  pond: { name: '池', w: 2, h: 1, cost: { stone: 2, plant: 2 }, kind: 'nature', unlock: 0 },
  fence: { name: 'さく', w: 1, h: 1, cost: { wood: 2 }, kind: 'decor', unlock: 0 },
  lamp: { name: '街灯', w: 1, h: 1, cost: { stone: 1, glass: 1 }, kind: 'decor', unlock: 0 },
  bench: { name: 'ベンチ', w: 1, h: 1, cost: { wood: 4 }, kind: 'decor', unlock: 0 },
  flowerArch: { name: '花のアーチ', w: 1, h: 1, cost: { plant: 4, wood: 2 }, kind: 'decor', unlock: 0, festival: 'spring' },
  lantern: { name: 'ちょうちん', w: 1, h: 1, cost: { wood: 2, glass: 1 }, kind: 'decor', unlock: 0, festival: 'summer' },
  scarecrow: { name: 'かかし', w: 1, h: 1, cost: { wood: 3, plant: 1 }, kind: 'decor', unlock: 0, festival: 'autumn' },
  snowman: { name: '雪だるま', w: 1, h: 1, cost: { glass: 1, stone: 1 }, kind: 'decor', unlock: 0, festival: 'winter' },
  starObject: { name: 'ほしのオブジェ', w: 1, h: 1, cost: { stone: 1, wood: 2 }, kind: 'decor', unlock: 0, festival: 'meteor' },
  petArch: { name: 'ペットのアーチ', w: 1, h: 1, cost: { wood: 4, plant: 2 }, kind: 'decor', unlock: 0, festival: 'pets' },
  trophy: { name: 'トロフィー', w: 1, h: 1, cost: { stone: 1, wood: 2 }, kind: 'decor', unlock: 0, festival: 'contest' },
  star: { name: '水晶の庭', w: 1, h: 1, cost: { crystal: 1 }, kind: 'special', unlock: 12 },
  beacon: { name: '星のあかり', w: 1, h: 1, cost: { crystal: 1, space: 1 }, kind: 'decor', unlock: 0 },
  seaLight: { name: '海のあかり', w: 1, h: 1, cost: { seaGlass: 1 }, kind: 'decor', unlock: 0 },
  petHouse: { name: 'ペットのおうち', w: 1, h: 1, cost: { wood: 8, plant: 2 }, kind: 'decor', unlock: 0 },
  gem: { name: '宝石のかざり', w: 1, h: 1, cost: { crystal: 1 }, kind: 'decor', unlock: 0 },
  rocket: { name: '星見の塔', w: 2, h: 2, cost: { space: 3, glass: 2, stone: 3 }, kind: 'special', unlock: 12 },
  manor: { name: '洋館', w: 3, h: 2, cost: { brick: 24, timber: 12, glass: 4 }, kind: 'home', unlock: 15, rank: 1, wall: 'brick', roof: 'flat', windows: 4 },
  bookstore: { name: '本屋', w: 2, h: 1, cost: { wood: 18, glass: 2 }, kind: 'shop', unlock: 0, wall: 'timber' },
  school: { name: '学校', w: 3, h: 2, cost: { brick: 20, wood: 20, glass: 4 }, kind: 'public', unlock: 20, rank: 1, wall: 'brick', windows: 4 },
  museum: { name: '美術館', w: 2, h: 2, cost: { marble: 6, glass: 4 }, kind: 'public', unlock: 30, rank: 2, wall: 'marble', roof: 'flat' },
  cinema: { name: '映画館', w: 2, h: 2, cost: { brick: 18, glass: 3, space: 1 }, kind: 'leisure', unlock: 25, rank: 1, wall: 'brick', roof: 'flat' },
  bus: { name: 'バス停', w: 1, h: 1, cost: { wood: 6, glass: 1 }, kind: 'transport', unlock: 0 },
  bridge: { name: '橋', w: 2, h: 1, cost: { wood: 10, stone: 2 }, kind: 'path', unlock: 0 },
  waterfall: { name: '滝', w: 2, h: 1, cost: { stone: 5, plant: 3 }, kind: 'nature', unlock: 12 },
  petLand: { name: 'ペットランド', w: 2, h: 2, cost: { wood: 12, plant: 8 }, kind: 'special', unlock: 15 },
  observatory: { name: '天文台', w: 2, h: 2, cost: { stone: 5, glass: 4, crystal: 2 }, kind: 'special', unlock: 25, rank: 1, wall: 'stone', roof: 'dome' },
  spaceport: { name: '宇宙港', w: 3, h: 2, cost: { space: 8, crystal: 2, glass: 3 }, kind: 'special', unlock: 40, rank: 2, wall: 'space', roof: 'flat' },
  rainbowGate: { name: 'にじの広場', w: 2, h: 2, cost: { rainbow: 2, crystal: 1, plant: 4 }, kind: 'special', unlock: 25, rank: 2 },
  station: { name: 'えき', w: 3, h: 1, cost: { brick: 16, wood: 20, glass: 3 }, kind: 'transport', unlock: 15, rank: 1 },
  mansion: { name: 'ごうてい', w: 3, h: 3, cost: { marble: 8, timber: 20, glass: 6 }, kind: 'home', unlock: 30, rank: 2 },
  aquarium: { name: 'すいぞくかん', w: 3, h: 2, cost: { stone: 8, glass: 8, seaGlass: 2 }, kind: 'leisure', unlock: 30, rank: 2 },
  amusementPark: { name: 'ゆうえんち', w: 3, h: 3, cost: { space: 10, crystal: 3, timber: 12, plant: 10 }, kind: 'leisure', unlock: 40, rank: 3 },
  castle: { name: 'おしろ', w: 4, h: 3, cost: { marble: 16, timber: 16, rainbow: 4, crystal: 2 }, kind: 'home', unlock: 50, rank: 4 },
};

// Friendship souvenirs reuse the town's small, program-drawn decorations.
for (const [resident, name, motif] of [
  ['lila', 'リラの はなかんむり', 'flowerArch'],
  ['sora', 'ソラの ほしのしるし', 'starObject'],
  ['moka', 'モカの なかまアーチ', 'petArch'],
  ['kono', 'コノの おやすみベンチ', 'bench'],
  ['fumi', 'フミの ものがたりランプ', 'lantern'],
  ['nagi', 'ナギの みずべクリスタル', 'gem'],
  ['poco', 'ポコの おやつのおうち', 'petHouse'],
  ['ruri', 'ルリの きらめきトロフィー', 'trophy'],
]) {
  RECIPES[`${resident}Gift`] = { name, w: 1, h: 1, cost: { wood: 2, plant: 1 }, kind: 'decor', unlock: 0, resident, motif };
}

export const BUILD_CATEGORIES = { home: '住宅', shop: 'おみせ', public: '公共', leisure: 'あそび', transport: '交通', path: '道・橋', nature: '自然', special: '特別', decor: 'かざり' };

// Appearance grows with the town; storage stays unlimited at every level.
export const CHESTS = [
  { name: '木の宝箱', area: 0, score: 0, color: '#ceaa61' },
  { name: '銀の宝箱', area: 20, score: 12, color: '#bdcedc' },
  { name: '金の宝箱', area: 40, score: 25, color: '#edc65c' },
  { name: 'クリスタルの宝箱', area: 60, score: 40, color: '#b6a0e9' },
  { name: '魔法の倉庫', area: 80, score: 55, color: '#88d7d0' },
];

export const PETS = [
  { id: 'dog', name: 'こいぬ', rarity: 'コモン', chance: 55, skill: 'bakery', color: '#e1ba7d', help: 'パンの注文時間が長くなる・配達の道案内' },
  { id: 'rabbit', name: '月うさぎ', rarity: 'レア', chance: 28, skill: 'flowers', color: '#eee5f5', help: '花束・発掘の光をお手伝い・おさんぽが速い' },
  { id: 'cat', name: '宇宙ねこ', rarity: 'SR', chance: 12, skill: 'farm', color: '#8cb8d5', help: '農園の収穫時間が長くなる・修理のお手伝い' },
  { id: 'dragon', name: 'ちびドラゴン', rarity: 'UR', chance: 4, skill: 'dungeon', color: '#a3c6a1', help: '冒険で少し強い援護' },
  { id: 'starbird', name: '星のことり', rarity: 'レジェンド', chance: 1, skill: 'all', color: '#f8d77c', help: 'どの仕事も少しお手伝い' },
];

export const FOODS = {
  bread: { name: 'パン', market: 2000, price: 1000, heal: 15 },
  rice: { name: 'おにぎり', market: 3000, price: 2000, heal: 22 },
  juice: { name: '回復ジュース', market: 10000, price: 7000, heal: 35 },
  potion: { name: '回復薬', market: 20000, price: 15000, heal: 55 },
  super: { name: '高級回復薬', market: 60000, price: 45000, heal: 100 },
};

export const TREASURES = [
  { id: 'smallGem', name: '小さな宝石', value: 10000, color: '#d7b9c8' },
  { id: 'silverPiece', name: '銀のかけら', value: 30000, color: '#bed0db' },
  { id: 'goldOre', name: '金のこう石', value: 80000, color: '#dbbd7c' },
  { id: 'ruby', name: 'ルビー', value: 150000, color: '#ef9bba' },
  { id: 'sapphire', name: 'サファイア', value: 200000, color: '#78d7e5' },
  { id: 'diamond', name: 'ダイヤモンド', value: 500000, color: '#c1daf7' },
  { id: 'crown', name: '古代の王冠', value: 1000000, color: '#f9ce74' },
  { id: 'orb', name: '星の宝玉', value: 1500000, color: '#c8a5eb' },
  { id: 'amber', name: '森のこはく', value: 300000, color: '#e7b96a' },
  { id: 'silver', name: '月のかざり', value: 800000, color: '#c5d9e8' },
  { id: 'moon', name: '月の宝玉', value: 2000000, color: '#dce0b9' },
  { id: 'rainbow', name: 'にじの宝石', value: 2500000, color: '#e9b9d3' },
  { id: 'dragonOrb', name: 'ドラゴンの宝玉', value: 3000000, color: '#b5d58d' },
  { id: 'comet', name: 'すい星のかけら', value: 4000000, color: '#8cdcd9' },
  { id: 'starCrystal', name: '星のクリスタル', value: 5000000, color: '#e2c0f5' },
  { id: 'sun', name: 'たいようの宝玉', value: 6000000, color: '#f5d078' },
  { id: 'skyFeather', name: 'そらの はねかざり', value: 2000000, color: '#b9e4f2' },
  { id: 'windBell', name: 'かぜの すず', value: 3000000, color: '#a2dfcd' },
  { id: 'skyHeart', name: 'そらの こころ', value: 5000000, color: '#dbbff3' },
];

export const MONSTERS = [
  { id: 'mote', name: 'ほしのひかり', text: '光ってからまっすぐ突進。横へよけてみよう。' },
  { id: 'slime', name: 'もりスライム', text: 'ぴょんと回りこむ。ぬかるみの外でむかえよう。' },
  { id: 'pebble', name: 'こいしゴーレム', text: '小さな石の子。光のよこくのあと、まっすぐころん。' },
  { id: 'windling', name: 'かぜのこ', text: 'ふんわり風のようせい。ななめにすいっと進むよ。' },
  { id: 'guardian', name: 'いせきの ばんにん', text: 'そらの5階でまっているよ。長いよこくを見てよけ、おとなしくさせよう。' },
];

export const JOBS = {
  rainbow: { name: 'にじのかけら集め', planet: 'にじの星', seconds: 75, target: 21, text: '小島をタップして、色のじゅんにかけらを集めよう。矢印・WASDでもぴょん！', color: '#c18cbe' },
  bakery: { name: 'パン屋さん', planet: '地球', seconds: 60, target: 7, text: '注文の順にパンを選んで、焼き色のよいところでお届け！', color: '#cf895f' },
  flowers: { name: 'お花屋さん', planet: '地球', seconds: 60, target: 6, text: '色と本数を見て花束を作ろう。余分な花はタップで戻せるよ。', color: '#c982a7' },
  farm: { name: '宇宙農園', planet: '火星', seconds: 75, target: 10, text: '植える → 青いしずくで水やり → 金色になったら収穫！', color: '#bc725d' },
  delivery: { name: '配達員', planet: '地球', seconds: 75, target: 16, text: '道をえらんで番号の家へ。とちゅうの家にも自動でお届け！ 家をまとめて回ろう。', color: '#679a85' },
  excavation: { name: '宝石の発掘', planet: 'クリスタル星', seconds: 75, target: 8, text: '光をしらべて宝石をさがそう。ひびの岩はさけてね。光3は宝石まで1マス以内！', color: '#9e87c6' },
  repair: { name: 'ロボット修理', planet: 'ロボット星', seconds: 75, target: 4, text: '部品をタップで回して、左の電池から右の星までつなごう。つないだら「通電」！', color: '#70a8b6' },
  ocean: { name: '海洋調査（うみのしらべ）', planet: '海底星', seconds: 75, target: 8, text: '海をタップして泳ごう。指定の生き物の近くで「記録」！ 矢印・WASDでも泳げるよ。', color: '#5ab6b8' },
};

export const PLANETS = {
  earth: { name: '地球', unlock: 0, color: '#83b89f', text: 'パンと花の香り。緑の街へ荷物をとどけよう。', material: null, discovery: '青い星で、はたらく人たちに出会った！' },
  mars: { name: '火星', unlock: 1, color: '#c48b73', text: '赤い大地のドーム農園。育つ速さを見きわめよう。', material: 'space', discovery: '赤い大地に、緑のドーム農園を発見！' },
  crystal: { name: 'クリスタル星', unlock: 1, color: '#ac93d0', text: '岩の下に光る宝石。光のヒントを重ねて推理しよう。', material: 'crystal', discovery: '足もとできらり。光る宝石の谷を発見！' },
  robot: { name: 'ロボット星', unlock: 2, color: '#79b4c3', text: 'やさしいロボットの工房。回路をつなぐと目がかがやく。', material: 'space', discovery: '小さな工房で、ロボットが手をふった！' },
  ocean: { name: '海底星', unlock: 2, color: '#65c7c7', text: '光のゆれる海。泳いで生き物を見つけ、記録しよう。', material: 'seaGlass', discovery: 'さんごの海に、ふしぎな生き物がいっぱい！' },
  rainbow: { name: 'にじの星', unlock: 4, color: '#df9ed0', text: '空にうかぶ小島。色をつないで、大きなにじをかけよう。', material: 'rainbow', discovery: '雲のむこうに、にじ色の小島を発見！' },
};

export function jobPlanet(id) {
  return Object.entries(PLANETS).find(([, planet]) => planet.name === JOBS[id]?.planet)?.[0];
}

export const PLACES = [
  { id: 'work', name: '星のゲート', x: 3, y: 4, color: '#859cdd', type: 'gate' },
  { id: 'basic', name: '基本建材', x: 7, y: 2, color: '#568ca9' },
  { id: 'luxury', name: '高級建材', x: 11, y: 2, color: '#ae91bc' },
  { id: 'garden', name: '花と植物', x: 15, y: 2, color: '#c6889d' },
  { id: 'magic', name: '魔法素材', x: 19, y: 3, color: '#9487c7' },
  { id: 'market', name: 'マーケット', x: 22, y: 6, color: '#d2a768' },
  { id: 'food', name: '食べもの屋', x: 24, y: 9, color: '#c38e65' },
  { id: 'medicine', name: 'くすり屋', x: 24, y: 12, color: '#7eaaa8' },
  { id: 'pets', name: 'ペットの家', x: 22, y: 16, color: '#c88eaa' },
  { id: 'treasure', name: 'お宝かいとり', x: 19, y: 20, color: '#c3a157' },
  { id: 'equipment', name: 'そうび屋', x: 15, y: 22, color: '#858dae' },
  { id: 'furniture', name: '家具ショップ', x: 19, y: 23, color: '#9d9b7a' },
  { id: 'dungeon', name: 'ほしあかりの洞窟', x: 3, y: 18, color: '#817d9a', type: 'cave' },
  { id: 'land', name: '土地の看板', x: 8, y: 9, color: '#d4ab6d', type: 'sign' },
  { id: 'southLand', name: 'ほしぞらの丘', x: 12, y: 28, color: '#b8a1cd', type: 'sign' },
];

export const STAGES = ['はじまりの土地', '小さな家', '小さな村', 'にぎやかな村', '小さな街', '大きな街', '夢の都市', '異世界の楽園'];
