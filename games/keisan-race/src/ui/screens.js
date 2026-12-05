import { difficulties } from "../data/racers.js";
import { rankKarts, reward } from "../sim/race.js";
import { formatTime } from "./hud.js";
import { courses, courseOrder } from "../data/courses.js";

// Small SVG outline of a course (x mirrored to match the driver's view).
export function courseOutline(course, track) {
  const xs = track.samples.map((p) => p.x);
  const zs = track.samples.map((p) => p.z);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const scale = Math.min(230 / (Math.max(...xs) - Math.min(...xs)), 150 / (Math.max(...zs) - Math.min(...zs)));
  const points = track.samples.filter((_, i) => i % 10 === 0)
    .map((p) => `${(140 - (p.x - cx) * scale).toFixed(1)},${(100 - (p.z - cz) * scale).toFixed(1)}`).join(" ");
  const start = track.samples[0];
  return `<svg viewBox="0 0 280 200" role="img" aria-label="${course.name}の コース"><polyline points="${points}" fill="none" stroke="#fff4d2" stroke-width="17" stroke-linejoin="round"/><polyline points="${points}" fill="none" stroke="${course.theme.sky[0]}" stroke-width="9" stroke-linejoin="round"/><circle cx="${(140 - (start.x - cx) * scale).toFixed(1)}" cy="${(100 - (start.z - cz) * scale).toFixed(1)}" r="8" fill="#ff5f6d" stroke="#fff" stroke-width="3"/></svg>`;
}

