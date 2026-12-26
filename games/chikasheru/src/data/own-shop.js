export const LOTS = [
  { id: 'kichi', name: 'きちの となり', likes: ['food'], gifts: ['seeds', 'glow_moss'], text: 'たべものが にんき。たねや ひかるコケが もらえるよ' },
  { id: 'kouen', name: 'こうえんの よこ', likes: ['toy'], gifts: ['seeds', 'rose_quartz'], text: 'おもちゃが にんき。たねや ローズクォーツが もらえるよ' },
  { id: 'ichiba', name: 'いちばどおり', likes: ['cute'], gifts: ['furniture'], text: 'かわいいものが にんき。ちいさな かぐが もらえるよ' },
  { id: 'kira', name: 'きらきらどおり', likes: ['magic'], gifts: ['rose_quartz', 'amethyst', 'old_coin'], text: 'ふしぎなものが にんき。ほうせきや ふるいコインが もらえるよ' },
  { id: 'machihazure', name: 'まちの はずれ', likes: ['magic', 'toy'], gifts: ['ammonite', 'fish_fossil', 'emerald', 'amethyst'], text: 'ふしぎなものと おもちゃが にんき。かせきや ほうせきが もらえるよ' },
];

export const GOODS_KINDS = { food: 'たべもの', toy: 'おもちゃ', cute: 'かわいいもの', magic: 'ふしぎなもの' };
export const STAFF_TRAITS = { smile: 'にこにこ', quick: 'てきぱき', lucky: 'ものしり' };
export const SHOP_NAMES = ['にじいろや', 'おひさまのおみせ', 'ほしぞらや', 'わくわくや', 'ゆめのこばこ'];
export const STAFF_NAMES = ['そら', 'みか', 'ゆう', 'くるみ', 'あお', 'ひなた', 'なな', 'れん', 'もも', 'かい'];
export const OPEN_COSTS = [1000, 8000, 20000];
export const MAX_SHOPS = OPEN_COSTS.length;
export const MAX_GOODS = 6;
export const MAX_STAFF = 2;
export const SHOP_WIDTH = [140, 390];
export const SHOP_HEIGHT = [130, 320];
export const GOODS_SIZE = [0.4, 2.5];
export const GOODS_PRICE = [10, 1000];

// 色番号はセーブに残るので、新色は末尾へ。
export const ART_COLORS = [
  '#000000', '#ffffff', '#858799', '#814526', '#c9895a', '#ffdbba',
  '#ee2946', '#ff81b7', '#ff8426', '#ffda21', '#9dda32', '#149854',
  '#25d7bb', '#61ceff', '#2062df', '#303279', '#933bd4', '#d8afff',
];
