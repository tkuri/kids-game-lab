// Town, jobs, people, underground finds, outfits, pets, recipes and missions.

// ---- underground ----
export const BLOCK_TILES = 3;
export const COLS = 12; // blocks per floor
export const FLOORS_DEEP = 8;
export const TILES = COLS * BLOCK_TILES;
export const ROOM_TILES_H = 3;
export const START_BLOCKS = [4, 5, 6];
export const ENTRANCE_X = 13; // tile of the ladder from the surface

export const ROCKS = [
  { id: 'dirt', name: 'つち', tier: 0, hp: 3 },
  { id: 'dirt', name: 'つち', tier: 0, hp: 3 },
  { id: 'stone', name: 'いし', tier: 1, hp: 4 },
  { id: 'stone', name: 'いし', tier: 1, hp: 4 },
  { id: 'hard', name: 'かたいいわ', tier: 2, hp: 5 },
  { id: 'hard', name: 'かたいいわ', tier: 2, hp: 5 },
  { id: 'rainbow', name: 'にじいろのいわ', tier: 3, hp: 6 },
  { id: 'rainbow', name: 'にじいろのいわ', tier: 3, hp: 6 },
];

// kind: gem / material / fossil / plant / ancient
export const TREASURES = {
  rose_quartz: { name: 'ローズクォーツ', kind: 'gem', price: 80, floors: [0, 2], color: '#f7a8c4' },
  amethyst: { name: 'アメジスト', kind: 'gem', price: 150, floors: [1, 4], color: '#a77ee8' },
  emerald: { name: 'エメラルド', kind: 'gem', price: 250, floors: [2, 5], color: '#43c68a' },
  sapphire: { name: 'サファイア', kind: 'gem', price: 400, floors: [3, 6], color: '#4e7fe6' },
  ruby: { name: 'ルビー', kind: 'gem', price: 600, floors: [4, 7], color: '#e5485f' },
  diamond: { name: 'ダイヤモンド', kind: 'gem', price: 1200, floors: [6, 7], color: '#dff6ff' },
  crystal: { name: 'クリスタル', kind: 'material', price: 200, floors: [2, 7], color: '#c9b4ff' },
  rainbow_shard: { name: 'にじのかけら', kind: 'material', price: 500, floors: [4, 7], color: 'rainbow' },
  star_shard: { name: 'ほしのかけら', kind: 'material', price: 900, floors: [6, 7], color: '#ffe270' },
  ammonite: { name: 'アンモナイト', kind: 'fossil', price: 300, floors: [1, 4], color: '#d8b48a' },
  fish_fossil: { name: 'さかなのかせき', kind: 'fossil', price: 400, floors: [2, 5], color: '#cdb99c' },
  dino_tooth: { name: 'きょうりゅうのは', kind: 'fossil', price: 700, floors: [3, 7], color: '#f1e6cf' },
  bird_fossil: { name: 'とりのかせき', kind: 'fossil', price: 800, floors: [4, 7], color: '#e3d3b5' },
  glow_moss: { name: 'ひかるコケ', kind: 'plant', price: 100, floors: [0, 3], color: '#9cf2a8' },
  star_seed: { name: 'ほしのはなのたね', kind: 'plant', price: 250, floors: [2, 6], color: '#ffd86b' },
  old_coin: { name: 'ふるいコイン', kind: 'ancient', price: 150, floors: [0, 7], color: '#e8c05a' },
  music_box: { name: 'オルゴール', kind: 'ancient', price: 600, floors: [3, 6], color: '#c98a5a' },
  tiny_crown: { name: 'ちいさなおうかん', kind: 'ancient', price: 1500, floors: [5, 7], color: '#ffd23f' },
  flower_seed: { name: 'はなのたね', kind: 'plant', price: 30, floors: null, color: '#a6d36b' },
};

