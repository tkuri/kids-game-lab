import { writeFile, mkdir } from 'node:fs/promises';
import { once } from 'node:events';
import { chromium } from '@playwright/test';
import { startServer } from './serve.mjs';
import { chromiumExecutablePath } from './chromium.mjs';

const server = startServer(0);
let browser;
try {
  await once(server, 'listening');
  browser = await chromium.launch({ executablePath: chromiumExecutablePath(), args: ['--disable-gpu'] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${server.address().port}/games/isekai-life/?debug=1&view=build`);
  const data = await page.evaluate(async () => {
    const { createRenderer } = await import('./src/render.js');
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'width:640px;height:360px;position:fixed;top:0;left:0';
    document.body.append(canvas);
    const renderer = createRenderer(canvas);
    renderer.camera.zoom = .8;
    renderer.camera.x = 12;
    renderer.camera.y = 13;
    renderer.drawTown(window.__isekai.state, { time: 0, player: { x: 12, y: 13 }, reduced: true });
    const ctx = canvas.getContext('2d');
    const fade = ctx.createLinearGradient(0, 0, 0, 180);
    fade.addColorStop(0, '#f4f6e9');
    fade.addColorStop(1, '#f4f6e900');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 640, 180);
    ctx.textAlign = 'center';
    ctx.font = '700 15px system-ui';
    ctx.fillStyle = '#648679';
    ctx.fillText('ほしをめぐって、まちをつくろう', 320, 34);
    ctx.font = '800 38px system-ui';
    ctx.strokeStyle = '#fff9e7';
    ctx.lineWidth = 6;
    ctx.strokeText('異世界ライフクリエイター', 320, 83);
    ctx.fillStyle = '#325c5c';
    ctx.fillText('異世界ライフクリエイター', 320, 83);
    ctx.fillStyle = '#faf7e8ec';
    ctx.fillRect(0, 320, 640, 40);
    ctx.font = '650 15px system-ui';
    ctx.fillStyle = '#426a5f';
    ctx.fillText('おしごと   ×   まちづくり   ×   なかまとぼうけん', 320, 345);
    return canvas.toDataURL('image/webp', .93).split(',')[1];
  });
  await mkdir('games/isekai-life/assets', { recursive: true });
  await writeFile('games/isekai-life/assets/thumbnail.webp', Buffer.from(data, 'base64'));
  console.log('Generated Canvas thumbnail: 640×360 WebP');
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
