// Which mini-game each job uses.
import { panGame, cafeGame, konbiniGame, iceGame } from './jobs-food.js';
import { hanaGame, petGame, fukuGame, kaguGame, gameCenterGame } from './jobs-shop.js';

import { moreJobs } from './jobs-more.js';

export const JOB_GAMES = {
  ...moreJobs,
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
