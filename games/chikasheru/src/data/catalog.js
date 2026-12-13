// Furniture, room styles, connectors and tools.
// stats order: [かわいさ, かっこよさ, おしゃれ, くつろぎ, わくわく, めずらしさ]
// layer: main(床に立つ) / back(かべ) / ceil(てんじょう) / rug(ゆか)
// kind: floor(床だけ) / small(床か、台の上)

export const STAT_KEYS = ['cute', 'cool', 'chic', 'cozy', 'fun', 'rare'];
export const STAT_LABELS = {
  cute: 'かわいさ',
  cool: 'かっこよさ',
  chic: 'おしゃれ',
  cozy: 'くつろぎ',
  fun: 'わくわく',
  rare: 'めずらしさ',
};
export const STAT_ICONS = { cute: '♥', cool: '⚡', chic: '✿', cozy: '☁', fun: '★', rare: '◆' };

export const PALETTE = {
  pink: { main: '#f6a5c0', light: '#fdd7e4', dark: '#d9739a', name: 'ピンク' },
  peach: { main: '#f8b98f', light: '#fde0c9', dark: '#de8a5c', name: 'ピーチ' },
  yellow: { main: '#f7d56b', light: '#fcecb3', dark: '#d9ab32', name: 'きいろ' },
  mint: { main: '#8fdcc0', light: '#cdf3e4', dark: '#4fb293', name: 'ミント' },
  sky: { main: '#8cc8f2', light: '#cfe8fb', dark: '#4f97cf', name: 'みずいろ' },
  lavender: { main: '#b9a3ef', light: '#e0d6fa', dark: '#8a6cd6', name: 'ラベンダー' },
  white: { main: '#f4efe8', light: '#ffffff', dark: '#cfc5b8', name: 'しろ' },
  wood: { main: '#c9935e', light: '#e6bd8d', dark: '#946238', name: 'き' },
  black: { main: '#3c3f58', light: '#5d6383', dark: '#24263a', name: 'くろ' },
  red: { main: '#ec6f6f', light: '#f8b0ad', dark: '#c34a4f', name: 'あか' },
  blue: { main: '#5b7fe0', light: '#9bb3f2', dark: '#3a59b5', name: 'あお' },
  green: { main: '#7cc46a', light: '#bde5ad', dark: '#4f9a45', name: 'みどり' },
  gold: { main: '#f2c14e', light: '#fbe3a0', dark: '#c99227', name: 'きんいろ' },
  neon: { main: '#5ef0ff', light: '#c4fbff', dark: '#b46cff', name: 'ネオン' },
};

export const THEMES = {
  pink: 'ふわふわピンク',
  natural: 'ナチュラル',
  cafe: 'おしゃれカフェ',
  gaming: 'ゲーミング',
  future: 'きんみらい',
  princess: 'おひめさま',
  space: 'うちゅうきち',
  ocean: 'うみのせかい',
  magic: 'まほうのもり',
  candy: 'おかしのくに',
};

// Main axis a theme leans toward, used for the small "theme set" bonus.
export const THEME_AXIS = {
  pink: 'cute', natural: 'cozy', cafe: 'chic', gaming: 'cool', future: 'cool',
  princess: 'chic', space: 'cool', ocean: 'chic', magic: 'rare', candy: 'cute',
};

const SHOP_COLORS = {
  basic: ['wood', 'white', 'pink', 'sky', 'mint', 'black'],
  cute: ['pink', 'lavender', 'peach', 'yellow', 'mint', 'sky'],
  cool: ['black', 'blue', 'neon', 'lavender', 'red', 'white'],
  bright: ['red', 'yellow', 'green', 'sky', 'pink', 'lavender'],
};

function item(id, name, shop, price, opts) {
  return {
    id, name, shop, price,
    layer: 'main', kind: 'floor', w: 1, h: 1, surface: false,
    colors: ['wood'], stats: [0, 0, 0, 0, 0, 0], theme: null,
    play: null, tags: [], lv: 1, draw: id,
    ...opts,
  };
}

