import { PETS, PLANETS, TREASURES, JOBS } from '../data/content.js';
import { FESTIVALS, SEASONS, festivalHeld } from './festivals.js';
import { FURNITURE } from '../data/furniture.js';
import { townResidents } from './residents.js';
import { residentFriendship } from './resident-social.js';

export const ACHIEVEMENTS = [
  { id: 'architect', name: '3つのふうのおうち', title: 'けんちくか', hint: '3つのふうでじぶんの家をつくる（もようがえもOK）', test: (s) => ['normal', 'japanese', 'castle', 'space'].filter((id) => s.collection.includes(`architecture:${id}`) || s.buildings.some((b) => b.recipe === 'custom' && (b.style ?? 'normal') === id)).length >= 3 },
  { id: 'neighbors', name: '8人のなかまたち', title: 'にぎやかなまちのつくり手', hint: 'おうち・街の評価・ランクをそろえて8人をむかえる', test: (s) => townResidents(s).length >= 8 },
  { id: 'popular', name: 'みんなとなかよし', title: 'みんなのまちの人気者', hint: '住民5人とハート3つ以上のなかよしになる', test: (s) => townResidents(s).filter((r) => residentFriendship(s, r.id).hearts >= 3).length >= 5 },
  { id: 'interior', name: 'インテリア名人', title: 'インテリア名人', hint: '10しゅるいの家具をへやにおいてみる（しまってもきろくは残るよ）', test: (s) => Object.keys(FURNITURE).filter((id) => s.collection.includes(`furnished:${id}`)).length >= 10 },
  { id: 'festivals', name: '四季のまつり名人', title: '四季のまつり名人', hint: '4つのおまつりをひらいてみる（年はいつでも）', test: (s) => SEASONS.every((id) => festivalHeld(s, id)) },
  { id: 'events', name: 'イベントたつじん', title: 'イベントたつじん', hint: '7つのイベントをひらいてみる（年はいつでも）', test: (s) => Object.keys(FESTIVALS).every((id) => festivalHeld(s, id)) },
  { id: 'earn40', name: 'はじめての40万円', title: 'はじめの一歩', hint: '好きな仕事やお宝で40万円', test: (s) => s.earned >= 400000 },
  { id: 'land', name: 'はじめての土地', title: '小さな創り手', hint: '好きな広さの土地を買ってみる', test: (s) => s.land.length > 0 },
  { id: 'home', name: 'マイホーム完成', title: 'おうちの設計士', hint: '家を建ててみる', test: (s) => s.buildings.some((b) => b.kind === 'home') },
  { id: 'land100', name: '100㎡の土地', title: '街の開拓者', hint: '土地を少しずつ広げてみる', test: (s) => s.land.length >= 100 },
  { id: 'pets', name: 'ペットマスター', title: 'なかまの友', hint: '5種のペットに出会う', test: (s) => PETS.every((p) => s.collection.includes(`pet:${p.id}`)) },
  { id: 'planets', name: '全惑星のお仕事', title: '星めぐり', hint: `${Object.keys(PLANETS).length}つの星で仕事を体験する`, test: (s) => Object.values(PLANETS).every((p) => Object.entries(JOBS).some(([id, j]) => j.planet === p.name && s.collection.includes(`job:${id}`))) },
  { id: 'dungeon', name: 'ダンジョンマスター', title: '星の冒険家', hint: 'どれかのLv10で5階の出口へ', test: (s) => s.collection.some((id) => /^clear:(cave|forest|ruins):10$/.test(id)) },
  { id: 'earn100m', name: '1億円を稼いだ', title: '夢をかなえる人', hint: '好きな遊びで累計1億円', test: (s) => s.earned >= 100000000 },
  { id: 'town', name: '夢の街', title: '夢の建築家', hint: '8種類の建物で街を彩る', test: (s) => new Set(s.buildings.map((b) => b.recipe)).size >= 8 },
  { id: 'treasures', name: 'すべてのお宝', title: '発見の達人', hint: 'お宝図鑑を集めてみる', test: (s) => TREASURES.every((t) => s.collection.includes(`treasure:${t.id}`)) },
];

export function achievements(state) {
  return ACHIEVEMENTS.map((item) => ({
    ...item,
    earned: state.collection.includes(`achievement:${item.id}`) || item.test(state),
  }));
}