// Natural caves: digging into any block reveals the whole cave as a ready room.
export const CAVES = [
  { id: 'moss', name: 'こけのどうくつ', floor: 1, width: 2, wall: 'cave', light: 'warm', items: ['glow_mush', 'glow_mush'], creature: 'mole', map: true },
  { id: 'crystal', name: 'クリスタルどうくつ', floor: 2, width: 3, wall: 'crystal', light: 'neon', items: ['crystal_big', 'glow_mush'] },
  { id: 'spring', name: 'おんせんどうくつ', floor: 3, width: 2, wall: 'cave', light: 'warm', items: ['hot_spring'] },
  { id: 'fossil', name: 'かせきのどうくつ', floor: 4, width: 3, wall: 'cave', light: 'white', items: ['fossil_display'] },
  { id: 'garden', name: 'ふしぎなにわ', floor: 5, width: 2, wall: 'forest', light: 'pink', items: ['glow_mush', 'glow_mush', 'glow_mush'], creature: 'fuwamoko' },
  { id: 'ruins', name: 'むかしのへや', floor: 6, width: 2, wall: 'castle', light: 'warm', items: ['old_chest'], blueprint: true },
  { id: 'stars', name: 'ほしのどうくつ', floor: 7, width: 3, wall: 'starry', light: 'stars', items: ['star_fountain'], creature: 'dragon' },
];

// Blueprints for the workbench. Found one by one while digging.
export const RECIPES = {
  crystal_lamp: { need: { crystal: 2 } },
  mush_house: { need: { glow_moss: 3 } },
  fossil_frame: { need: { ammonite: 1, fish_fossil: 1 } },
  gem_chandelier: { need: { ruby: 1, sapphire: 1, emerald: 1 } },
  rainbow_sofa: { need: { rainbow_shard: 2, crystal: 1 } },
  star_bed: { need: { star_shard: 1, crystal: 2 } },
};
export const BLUEPRINT_ORDER = ['crystal_lamp', 'mush_house', 'fossil_frame', 'gem_chandelier', 'rainbow_sofa', 'star_bed'];