export const FURNITURE = Object.fromEntries([
  // --- かぐや（家具） ---
  item('bed_small', 'ちいさなベッド', 'kagu', 600, { w: 2, surface: true, colors: SHOP_COLORS.basic, stats: [1, 0, 0, 3, 0, 0], theme: 'natural', play: 'sleep', tags: ['bed'], draw: 'bed' }),
  item('helm', 'そうじゅうかん', 'found', 0, { w: 2, colors: ['wood'], play: 'fly' }),
  item('job_board', 'おしごとボード', 'found', 0, { layer: 'back', w: 2, colors: ['wood'], play: 'jobs' }),
  item('bed_big', 'おおきなベッド', 'kagu', 1000, { w: 3, surface: true, colors: SHOP_COLORS.basic, stats: [2, 0, 1, 4, 0, 0], play: 'sleep', tags: ['bed'], draw: 'bed' }),
  item('bed_princess', 'おひめさまベッド', 'kagu', 2400, { w: 3, h: 2, colors: ['pink', 'lavender', 'white', 'gold'], stats: [4, 0, 3, 3, 0, 1], theme: 'princess', play: 'sleep', tags: ['bed'], lv: 3 }),
  item('bed_capsule', 'カプセルベッド', 'techno', 2200, { w: 3, colors: ['white', 'black', 'neon'], stats: [0, 4, 1, 2, 1, 0], theme: 'future', play: 'sleep', tags: ['bed'], lv: 3 }),
  item('bed_bunk', '2だんベッド', 'kagu', 1500, { w: 2, h: 2, colors: SHOP_COLORS.basic, stats: [1, 1, 0, 2, 2, 0], play: 'sleep', tags: ['bed'], lv: 2 }),
  item('sofa', 'ソファ', 'kagu', 900, { w: 2, colors: SHOP_COLORS.basic.concat(['red', 'green']), stats: [1, 0, 1, 3, 0, 0], play: 'sit' }),
  item('sofa_heart', 'ハートのソファ', 'zakka', 1300, { w: 2, colors: ['pink', 'red', 'lavender', 'peach'], stats: [4, 0, 1, 2, 0, 0], theme: 'pink', play: 'sit' }),
  item('chair', 'イス', 'kagu', 300, { colors: SHOP_COLORS.basic, stats: [0, 0, 1, 1, 0, 0], theme: 'natural', play: 'sit' }),
  item('table', 'テーブル', 'kagu', 500, { w: 2, surface: true, colors: SHOP_COLORS.basic, stats: [0, 0, 1, 1, 0, 0], theme: 'natural' }),
  item('desk', 'つくえ', 'kagu', 700, { w: 2, surface: true, colors: SHOP_COLORS.basic, stats: [0, 1, 1, 1, 0, 0], tags: ['study'] }),
  item('shelf', 'たな', 'kagu', 600, { h: 2, surface: true, colors: SHOP_COLORS.basic, stats: [0, 0, 1, 1, 0, 0] }),
  item('bookshelf', 'ほんだな', 'kagu', 900, { w: 2, h: 2, colors: ['wood', 'white', 'black', 'pink'], stats: [0, 1, 2, 1, 1, 0], theme: 'natural', play: 'read', tags: ['study'] }),
  item('wardrobe', 'クローゼット', 'kagu', 1400, { w: 2, h: 2, colors: SHOP_COLORS.basic, stats: [1, 0, 2, 0, 1, 0], play: 'dress', tags: ['closet'] }),
  item('dresser', 'ドレッサー', 'fuku', 1100, { h: 2, colors: ['pink', 'white', 'lavender', 'wood'], stats: [2, 0, 2, 0, 0, 0], theme: 'princess', play: 'dress', tags: ['closet'] }),
  item('chest', 'たからばこ', 'kagu', 400, { surface: true, colors: ['wood', 'pink', 'black', 'gold'], stats: [0, 0, 0, 0, 1, 0], play: 'chest' }),
  item('kitchen', 'キッチン', 'kagu', 1800, { w: 2, surface: true, colors: ['white', 'mint', 'pink', 'wood', 'black'], stats: [0, 0, 1, 2, 1, 0], play: 'cook', tags: ['kitchen'], lv: 2 }),
  item('fridge', 'れいぞうこ', 'kagu', 900, { h: 2, colors: ['white', 'mint', 'pink', 'sky', 'black'], stats: [0, 0, 0, 1, 0, 0], tags: ['kitchen'], lv: 2 }),
  item('bath', 'おふろ', 'kagu', 2000, { w: 2, colors: ['white', 'pink', 'sky', 'gold'], stats: [1, 0, 1, 4, 0, 0], play: 'bath', tags: ['bath'], lv: 2 }),
  item('workbench', 'こうさくだい', 'dougu', 1200, { w: 2, surface: true, colors: ['wood', 'black', 'mint'], stats: [0, 1, 0, 0, 2, 0], play: 'craft', tags: ['workshop'] }),
  item('tv', 'テレビ', 'techno', 1000, { kind: 'small', colors: ['black', 'white', 'pink', 'sky'], stats: [0, 1, 0, 1, 2, 0], play: 'tv' }),
  item('piano', 'ピアノ', 'kagu', 2600, { w: 2, colors: ['black', 'white', 'pink'], stats: [0, 1, 3, 1, 1, 0], play: 'piano', tags: ['music'], lv: 2 }),
  item('lamp_floor', 'スタンドライト', 'kagu', 400, { h: 2, colors: SHOP_COLORS.basic, stats: [0, 0, 1, 1, 0, 0], play: 'toggle' }),
  item('lamp_table', 'テーブルランプ', 'kagu', 250, { kind: 'small', colors: ['yellow', 'wood', 'white', 'pink', 'sky', 'black'], stats: [0, 0, 1, 1, 0, 0], play: 'toggle' }),
  item('clock', 'かべどけい', 'kagu', 300, { layer: 'back', colors: ['wood', 'pink', 'black', 'white'], stats: [0, 0, 1, 0, 0, 0] }),
  item('window', 'じんこうまど', 'kagu', 400, { layer: 'back', colors: ['sky', 'black', 'blue', 'green', 'peach'], stats: [0, 0, 1, 2, 0, 0], tags: ['window'] }),
  item('curtain', 'カーテン', 'zakka', 500, { layer: 'back', w: 2, h: 2, colors: SHOP_COLORS.cute.concat(['blue']), stats: [1, 0, 1, 1, 0, 0] }),
  item('poster', 'ポスター', 'zakka', 200, { layer: 'back', colors: ['pink', 'blue', 'neon', 'yellow', 'mint', 'lavender'], stats: [1, 1, 0, 0, 1, 0] }),
  item('wall_shelf', 'かべのたな', 'zakka', 350, { layer: 'back', w: 2, colors: SHOP_COLORS.basic, stats: [0, 0, 2, 0, 0, 0] }),
  item('neon', 'ネオンサイン', 'techno', 900, { layer: 'back', w: 2, colors: ['neon', 'pink', 'lavender', 'yellow', 'red'], stats: [1, 3, 1, 0, 1, 0], theme: 'gaming' }),
  item('rug_round', 'まるいラグ', 'zakka', 300, { layer: 'rug', w: 2, colors: SHOP_COLORS.cute.concat(['blue', 'black']), stats: [1, 0, 1, 1, 0, 0] }),
  item('rug_long', 'ながいラグ', 'zakka', 400, { layer: 'rug', w: 3, colors: SHOP_COLORS.cute.concat(['red', 'black']), stats: [0, 0, 2, 1, 0, 0] }),
  item('lamp_pendant', 'ペンダントライト', 'kagu', 250, { layer: 'ceil', colors: ['wood', 'yellow', 'black', 'white', 'pink'], stats: [0, 0, 1, 1, 0, 0] }),
  item('chandelier', 'シャンデリア', 'himitsu', 3000, { layer: 'ceil', w: 2, colors: ['gold', 'white', 'pink'], stats: [2, 1, 4, 0, 0, 1], theme: 'princess', lv: 3 }),
  item('fairy_lights', 'ガーランドライト', 'zakka', 600, { layer: 'ceil', w: 3, colors: ['yellow', 'pink', 'neon', 'mint'], stats: [2, 0, 1, 1, 0, 0] }),
  item('disco', 'ミラーボール', 'game', 2500, { layer: 'ceil', colors: ['white', 'gold', 'pink'], stats: [0, 2, 1, 0, 3, 0], play: 'dance', tags: ['dance'], lv: 2 }),
  item('hanging_plant', 'つりはち', 'hana', 300, { layer: 'ceil', colors: ['green', 'pink', 'yellow'], stats: [0, 0, 1, 2, 0, 0], theme: 'natural' }),

  // --- ざっかや（かわいい雑貨） ---
  item('plush_bear', 'くまのぬいぐるみ', 'zakka', 200, { kind: 'small', colors: ['wood', 'pink', 'white', 'lavender'], stats: [3, 0, 0, 1, 0, 0], theme: 'pink' }),
  item('plush_bunny', 'うさぎのぬいぐるみ', 'zakka', 200, { kind: 'small', colors: ['white', 'pink', 'lavender', 'yellow'], stats: [3, 0, 0, 1, 0, 0], theme: 'pink' }),
  item('plush_big', 'おおきなくま', 'zakka', 700, { colors: ['wood', 'pink', 'white'], stats: [4, 0, 0, 2, 0, 0], theme: 'pink' }),
  item('ribbon', 'リボンかざり', 'zakka', 250, { layer: 'back', colors: ['pink', 'red', 'lavender', 'sky', 'gold'], stats: [2, 0, 1, 0, 0, 0], theme: 'pink' }),
  item('heart_mirror', 'ハートのかがみ', 'zakka', 600, { layer: 'back', colors: ['pink', 'gold', 'white'], stats: [3, 0, 1, 0, 0, 0], theme: 'pink', play: 'dress', tags: ['closet'] }),
  item('cake_stand', 'ケーキスタンド', 'pan', 350, { kind: 'small', colors: ['pink', 'white', 'mint'], stats: [2, 0, 1, 0, 0, 0], theme: 'cafe', tags: ['cafe'] }),
  item('teaset', 'ティーセット', 'cafe', 300, { kind: 'small', colors: ['white', 'pink', 'sky', 'gold'], stats: [1, 0, 2, 1, 0, 0], theme: 'cafe', tags: ['cafe'] }),
  item('vase', 'はなびん', 'hana', 250, { kind: 'small', colors: ['pink', 'yellow', 'sky', 'lavender', 'red'], stats: [1, 0, 1, 1, 0, 0], theme: 'natural' }),
  item('star_lamp', 'ほしのランプ', 'zakka', 350, { kind: 'small', colors: ['yellow', 'pink', 'sky', 'lavender'], stats: [2, 0, 0, 1, 0, 0], play: 'toggle' }),
  item('cushion', 'クッション', 'zakka', 150, { kind: 'small', colors: SHOP_COLORS.cute, stats: [1, 0, 0, 1, 0, 0] }),
  item('photo_frame', 'しゃしんたて', 'zakka', 200, { kind: 'small', colors: ['wood', 'pink', 'gold', 'white'], stats: [1, 0, 1, 1, 0, 0] }),

  // --- テクノや（かっこいい） ---
  item('pc_desk', 'ゲーミングデスク', 'techno', 1200, { w: 2, surface: true, colors: ['black', 'white', 'neon'], stats: [0, 2, 1, 0, 0, 0], theme: 'gaming', tags: ['game'] }),
  item('pc', 'ゲーミングPC', 'techno', 2500, { kind: 'small', colors: ['neon', 'pink', 'red', 'mint'], stats: [0, 4, 0, 0, 2, 0], theme: 'gaming', play: 'game', tags: ['game'] }),
  item('gaming_chair', 'ゲーミングチェア', 'techno', 1200, { colors: ['black', 'pink', 'red', 'blue', 'lavender'], stats: [0, 3, 0, 1, 1, 0], theme: 'gaming', play: 'sit' }),
  item('game_console', 'ゲームき', 'game', 1500, { kind: 'small', colors: ['white', 'pink', 'blue', 'red'], stats: [1, 1, 0, 0, 3, 0], play: 'game', tags: ['game'] }),
  item('arcade', 'アーケードゲーム', 'game', 3200, { h: 2, colors: ['red', 'blue', 'pink', 'black'], stats: [0, 2, 0, 0, 4, 0], theme: 'gaming', play: 'game', tags: ['game'], lv: 2 }),
  item('monitor_wall', 'おおきなモニター', 'techno', 1800, { layer: 'back', w: 2, colors: ['neon', 'blue', 'mint'], stats: [0, 3, 1, 0, 1, 0], theme: 'future', play: 'radar', tags: ['command'], lv: 2 }),
  item('command_desk', 'しれいデスク', 'techno', 4000, { w: 3, colors: ['black', 'white', 'blue'], stats: [0, 5, 1, 0, 2, 1], theme: 'future', play: 'radar', tags: ['command'], lv: 3 }),
  item('robot_deco', 'ロボットのもけい', 'techno', 900, { kind: 'small', colors: ['white', 'sky', 'red', 'black'], stats: [1, 2, 0, 0, 1, 0], theme: 'future' }),
  item('holo_globe', 'ホログラムちきゅうぎ', 'techno', 2200, { kind: 'small', colors: ['neon', 'blue', 'mint'], stats: [0, 3, 1, 0, 1, 1], theme: 'space', tags: ['space'], lv: 2 }),
  item('crystal_tank', 'ひかるタンク', 'techno', 3500, { h: 2, colors: ['lavender', 'neon', 'mint', 'pink'], stats: [0, 3, 1, 0, 1, 2], theme: 'future', lv: 3 }),
  item('speaker', 'スピーカー', 'techno', 800, { colors: ['black', 'white', 'neon'], stats: [0, 2, 1, 0, 1, 0], play: 'music', tags: ['music'] }),
  item('screen', 'えいがスクリーン', 'techno', 3500, { layer: 'back', w: 3, h: 2, colors: ['black', 'red', 'blue'], stats: [0, 1, 1, 1, 3, 0], play: 'movie', tags: ['movie'], lv: 2 }),
  item('theater_seat', 'えいがかんのイス', 'kagu', 1200, { w: 2, colors: ['red', 'blue', 'black', 'pink'], stats: [0, 1, 1, 2, 1, 0], play: 'sit', tags: ['movie'], lv: 2 }),
  item('telescope', 'ぼうえんきょう', 'techno', 2500, { h: 2, colors: ['blue', 'white', 'gold'], stats: [0, 2, 1, 0, 1, 1], theme: 'space', play: 'stars', tags: ['space'], lv: 2 }),
  item('rocket', 'ロケットのもけい', 'techno', 2800, { h: 2, colors: ['white', 'red', 'sky', 'lavender'], stats: [1, 3, 0, 0, 2, 0], theme: 'space', tags: ['space'], lv: 3 }),

  // --- おはなや（ガーデン） ---
  item('plant', 'かんようしょくぶつ', 'hana', 300, { colors: ['green', 'wood', 'white', 'pink'], stats: [0, 0, 1, 2, 0, 0], theme: 'natural' }),
  item('plant_big', 'おおきな き', 'hana', 900, { h: 2, colors: ['green', 'wood', 'white'], stats: [0, 0, 1, 3, 0, 0], theme: 'natural' }),
  item('planter', 'プランター', 'hana', 400, { colors: ['wood', 'pink', 'white', 'sky'], stats: [1, 0, 0, 1, 1, 0], theme: 'natural', play: 'grow', tags: ['garden'] }),
  item('flowerbed', 'はなだん', 'hana', 700, { w: 2, colors: ['wood', 'pink', 'white'], stats: [2, 0, 1, 1, 1, 0], theme: 'natural', play: 'grow', tags: ['garden'] }),
  item('aquarium', 'おおきなすいそう', 'hana', 3000, { w: 2, colors: ['sky', 'blue', 'mint'], stats: [1, 1, 3, 2, 1, 1], theme: 'ocean', tags: ['ocean'], lv: 2 }),
  item('mushroom_lamp', 'キノコランプ', 'hana', 500, { kind: 'small', colors: ['red', 'pink', 'lavender', 'neon'], stats: [2, 0, 0, 1, 0, 1], theme: 'magic', play: 'toggle' }),
  item('shell_deco', 'かいがらのかざり', 'hana', 300, { layer: 'back', colors: ['pink', 'white', 'sky'], stats: [1, 0, 1, 0, 0, 0], theme: 'ocean' }),

  // --- ペットや ---
  item('pet_bed', 'ペットベッド', 'pet', 500, { colors: SHOP_COLORS.cute, stats: [2, 0, 0, 1, 0, 0], tags: ['pet'] }),
  item('cat_tower', 'キャットタワー', 'pet', 1200, { h: 2, colors: ['wood', 'pink', 'white'], stats: [1, 0, 0, 0, 2, 0], tags: ['pet'] }),
  item('pet_toy', 'ボール', 'pet', 150, { kind: 'small', colors: SHOP_COLORS.bright, stats: [1, 0, 0, 0, 1, 0], tags: ['pet'] }),
  item('pet_bowl', 'ごはんざら', 'pet', 120, { kind: 'small', colors: SHOP_COLORS.cute, stats: [1, 0, 0, 0, 0, 0], tags: ['pet'] }),

  // --- アイスや（おかしのくに） ---
  item('candy_lamp', 'キャンディランプ', 'ice', 900, { h: 2, colors: ['pink', 'mint', 'yellow', 'lavender'], stats: [3, 0, 0, 0, 1, 0], theme: 'candy', play: 'toggle' }),
  item('ice_sofa', 'アイスのソファ', 'ice', 1600, { w: 2, colors: ['pink', 'mint', 'yellow', 'wood'], stats: [4, 0, 0, 1, 2, 0], theme: 'candy', play: 'sit' }),
  item('donut_rug', 'ドーナツラグ', 'ice', 500, { layer: 'rug', w: 2, colors: ['pink', 'wood', 'mint', 'lavender'], stats: [2, 0, 0, 0, 1, 0], theme: 'candy' }),

  // --- カフェ・パンや ---
  item('cafe_counter', 'カフェカウンター', 'cafe', 3000, { w: 3, surface: true, colors: ['wood', 'white', 'mint', 'pink', 'black'], stats: [0, 0, 3, 1, 1, 0], theme: 'cafe', play: 'cafe', tags: ['cafe'], lv: 2 }),
  item('cafe_table', 'カフェテーブル', 'cafe', 450, { surface: true, colors: ['wood', 'white', 'black', 'pink'], stats: [0, 0, 2, 0, 0, 0], theme: 'cafe', tags: ['cafe'] }),
  item('coffee_machine', 'コーヒーマシン', 'cafe', 900, { kind: 'small', colors: ['black', 'white', 'red', 'mint'], stats: [0, 1, 2, 0, 0, 0], theme: 'cafe', tags: ['cafe'] }),
  item('cafe_sign', 'カフェのこくばん', 'cafe', 400, { layer: 'back', colors: ['black', 'green', 'wood'], stats: [0, 0, 2, 0, 0, 0], theme: 'cafe', tags: ['cafe'] }),
  item('bread_basket', 'パンかご', 'pan', 200, { kind: 'small', colors: ['wood', 'pink', 'white'], stats: [1, 0, 0, 2, 0, 0], theme: 'cafe' }),
  item('oven', 'パンがま', 'pan', 2400, { w: 2, h: 2, colors: ['red', 'white', 'wood'], stats: [0, 0, 1, 3, 1, 0], play: 'cook', tags: ['kitchen'], lv: 2 }),

  // --- どうぐや（あそび設備） ---
  item('pool', 'プール', 'dougu', 8000, { w: 4, colors: ['sky', 'mint', 'pink', 'lavender'], stats: [1, 1, 1, 2, 4, 0], theme: 'ocean', play: 'swim', tags: ['pool'], lv: 2 }),
  item('trampoline', 'トランポリン', 'dougu', 1500, { w: 2, colors: SHOP_COLORS.bright, stats: [1, 0, 0, 0, 3, 0], play: 'bounce', tags: ['play'] }),
  item('dance_floor', 'ダンスフロア', 'game', 4000, { layer: 'rug', w: 3, colors: ['neon', 'pink', 'gold'], stats: [0, 2, 1, 0, 3, 0], play: 'dance', tags: ['dance'], lv: 2 }),

  // --- ひみつのおみせ ---
  item('warp_gate', 'ワープゲート', 'himitsu', 6000, { h: 2, colors: ['lavender', 'neon', 'pink', 'gold'], stats: [0, 3, 0, 0, 4, 2], theme: 'magic', play: 'warp', lv: 4 }),
  item('floating_sofa', 'うかぶソファ', 'himitsu', 4500, { w: 2, colors: ['lavender', 'pink', 'sky', 'white'], stats: [2, 2, 1, 2, 1, 3], theme: 'magic', play: 'sit', lv: 4 }),
  item('crystal', 'クリスタル', 'himitsu', 1500, { colors: ['lavender', 'pink', 'sky', 'mint'], stats: [1, 1, 1, 0, 0, 2], theme: 'magic', lv: 3 }),
  item('magic_mirror', 'まほうのかがみ', 'himitsu', 3000, { layer: 'back', h: 2, colors: ['lavender', 'gold', 'pink'], stats: [2, 1, 2, 0, 1, 2], theme: 'magic', play: 'dress', tags: ['closet'], lv: 4 }),
  item('throne', 'おうさまのイス', 'himitsu', 5000, { h: 2, colors: ['red', 'lavender', 'gold', 'pink'], stats: [1, 2, 4, 1, 0, 2], theme: 'princess', play: 'sit', lv: 4 }),
  item('dragon_statue', 'ドラゴンのぞう', 'himitsu', 5000, { w: 2, h: 2, colors: ['green', 'lavender', 'gold', 'black'], stats: [0, 4, 1, 0, 1, 3], theme: 'magic', lv: 5 }),

  // --- 地下で見つかる（売っていない） ---
  item('crystal_big', 'おおきなクリスタル', 'found', 0, { w: 2, h: 2, colors: ['lavender', 'pink', 'sky'], stats: [2, 2, 1, 0, 1, 5], theme: 'magic' }),
  item('hot_spring', 'てんねんおんせん', 'found', 0, { w: 3, colors: ['sky', 'mint'], stats: [1, 0, 1, 5, 1, 3], play: 'bath', tags: ['bath'] }),
  item('glow_mush', 'ひかるキノコ', 'found', 0, { kind: 'small', colors: ['neon', 'pink', 'lavender'], stats: [2, 1, 0, 0, 1, 2], theme: 'magic' }),
  item('fossil_display', 'きょうりゅうのほね', 'found', 0, { w: 3, h: 2, colors: ['white', 'wood'], stats: [0, 4, 1, 0, 2, 5] }),
  item('star_fountain', 'ほしのいずみ', 'found', 0, { w: 2, colors: ['lavender', 'sky', 'gold'], stats: [2, 2, 2, 1, 2, 5], theme: 'space', play: 'wish' }),
  item('old_chest', 'むかしのたからばこ', 'found', 0, { colors: ['gold', 'wood'], stats: [0, 1, 1, 0, 1, 3], play: 'chest' }),

  // --- こうさくだいで作る ---
  item('crystal_lamp', 'クリスタルランプ', 'craft', 0, { kind: 'small', colors: ['lavender', 'pink', 'sky', 'mint'], stats: [2, 2, 1, 1, 0, 2], theme: 'magic', play: 'toggle' }),
  item('gem_chandelier', 'ほうせきシャンデリア', 'craft', 0, { layer: 'ceil', w: 2, colors: ['gold', 'pink', 'lavender'], stats: [3, 2, 3, 0, 0, 3], theme: 'princess' }),
  item('fossil_frame', 'かせきのがくぶち', 'craft', 0, { layer: 'back', colors: ['wood', 'gold'], stats: [0, 2, 2, 0, 1, 2] }),
  item('rainbow_sofa', 'にじのソファ', 'craft', 0, { w: 2, colors: ['white', 'pink', 'sky'], stats: [3, 2, 2, 2, 2, 3], theme: 'magic', play: 'sit' }),
  item('mush_house', 'キノコのいえ', 'craft', 0, { w: 2, h: 2, colors: ['red', 'pink', 'lavender'], stats: [3, 0, 1, 2, 2, 2], theme: 'magic', tags: ['pet'] }),
  item('star_bed', 'ほしぞらベッド', 'craft', 0, { w: 3, surface: true, colors: ['black', 'blue', 'lavender'], stats: [2, 3, 2, 4, 1, 3], theme: 'space', play: 'sleep', tags: ['bed'] }),
].map((f) => [f.id, f]));

