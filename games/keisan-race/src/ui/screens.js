import { difficulties } from "../data/racers.js";
import { rankKarts, raceSummary } from "../sim/race.js";
import { formatTime } from "./hud.js";
import { courses, courseOrder } from "../data/courses.js";
import { balloons, catalogue, machines, skins } from "../data/shop.js";
import { achievements } from "../data/achievements.js";
import { applyGrandPrix, applyRaceResult, buy, canBuy, equip } from "../sim/progress.js";
import { GP_POINTS, gpStandings } from "../sim/rewards.js";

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

const MODE_INFO = {
  keisan: { label: "けいさんレース", brand: "MATH RACE", symbol: "＋", text: "こたえの みちで にじの はしへ！" },
  normal: { label: "ノーマルレース", brand: "NORMAL RACE", symbol: "⚑", text: "けいさん なしの ほんきレース" },
  gp: { label: "グランプリ", brand: "GRAND PRIX", symbol: "♛", text: "4つの コースで ゆうしょうを めざせ" },
  ta: { label: "タイムアタック", brand: "TIME ATTACK", symbol: "⏱", text: "じぶんの ゴーストと きょうそう" },
  free: { label: "じゆうドライブ", brand: "FREE DRIVE", symbol: "☁", text: "じかんを きにせず れんしゅう" },
};
const STAR_LABELS = { speed: "スピード", accel: "かそく", turn: "まがる", drift: "ドリフト", fly: "ひこう" };
const yen = (value) => `${value.toLocaleString()}えん`;