// ---- town ----
// keeper.hat: the child's drawing has a round cap with a brim; each shop varies it.
export const SHOPS = [
  { id: 'pan', name: 'パンや', icon: '🍞', job: 'pan', awning: ['#f7d56b', '#fff6dc'], wall: '#f3d9b0', keeper: { name: 'ムギさん', hat: 'cap', hatColor: '#fffaf0', apron: '#8a5a3c', hair: '#4a3020', say: 'やきたて パンの いいにおい！' } },
  { id: 'cafe', name: 'カフェ', icon: '☕', job: 'cafe', awning: ['#e98a8a', '#fff1ea'], wall: '#d99b84', keeper: { name: 'モカさん', hat: 'beret', hatColor: '#6b4433', apron: '#3f2b23', hair: '#2d2030', say: 'きょうも ほっと ひといき。' } },
  { id: 'hana', name: 'おはなや', icon: '🌸', job: 'hana', awning: ['#f6a5c0', '#fff0f5'], wall: '#fbe3ea', keeper: { name: 'ハナさん', hat: 'straw', hatColor: '#f0d48a', apron: '#6fb77a', hair: '#7a4a2e', say: 'おはなは えがおの もと！' } },
  { id: 'konbini', name: 'コンビニ', icon: '🏪', job: 'konbini', awning: ['#6cc3a0', '#e9fff5'], wall: '#eef6f2', keeper: { name: 'ピッさん', hat: 'cap', hatColor: '#4aa985', apron: '#4a7fc0', hair: '#1f1f2a', say: 'いらっしゃいませ〜！' } },
  { id: 'ice', name: 'アイスや', icon: '🍦', job: 'ice', awning: ['#9fd6f7', '#fffafc'], wall: '#fde4ef', keeper: { name: 'ミルさん', hat: 'sailor', hatColor: '#ffffff', apron: '#f39ab8', hair: '#e0b25a', say: 'つめた〜くて おいしいよ！' } },
  { id: 'pet', name: 'ペットや', icon: '🐾', job: 'pet', awning: ['#7fd3d0', '#f2fffe'], wall: '#fff3df', keeper: { name: 'ワンタさん', hat: 'ears', hatColor: '#c98d5a', apron: '#5bb1d6', hair: '#5a3a28', say: 'みんな なかよしだよ〜。' } },
  { id: 'fuku', name: 'ふくや', icon: '👗', job: 'fuku', awning: ['#b9a3ef', '#f8f3ff'], wall: '#f2e9ff', keeper: { name: 'リボンさん', hat: 'wide', hatColor: '#3b3355', apron: '#c58be0', hair: '#c45a7a', say: 'きょうの コーデ、すてき！' } },
  { id: 'kagu', name: 'かぐや', icon: '🛋️', job: 'kagu', awning: ['#7eb0e8', '#eef6ff'], wall: '#dce9f6', keeper: { name: 'キノさん', hat: 'helmet', hatColor: '#f4b942', apron: '#3d6fa8', hair: '#3a2a1f', say: 'いい かぐは いいゆめを つくる！' } },
  { id: 'zakka', name: 'ざっかや', icon: '🎀', job: 'zakka', awning: ['#ffb3c9', '#fff7fa'], wall: '#fff0d8', keeper: { name: 'ルルさん', hat: 'beret', hatColor: '#f58fb0', apron: '#f7c6d6', hair: '#6b3f2a', say: 'かわいい もの、いっぱい！' } },
  { id: 'game', name: 'ゲームセンター', icon: '🎮', job: 'game', awning: ['#5b4bb8', '#ff7bd5'], wall: '#2e2a55', keeper: { name: 'ピコさん', hat: 'backcap', hatColor: '#ff5fa8', apron: '#2a2450', hair: '#5ef0ff', say: 'レッツ プレイ！' } },
  { id: 'techno', name: 'テクノや', icon: '💻', job: 'techno', awning: ['#3c3f58', '#5ef0ff'], wall: '#cfd8e6', keeper: { name: 'ギアさん', hat: 'goggles', hatColor: '#3c3f58', apron: '#5b6c88', hair: '#e8e8f0', say: 'ピピッ。さいしんの そうびだよ。' } },
  { id: 'dougu', name: 'どうぐや', icon: '⛏️', job: 'dougu', awning: ['#d9a35f', '#fff3df'], wall: '#e8d2b3', keeper: { name: 'ゴンさん', hat: 'miner', hatColor: '#f7c948', apron: '#8b6a4a', hair: '#3a2a1f', say: 'ほって ほって ほりまくれ！' } },
  { id: 'himitsu', name: 'ひみつのおみせ', icon: '🔮', job: 'himitsu', lv: 4, awning: ['#3a2b6b', '#c9a8ff'], wall: '#4b3b7c', keeper: { name: 'ナゾさん', hat: 'wizard', hatColor: '#4e3a8a', apron: '#2d2152', hair: '#c9c2ff', say: 'ふふふ…めずらしいもの、あるよ。' } },
  { id: 'toy', name: 'おもちゃのやかた', icon: '🤖', job: 'toy', adventure: true, awning: ['#ff9f43', '#fff4e0'], wall: '#ffe2b8', keeper: { name: 'ロボまる', hat: 'robot', hatColor: '#cfd8e6', apron: '#8aa0c0', hair: '#cfd8e6', say: 'たからばこは ボクが まもってるよ！' } },
  { id: 'kuruma', name: 'くるまや', icon: '🚗', job: 'kuruma', awning: ['#ef565f', '#fff8df'], wall: '#a5e4ed',
    keeper: { name: 'ブルンさん', hat: 'cap', hatColor: '#ef565f', apron: '#4689ba', hair: '#754935', say: 'おねだんが たかいほど はやいよ！' } },
];