// ---- room styles: wallpaper, floor and light are bought once, then used freely ----
export const WALLS = {
  cream: { name: 'クリーム', price: 0, stats: [0, 0, 1, 1, 0, 0] },
  pink_heart: { name: 'ハートのかべ', price: 300, stats: [3, 0, 0, 0, 0, 0], theme: 'pink' },
  stripe_mint: { name: 'ミントのしましま', price: 300, stats: [1, 0, 2, 0, 0, 0] },
  dot_lavender: { name: 'みずたま', price: 300, stats: [2, 0, 1, 0, 0, 0] },
  wood_panel: { name: 'きのかべ', price: 400, stats: [0, 0, 1, 2, 0, 0], theme: 'natural' },
  brick: { name: 'レンガ', price: 400, stats: [0, 1, 2, 1, 0, 0], theme: 'cafe' },
  cyber: { name: 'サイバーグリッド', price: 600, stats: [0, 3, 1, 0, 1, 0], theme: 'gaming' },
  metal: { name: 'メタルパネル', price: 600, stats: [0, 3, 1, 0, 0, 0], theme: 'future' },
  starry: { name: 'ほしぞら', price: 800, stats: [1, 2, 1, 0, 1, 1], theme: 'space' },
  ocean: { name: 'うみのなか', price: 600, stats: [1, 1, 2, 1, 0, 0], theme: 'ocean' },
  forest: { name: 'もりのは', price: 500, stats: [1, 0, 1, 2, 0, 0], theme: 'magic' },
  candy: { name: 'キャンディ', price: 500, stats: [3, 0, 0, 0, 1, 0], theme: 'candy' },
  castle: { name: 'おしろのかべ', price: 900, stats: [1, 1, 3, 0, 0, 0], theme: 'princess' },
  cloud: { name: 'くもぞら', price: 500, stats: [2, 0, 1, 2, 0, 0] },
  cave: { name: 'どうくつ', price: 0, stats: [0, 1, 0, 0, 1, 1], found: true },
  crystal: { name: 'クリスタルどうくつ', price: 0, stats: [1, 2, 1, 0, 1, 3], found: true, theme: 'magic' },
};

