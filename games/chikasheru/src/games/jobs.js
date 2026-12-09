// Which mini-game each job uses.
import { panGame, cafeGame, konbiniGame, iceGame } from './jobs-food.js';
import { hanaGame, petGame, fukuGame, kaguGame, gameCenterGame } from './jobs-shop.js';

export const JOB_GAMES = {
  pan: panGame,
  cafe: cafeGame,
  hana: hanaGame,
  konbini: konbiniGame,
  ice: iceGame,
  pet: petGame,
  fuku: fukuGame,
  kagu: kaguGame,
  game: gameCenterGame,
};