export const JOBS = {
  zakka: { name: 'おくりものを つつもう', base: 600, howto: 'みほんと おなじ かみ、りぼん、しーるを えらぼう。' },
  techno: { name: 'せんを つなごう', base: 900, howto: 'おなじ いろを なぞって つなごう。せんが まざらないようにね。' },
  dougu: { name: 'どうぐを みがこう', base: 600, howto: 'ちゃいろい さびを こすって ぴかぴかに！' },
  himitsu: { name: 'まほうの くすり', base: 900, howto: 'ひかった じゅんに おしてね。３かい まちがえるまで あそべるよ。' },
  toy: { name: 'ぜんまい あるき', base: 800, howto: 'ぐるぐる まいて はなそう。わの なかで とまれるかな？' },
  kuruma: { name: 'くるまの いろぬり', base: 700, howto: 'えのぐを ふたいろ まぜて、たのまれた いろに ぬろう。' },
  pan: { name: 'パンを ふくろに つめよう', base: 500, howto: 'ちゅうもんの パンを タップして ふくろに いれてね。' },
  cafe: { name: 'ドリンクを つくろう', base: 600, howto: 'じゅんばんに えらんで、ちょうどの ところで とめてね。' },
  hana: { name: 'はなたばを つくろう', base: 600, howto: 'おきゃくさんの いう はなを えらんで たばねよう。' },
  konbini: { name: 'レジで ピッ！', base: 500, howto: 'しょうひんが ひかりの わに きたら タップ！' },
  ice: { name: 'アイスを もろう', base: 700, howto: 'ゆれる アイスを コーンの うえで おとしてね。' },
  pet: { name: 'どうぶつの おせわ', base: 700, howto: 'ふきだしの おねがいに あう どうぐを えらんでね。' },
  fuku: { name: 'にあう ふくを えらぼう', base: 800, howto: 'おきゃくさんの すきを みて コーデしよう。' },
  kagu: { name: 'かぐを くみたてよう', base: 800, howto: 'パーツを ただしい ばしょへ ドラッグ！' },
  game: { name: 'けいひんを ならべよう', base: 800, howto: 'おなじ いろの マシンへ けいひんを いれてね。' },
};

export const RESIDENTS = [
  { id: 'mina', name: 'ミナ', likes: 'cute', look: { hair: 'twin', hairColor: '#e8a33c', top: '#f6a5c0', skin: '#ffe0c8' }, hello: 'ミナだよ。かわいい ものが だいすき！' },
  { id: 'sora', name: 'ソラ', likes: 'cool', look: { hair: 'short', hairColor: '#2d2a3e', top: '#5b7fe0', skin: '#f6d2b4' }, hello: 'ソラ。かっこいい きちって あこがれるな。' },
  { id: 'kota', name: 'コタ', likes: 'fun', look: { hair: 'short', hairColor: '#7a4a2e', top: '#7cc46a', skin: '#ffe3cc' }, hello: 'コタだぜ！ あそべる ものが すき！' },
  { id: 'yume', name: 'ユメ', likes: 'chic', look: { hair: 'long', hairColor: '#3a2a4a', top: '#b9a3ef', skin: '#fde3d0' }, hello: 'ユメです。おしゃれな へや、みてみたいな。' },
  { id: 'pon', name: 'ポンじい', likes: 'cozy', look: { hair: 'bald', hairColor: '#e8e8e8', top: '#c9935e', skin: '#f6d6bd' }, hello: 'ほっほっ。のんびりできる ばしょは いいのう。' },
];

