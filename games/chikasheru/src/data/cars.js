export const CAR_COLORS = ['#ff9961', '#ff829e', '#58cdb7', '#ffd34d', '#ee5361', '#8783f6'];

export const CARS = [
  { id: 'kart', name: 'ころころカート', price: 1500, speed: 430 },
  { id: 'mini', name: 'ちびまるカー', price: 4000, speed: 530 },
  { id: 'wagon', name: 'わいわいワゴン', price: 9000, speed: 650 },
  { id: 'sun', name: 'おひさまオープンカー', price: 18000, speed: 790 },
  { id: 'sport', name: 'びゅんびゅんスポーツカー', price: 32000, speed: 960 },
  { id: 'rocket', name: 'ロケットカー', price: 60000, speed: 1200 },
].map((car, index) => ({ ...car, color: CAR_COLORS[index], rank: index + 1 }));

export const carById = (id) => CARS.find((car) => car.id === id);
export const DRIVE_GOAL = 1500;
export const WALK_SPEED = 320;