export const FLOORS = {
  wood: { name: 'きのゆか', price: 0, stats: [0, 0, 1, 1, 0, 0] },
  pink_tile: { name: 'ピンクタイル', price: 300, stats: [2, 0, 1, 0, 0, 0] },
  checker: { name: 'チェック', price: 300, stats: [0, 1, 2, 0, 0, 0] },
  carpet: { name: 'じゅうたん', price: 300, stats: [0, 0, 1, 2, 0, 0] },
  metal: { name: 'メタルのゆか', price: 500, stats: [0, 3, 0, 0, 0, 0] },
  stone: { name: 'いしだたみ', price: 300, stats: [0, 1, 1, 0, 0, 0] },
  grass: { name: 'しばふ', price: 400, stats: [1, 0, 0, 2, 1, 0] },
  marble: { name: 'だいりせき', price: 900, stats: [0, 1, 3, 0, 0, 0] },
  glow: { name: 'ひかるあしあと', price: 3000, stats: [1, 2, 0, 0, 3, 1], gadget: true, shop: 'himitsu' },
  cave: { name: 'つちのゆか', price: 0, stats: [0, 0, 0, 0, 0, 0], found: true },
};

export const LIGHTS = {
  warm: { name: 'あったかライト', price: 0, color: '#ffd9a0', stats: [0, 0, 0, 2, 0, 0] },
  white: { name: 'しろいライト', price: 0, color: '#ffffff', stats: [0, 0, 1, 0, 0, 0] },
  pink: { name: 'ピンクライト', price: 300, color: '#ffb3d1', stats: [2, 0, 0, 1, 0, 0] },
  blue: { name: 'あおいライト', price: 300, color: '#9cc9ff', stats: [0, 2, 1, 0, 0, 0] },
  neon: { name: 'ネオンライト', price: 500, color: '#c99bff', stats: [0, 3, 0, 0, 1, 0] },
  rainbow: { name: 'にじいろライト', price: 4000, color: 'rainbow', stats: [1, 1, 0, 0, 3, 1], gadget: true, shop: 'himitsu' },
  stars: { name: 'ほしぞらのてんじょう', price: 10000, color: '#7e86d8', stats: [2, 3, 1, 2, 2, 2], gadget: true, shop: 'himitsu' },
};