// ---- character customization ----
export const HAIR_STYLES = {
  pony: 'ポニーテール', twin: 'ツインテール', short: 'ショート', bun: 'おだんご', long: 'ロング', side: 'サイドテール',
  longpony: 'ロングポニー', lowtwin: 'ふたつむすび', braids: 'みつあみ', sidebraid: 'かたみつあみ', twinbun: 'おだんごツイン',
  halfup: 'ハーフアップ', bob: 'ボブ', wave: 'ふわふわロング', hime: 'おひめさま', drill: 'くるくるロール', sprout: 'ちょこんむすび',
  mash: 'マッシュ', wolf: 'ウルフ', spiky: 'ツンツン', afro: 'もこもこ',
};
export const HAIR_COLORS = [
  '#6b4128', '#2b2230', '#a8693a', '#e3b04b', '#f6dfa0', '#d95b43', '#f49ac1', '#e0528f',
  '#a98be8', '#5b4bb0', '#6bb8e8', '#2f6fb5', '#7fd1b0', '#d9dbe8',
];
// color: the colour a garment is first worn in. Any other colour can be picked afterwards.
export const OUTFITS = {
  hoodie: { name: 'パーカー', price: 0, shop: 'fuku', style: 'cute', color: '#fff4e6' },
  tee: { name: 'Tシャツ', price: 300, shop: 'fuku', style: 'fun', color: '#8cc8f2' },
  border: { name: 'しましまシャツ', price: 400, shop: 'fuku', style: 'cute', color: '#ec6f6f' },
  dress: { name: 'ワンピース', price: 800, shop: 'fuku', style: 'cute', color: '#f6a5c0' },
  overall: { name: 'オーバーオール', price: 700, shop: 'fuku', style: 'cozy', color: '#5f8fd0' },
  pajama: { name: 'パジャマ', price: 500, shop: 'fuku', style: 'cozy', color: '#b9a3ef' },
  jersey: { name: 'ジャージ', price: 600, shop: 'fuku', style: 'cool', color: '#d9475a' },
  soccer: { name: 'サッカーふく', price: 700, shop: 'fuku', style: 'cool', color: '#3f7fe0' },
  sailor: { name: 'セーラーふく', price: 900, shop: 'fuku', style: 'cute', color: '#3f5a9c' },
  blazer: { name: 'ブレザー', price: 1000, shop: 'fuku', style: 'chic', color: '#3b4a78' },
  jacket: { name: 'ジャケット', price: 1200, shop: 'fuku', style: 'cool', color: '#ec6f6f' },
  strawberry: { name: 'いちごワンピース', price: 1200, shop: 'fuku', style: 'cute', color: '#ee5468' },
  frill: { name: 'フリルワンピース', price: 1500, shop: 'fuku', style: 'cute', color: '#b9a3ef' },
  yukata: { name: 'ゆかた', price: 1600, shop: 'fuku', style: 'chic', color: '#4a62b8' },
  ballet: { name: 'バレリーナ', price: 1800, shop: 'fuku', style: 'cute', color: '#ffb6d3' },
  gown: { name: 'ドレス', price: 2000, shop: 'fuku', style: 'chic', color: '#8cc8f2' },
  idol: { name: 'アイドル', price: 2800, shop: 'fuku', style: 'cute', color: '#ff7bb5' },
  swim: { name: 'みずぎ', price: 600, shop: 'fuku', style: 'fun', color: '#8fdcc0' },
  kuma: { name: 'くまの きぐるみ', price: 1400, shop: 'zakka', style: 'cozy', color: '#c08a58' },
  explorer: { name: 'たんけんふく', price: 900, shop: 'dougu', style: 'cool', color: '#b48a55' },
  pirate: { name: 'かいぞく', price: 1800, shop: 'dougu', style: 'cool', color: '#b8374a' },
  ninja: { name: 'にんじゃ', price: 2000, shop: 'dougu', style: 'cool', color: '#3c3f66' },
  detective: { name: 'たんてい', price: 1600, shop: 'zakka', style: 'chic', color: '#b98a55' },
  future: { name: 'きんみらいスーツ', price: 2500, shop: 'techno', style: 'cool', color: '#e8eef8' },
  space: { name: 'うちゅうふく', price: 3000, shop: 'techno', style: 'cool', color: '#f2f5fb' },
  hero: { name: 'ヒーロー', price: 3500, shop: 'techno', style: 'cool', color: '#e5485f' },
  witch: { name: 'まほうつかい', price: 3200, shop: 'himitsu', style: 'cute', color: '#6a4bb0' },
  fairy: { name: 'ようせい', price: 3800, shop: 'himitsu', style: 'cute', color: '#9be0b4' },
  knight: { name: 'きし', price: 4500, shop: 'himitsu', style: 'cool', color: '#b9c6dc' },
  uniform_pan: { name: 'パンやの せいふく', job: 'pan', color: '#d99a4e' },
  uniform_cafe: { name: 'カフェの せいふく', job: 'cafe', color: '#6b4433' },
  uniform_hana: { name: 'おはなやの エプロン', job: 'hana', color: '#6fb77a' },
  uniform_ice: { name: 'アイスやの せいふく', job: 'ice', color: '#f39ab8' },
  uniform_game: { name: 'ゲーセンの ジャンパー', job: 'game', color: '#5b4bb8' },
};
export const OUTFIT_COLORS = [
  '#fff4e6', '#f6a5c0', '#ff7bb5', '#ec6f6f', '#f59a4e', '#f7d56b', '#8fd47a', '#8fdcc0',
  '#8cc8f2', '#3f7fe0', '#b9a3ef', '#6a4bb0', '#a87a50', '#3c3f58',
];
export const ACCESSORIES = {
  none: { name: 'なし', price: 0 },
  ribbon: { name: 'リボン', price: 200, shop: 'fuku' },
  star_clip: { name: 'ほしの ピン', price: 250, shop: 'fuku' },
  cap: { name: 'ぼうし', price: 300, shop: 'fuku' },
  beret: { name: 'ベレーぼう', price: 400, shop: 'fuku' },
  straw: { name: 'むぎわらぼうし', price: 400, shop: 'hana' },
  helmet: { name: 'ライトヘルメット', price: 600, shop: 'dougu' },
  pirate_hat: { name: 'かいぞくぼうし', price: 900, shop: 'dougu' },
  glasses: { name: 'メガネ', price: 300, shop: 'fuku' },
  goggles: { name: 'ゴーグル', price: 700, shop: 'techno' },
  crown: { name: 'ティアラ', price: 1500, shop: 'himitsu' },
  witch_hat: { name: 'まほうの ぼうし', price: 1600, shop: 'himitsu' },
  headphones: { name: 'ヘッドホン', price: 800, shop: 'techno' },
  cat_ears: { name: 'ねこみみ', price: 500, shop: 'zakka' },
  rabbit_ears: { name: 'うさみみ', price: 500, shop: 'zakka' },
  bear_ears: { name: 'くまみみ', price: 500, shop: 'zakka' },
  flower: { name: 'はなかざり', price: 250, shop: 'hana' },
};
export const SHOES = {
  sneakers: { name: 'スニーカー', price: 0 },
  loafers: { name: 'ローファー', price: 400, shop: 'fuku' },
  ribbon: { name: 'リボンぐつ', price: 500, shop: 'fuku' },
  boots: { name: 'ブーツ', price: 600, shop: 'fuku' },
  rocket: { name: 'ロケットぐつ', price: 1800, shop: 'techno' },
};

