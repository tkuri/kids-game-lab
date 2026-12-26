// Runs one mini-game: a short intro card, the game itself, then a friendly result.
import { JOBS } from '../data/world.js';
import { finishJob } from '../sim/progress.js';
import { rngFor } from '../sim/rng.js';
import { gradient, box, text, sparkle } from '../render/paint.js';
import { drawIcon } from '../render/icons.js';
import { sfx } from '../audio.js';
import { $, el, icon, iconButton, barButton, openPanel, closePanel } from '../ui.js';
import { JOB_GAMES } from '../games/jobs.js';
import { PLAY_GAMES } from '../games/play.js';
import { digGame } from '../games/dig.js';
import { standGame } from '../games/own-stand.js';

// The top strip: one row on wide screens, two rows on phones.
const topH = (w) => (w < 640 ? 100 : 64);

export function gameScene(app) {
  let params = {};
  let game = null;
  let phase = 'intro';
  let time = 0;
  let left = 0;
  let pops = [];
  let bursts = [];
  let round = 0;

  const kit = {
    app,
    get w() { return app.w; },
    get h() { return app.h; },
    get t() { return app.t; },
    get area() { return { x: 0, y: topH(app.w), w: app.w, h: app.h - topH(app.w) - 8 }; },
    get reduced() { return app.settings.reduced; },
    get state() { return app.state; },
    get params() { return params; },
    rng: Math.random,
    pop(str, x, y, color = '#ff5fa8') {
      pops.push({ str, x, y, color, life: 1 });
    },
    burst(x, y, color = '#fff6b0') {
      if (app.settings.reduced) return;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        bursts.push({ x, y, vx: Math.cos(a) * 160, vy: Math.sin(a) * 160 - 60, life: 0.7, color });
      }
    },
    sfx,
    end: () => finish(),
    back: (extra) => back(extra),
  };

  function makeGame() {
    round += 1;
    kit.rng = rngFor(app.state.seed, app.state.day, round, params.id.length);
    if (params.id === 'dig') return digGame(kit);
    if (params.kind === 'own') return standGame(kit);
    const factory = params.kind === 'job' ? JOB_GAMES[params.id] : PLAY_GAMES[params.id];
    return factory(kit);
  }

  function start() {
    phase = 'play';
    time = 0;
    left = game.duration || 0;
    game.start?.();
    sfx('tap');
  }

  function finish() {
    if (phase !== 'play') return;
    phase = 'result';
    const r = game.result();
    const s = app.state;
    const lines = [];
    let pay = null;
    if (params.kind === 'job' && !params.practice && s.mode !== 'creator') {
      pay = finishJob(s, params.id, r.stars, r.score);
      lines.push(`🪙 おきゅうりょう ${pay.pay}えん${pay.first ? `　＋はじめての ボーナス ${pay.bonus}えん` : ''}`);
      if (pay.levelUp) lines.push(`⬆ おしごと レベル ${pay.level}に なった！ おきゅうりょうが ふえるよ`);
      lines.push(...pay.unlocked.map((u) => `🎁 ${u}`));
    } else if (params.kind === 'job' && s.mode === 'creator') {
      finishJob(s, params.id, r.stars, r.score);
      lines.push('じゆうモードでも おしごとの れんしゅうが できたよ');
    }
    if (game.reward) lines.push(...game.reward(r));
    if (params.kind === 'play' && params.id !== 'dig') s.stats.played += 1;
    sfx(r.stars >= 3 ? 'great' : r.stars >= 1 ? 'good' : 'pop');
    app.after();
    if (game.skipResult) {
      game.skipResult(lines);
      return;
    }
    showResult(r, lines);
  }

  function showResult(r, lines) {
    const praise = ['よく がんばったね！', 'いいかんじ！', 'じょうず！', 'さいこう！ プロみたい！'][r.stars];
    openPanel(r.title || 'けっか', (body) => {
      body.append(
        el('div', { class: 'result-stars', 'aria-label': `ほし ${r.stars}こ` }, ...[0, 1, 2].map((i) => icon('star', 60, i < r.stars ? '' : 'off'))),
        el('p', { class: 'say', style: 'text-align:center' }, `${r.label || `スコア ${r.score}`}　${praise}`),
        ...lines.map((l) => el('p', { class: 'note', style: 'font-size:16px' }, l)),
        el('div', { class: 'row', style: 'justify-content:center' },
          iconButton('undo', 'もういちど', () => {
            closePanel();
            again();
          }, 'btn', { 'data-action': 'again' }),
          iconButton('back', 'もどる', () => {
            closePanel();
            back();
          }, 'btn main', { 'data-action': 'back' })),
      );
    }, { onClose: () => (phase === 'result' ? back() : null) });
  }

  function again() {
    game = makeGame();
    phase = 'intro';
    pops = [];
    if (game.autostart) start();
  }

  function back(extra = {}) {
    const to = params.back || (params.kind === 'job' ? 'town' : 'base');
    phase = 'leaving';
    app.go(to, extra);
  }

  function buildBar() {
    $('#bar').replaceChildren(barButton('close', phase === 'play' ? 'おわる' : 'もどる', () => {
      if (phase === 'play' && !game.noQuitResult) finish();
      else back();
    }, '', 'quit'));
  }

  // Titles start with an emoji, which many devices draw as a plain outline. Our own pictures take its place.
  const plainTitle = () => game.title.replace(/^[^\p{L}\p{N}]+/u, '');

  function drawTop(ctx) {
    const TOP = topH(app.w);
    const narrow = app.w < 640;
    ctx.fillStyle = gradient(ctx, 0, 0, 0, TOP, '#fffef5', '#fff3d3', '#ffdfa4');
    ctx.fillRect(0, 0, app.w, TOP);
    ctx.fillStyle = '#80472f';
    ctx.fillRect(0, TOP - 3, app.w, 3);
    text(ctx, plainTitle(), 14, 32, { size: narrow ? 17 : 22, align: 'left' });
    const rowY = narrow ? 76 : 32;
    const hud = game.hud?.() || '';
    if (hud) text(ctx, hud, narrow ? 14 : app.w / 2, rowY, { size: narrow ? 16 : 20, color: '#c2457e', align: narrow ? 'left' : 'center' });
    if (game.duration && phase === 'play') {
      const k = Math.max(0, left / game.duration);
      const x = app.w - (narrow ? 144 : 230);
      box(ctx, x, rowY - 12, 130, 24, 12, '#efe4d6', null);
      box(ctx, x, rowY - 12, Math.max(24, 130 * k), 24, 12, k < 0.25 ? '#ff8a8a' : '#8fdcc0', null);
      text(ctx, `あと ${Math.ceil(left)}`, x + 65, rowY, { size: 15 });
    }
  }

  function drawIntro(ctx) {
    ctx.fillStyle = 'rgba(60,40,70,.45)';
    ctx.fillRect(0, 0, app.w, app.h);
    const w = Math.min(520, app.w - 32);
    const h = 250;
    const x = (app.w - w) / 2;
    const y = Math.max(topH(app.w) + 10, (app.h - h) / 2);
    box(ctx, x, y, w, h, 26, '#fff8ec', '#5b4033', 4);
    if (params.kind === 'job') drawIcon(ctx, `shop:${params.id}`, app.w / 2, y - 6, 62);
    text(ctx, plainTitle(), app.w / 2, y + 44, { size: w < 400 ? 22 : 28 });
    const words = game.howto;
    // Simple wrapping for the instructions.
    const lines = [];
    let cur = '';
    for (const ch of words) {
      cur += ch;
      if (cur.length >= (w < 400 ? 17 : 24) && (ch === ' ' || ch === '、' || ch === '。' || ch === '！')) {
        lines.push(cur);
        cur = '';
      }
    }
    if (cur) lines.push(cur);
    lines.slice(0, 3).forEach((l, i) => text(ctx, l.trim(), app.w / 2, y + 96 + i * 28, { size: 18, weight: 700 }));
    const pulse = app.settings.reduced ? 1 : 1 + Math.sin(app.t * 5) * 0.04;
    ctx.save();
    ctx.translate(app.w / 2, y + h - 46);
    ctx.scale(pulse, pulse);
    box(ctx, -110, -28, 220, 56, 28, '#ff7bb5', '#5b4033', 3);
    text(ctx, 'タップで スタート！', 0, 0, { size: 21, color: '#fff' });
    ctx.restore();
  }

  function drawFx(ctx, dt) {
    for (const b of bursts) {
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 300 * dt;
      ctx.globalAlpha = Math.max(0, b.life / 0.7);
      sparkle(ctx, b.x, b.y, 7, b.color);
    }
    ctx.globalAlpha = 1;
    bursts = bursts.filter((b) => b.life > 0);
    for (const p of pops) {
      p.life -= dt * 0.9;
      p.y -= dt * 50;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      text(ctx, p.str, p.x, p.y, { size: 24, color: p.color, stroke: '#fff' });
    }
    ctx.globalAlpha = 1;
    pops = pops.filter((p) => p.life > 0);
  }

  let lastDraw = 0;
  return {
    fullscreen: true,
    enter(p = {}) {
      params = { ...p };
      if (!params.kind) params.kind = JOBS[params.id] ? 'job' : 'play';
      round = 0;
      game = makeGame();
      phase = 'intro';
      pops = [];
      bursts = [];
      buildBar();
      document.body.classList.add('in-game');
      if (game.autostart) start();
      app.hud();
    },
    exit() {
      document.body.classList.remove('in-game');
      game?.stop?.();
    },
    update(dt) {
      if (phase !== 'play') return;
      time += dt;
      game.update(dt, time);
      if (game.duration) {
        left -= dt;
        if (left <= 0) finish();
      }
    },
    draw(ctx) {
      const dt = Math.min(0.05, app.t - lastDraw);
      lastDraw = app.t;
      game.draw(ctx, phase);
      drawFx(ctx, dt);
      drawTop(ctx);
      if (phase === 'intro') drawIntro(ctx);
      if (phase === 'play' && $('#bar').textContent.includes('もどる')) buildBar();
    },
    pointerDown(p) {
      if (phase === 'intro') {
        start();
        buildBar();
        return;
      }
      if (phase === 'play') game.down?.(p);
    },
    pointerMove(p) {
      if (phase === 'play') game.move?.(p);
    },
    pointerUp(p) {
      if (phase === 'play') game.up?.(p);
    },
    key(e) {
      if (phase === 'intro' && (e.key === ' ' || e.key === 'Enter')) {
        start();
        buildBar();
        return;
      }
      if (phase === 'play') game.key?.(e);
    },
    keyUp(e) {
      if (phase === 'play') game.keyUp?.(e);
    },
    debug: { get game() { return game; }, get phase() { return phase; }, finish, start, back },
  };
}
