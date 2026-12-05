import { items } from "../data/items.js";

export function drawItemIcon(canvas, id) {
  const ctx = canvas.getContext("2d");
  const item = items.find((value) => value.id === id);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(40, 30);
  ctx.fillStyle = item?.color || "#adc7d2";
  ctx.strokeStyle = "#fffbe8";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (id === "rocket") {
    ctx.moveTo(0, -25);
    ctx.lineTo(13, -5);
    ctx.lineTo(13, 15);
    ctx.lineTo(20, 22);
    ctx.lineTo(4, 18);
    ctx.lineTo(0, 27);
    ctx.lineTo(-4, 18);
    ctx.lineTo(-20, 22);
    ctx.lineTo(-13, 15);
    ctx.lineTo(-13, -5);
    ctx.closePath();
  } else if (id === "banana") {
    ctx.moveTo(-21, -15);
    ctx.quadraticCurveTo(-3, 26, 23, -10);
    ctx.quadraticCurveTo(18, 34, -14, 20);
    ctx.quadraticCurveTo(-25, 9, -21, -15);
  } else if (id === "star") {
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const r = i % 2 ? 11 : 26;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.closePath();
  } else if (id === "lightning") {
    for (const [x, y] of [[3, -26], [-18, 5], [-2, 4], [-6, 26], [20, -8], [4, -6]]) ctx.lineTo(x, y);
    ctx.closePath();
  } else if (id === "shield") {
    ctx.moveTo(0, -25);
    ctx.lineTo(22, -16);
    ctx.quadraticCurveTo(24, 13, 0, 26);
    ctx.quadraticCurveTo(-24, 13, -22, -16);
    ctx.closePath();
  } else if (id === "warp" || id === "magnet") {
    ctx.lineWidth = 10;
    ctx.strokeStyle = item.color;
    ctx.arc(0, -2, 19, id === "magnet" ? 0 : -Math.PI / 2, id === "magnet" ? Math.PI : Math.PI * 1.5);
    ctx.stroke();
    if (id === "magnet") {
      ctx.fillStyle = "#f7f8fa";
      ctx.fillRect(-24, -10, 10, 12);
      ctx.fillRect(14, -10, 10, 12);
    }
    ctx.restore();
    return;
  } else if (id === "smoke") {
    ctx.arc(-13, 5, 13, 0, Math.PI * 2);
    ctx.arc(0, -7, 17, 0, Math.PI * 2);
    ctx.arc(16, 6, 12, 0, Math.PI * 2);
  } else if (id === "balloon" || id === "ice") {
    ctx.ellipse(0, -4, id === "ice" ? 21 : 18, 23, 0, 0, Math.PI * 2);
  } else {
    ctx.roundRect(-19, -17, 38, 35, 5);
  }
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffffffaa";
  if (id === "ice") {
    ctx.fillRect(-15, -2, 30, 4);
    ctx.fillRect(-2, -18, 4, 32);
  } else if (id === "balloon") {
    ctx.fillRect(-2, 19, 4, 9);
  } else if (!id) {
    ctx.fillRect(-3, -17, 6, 35);
    ctx.fillRect(-19, -3, 38, 6);
  } else {
    ctx.beginPath();
    ctx.arc(-4, -7, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
