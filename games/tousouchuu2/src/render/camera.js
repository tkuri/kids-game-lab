export class Camera {
  constructor() {
    this.x = 18;
    this.y = 17;
    this.scale = 56;
  }

  update(player, width, height, dt, immediate = false) {
    this.width = width;
    this.height = height;
    this.scale = width < 600 ? 46 : height < 450 ? 51 : 64;
    const amount = immediate ? 1 : 1 - Math.exp(-dt * 7);
    this.x += (player.x - this.x) * amount;
    this.y += (player.y - this.y) * amount;
  }

  project(x, y) {
    return {
      x: (x - this.x) * this.scale + this.width / 2,
      y: (y - this.y) * this.scale * 0.68 + this.height * 0.58,
    };
  }

  unproject(x, y) {
    return {
      x: (x - this.width / 2) / this.scale + this.x,
      y: (y - this.height * 0.58) / this.scale / 0.68 + this.y,
    };
  }
}
