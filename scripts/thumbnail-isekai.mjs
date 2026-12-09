import { writeFile, mkdir } from 'node:fs/promises';
import { once } from 'node:events';
import { chromium } from '@playwright/test';
import { startServer } from './serve.mjs';
import { chromiumExecutablePath } from './chromium.mjs';

const server = startServer(0);
let browser;
try {
  await once(server, 'listening');
  browser = await chromium.launch({ executablePath: chromiumExecutablePath(), args: ['--disable-gpu', '--disable-extensions', '--renderer-process-limit=1'] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const data = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    ctx.scale(2, 2);

    function gradient(x, y, endY, colors) {
      const fill = ctx.createLinearGradient(x, y, x, endY);
      colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color));
      return fill;
    }

    function ellipse(x, y, rx, ry, fill, stroke) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    function polygon(points, fill, stroke) {
      ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    function star(x, y, size, color = '#fff2a0') {
      polygon([[x, y - size], [x + size * .27, y - size * .27], [x + size, y], [x + size * .27, y + size * .27], [x, y + size], [x - size * .27, y + size * .27], [x - size, y], [x - size * .27, y - size * .27]], color);
    }

    function cloud(x, y, scale) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ellipse(0, 0, 47, 10, '#ffffffcb');
      ellipse(-15, -9, 20, 15, '#ffffffdf');
      ellipse(12, -13, 24, 20, '#ffffffdf');
      ctx.restore();
    }

    function tower(x, y, height, width, roof) {
      ctx.fillStyle = gradient(x, y - height, y, ['#fff9d9', '#b8c6df']);
      ctx.fillRect(x - width / 2, y - height, width, height);
      ctx.fillStyle = '#ffffffaa';
      ctx.fillRect(x - width / 2, y - height, width / 4, height);
      polygon([[x - width * .75, y - height], [x, y - height - width], [x + width * .75, y - height]], roof, '#39458b');
      ctx.fillStyle = '#46729c';
      ctx.fillRect(x - 2, y - height + 11, 4, 9);
      ctx.fillStyle = '#f9ce64';
      ctx.fillRect(x - 1, y - height - width - 10, 2, 10);
      polygon([[x + 1, y - height - width - 10], [x + 13, y - height - width - 6], [x + 1, y - height - width - 3]], '#ffcd55');
    }

    function house(x, y, size, roof) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(size, size);
      ellipse(0, 0, 50, 12, '#21695555');
      polygon([[-39, -50], [0, -81], [39, -50], [39, 0], [-39, 0]], gradient(0, -70, 0, ['#fff9de', '#e5cba2']), '#b17f61');
      polygon([[0, -81], [39, -50], [39, 0], [12, -6], [12, -54]], '#dfbb96');
      polygon([[-48, -49], [-6, -88], [9, -88], [48, -49], [34, -44], [-6, -76], [-34, -44]], roof, '#454879');
      ctx.strokeStyle = '#ffffff44';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-31 + i * 8, -52 - i * 8);
        ctx.lineTo(30 - i * 8, -52 - i * 8);
        ctx.stroke();
      }
      ctx.fillStyle = '#99664e';
      ctx.fillRect(-9, -33, 17, 33);
      for (const wx of [-28, 20]) {
        ctx.fillStyle = '#435e85';
        ctx.fillRect(wx, -37, 12, 18);
        ctx.fillStyle = '#ffe494';
        ctx.fillRect(wx + 2, -35, 8, 14);
        ctx.fillStyle = '#a17453';
        ctx.fillRect(wx + 5, -35, 2, 14);
        ctx.fillRect(wx, -29, 12, 2);
      }
      ctx.restore();
    }

    function tree(x, y, size) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(size, size);
      ellipse(0, 0, 24, 7, '#24745e44');
      ctx.fillStyle = '#93674f';
      ctx.fillRect(-3, -46, 6, 46);
      for (const [dx, dy, r] of [[-13, -39, 17], [12, -42, 19], [0, -60, 20]]) {
        const leaves = ctx.createRadialGradient(dx - 6, dy - 7, 1, dx, dy, r);
        leaves.addColorStop(0, '#d4ed76');
        leaves.addColorStop(.45, '#6ec16b');
        leaves.addColorStop(1, '#2f8c6d');
        ellipse(dx, dy, r, r, leaves);
      }
      ctx.restore();
    }

    function flower(x, y, color, size = 2.5) {
      ctx.fillStyle = '#267755';
      ctx.fillRect(x - .6, y, 1.2, 9);
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * 2 / 5;
        ellipse(x + Math.cos(angle) * size, y + Math.sin(angle) * size, size, size, color);
      }
      ellipse(x, y, size * .6, size * .6, '#fff2a1');
    }

    function person(x, y, color, scale = 1) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ellipse(0, 0, 13, 4, '#22594444');
      ctx.strokeStyle = '#39435c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-4, -13);
      ctx.lineTo(-5, -1);
      ctx.moveTo(4, -13);
      ctx.lineTo(7, -1);
      ctx.stroke();
      polygon([[-8, -29], [7, -29], [11, -11], [-10, -11]], color);
      ellipse(0, -38, 11, 12, '#ffdab2', '#825b54');
      ellipse(-1, -44, 12, 7, '#68473f');
      ellipse(-4, -37, 1.2, 1.7, '#343957');
      ellipse(4, -37, 1.2, 1.7, '#343957');
      ctx.strokeStyle = '#fff3d7';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-8, -25);
      ctx.lineTo(-15, -18);
      ctx.moveTo(8, -25);
      ctx.lineTo(17, -31);
      ctx.stroke();
      ctx.restore();
    }

    function pet(x, y, scale, color, rabbit = false) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ellipse(0, 4, 22, 6, '#2a4f6b33');
      ellipse(0, -5, 20, 17, color, '#aa7c97');
      if (rabbit) {
        ellipse(-10, -35, 6, 19, color, '#aa7c97');
        ellipse(9, -37, 6, 20, color, '#aa7c97');
        ellipse(-10, -36, 2, 11, '#eea6c5');
        ellipse(9, -38, 2, 12, '#eea6c5');
      } else {
        polygon([[-19, -18], [-18, -36], [-4, -24]], color, '#aa7c97');
        polygon([[4, -24], [19, -36], [19, -18]], color, '#aa7c97');
      }
      ellipse(0, -17, 21, 18, color, '#aa7c97');
      for (const eye of [-8, 8]) {
        ellipse(eye, -19, 3, 4.5, '#3e355c');
        ellipse(eye - .6, -20.5, 1, 1.5, '#fff');
        ellipse(eye * 1.6, -12, 4, 2, '#f4abc2');
      }
      polygon([[-3, -12], [3, -12], [0, -9]], '#c67b9b');
      star(0, 0, 5, '#ffd55c');
      ctx.restore();
    }

    ctx.fillStyle = gradient(0, 0, 360, ['#2677dc', '#65d1f4', '#f2f7d0']);
    ctx.fillRect(0, 0, 640, 360);
    const sunlight = ctx.createRadialGradient(250, 58, 0, 250, 58, 270);
    sunlight.addColorStop(0, '#fffbc9ac');
    sunlight.addColorStop(1, '#fffbc900');
    ctx.fillStyle = sunlight;
    ctx.fillRect(0, 0, 640, 360);
    cloud(57, 87, 1.1);
    cloud(293, 54, .65);
    cloud(443, 115, 1.15);
    cloud(175, 144, 1.2);

    // Floating island and castle silhouette remain clear at portal-card size.
    polygon([[163, 114], [285, 111], [266, 144], [242, 153], [224, 179], [201, 146], [178, 140]], '#6175ab');
    polygon([[169, 119], [205, 134], [224, 179], [201, 146], [178, 140]], '#455b91');
    ellipse(224, 112, 65, 12, '#4b956c');
    ellipse(224, 108, 65, 10, '#a3da6a');
    ctx.fillStyle = '#f0e5c5';
    ctx.fillRect(196, 76, 56, 32);
    tower(187, 108, 37, 16, '#5773d2');
    tower(259, 108, 40, 16, '#6579df');
    tower(224, 107, 66, 23, '#5c63cf');
    tower(207, 106, 44, 14, '#567bd5');
    tower(242, 106, 49, 13, '#8563d6');
    ctx.fillStyle = '#d1f5ffb0';
    ctx.fillRect(243, 120, 6, 42);
    cloud(226, 175, .6);

    // Planets and the gate echo the travel-and-town loop.
    for (const [x, y, r, light, dark] of [[481, 49, 29, '#b6ffff', '#267cc7'], [565, 82, 22, '#ffc994', '#c86891'], [388, 39, 17, '#f3e4ff', '#8366ce']]) {
      const planet = ctx.createRadialGradient(x - r * .4, y - r * .4, 2, x, y, r);
      planet.addColorStop(0, light);
      planet.addColorStop(1, dark);
      ellipse(x, y, r, r, planet, '#d3f4ff');
      ellipse(x - r * .3, y - r * .2, r * .25, r * .15, '#ffffff77');
    }
    ctx.save();
    ctx.translate(565, 82);
    ctx.rotate(-.3);
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 9, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffeeb5';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    polygon([[290, 173], [362, 102], [415, 164], [476, 121], [549, 188]], '#85bad6');
    polygon([[338, 126], [362, 102], [389, 134], [366, 123], [356, 129]], '#e4f7f1');
    polygon([[0, 195], [120, 151], [234, 181], [358, 144], [480, 174], [640, 137], [640, 360], [0, 360]], '#58aa79');
    ellipse(329, 281, 388, 106, gradient(0, 180, 360, ['#bce875', '#49b77c']));
    for (const [x, y, size] of [[20, 205, 1.1], [59, 192, .8], [337, 177, .6], [408, 166, .55], [487, 207, .8], [619, 208, 1.1]]) tree(x, y, size);
    polygon([[288, 176], [322, 177], [450, 360], [166, 360]], '#f3dca3');
    polygon([[0, 236], [640, 212], [640, 231], [0, 263]], '#f8e7b9');
    for (let i = 0; i < 22; i++) {
      const x = i * 31;
      polygon([[x, 237 - x * .036], [x + 22, 236 - x * .036], [x + 16, 245 - x * .036], [x - 5, 246 - x * .036]], '#cfbda0');
    }
    for (let row = 0; row < 8; row++) {
      const y = 242 + row * 12;
      const spread = 32 + row * 8;
      for (let column = -2; column <= 2; column++) {
        const x = 310 + column * spread / 2 + (row % 2) * 9;
        polygon([[x - 9, y], [x + 10, y], [x + 14, y + 8], [x - 11, y + 8]], row % 2 ? '#fff2cb' : '#deccaa');
      }
    }
    house(116, 221, 1.03, '#3375b9');
    house(381, 196, .66, '#f57c89');
    house(449, 203, .75, '#9470c9');
    // Shop awning, garden fence and glowing street lamps.
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#fff3d9' : '#f48d9b';
      ctx.fillRect(417 + i * 11, 177, 11, 10);
    }
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = '#fff2cf';
      ctx.fillRect(34 + i * 16, 232, 3, 17);
    }
    ctx.fillRect(32, 237, 150, 3);
    for (const x of [197, 405]) {
      ctx.fillStyle = '#465d70';
      ctx.fillRect(x, 192, 3, 40);
      ellipse(x + 1, 188, 6, 9, '#ffeb9d', '#fff7cd');
    }
    ellipse(305, 231, 47, 17, '#566d90');
    ellipse(305, 227, 45, 15, '#f6edcf');
    ellipse(305, 224, 38, 11, '#46c9e8', '#fff6d1');
    ctx.fillStyle = '#d6f6f5';
    ctx.fillRect(301, 193, 8, 30);
    ellipse(305, 196, 25, 8, '#b3f3ff', '#fffbd9');
    ctx.strokeStyle = '#d8ffff';
    ctx.lineWidth = 2;
    for (const offset of [-30, -18, 18, 30]) {
      ctx.beginPath();
      ctx.moveTo(305, 184);
      ctx.quadraticCurveTo(305 + offset, 174, 305 + offset, 221);
      ctx.stroke();
    }
    star(305, 177, 12, '#ffe274');
    ellipse(548, 224, 46, 15, '#43779666');
    const portal = ctx.createRadialGradient(548, 177, 3, 548, 177, 43);
    portal.addColorStop(0, '#e0ffff');
    portal.addColorStop(.3, '#76dfff');
    portal.addColorStop(.7, '#7464de');
    portal.addColorStop(1, '#b8a0ff');
    ellipse(548, 177, 31, 47, portal, '#ffe7a4');
    ctx.beginPath();
    ctx.ellipse(548, 177, 37, 51, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = '#f3d998';
    ctx.lineWidth = 9;
    ctx.stroke();
    for (let i = 0; i < 7; i++) star(530 + Math.sin(i * 2) * 17, 145 + i * 10, 2.5, '#fff');
    star(548, 122, 10, '#ffe68b');

    for (let i = 0; i < 100; i++) {
      const x = (i * 83 + 11) % 640;
      const y = 220 + (i * 37) % 62;
      if (x > 219 && x < 365) continue;
      flower(x, y, ['#ff8cb9', '#fff7be', '#b4a0ff', '#fff'][i % 4], 1.7 + i % 3 * .4);
    }
    person(236, 246, '#5286c6', .9);
    person(389, 239, '#e17894', .72);
    person(165, 253, '#876bd0', .65);
    pet(63, 286, 1.4, '#fff1dc');
    pet(575, 286, 1.3, '#fff4fb', true);
    for (const [x, y, size] of [[332, 69, 5], [420, 87, 4], [598, 35, 6], [111, 108, 4], [491, 127, 5], [342, 248, 4]]) star(x, y, size);

    // The badge occupies the upper left: all lettering stays in the lower third.
    ctx.fillStyle = gradient(0, 253, 360, ['#23336600', '#263168ec', '#252d61']);
    ctx.fillRect(0, 253, 640, 107);
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.font = '900 37px "Yu Gothic", Meiryo, system-ui';
    ctx.strokeStyle = '#253265';
    ctx.lineWidth = 9;
    ctx.strokeText('異世界ライフクリエイター', 320, 310);
    ctx.strokeStyle = '#fff8df';
    ctx.lineWidth = 4;
    ctx.strokeText('異世界ライフクリエイター', 320, 310);
    ctx.fillStyle = gradient(0, 278, 314, ['#fff8bc', '#ffcd66']);
    ctx.fillText('異世界ライフクリエイター', 320, 310);
    ctx.font = '700 16px "Yu Gothic", Meiryo, system-ui';
    ctx.fillStyle = '#fff7df';
    ctx.fillText('ほしをめぐって、まちをつくろう', 320, 341);
    star(139, 336, 5);
    star(501, 336, 5);
    // Downsample the illustration for crisp lettering without a large asset.
    const output = document.createElement('canvas');
    output.width = 640;
    output.height = 360;
    output.getContext('2d').drawImage(canvas, 0, 0, 640, 360);
    return output.toDataURL('image/webp', .94).split(',')[1];
  });
  await mkdir('games/isekai-life/assets', { recursive: true });
  await writeFile('games/isekai-life/assets/thumbnail.webp', Buffer.from(data, 'base64'));
  console.log('Generated Canvas thumbnail: 640×360 WebP');
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
