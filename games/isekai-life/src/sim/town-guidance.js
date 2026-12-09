export const WALK_GUIDE = 'WASD・矢印・タップで歩く ／ 近くで Space・アクション';

export function facilityLabel(place, player, zoom = 1, focused = null) {
  return place.id === focused || Math.hypot(place.x + 1 - player.x, place.y + 1 - player.y) < (zoom > 1.2 ? 5 : 4);
}

export function initialWalkGuide(state) {
  return state.jobs + state.adventures < 3 && !state.collection.includes('guide:walk');
}