export const PETS = {
  dog: { name: 'いぬ', price: 1500, shop: 'pet', color: '#e0b07a' },
  cat: { name: 'ねこ', price: 1500, shop: 'pet', color: '#f3a65a' },
  rabbit: { name: 'うさぎ', price: 1200, shop: 'pet', color: '#f6f0ea' },
  hamster: { name: 'ハムスター', price: 800, shop: 'pet', color: '#f0c48c' },
  bird: { name: 'ことり', price: 900, shop: 'pet', color: '#8fd3f0' },
  robot: { name: 'おてつだいロボ', price: 5000, shop: 'techno', color: '#cfd8e6' },
  mole: { name: 'もぐら', found: true, color: '#9a7458' },
  fuwamoko: { name: 'ふわもこ', found: true, color: '#e9d8ff' },
  dragon: { name: 'こドラゴン', found: true, color: '#8edb8a' },
};
export const MAX_PETS = 8;

// Cooking: any 2 ingredients make something; known pairs make named dishes.
export const INGREDIENTS = {
  egg: { name: 'たまご', color: '#fff3d0' },
  milk: { name: 'ミルク', color: '#ffffff' },
  flour: { name: 'こむぎこ', color: '#f3e3c3' },
  strawberry: { name: 'いちご', color: '#ef4f64' },
  choco: { name: 'チョコ', color: '#7a4a2e' },
  apple: { name: 'りんご', color: '#e85a4f' },
  rice: { name: 'ごはん', color: '#fbfbf5' },
  carrot: { name: 'にんじん', color: '#f08a3a' },
};
export const DISHES = {
  'egg+flour': 'パンケーキ',
  'flour+strawberry': 'いちごタルト',
  'choco+milk': 'ホットココア',
  'milk+strawberry': 'いちごミルク',
  'apple+flour': 'アップルパイ',
  'egg+rice': 'オムライス',
  'carrot+rice': 'カレーライス',
  'choco+flour': 'チョコクッキー',
  'apple+milk': 'りんごスムージー',
  'egg+milk': 'プリン',
  'choco+strawberry': 'チョコいちご',
  'carrot+egg': 'にんじんオムレツ',
};