export function createScreens(app, actions) {
  const menus = document.getElementById("menus");
  const dialogs = document.getElementById("dialogs");
  const hud = document.getElementById("hud");
  const money = () => `<span class="wallet">★ おこづかい ${app.progress.money.toLocaleString()} えん</span>`;
  const on = (id, fn) => document.getElementById(id).addEventListener("click", fn);
  function show(markup, screen, dialog = false) {
    if (!dialog) {
      app.screen = screen;
      hud.hidden = true;
      menus.innerHTML = markup;
      dialogs.replaceChildren();
      document.getElementById("speed-lines").classList.remove("active");
    } else dialogs.innerHTML = markup;
    const root = dialog ? dialogs : menus;
    (root.querySelector(".selected") || root.querySelector("button:not(:disabled)"))?.focus({ preventScroll: true });
  }
  function panel(content, extra = "") {
    return `<div class="screen-shade"><section class="panel ${extra}" role="dialog" aria-modal="true">${content}</section></div>`;
  }
  function title() {
    app.paused = false;
    actions.demo();
    show(`<section class="title-screen">
      <div class="title-copy">
        <span class="brand-small">KIDS GAME LAB / 02</span>
        <p class="eyebrow">はしれ！ とべ！ ぶっちぎれ！</p>
        <h1 class="logo">けいさん<span>レース</span></h1>
        <p class="tagline">まがって、ためて、ぐーんと かそく。<br>ふうせんカートで まちを かけぬけよう！</p>
        <div class="button-row"><button id="play" class="primary start-button">あそぶ　▶</button><button id="settings" class="secondary">せってい</button></div>
        <div class="title-feature"><span>8だいで レース</span><span>ドリフト ＋ ふうせん</span><span>けいさんなしで あそべる</span></div>
      </div>
      <footer class="title-footer"><a href="../../index.html">← ゲームセンターへ</a><div class="course-stamp"><small>WELCOME TO RAINBOW TOWN</small><strong>にじいろタウン</strong></div></footer>
    </section>`, "title");
    on("play", modes);
    on("settings", () => settings());
  }
  function modes() {
    show(panel(`<header><div><span class="brand-small">LET'S RACE!</span><h1>どれで あそぶ？</h1></div>${money()}</header>
      <div class="mode-grid">
        <button id="normal" class="mode-card featured"><span class="symbol">⚑</span><strong>ノーマルレース</strong><small>7にんの ライバルと しょうぶ！</small></button>
        <button id="free" class="mode-card"><span class="symbol">☁</span><strong>じゆうドライブ</strong><small>じかんを きにせず れんしゅうしよう</small></button>
        <button id="keisan" class="mode-card"><span class="symbol">＋</span><strong>けいさんレース</strong><small>こたえを えらんで にじの はしへ！</small></button>
        <button class="mode-card" disabled><span class="symbol">♜</span><strong>グランプリ</strong><small>じゅんびちゅう</small></button>
      </div><button id="back" class="secondary">← もどる</button>`), "modes");
    for (const mode of ["normal", "free", "keisan"]) {
      on(mode, () => {
        app.mode = mode;
        select();
      });
    }
    on("back", title);
  }
  function select() {
    const current = courses[app.settings.course] || courses.town;
    const best = app.progress.bestTimes?.[current.id];
    const courseCards = courseOrder.map((id) => {
      const course = courses[id];
      const won = app.progress.courseWins?.includes(id);
      return `<button class="course-card ${id === current.id ? "selected" : ""}" data-course="${id}" aria-pressed="${id === current.id}" style="--course:${course.theme.sky[0]};--course2:${course.theme.sky[2]}"><strong>${course.name}</strong>${won ? '<span class="won">★1い</span>' : ""}</button>`;
    }).join("");
    show(panel(`<span class="brand-small">${app.mode === "keisan" ? "MATH RACE" : app.mode === "free" ? "FREE DRIVE" : "NORMAL RACE"}</span><h1>レースの じゅんび</h1>
      <div class="course-select">
        <div class="course-preview"><div class="course-cards" role="group" aria-label="コースを えらぶ">${courseCards}</div>${courseOutline(current, app.track)}<h2>${current.name}</h2><p>${current.blurb}</p><p class="course-tip">ヒント：${current.tip}${best ? `　ベスト ${formatTime(best)}` : ""}</p></div>
        <div><label class="form-field">レースの むずかしさ<select id="difficulty">${difficulties.map((level, i) => `<option value="${i}" ${i === app.settings.difficulty ? "selected" : ""} ${i === 4 && !app.settings.championUnlocked ? "disabled" : ""}>${level.name}${i === 4 && !app.settings.championUnlocked ? "（げきムズで 1いに なろう）" : ""}</option>`).join("")}</select></label>
        <label class="form-field">なんしゅう？<select id="laps">${[1, 2, 3].map((value) => `<option value="${value}" ${app.settings.laps === value ? "selected" : ""}>${value} しゅう</option>`).join("")}</select></label>
        ${app.mode === "keisan" ? mathSettings(app.settings) : ""}
        <p class="help-text">Shift / K で ドリフト → はなすと ターボ！<br>Z / L で ふうせん。おしたままで とべるよ。<br>ゲームパッド：X ドリフト・L ふうせん</p></div>
      </div><div class="button-row"><button id="start" class="primary">${app.mode === "free" ? "ドライブへ！" : "レースへ！"}　▶</button><button id="back" class="secondary">← もどる</button><button id="settings" class="secondary">せってい</button></div>`), "select");
    on("start", () => {
      app.settings.difficulty = Number(document.getElementById("difficulty").value);
      app.settings.laps = Number(document.getElementById("laps").value);
      if (app.mode === "keisan") {
        const level = document.getElementById("math-level").value;
        app.settings.mathLevel = level === "practice" ? level : Number(level);
        app.settings.thinkTime = Number(document.getElementById("think-time").value);
        app.settings.practice = document.getElementById("practice-kind").value;
        app.settings.table = Number(document.getElementById("practice-table").value);
      }
      actions.save();
      actions.start();
    });
    for (const button of document.querySelectorAll("[data-course]")) {
      button.addEventListener("click", () => {
        app.settings.difficulty = Number(document.getElementById("difficulty").value);
        app.settings.laps = Number(document.getElementById("laps").value);
        app.settings.course = button.dataset.course;
        actions.useCourse(app.settings.course);
        actions.demo();
        actions.save();
        select();
        document.querySelector(`[data-course="${app.settings.course}"]`)?.focus({ preventScroll: true });
      });
    }
    on("back", modes);
    on("settings", () => settings(select));
    if (app.mode === "keisan") {
      document.getElementById("math-level").addEventListener("change", (event) => {
        document.getElementById("practice-options").hidden = event.target.value !== "practice";
      });
    }
  }
  function mathSettings(values) {
    const option = (value, label, selected) => `<option value="${value}" ${value === selected ? "selected" : ""}>${label}</option>`;
    return `<label class="form-field">けいさんの レベル<select id="math-level">${[1, 2, 3, 4, 5, 6].map((value, i) => option(value, `${value}：${["10までの ＋ −", "2けたの ＋ −", "九九", "× ÷", "2つの けいさん", "小数・分数・□"][i]}`, values.mathLevel)).join("")}${option("practice", "れんしゅう", values.mathLevel)}</select></label>
      <div id="practice-options" ${values.mathLevel !== "practice" ? "hidden" : ""}>
        <label class="form-field">れんしゅうする けいさん<select id="practice-kind">${[["add", "たし算"], ["subtract", "ひき算"], ["times", "九九"], ["divide", "わり算"]].map(([value, label]) => option(value, label, values.practice)).join("")}</select></label>
        <label class="form-field">九九の だん<select id="practice-table">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((value) => option(value, `${value} のだん`, values.table)).join("")}</select></label>
      </div>
      <label class="form-field">かんがえる じかん<select id="think-time">${[[8, "ゆっくり 8びょう"], [6, "ふつう 6びょう"], [4, "はやい 4びょう"]].map(([value, label]) => option(value, label, values.thinkTime)).join("")}</select></label>`;
  }
  function settings(back = title) {
    const values = app.settings;
    const check = (key, label) => `<label class="check-field"><input type="checkbox" id="setting-${key}" ${values[key] ? "checked" : ""}>${label}</label>`;
    show(panel(`<header><div><span class="brand-small">MAKE YOURSELF COMFORTABLE</span><h1>せってい</h1></div>${money()}</header>
      <div class="setting-grid"><div>
        ${check("autoAccel", "オートアクセル")}${check("steerAssist", "ハンドルの おてつだい")}${check("easyDrift", "かんたんドリフト")}${check("muted", "おとを けす")}
      </div><div><label class="form-field">えの きれいさ<select id="setting-quality">${[["high", "きれい"], ["normal", "ふつう"], ["low", "かるい"]].map(([value, label]) => `<option value="${value}" ${values.quality === value ? "selected" : ""}>${label}</option>`).join("")}</select></label>
        <label class="form-field">おんがく<input id="setting-music" type="range" min="0" max="1" step="0.05" value="${values.music}"></label>
        <label class="form-field">こうかおん<input id="setting-sound" type="range" min="0" max="1" step="0.05" value="${values.sound}"></label></div></div>
      <p class="help-text">← → / A D：ハンドル　↑ / W：アクセル　↓ / S：ブレーキ<br>Shift / K：ドリフト　Z / L：ふうせん　Esc / P：ポーズ<br>タッチは ボタンを おしたまま。ふうせんの ゲージは はしると もどるよ。</p>
      <button id="done" class="primary">これで OK！</button>`), "settings");
    for (const key of ["autoAccel", "steerAssist", "easyDrift", "muted", "quality", "music", "sound"]) {
      document.getElementById(`setting-${key}`).addEventListener("input", (event) => {
        const target = event.target;
        values[key] = target.type === "checkbox" ? target.checked : target.type === "range" ? Number(target.value) : target.value;
        actions.updateSettings();
        actions.save();
      });
    }
    on("done", back);
  }
  function pause() {
    if (app.screen !== "race") return;
    if (app.paused) {
      app.paused = false;
      dialogs.replaceChildren();
      actions.clearInput();
      return;
    }
    app.paused = true;
    actions.clearInput();
    show(panel(`<span class="brand-small">TAKE A BREAK</span><h1>ひとやすみ</h1><p class="help-text">ひといき ついたら、また はしろう。</p><div class="button-row"><button id="resume" class="primary">つづける　▶</button><button id="restart" class="secondary">やりなおす</button><button id="quit" class="secondary">タイトルへ</button></div>`, "pause-panel"), "race", true);
    on("resume", pause);
    on("restart", actions.start);
    on("quit", title);
  }
  function result(preview = false) {
    const race = app.race;
    const player = race.karts[0];
    const prize = reward(race);
    if (!preview && !app.debug && !app.rewarded) {
      app.progress.money += prize;
      if (player.position === 1 && race.difficulty === 3) app.settings.championUnlocked = true;
      actions.save();
    }
    app.rewarded = true;
    show(panel(`<span class="brand-small">FINISH! / にじいろタウン</span>
      <div class="result-heading"><div class="result-medal">${player.position}<small>い</small></div><div><h1>${player.position <= 3 ? "やったね！ ナイスレース！" : "さいごまで よく はしったね！"}</h1><p>${formatTime(player.finishTime ?? race.time)}　★ ${prize.toLocaleString()} えん ゲット！</p></div></div>
      <table class="result-table" aria-label="レースのじゅんい"><tbody>${rankKarts(race).map((kart, i) => `<tr class="${kart.id === 0 ? "player-row" : ""}"><td>${i + 1}い</td><td><span style="color:${kart.racer.color}">●</span> ${kart.racer.name}${kart.id === 0 ? " ★" : ""}</td><td>${kart.estimated ? "やく " : ""}${formatTime(kart.finishTime ?? race.time)}</td></tr>`).join("")}</tbody></table>
      <p class="help-text">ミニターボ ${player.miniturbos}かい　／　コイン ${player.earnedCoins}まい${app.debug ? "　（デバッグ：ほぞんしないよ）" : ""}</p>
      ${race.mode === "keisan" ? `<details class="math-review"><summary>けいさんの ふりかえり（せいかい ${player.math.correct}かい）</summary>${player.math.mistakes.length ? player.math.mistakes.map((problem) => `<p>${problem.question}　こたえ：<b>${problem.answer}</b>（えらんだ こたえ：${problem.chosen}）</p>`).join("") : "<p>ぜんぶ せいかい！ やったね！</p>"}</details>` : ""}
      <div class="button-row"><button id="again" class="primary">もういちど　▶</button><button id="title" class="secondary">タイトルへ</button>${money()}</div>`, "result-panel"), "result");
    on("again", actions.start);
    on("title", title);
  }
  // Keep keyboard focus inside an open menu or pause dialog.
  for (const root of [menus, dialogs]) {
    root.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") return;
      const nodes = [...root.querySelectorAll("button:not(:disabled), a, select, input, summary")];
      const index = nodes.indexOf(document.activeElement);
      const next = (index + (event.shiftKey ? -1 : 1) + nodes.length) % nodes.length;
      event.preventDefault();
      nodes[next]?.focus();
    });
  }
  return { title, modes, select, settings, pause, result };
}