export function createScreens(app, actions) {
  const menus = document.getElementById("menus");
  const dialogs = document.getElementById("dialogs");
  const hud = document.getElementById("hud");
  const money = () => `<span class="wallet">★ おこづかい ${yen(app.progress.money)}</span>`;
  const on = (id, fn) => document.getElementById(id)?.addEventListener("click", fn);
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
    app.gp = null;
    actions.demo();
    const titles = achievements.filter((entry) => app.progress.achievements.includes(entry.id));
    const badge = titles.length ? `<span class="title-badge">しょうごう：${titles.at(-1).title}</span>` : "";
    show(`<section class="title-screen">
      <div class="title-copy">
        <span class="brand-small">KIDS GAME LAB / 02</span>
        <p class="eyebrow">はしれ！ ひらめけ！ ぶっちぎれ！</p>
        <h1 class="logo">けいさん<span>レース</span></h1>
        <div class="logo-cubes" aria-hidden="true"><i>＋</i><i>−</i><i>×</i><i>÷</i></div>
        <p class="tagline">まがって、ためて、ぐーんと かそく。<br>ふうせんカートで そらまで かけぬけよう！</p>
        <div class="button-row"><button id="play" class="primary start-button">あそぶ　▶</button><button id="shop" class="secondary">マシンショップ</button><button id="collection" class="secondary">コレクション</button><button id="settings" class="secondary">せってい</button></div>
        <div class="title-feature">${money()}${badge}</div>
      </div>
      <footer class="title-footer"><a href="../../index.html">← ゲームセンターへ</a><div class="course-stamp"><small>ORIGINAL IDEA BY KIDS</small><strong>バルーンカート</strong></div></footer>
    </section>`, "title");
    on("play", modes);
    on("shop", () => shop());
    on("collection", collection);
    on("settings", () => settings());
  }

  function modes() {
    const card = (mode, featured = false) => {
      const info = MODE_INFO[mode];
      return `<button id="mode-${mode}" class="mode-card ${featured ? "featured" : ""}"><span class="symbol">${info.symbol}</span><strong>${info.label}</strong><small>${info.text}</small></button>`;
    };
    show(panel(`<header><div><span class="brand-small">LET'S RACE!</span><h1>どれで あそぶ？</h1></div>${money()}</header>
      <div class="mode-grid">${card("keisan", true)}${card("normal", true)}${card("gp")}${card("ta")}${card("free")}</div>
      <button id="back" class="secondary">← もどる</button>`), "modes");
    for (const mode of Object.keys(MODE_INFO)) {
      on(`mode-${mode}`, () => {
        app.mode = mode;
        select();
      });
    }
    on("back", title);
  }

  // Reads the visible form fields back into settings before leaving the screen.
  function readSelectForm() {
    const value = (id) => document.getElementById(id)?.value;
    if (value("difficulty") !== undefined) app.settings.difficulty = Number(value("difficulty"));
    if (value("laps") !== undefined) app.settings.laps = Number(value("laps"));
    const fair = document.getElementById("fair-race");
    if (fair) app.settings.fairRace = fair.checked;
    const gpMath = document.getElementById("gp-math");
    if (gpMath) app.settings.gpMath = gpMath.checked;
    if (value("math-level") !== undefined) {
      const level = value("math-level");
      app.settings.mathLevel = level === "practice" ? level : Number(level);
      app.settings.thinkTime = Number(value("think-time"));
      app.settings.practice = value("practice-kind");
      app.settings.table = Number(value("practice-table"));
    }
  }

  function select() {
    const mode = app.mode;
    const info = MODE_INFO[mode];
    if (mode === "gp") app.settings.course = courseOrder[0];
    const current = courses[app.settings.course] || courses.town;
    if (app.track.id !== current.id) {
      actions.useCourse(current.id);
      actions.demo();
    }
    const best = app.progress.bestTimes?.[current.id];
    const courseCards = courseOrder.map((id) => {
      const course = courses[id];
      const won = app.progress.courseWins?.includes(id);
      return `<button class="course-card ${id === current.id ? "selected" : ""}" data-course="${id}" aria-pressed="${id === current.id}" style="--course:${course.theme.sky[0]};--course2:${course.theme.sky[2]}"><strong>${course.name}</strong>${won ? '<span class="won">★1い</span>' : ""}</button>`;
    }).join("");
    const preview = mode === "gp"
      ? `<div class="course-preview gp-preview"><h2>にじいろカップ</h2><ol>${courseOrder.map((id) => `<li style="--course:${courses[id].theme.sky[0]}">${courses[id].name}</li>`).join("")}</ol><p>4つの レースの ポイントで ゆうしょうを きめるよ。<br>1い ${GP_POINTS[0]}てん・2い ${GP_POINTS[1]}てん・3い ${GP_POINTS[2]}てん…</p><p class="course-tip">ゆうしょうで トロフィーと 10,000えん！</p></div>`
      : `<div class="course-preview"><div class="course-cards" role="group" aria-label="コースを えらぶ">${courseCards}</div>${courseOutline(current, app.track)}<h2>${current.name}</h2><p>${current.blurb}</p><p class="course-tip">ヒント：${current.tip}${best ? `<br>ベスト ${formatTime(best)}` : ""}${mode === "ta" ? `　きんメダル ${formatTime(current.goldTime)}` : ""}</p></div>`;
    const racing = mode !== "ta" && mode !== "free";
    const difficultyField = racing ? `<label class="form-field">レースの むずかしさ<select id="difficulty">${difficulties.map((level, i) => `<option value="${i}" ${i === app.settings.difficulty ? "selected" : ""} ${i === 4 && !app.settings.championUnlocked ? "disabled" : ""}>${level.name}${i === 4 && !app.settings.championUnlocked ? "（げきムズで 1いに なろう）" : ""}</option>`).join("")}</select></label>` : "";
    const lapsField = mode !== "free" ? `<label class="form-field">なんしゅう？<select id="laps">${[1, 2, 3].map((value) => `<option value="${value}" ${app.settings.laps === value ? "selected" : ""}>${value} しゅう</option>`).join("")}</select></label>` : "";
    const gpMath = mode === "gp" ? `<label class="check-field"><input type="checkbox" id="gp-math" ${app.settings.gpMath ? "checked" : ""}>けいさんゲート あり</label>` : "";
    const showMath = mode === "keisan" || (mode === "gp" && app.settings.gpMath);
    const fair = racing ? `<label class="check-field"><input type="checkbox" id="fair-race" ${app.settings.fairRace ? "checked" : ""}>フェアレース（チートスキル なし）</label>` : "";
    show(panel(`<span class="brand-small">${info.brand}</span><h1>${info.label}の じゅんび</h1>
      <div class="course-select">
        ${preview}
        <div>${difficultyField}${lapsField}${gpMath}${showMath ? mathSettings(app.settings) : ""}${fair}
        <p class="help-text">Shift / K で ドリフト → はなすと ターボ！<br>Z / L で ふうせん。おしたままで とべるよ。</p></div>
      </div><div class="button-row"><button id="start" class="primary">${mode === "free" ? "ドライブへ！" : "レースへ！"}　▶</button><button id="back" class="secondary">← もどる</button><button id="garage" class="secondary">マシンを かえる</button></div>`), "select");
    on("start", () => {
      readSelectForm();
      if (mode === "gp") app.gp = { index: 0, results: [], math: app.settings.gpMath };
      actions.save();
      actions.start();
    });
    for (const button of document.querySelectorAll("[data-course]")) {
      button.addEventListener("click", () => {
        readSelectForm();
        app.settings.course = button.dataset.course;
        actions.useCourse(app.settings.course);
        actions.demo();
        actions.save();
        select();
      });
    }
    document.getElementById("gp-math")?.addEventListener("change", () => {
      readSelectForm();
      select();
    });
    on("back", modes);
    on("garage", () => {
      readSelectForm();
      shop("skin", select);
    });
    document.getElementById("math-level")?.addEventListener("change", (event) => {
      document.getElementById("practice-options").hidden = event.target.value !== "practice";
    });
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

  // Shop: the panel sits on the left so the orbiting kart stays visible.
  function shop(tab = "machine", back = title) {
    const kinds = [["machine", "マシン"], ["skin", "スキン"], ["balloon", "ふうせん"]];
    const list = catalogue[tab];
    const cards = list.map((entry) => {
      const owned = app.progress.owned[tab].includes(entry.id);
      const equipped = app.progress.equipped[tab] === entry.id;
      const check = canBuy(app.progress, tab, entry.id);
      const detail = tab === "machine"
        ? `<span class="stars">${Object.entries(entry.stars).map(([key, value]) => `<span>${STAR_LABELS[key]} ${"★".repeat(value)}${"☆".repeat(5 - value)}</span>`).join("")}</span><small>${entry.note}</small>`
        : tab === "skin"
          ? `<small class="${entry.skill ? "skill" : ""}">${entry.skill ? "チートスキル：" : ""}${entry.skillText}</small>${entry.good ? `<small>とくいな コース：${courses[entry.good].name}</small>` : ""}`
          : `<small>みための かざり</small>`;
      const swatch = tab === "skin"
        ? `<i class="swatch animal" aria-hidden="true" style="background:linear-gradient(90deg, ${entry.colors.body} 60%, ${entry.colors.accent} 60%)">${entry.icon}</i>`
        : tab === "balloon"
          ? `<i class="swatch" style="background:${entry.colors[0] === "rainbow" ? "linear-gradient(90deg,#ff6b6b,#ffe66d,#7bd389,#5fc8ff,#a78bfa)" : `linear-gradient(90deg, ${entry.colors[0]} 50%, ${entry.colors[1]} 50%)`}"></i>`
          : "";
      const action = equipped
        ? `<span class="tag equipped">つかってる</span>`
        : owned
          ? `<button class="secondary small" data-equip="${entry.id}">つかう</button>`
          : `<button class="primary small" data-buy="${entry.id}" ${check.ok ? "" : "disabled"}>${yen(entry.price)}${check.reason === "money" ? `<br><small>あと ${yen(check.need)}</small>` : ""}</button>`;
      return `<article class="shop-card ${equipped ? "selected-card" : ""}">${swatch}<div><strong>${entry.name}</strong>${detail}</div>${action}</article>`;
    }).join("");
    show(`<div class="shop-layout"><section class="panel shop-panel" role="dialog" aria-modal="true">
      <header><div><span class="brand-small">MACHINE SHOP</span><h1>マシンショップ</h1></div>${money()}</header>
      <div class="tabs" role="tablist">${kinds.map(([kind, label]) => `<button role="tab" class="tab ${kind === tab ? "selected" : ""}" aria-selected="${kind === tab}" data-tab="${kind}">${label}</button>`).join("")}</div>
      <p class="help-text">${tab === "skin" ? "チートスキルは ゲームで みとめられた とくべつな ちから。「わるいチートは つかうなよ」！ フェアレースでは つかえないよ。" : tab === "machine" ? "マシンで はやさや まがりやすさが かわるよ。ぜんぶの ★の かずは だいたい おなじ！" : "ふうせんの かたちを かえよう。"}</p>
      <div class="shop-list">${cards}</div>
      <div class="button-row"><button id="back" class="secondary">← もどる</button></div>
    </section></div>`, "shop");
    for (const button of document.querySelectorAll("[data-tab]")) button.addEventListener("click", () => shop(button.dataset.tab, back));
    for (const button of document.querySelectorAll("[data-buy]")) {
      button.addEventListener("click", () => {
        if (!buy(app.progress, tab, button.dataset.buy).ok) return;
        actions.updateLook();
        actions.save();
        shop(tab, back);
        flash(`${list.find((entry) => entry.id === button.dataset.buy).name}を かったよ！`);
      });
    }
    for (const button of document.querySelectorAll("[data-equip]")) {
      button.addEventListener("click", () => {
        equip(app.progress, tab, button.dataset.equip);
        actions.updateLook();
        actions.save();
        shop(tab, back);
      });
    }
    on("back", back);
  }

  function flash(text) {
    const note = document.createElement("div");
    note.className = "toast";
    note.textContent = text;
    menus.append(note);
    setTimeout(() => note.remove(), 1800);
  }

  function collection() {
    const owned = (kind, list) => `${app.progress.owned[kind].length} / ${list.length}`;
    const titleCards = achievements.map((entry) => {
      const got = app.progress.achievements.includes(entry.id);
      return `<li class="${got ? "got" : ""}"><strong>${got ? "★" : "？"} ${entry.title}</strong><small>${entry.text}${entry.bonus ? `（ボーナス ${yen(entry.bonus)}）` : ""}</small></li>`;
    }).join("");
    const trophies = app.progress.trophies.length
      ? app.progress.trophies.map((trophy) => `<span class="trophy">🏆 ${difficulties[trophy.difficulty].name}${trophy.math ? "・けいさん" : ""}</span>`).join("")
      : "<span>グランプリで ゆうしょうすると もらえるよ</span>";
    const times = courseOrder.map((id) => `<li>${courses[id].name}：${app.progress.bestTimes[id] ? formatTime(app.progress.bestTimes[id]) : "—"}${app.progress.goldTimes.includes(id) ? " 🥇" : ""}</li>`).join("");
    const stats = app.progress.stats;
    show(panel(`<header><div><span class="brand-small">COLLECTION</span><h1>コレクション</h1></div>${money()}</header>
      <div class="collection-grid">
        <section><h2>あつめた もの</h2><p>マシン ${owned("machine", machines)}　スキン ${owned("skin", skins)}　ふうせん ${owned("balloon", balloons)}</p>
          <h2>トロフィー</h2><p class="trophies">${trophies}</p>
          <h2>タイムアタックの きろく</h2><ul class="times">${times}</ul>
          <h2>きろく</h2><p>レース ${stats.races}かい・1い ${stats.wins}かい・ミニターボ ${stats.miniturbos}かい<br>けいさん せいかい ${stats.mathCorrect} / ${stats.mathTotal}もん・コイン ${stats.coins}まい</p></section>
        <section><h2>しょうごう（${app.progress.achievements.length} / ${achievements.length}）</h2><ul class="titles">${titleCards}</ul></section>
      </div>
      <button id="back" class="secondary">← もどる</button>`, "collection-panel"), "collection");
    on("back", title);
  }

  function result(preview = false) {
    const race = app.race;
    const player = race.karts[0];
    const mode = app.mode;
    const summary = raceSummary(race, mode === "gp" ? "gp" : race.mode);
    let outcome = { prize: { lines: [], total: 0 }, unlocked: [], summary };
    if (!preview && !app.debug && !app.rewarded) {
      outcome = applyRaceResult(app.progress, summary);
      if (player.position === 1 && race.difficulty >= 3 && race.karts.length > 1) app.settings.championUnlocked = true;
      actions.save();
    } else if (preview || app.debug) {
      // Debug previews show the prize without saving it.
      outcome = applyRaceResult(structuredClone({ ...app.progress, settings: undefined }), summary);
    }
    if (mode === "gp" && !app.rewarded && app.gp) {
      app.gp.results[app.gp.index] = rankKarts(race).map((kart) => ({ id: kart.id, name: kart.racer.name, color: kart.racer.color, position: kart.position }));
    }
    app.rewarded = true;
    const solo = race.karts.length === 1;
    const time = player.finishTime ?? race.time;
    const heading = mode === "ta"
      ? (outcome.summary.newBest ? "じこベスト こうしん！" : "ナイスラン！")
      : player.position === 1 ? "ゆうしょう！ やったね！" : player.position <= 3 ? "ひょうしょうだい！ ナイスレース！" : "さいごまで よく はしったね！";
    const medal = mode === "ta" ? "⏱" : `${player.position}<small>い</small>`;
    const lines = outcome.prize.lines.map((line) => `<li><span>${line.label}</span><b>+${yen(line.amount)}</b></li>`).join("");
    const unlocked = outcome.unlocked.map((entry) => `<li class="unlock">★ しょうごう「${entry.title}」${entry.bonus ? ` +${yen(entry.bonus)}` : ""}</li>`).join("");
    const table = solo ? "" : `<table class="result-table" aria-label="レースのじゅんい"><tbody>${rankKarts(race).map((kart, i) => `<tr class="${kart.id === 0 ? "player-row" : ""}"><td>${i + 1}い</td><td><span style="color:${kart.racer.color}">●</span> ${kart.racer.name}${kart.id === 0 ? " ★" : ""}</td><td>${kart.estimated ? "やく " : ""}${formatTime(kart.finishTime ?? race.time)}</td></tr>`).join("")}</tbody></table>`;
    const laps = player.lapTimes.length ? `<p class="help-text">ラップ：${player.lapTimes.map((lap) => formatTime(lap)).join(" / ")}</p>` : "";
    const math = race.mode === "keisan" ? `<details class="math-review"><summary>けいさんの ふりかえり（せいかい ${summary.mathCorrect} / ${summary.mathTotal}）</summary>${player.math.mistakes.length ? player.math.mistakes.map((problem) => `<p>${problem.question}　こたえ：<b>${problem.answer}</b>（えらんだ こたえ：${problem.chosen}）</p>`).join("") : "<p>ぜんぶ せいかい！ すごい！</p>"}</details>` : "";
    const gpLast = mode === "gp" && app.gp && app.gp.index >= courseOrder.length - 1;
    const nextLabel = mode === "gp" ? (gpLast ? "そうごう けっかへ　▶" : "つぎの レースへ　▶") : "もういちど　▶";
    show(panel(`<span class="brand-small">FINISH! / ${race.track.name}${mode === "gp" && app.gp ? `　グランプリ ${app.gp.index + 1} / ${courseOrder.length}` : ""}</span>
      <div class="result-heading ${player.position === 1 && !solo ? "winner" : ""}"><div class="result-medal">${medal}</div><div><h1>${heading}</h1><p>ゴールタイム ${formatTime(time)}</p></div></div>
      <div class="result-grid">${table}<div class="prize-box"><h2>もらった おこづかい</h2><ul class="prize-lines">${lines || "<li><span>こんかいは なし</span><b>0えん</b></li>"}${unlocked}</ul><p class="prize-total">ごうけい <b data-count="${outcome.prize.total + outcome.unlocked.reduce((sum, entry) => sum + entry.bonus, 0)}">0</b>えん</p></div></div>
      <p class="help-text">ミニターボ ${player.miniturbos}かい　／　コイン ${player.earnedCoins}まい　／　ショートカット ${summary.mathCorrect}かい${summary.secretsFound ? "　／　ひみつみち はっけん！" : ""}${app.debug ? "　（デバッグ：ほぞんしないよ）" : ""}</p>
      ${laps}${math}
      <div class="button-row"><button id="again" class="primary">${nextLabel}</button>${mode === "gp" ? "" : `<button id="change" class="secondary">コースを かえる</button>`}<button id="title" class="secondary">タイトルへ</button>${money()}</div>`, "result-panel"), "result");
    countUp(document.querySelector("[data-count]"));
    if (player.position === 1 && !solo) document.body.classList.add("celebrate");
    on("again", () => {
      document.body.classList.remove("celebrate");
      if (mode !== "gp") return actions.start();
      if (gpLast) return gpFinal();
      app.gp.index++;
      actions.start();
    });
    on("change", () => {
      document.body.classList.remove("celebrate");
      select();
    });
    on("title", () => {
      document.body.classList.remove("celebrate");
      title();
    });
  }

  // Coin counter animation for the prize total (skipped with reduced motion).
  function countUp(node) {
    if (!node) return;
    const target = Number(node.dataset.count);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || target === 0) {
      node.textContent = target.toLocaleString();
      return;
    }
    const startTime = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / 1200);
      node.textContent = Math.round(target * (1 - (1 - t) ** 3)).toLocaleString();
      if (t < 1 && node.isConnected) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function gpFinal() {
    const standings = gpStandings(app.gp.results.filter(Boolean));
    const place = standings.findIndex((row) => row.id === 0) + 1;
    const won = place === 1;
    let bonus = { bonus: 0, unlocked: [] };
    if (!app.debug) {
      bonus = applyGrandPrix(app.progress, { won, difficulty: app.settings.difficulty, math: app.gp.math });
      actions.save();
    }
    show(panel(`<span class="brand-small">GRAND PRIX RESULT</span>
      <div class="result-heading ${won ? "winner" : ""}"><div class="result-medal">${won ? "🏆" : `${place}<small>い</small>`}</div><div><h1>${won ? "にじいろカップ ゆうしょう！" : `そうごう ${place}い！`}</h1><p>${won ? `トロフィーと ${yen(bonus.bonus)} ゲット！` : "つぎは ゆうしょうを めざそう！"}</p></div></div>
      <table class="result-table"><tbody>${standings.map((row, i) => `<tr class="${row.id === 0 ? "player-row" : ""}"><td>${i + 1}い</td><td>${row.name}${row.id === 0 ? " ★" : ""}</td><td>${row.points}てん</td></tr>`).join("")}</tbody></table>
      ${bonus.unlocked.map((entry) => `<p class="unlock">★ しょうごう「${entry.title}」</p>`).join("")}
      <div class="button-row"><button id="title" class="primary">タイトルへ</button>${money()}</div>`, "result-panel"), "result");
    if (won) document.body.classList.add("celebrate");
    app.gp = null;
    on("title", () => {
      document.body.classList.remove("celebrate");
      title();
    });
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
  return { title, modes, select, settings, pause, result, shop, collection };
}