export const BASE_LEVELS = [
  { lv: 1, name: 'ちいさな ちかしつ', need: 0 },
  { lv: 2, name: 'かわいい マイルーム', need: 30 },
  { lv: 3, name: 'へやが いっぱいの きち', need: 50 },
  { lv: 4, name: 'あそびばの ある きち', need: 80 },
  { lv: 5, name: 'おおきな ちかハウス', need: 120 },
  { lv: 6, name: 'しかけ いっぱいの きち', need: 170 },
  { lv: 7, name: 'ごうかな ちかタウン', need: 230 },
  { lv: 8, name: 'ゆめの ちかワールド', need: 300 },
];

// Missions are a gentle guide, never required. check() is in sim/progress.js.
export const MISSIONS = [
  { id: 'first_job', text: 'はじめて おしごとを しよう', reward: { money: 300 } },
  { id: 'buy_plush', text: 'ぬいぐるみを かおう', reward: { item: 'cushion' } },
  { id: 'place_3', text: 'かぐを 3こ おいてみよう', reward: { money: 200 } },
  { id: 'wallpaper', text: 'かべがみを かえてみよう', reward: { money: 200 } },
  { id: 'dig_first', text: 'ちかを ほってみよう', reward: { treasure: 'rose_quartz' } },
  { id: 'new_room', text: 'あたらしい へやを つくろう', reward: { money: 400 } },
  { id: 'buy_car', text: 'くるまを かおう', reward: { money: 300 } },
  { id: 'drive_car', text: 'くるまで まちを はしろう', reward: { money: 500 } },
  { id: 'sky_visit', text: 'そらの ひみつきちへ のぼろう', reward: { money: 500 } },
  { id: 'sky_fly', text: 'くもの いえを うごかそう', reward: { item: 'star_lamp' } },
  { id: 'sky_expand', text: 'くもを ひろげて へやを ふやそう', reward: { money: 1000 } },
  { id: 'cute_room', text: 'かわいい しんしつを つくろう（かわいさ 10）', reward: { item: 'plush_bunny' } },
  { id: 'floor2', text: 'ちか2かいへ いこう', reward: { connector: 'ladder' } },
  { id: 'chest', text: 'ちかで たからばこを みつけよう', reward: { money: 500 } },
  { id: 'play_room', text: 'あそべる かぐで あそぼう', reward: { money: 300 } },
  { id: 'jobs_3', text: '3つの おみせで はたらこう', reward: { money: 600 } },
  { id: 'own_shop', text: 'じぶんの おみせを ひらこう', reward: { money: 500 } },
  { id: 'own_goods', text: 'うるものを 3つ かこう', reward: { money: 300 } },
  { id: 'own_staff', text: 'てんいんさんを やとおう', reward: { money: 1000 } },
  { id: 'cave', text: 'どうくつを はっけんしよう', reward: { money: 500 } },
  { id: 'pet', text: 'ペットと くらそう', reward: { item: 'pet_bowl' } },
  { id: 'dress', text: 'きがえて みよう', reward: { item: 'ribbon' } },
  { id: 'game_room', text: 'ゲームルームを つくろう', reward: { money: 800 } },
  { id: 'invite', text: 'ともだちを しょうたいしよう', reward: { item: 'teaset' } },
  { id: 'photo', text: 'しゃしんを とろう', reward: { item: 'photo_frame' } },
  { id: 'cool_room', text: 'かっこいい しれいしつを つくろう（かっこよさ 12）', reward: { money: 1200 } },
  { id: 'floor4', text: 'ちか4かいまで ほろう', reward: { money: 1500 } },
  { id: 'shard', text: 'にじのかけらを みつけよう', reward: { money: 1000 } },
  { id: 'jobs_all', text: 'すべての おみせで はたらこう', reward: { money: 3000 } },
  { id: 'gadget', text: 'ひみつの しかけを つくろう', reward: { money: 1000 } },
  { id: 'rooms_8', text: 'へやを 8こ つくろう', reward: { money: 2000 } },
  { id: 'fun_big', text: 'ちかに おおきな あそびばを つくろう（わくわく 40）', reward: { money: 3000 } },
  { id: 'deepest', text: 'いちばん ふかい ちか8かいへ', reward: { money: 5000 } },
];