// ---- vertical connectors ----
export const CONNECTORS = {
  ladder: { name: 'はしご', price: 300, speed: 1, both: true, stats: [0, 0, 0, 0, 1, 0] },
  pole: { name: 'すべりぼう', price: 800, speed: 3, down: true, stats: [0, 1, 0, 0, 2, 0] },
  slide: { name: 'すべりだい', price: 2500, speed: 3, down: true, stats: [1, 0, 0, 0, 4, 0] },
  elevator: { name: 'エレベーター', price: 6000, speed: 2, both: true, stats: [0, 3, 1, 0, 2, 0], lv: 3 },
  magic_elevator: { name: 'まほうのエレベーター', price: 20000, speed: 4, both: true, stats: [2, 3, 2, 0, 3, 3], lv: 5, shop: 'himitsu' },
};

export const SECRET_DOOR = { name: 'ひみつのほんだなドア', price: 5000 };
export const ROOM_COST = 200;

// ---- digging tools (tier = the hardest rock it can break) ----
export const TOOLS = [
  { id: 'shovel', name: 'スコップ', tier: 0, price: 0, power: 1 },
  { id: 'pickaxe', name: 'つるはし', tier: 1, price: 1500, power: 1 },
  { id: 'drill', name: 'でんどうドリル', tier: 2, price: 5000, power: 2 },
  { id: 'rainbow_drill', name: 'レインボードリル', tier: 3, price: 12000, power: 2, need: { rainbow_shard: 2 } },
  { id: 'magic_wand', name: 'まほうのステッキ', tier: 4, price: 25000, power: 3, wide: true, need: { star_shard: 1 } },
];

export function furniture(id) {
  return FURNITURE[id];
}

export function shopItems(shop) {
  return Object.values(FURNITURE).filter((f) => f.shop === shop);
}
