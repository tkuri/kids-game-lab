// Menu screens built from small HTML templates. Every button uses data-act names,
// handled by the `actions` object passed in from main.js.
import { ANIMALS, ALL_ANIMALS, animalOf } from "../sim/animals.js";
import { COURSES, COURSE_ORDER, GP_ORDER } from "../sim/courses.js";
import { DIFFICULTIES, DIFFICULTY_ORDER } from "../sim/race.js";
import { SHOP, ACHIEVEMENTS, owns, animalUnlocked, recordFor } from "../sim/progress.js";
import { COATS } from "../render/animal-model.js";
import { ITEMS } from "../sim/items.js";
import { formatTime } from "./hud.js";
import { cleanName, nameCharacters, MAX_NAME } from "../sim/player-name.js";

const menus = document.getElementById("menus");
const dialogs = document.getElementById("dialogs");

const COURSE_PICS = {
  wakuwaku: ["🔨", "linear-gradient(#9be15d, #58c77a)"],
  jungle: ["🌴", "linear-gradient(#3cb35a, #1f8a6e)"],
  savanna: ["🦒", "linear-gradient(#ffd27a, #e8a24a)"],
  sweets: ["🍩", "linear-gradient(#ffc2e2, #ff8fc7)"],
  zenbu: ["🚗🗡️⛰️⛵⛄", "linear-gradient(100deg, #9be15d, #ffd27a 35%, #6bb8ff 65%, #eaf5ff)"],
  tonde: ["🔨🕊️🤸🙃🚲", "linear-gradient(100deg, #8fb8ff, #ffd0e6 50%, #8be0a0)"],
};

export const MODE_INFO = {
  race: { name: "アスレチックレース", icon: "🏁", lead: "8ひきで きょうそう！ とくぎで ライバルを おいぬこう" },
  gp: { name: "アニマルグランプリ", icon: "🏆", lead: "4つの コースを つづけて はしり、ポイントで ゆうしょうを めざそう" },
  change: { name: "どうぶつチェンジレース", icon: "🔄", lead: "ゲートを くぐると その どうぶつに へんしん！ つぎの しかけに あう どうぶつを えらぼう" },
  survival: { name: "いきのこりバトル", icon: "💪", lead: "ゆかが きえていく！ さいごまで のこった どうぶつの かち" },
  time: { name: "タイムアタック", icon: "⏱️", lead: "ひとりで はしって じこベストを めざそう" },
  free: { name: "じゆうに あそぶ", icon: "🌈", lead: "ライバルなし。ちかみちを さがしたり とくぎを れんしゅう しよう" },
};

function esc(text) {
  return String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

function mount(target, html, actions) {
  target.innerHTML = html;
  target.querySelectorAll("[data-act]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      actions.click?.();
      const [name, ...args] = el.dataset.act.split(":");
      actions[name]?.(...args);
    });
  });
  const first = target.querySelector("[autofocus]") || target.querySelector("button");
  first?.focus({ preventScroll: true });
}

export function clearMenus() {
  menus.innerHTML = "";
}
export function clearDialogs() {
  dialogs.innerHTML = "";
}

const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);

function nameButton(progress) {
  const label = progress.playerName ? `🏷️ ${progress.playerName} ✏️` : "🏷️ なまえを つける";
  return `<button class="btn name-button" data-act="playerName" title="${esc(label)}">${esc(label)}</button>`;
}

export function showNameDialog(app, actions) {
  let composing = false;
  const close = () => {
    clearDialogs();
    menus.inert = false;
    menus.querySelector('[data-act="playerName"]')?.focus({ preventScroll: true });
  };
  // iOS keeps composing while a button is tapped, so the button always accepts the text as it is.
  const confirm = () => {
    actions.saveName(cleanName(input.value));
    close();
  };
  menus.inert = true;
  mount(dialogs, `
    <div class="shade">
      <div class="panel name-dialog" role="dialog" aria-modal="true" aria-labelledby="name-heading">
        <h2 id="name-heading">🏷️ じぶんの なまえ</h2>
        <label for="player-name">なまえ</label>
        <input id="player-name" type="text" value="${esc(app.progress.playerName)}" autocomplete="off" enterkeyhint="done" aria-describedby="name-count name-help" autofocus>
        <p id="name-count" aria-live="polite">8もじまで</p>
        <p id="name-help">ニックネームが おすすめ。なまえは この きかいの なかだけに のこるよ。<br>からっぽで きめると「あなた」に もどるよ。</p>
        <div class="row end">
          <button class="btn" data-act="cancelName">やめる</button>
          <button class="btn go" data-act="confirmName">これに する！</button>
        </div>
      </div>
    </div>`, { click: actions.click, cancelName: close, confirmName: confirm });
  const input = dialogs.querySelector("input");
  const count = dialogs.querySelector("#name-count");
  function updateCount() {
    if (composing) return;
    const length = nameCharacters(input.value.normalize("NFC")).length;
    count.textContent = length > MAX_NAME ? "8もじまで。はじめの 8もじに なるよ" : `8もじまで（いま ${length}もじ）`;
  }
  input.addEventListener("compositionstart", () => {
    composing = true;
  });
  input.addEventListener("compositionend", () => {
    composing = false;
    updateCount();
  });
  input.addEventListener("input", updateCount);
  // Keep every typing key inside the modal, including P / Escape game controls.
  dialogs.querySelector(".name-dialog").addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (composing || event.isComposing || event.keyCode === 229) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Enter" && event.target === input) {
      event.preventDefault();
      confirm();
    } else if (event.key === "Tab") {
      const controls = [...dialogs.querySelectorAll("input, button")];
      const index = controls.indexOf(document.activeElement);
      if ((event.shiftKey && index === 0) || (!event.shiftKey && index === controls.length - 1)) {
        event.preventDefault();
        controls[event.shiftKey ? controls.length - 1 : 0].focus();
      }
    }
  });
  updateCount();
}

// --- Title -----------------------------------------------------------------------

export function showTitle(app, actions) {
  const p = app.progress;
  mount(menus, `
    <div class="title">
      <div class="logo-wrap">
        <h1 class="logo" aria-label="動物レース">
          <svg viewBox="0 0 620 154" aria-hidden="true">
            <defs>
              <linearGradient id="timber" x2="0" y2="1">
                <stop stop-color="#ffc36a"/><stop offset=".5" stop-color="#bf6c31"/><stop offset="1" stop-color="#83421d"/>
              </linearGradient>
              <linearGradient id="sunny" x2="0" y2="1">
                <stop stop-color="#ffff87"/><stop offset=".58" stop-color="#ffda18"/><stop offset="1" stop-color="#ff8412"/>
              </linearGradient>
              <linearGradient id="ocean" x2="0" y2="1">
                <stop stop-color="#a0ffff"/><stop offset=".45" stop-color="#24dcff"/><stop offset="1" stop-color="#0076eb"/>
              </linearGradient>
              <pattern id="checker" width="30" height="30" patternUnits="userSpaceOnUse">
                <rect width="30" height="30" fill="white"/><path d="M0 0h15v15H0zM15 15h15v15H15z" fill="#352623"/>
              </pattern>
              <g id="sprig">
                <path fill="url(#checker)" stroke="#512813" stroke-width="3" d="M10 55l75 12v56L10 111Z"/>
                <path fill="#77cc26" stroke="#416019" stroke-width="4" d="M94 42Q47 54 36 10Q80 8 94 42Q84 6 121 4Q121 34 94 42"/>
              </g>
              <text id="letters" x="310" y="112" text-anchor="middle" font-size="96" font-weight="1000"><tspan fill="url(#sunny)">動物</tspan><tspan fill="url(#ocean)">レース</tspan></text>
            </defs>
            <use href="#sprig"/><use href="#sprig" transform="translate(620 0) scale(-1 1)"/>
            <rect x="53" y="30" width="514" height="104" rx="25" stroke="#542512" stroke-width="9" fill="url(#timber)"/>
            <path d="M62 82Q200 69 300 80T556 81" fill="none" stroke="#693016" stroke-width="6"/>
            <g stroke-linejoin="round" paint-order="stroke fill">
              <use href="#letters" stroke="#55230c" stroke-width="24" y="5"/>
              <use href="#letters" stroke="#642e13" stroke-width="20"/>
              <use href="#letters" stroke="white" stroke-width="9"/>
              <use href="#letters"/>
            </g>
            <g transform="translate(356 129) rotate(12)" fill="#ffab18" stroke="#60290c" stroke-width="4">
              <ellipse rx="16" ry="12" cy="7"/><circle cx="-19" cy="-6" r="6"/><circle cx="-7" cy="-15" r="6"/>
              <circle cx="7" cy="-15" r="6"/><circle cx="19" cy="-6" r="6"/>
            </g>
          </svg>
        </h1>
        <div class="subtitle">とんで！ のぼって！ かけぬけろ！</div>
        <div class="title-name">${nameButton(p)}</div>
        <p class="tagline">あしが はやいだけでは かてない！ どうぶつの とくぎを つかいこなそう</p>
        <div class="menu-grid">
          <button class="btn go" data-act="pickMode:race" autofocus><span class="ic">🏁</span>レースで あそぶ</button>
          <button class="btn" data-act="pickMode:gp"><span class="ic">🏆</span>グランプリ</button>
          <button class="btn" data-act="pickMode:change"><span class="ic">🔄</span>チェンジレース</button>
          <button class="btn" data-act="pickMode:survival"><span class="ic">💪</span>いきのこりバトル</button>
          <button class="btn" data-act="pickMode:time"><span class="ic">⏱️</span>タイムアタック</button>
          <button class="btn" data-act="pickMode:free"><span class="ic">🌈</span>じゆうに あそぶ</button>
          <button class="btn green" data-act="plaza"><span class="ic">🌳</span>アニマルひろば</button>
          <button class="btn" data-act="shop"><span class="ic">🛍️</span>ショップ</button>
          <button class="btn" data-act="records"><span class="ic">📒</span>きろく・じっせき</button>
          <button class="btn" data-act="help"><span class="ic">❓</span>あそびかた</button>
          <button class="btn" data-act="settings"><span class="ic">⚙️</span>せってい</button>
        </div>
      </div>
      <div></div>
    </div>
    <div class="title-foot"><a href="../../index.html">← Kids Game Lab</a><span class="chip">げんあん：しょうがく3ねんせい</span></div>
    <div class="title-right"><span class="coins">🪙 ${p.coins}</span></div>
  `, actions);
}

// --- Animal select ---------------------------------------------------------------

export function showAnimalSelect(app, actions) {
  const p = app.progress;
  const selected = app.pick.animal;
  const a = ANIMALS[selected];
  const unlocked = animalUnlocked(p, selected);
  const cards = ALL_ANIMALS.map((id) => {
    const info = ANIMALS[id];
    const locked = !animalUnlocked(p, id);
    return `<button class="animal-card ${id === selected ? "on" : ""} ${locked ? "locked" : ""}" style="--accent:${info.accent}" data-act="selectAnimal:${id}">
      ${locked ? '<span class="lock">🔒</span>' : ""}
      <div class="face">${info.icon}</div><b>${info.name}</b><small>${info.ability}</small></button>`;
  }).join("");
  const mode = MODE_INFO[app.pick.mode];
  mount(menus, `
    <div class="shade side">
      <div class="panel side-panel">
        <div class="panel-head"><h2>${mode.icon} どうぶつを えらぼう</h2><div class="select-name">${nameButton(p)}</div><span class="coins">🪙 ${p.coins}</span></div>
        <div class="select-layout">
          <div class="animal-grid">${cards}</div>
          <div class="animal-detail" style="--accent:${a.accent}">
            <h3>${a.icon} ${a.name}</h3>
            <div class="ability">とくぎ：${a.ability}</div>
            <div class="stars">
              <span>はやさ</span><span>${stars(a.stars.speed)}</span>
              <span>ジャンプ</span><span>${stars(a.stars.jump)}</span>
              <span>のぼる</span><span>${stars(a.stars.climb)}</span>
              <span>じゃま</span><span>${stars(a.stars.block)}</span>
            </div>
            <p>💡 ${esc(a.howTo)}</p>
            <p>👍 とくい：${esc(a.good)}</p>
            ${unlocked ? "" : `<p>🔒 ショップで ${SHOP.find((s) => s.id === `animal:${selected}`)?.price ?? ""} コインで なかまに なるよ</p>`}
          </div>
        </div>
        <div class="row end" style="margin-top:10px">
          <button class="btn" data-act="title">もどる</button>
          <button class="btn" data-act="dressUp">👒 きせかえ</button>
          <button class="btn go" data-act="animalNext" ${unlocked ? "autofocus" : "disabled"}>${app.pick.mode === "gp" || app.pick.mode === "survival" ? "つぎへ" : "コースを えらぶ"} ▶</button>
        </div>
      </div>
    </div>`, actions);
}

// --- Course / options select -----------------------------------------------------

export function showCourseSelect(app, actions) {
  const p = app.progress;
  const mode = app.pick.mode;
  const s = p.settings;
  const needsCourse = mode !== "gp" && mode !== "survival";
  const courseCards = COURSE_ORDER.map((id) => {
    const c = COURSES[id];
    const [pic, bg] = COURSE_PICS[id];
    const rec = recordFor(p, id, app.pick.animal);
    const time = p.timeRecords[id]?.[app.pick.animal];
    let best = "";
    if (mode === "time" && time) best = `ベスト ${formatTime(time)}`;
    else if (rec) best = `さいこう ${rec.bestPlace}い${rec.wins ? " 👑" : ""}`;
    const goodFor = c.best.map((x) => ANIMALS[x].icon).join("");
    return `<button class="course-card ${id === app.pick.course ? "on" : ""} ${c.wide ? "wide" : ""}" data-act="selectCourse:${id}">
      <div class="pic" style="background:${bg}">${pic}</div>
      <b>${c.name}</b><small>${c.level}・${esc(c.blurb)}</small><small>とくいな どうぶつ ${goodFor}</small>
      <div class="best">${best}</div></button>`;
  }).join("");
  const diff = DIFFICULTY_ORDER.map((id) => `<button class="${s.difficulty === id ? "on" : ""}" data-act="setDifficulty:${id}">${DIFFICULTIES[id].name}</button>`).join("");
  const info = MODE_INFO[mode];
  const gpList = mode === "gp" ? `<p class="lead">コース：${GP_ORDER.map((id) => COURSES[id].short).join(" → ")}</p>` : "";
  mount(menus, `
    <div class="shade">
      <div class="panel">
        <div class="panel-head"><h2>${info.icon} ${info.name}</h2><span class="chip">${ANIMALS[app.pick.animal].icon} ${ANIMALS[app.pick.animal].name}</span></div>
        <p class="lead">${info.lead}</p>
        ${gpList}
        ${needsCourse ? `<div class="course-grid">${courseCards}</div>` : ""}
        <div class="options">
          ${mode === "time" || mode === "free" ? "" : `<div class="opt"><span>つよさ</span><div class="seg">${diff}</div></div>`}
          ${mode === "time" || mode === "free" ? "" : `<div class="opt"><span>とくぎ・アイテムの じゃま</span><div class="seg">
            <button class="${s.interference ? "on" : ""}" data-act="setInterference:1">あり</button>
            <button class="${!s.interference ? "on" : ""}" data-act="setInterference:0">なし（アスレチックだけ）</button></div></div>`}
          <div class="opt"><span>あんしん モード（おちても すぐ ちかくに もどる）</span><div class="seg">
            <button class="${s.assist ? "on" : ""}" data-act="setAssist:1">オン</button>
            <button class="${!s.assist ? "on" : ""}" data-act="setAssist:0">オフ</button></div></div>
        </div>
        <div class="row end">
          <button class="btn" data-act="back">もどる</button>
          <button class="btn go" data-act="startRace" autofocus>スタート！</button>
        </div>
      </div>
    </div>`, actions);
}

// --- Results ---------------------------------------------------------------------

export function showResult(app, data, actions) {
  const race = app.race;
  const rows = data.standings.map((s) => {
    const r = race.racers[s.index];
    const time = race.mode === "survival" ? (s.survived ? "のこった！" : `${Math.max(0, s.time).toFixed(1)}びょう`) : r.finished ? formatTime(s.time) : "ゴールまえ";
    return `<li class="${r.isPlayer ? "me" : ""}"><span class="p">${s.place}い</span><span>${animalOf(r.animal).icon}</span><span class="racer-name" title="${esc(r.name)}">${esc(r.name)}</span><span>${time}</span></li>`;
  }).join("");
  const player = race.racers[0];
  const st = player.stats;
  const lines = data.reward.lines.map((l) => `<li><span>${esc(l.label)}</span><b>+${l.coins}</b></li>`).join("");
  const unlocked = data.reward.unlocked.map((id) => {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    return `<div class="unlock">${a.icon} じっせき「${a.name}」</div>`;
  }).join("");
  const solo = race.mode === "time" || race.mode === "free";
  const namedWinner = race.playerName && data.place === 1 && !solo;
  const title = namedWinner
    ? `🏆 ${race.playerName} 1い！ やったね！`
    : race.mode === "survival"
    ? data.place === 1 ? "🏆 さいごまで のこった！" : `${data.place}い`
    : solo ? `ゴール！ ${formatTime(player.finishTime)}` : data.place === 1 ? "🏆 1い！ やったね！" : `${data.place}い ゴール！`;
  const gpButtons = app.gp && !app.gp.done
    ? `<button class="btn go" data-act="gpNext" autofocus>つぎの コースへ ▶</button>`
    : "";
  const gpTable = app.gp ? gpStandings(app) : "";
  const best = race.mode === "time" ? `<p class="stat-line">ベスト：${formatTime(app.progress.timeRecords[race.courseId]?.[player.animal] ?? player.finishTime)} ${data.reward.newRecord ? "✨ しんきろく！" : ""}</p>` : "";
  mount(menus, `
    <div class="shade">
      <div class="panel">
        <div class="result-layout">
          <div>
            <div class="big-place${namedWinner ? " named" : ""}">${esc(title)}</div>
            ${best}
            <p class="stat-line">${animalOf(player.animal).icon} とくぎ ${st.abilities}かい・ぱっくん ${st.eats}・ねむらせた ${st.sleeps}・おちた ${st.falls}かい</p>
            ${st.shortcuts.length ? `<p class="stat-line">🗺️ みつけた ちかみち：${st.shortcuts.map(esc).join("、")}</p>` : ""}
            <ul class="reward-lines">${lines}</ul>
            <p class="stat-line">ごうけい <span class="coins">🪙 +${data.reward.coins}</span> もっている コイン ${app.progress.coins}</p>
            ${unlocked}
          </div>
          <div>
            ${solo ? "" : `<ol class="standings">${rows}</ol>`}
            ${gpTable}
          </div>
        </div>
        <div class="row end" style="margin-top:12px">
          ${gpButtons}
          ${app.gp && !app.gp.done ? "" : `<button class="btn go" data-act="again" autofocus>もういちど</button>
          <button class="btn" data-act="changeAnimal">どうぶつを かえる</button>
          ${race.mode === "survival" || app.gp ? "" : `<button class="btn" data-act="changeCourse">コースを かえる</button>`}
          <button class="btn" data-act="title">タイトルへ</button>`}
        </div>
      </div>
    </div>`, actions);
}

function gpStandings(app) {
  const gp = app.gp;
  const rows = gp.order().map((e, i) => `<li class="${e.isPlayer ? "me" : ""}"><span class="p">${i + 1}い</span><span>${ANIMALS[e.animal].icon}</span><span class="racer-name" title="${esc(e.name)}">${esc(e.name)}</span><span>${e.points}pt</span></li>`).join("");
  const head = gp.done ? (gp.order()[0].isPlayer ? "👑 グランプリ ゆうしょう！" : "グランプリ おわり！") : `グランプリ ${gp.index + 1} / ${GP_ORDER.length}`;
  return `<h3>${head}</h3><ol class="standings">${rows}</ol>`;
}

// --- Pause -----------------------------------------------------------------------

export function showPause(app, actions) {
  const s = app.progress.settings;
  const plaza = app.race?.mode === "plaza";
  mount(dialogs, `
    <div class="shade">
      <div class="panel pause-panel">
        <h2>ひとやすみ</h2>
        <button class="btn go" data-act="resume" autofocus>つづける</button>
        ${plaza ? "" : `<button class="btn" data-act="restart">さいしょから</button>`}
        <div class="toggle-row"><span>おと</span><button class="btn small" data-act="toggleSound">${s.sound ? "🔊 オン" : "🔇 オフ"}</button></div>
        <div class="toggle-row"><span>あんしん モード</span><button class="btn small" data-act="toggleAssist">${s.assist ? "オン" : "オフ"}</button></div>
        <button class="btn" data-act="help">あそびかた</button>
        <button class="btn" data-act="quit">タイトルへ</button>
      </div>
    </div>`, actions);
}

// --- Shop / dress up -------------------------------------------------------------

export function showShop(app, actions, tab = "hat") {
  const p = app.progress;
  const animal = app.pick.animal;
  const eq = p.equipped[animal];
  const tabs = [["color", "いろ"], ["hat", "ぼうし"], ["trail", "あしあと"], ["dance", "ダンス"], ["animal", "どうぶつ"]];
  let items = [];
  if (tab === "color") {
    items = [{ id: `color:${animal}:base`, type: "color", value: "base", name: "いつもの いろ", price: 0, free: true }, ...SHOP.filter((s) => s.type === "color" && s.animal === animal)];
  } else if (tab === "hat") {
    items = [{ id: "hat:none", type: "hat", value: "none", name: "なし", icon: "🚫", price: 0, free: true }, ...SHOP.filter((s) => s.type === "hat")];
  } else if (tab === "trail") {
    items = [{ id: "trail:none", type: "trail", value: "none", name: "なし", icon: "🚫", price: 0, free: true }, ...SHOP.filter((s) => s.type === "trail")];
  } else if (tab === "dance") {
    items = [{ id: "dance:hop", type: "dance", value: "hop", name: "ぴょんぴょん ダンス", icon: "🐾", price: 0, free: true }, ...SHOP.filter((s) => s.type === "dance")];
  } else {
    items = SHOP.filter((s) => s.type === "animal");
  }
  const cards = items.map((item) => {
    const have = item.free || owns(p, item.id);
    const on = item.type === "animal" ? false : eq[item.type] === item.value;
    const coat = item.type === "color" ? COATS[animal][item.value] : null;
    const icon = coat ? `<div class="swatch" style="background:linear-gradient(135deg, ${coat[0]} 55%, ${coat[1]} 55%)"></div>` : `<div class="ic">${item.icon}</div>`;
    let button;
    if (item.type === "animal") button = have ? `<span class="chip">なかまに なった！</span>` : `<button class="btn small blue" data-act="buy:${item.id}" ${p.coins < item.price ? "disabled" : ""}>🪙 ${item.price}</button>`;
    else if (on) button = `<span class="chip">そうびちゅう</span>`;
    else if (have) button = `<button class="btn small green" data-act="equip:${item.type}:${item.value}">つける</button>`;
    else button = `<button class="btn small blue" data-act="buy:${item.id}" ${p.coins < item.price ? "disabled" : ""}>🪙 ${item.price}</button>`;
    return `<div class="shop-item ${on ? "equipped" : ""}">${icon}<b>${esc(item.name)}</b>${button}</div>`;
  }).join("");
  const animals = ALL_ANIMALS.filter((id) => animalUnlocked(p, id)).map((id) => `<button class="${id === animal ? "on" : ""}" data-act="shopAnimal:${id}:${tab}">${ANIMALS[id].icon}</button>`).join("");
  mount(menus, `
    <div class="shade side">
      <div class="panel side-panel">
        <div class="panel-head"><h2>🛍️ ショップ・きせかえ</h2><span class="coins">🪙 ${p.coins}</span></div>
        <div class="row" style="margin-bottom:8px"><span class="chip">だれに きせる？</span><div class="seg">${animals}</div></div>
        <div class="tabs">${tabs.map(([id, name]) => `<button class="${tab === id ? "on" : ""}" data-act="shopTab:${id}">${name}</button>`).join("")}</div>
        <div class="shop-list">
          <div class="shop-grid">${cards}</div>
          <p class="lead" style="margin-top:10px">きせかえは みための おしゃれだよ。つよさは かわらないから すきなものを えらんでね</p>
        </div>
        <div class="row end"><button class="btn go" data-act="shopDone" autofocus>おわり</button></div>
      </div>
    </div>`, actions);
}

// --- Records ---------------------------------------------------------------------

export function showRecords(app, actions) {
  const p = app.progress;
  const head = ALL_ANIMALS.filter((id) => animalUnlocked(p, id)).map((id) => `<th>${ANIMALS[id].icon}</th>`).join("");
  const rows = COURSE_ORDER.map((c) => {
    const cells = ALL_ANIMALS.filter((id) => animalUnlocked(p, id)).map((id) => {
      const rec = recordFor(p, c, id);
      const ta = p.timeRecords[c]?.[id];
      if (!rec && !ta) return "<td>-</td>";
      return `<td>${rec ? `${rec.bestPlace}い${rec.wins ? "👑" : ""}` : ""}${ta ? `<br><small>⏱️${formatTime(ta)}</small>` : ""}</td>`;
    }).join("");
    return `<tr><th>${COURSES[c].short}</th>${cells}</tr>`;
  }).join("");
  const ach = ACHIEVEMENTS.map((a) => `<div class="ach ${p.achievements[a.id] ? "" : "off"}"><span class="ic">${a.icon}</span>${a.name}</div>`).join("");
  const trophies = DIFFICULTY_ORDER.map((d) => {
    const t = p.trophies[`gp:${d}`];
    return `<span class="chip">${DIFFICULTIES[d].name} ${t === 1 ? "🥇" : t === 2 ? "🥈" : t === 3 ? "🥉" : "・"}</span>`;
  }).join(" ");
  const got = ACHIEVEMENTS.filter((a) => p.achievements[a.id]).length;
  mount(menus, `
    <div class="shade">
      <div class="panel">
        <div class="panel-head"><h2>📒 きろく・じっせき</h2><span class="chip">レース ${p.stats.races}かい・1い ${p.stats.wins}かい</span></div>
        <h3>どうぶつべつ さいこうじゅんい</h3>
        <table class="records-table"><tr><th></th>${head}</tr>${rows}</table>
        <h3>グランプリ トロフィー</h3><div class="row">${trophies}</div>
        <h3>じっせき ${got} / ${ACHIEVEMENTS.length}</h3>
        <div class="ach-grid">${ach}</div>
        <div class="row end" style="margin-top:12px"><button class="btn go" data-act="title" autofocus>もどる</button></div>
      </div>
    </div>`, actions);
}

// --- Settings --------------------------------------------------------------------

export function showSettings(app, actions) {
  const s = app.progress.settings;
  const seg = (key, options) => `<div class="seg">${options.map(([value, label]) => `<button class="${String(s[key]) === String(value) ? "on" : ""}" data-act="setting:${key}:${value}">${label}</button>`).join("")}</div>`;
  mount(menus, `
    <div class="shade">
      <div class="panel" style="width:min(720px,100%)">
        <h2>⚙️ せってい</h2>
        <div class="options" style="grid-template-columns:1fr">
          <div class="opt"><span>こうかおん</span>${seg("sound", [[true, "オン"], [false, "オフ"]])}</div>
          <div class="opt"><span>おんがく</span>${seg("music", [[0, "なし"], [0.3, "小さめ"], [0.5, "ふつう"], [0.8, "大きめ"]])}</div>
          <div class="opt"><span>カメラ</span>${seg("camera", [["near", "ちかい"], ["normal", "ふつう"], ["far", "とおい"]])}</div>
          <div class="opt"><span>がしつ（スマホで おもい ときは「かるい」）</span>${seg("quality", [["auto", "おまかせ"], ["low", "かるい"], ["medium", "ふつう"], ["high", "きれい"]])}</div>
          <div class="opt"><span>うごきを へらす（ちらつき・こうかを ひかえめに）</span>${seg("reducedMotion", [[true, "オン"], [false, "オフ"]])}</div>
          <div class="opt"><span>あんしん モード</span>${seg("assist", [[true, "オン"], [false, "オフ"]])}</div>
        </div>
        <p class="lead">がしつを かえたら つぎの レースから かわるよ</p>
        <div class="row end"><button class="btn go" data-act="title" autofocus>もどる</button></div>
      </div>
    </div>`, actions);
}

// --- Help ------------------------------------------------------------------------

export function showHelp(target, actions) {
  const items = Object.values(ITEMS).map((i) => `${i.icon} ${i.name}：${i.help}`).join("<br>");
  mount(target === "dialogs" ? dialogs : menus, `
    <div class="shade">
      <div class="panel">
        <h2>❓ あそびかた</h2>
        <div class="help-grid">
          <div class="help-card"><b>🎮 そうさ</b><br>パソコン：<kbd>←→↑↓</kbd>か<kbd>WASD</kbd>で いどう、<kbd>Space</kbd> ジャンプ、<kbd>Z</kbd> とくぎ、<kbd>X</kbd> アイテム、<kbd>R</kbd> もどる、<kbd>Esc</kbd> ポーズ<br>スマホ：ひだりがわを なぞって いどう、みぎの ボタンで ジャンプ・とくぎ・アイテム</div>
          <div class="help-card"><b>🏁 ルール</b><br>アスレチックを こえて ゴールを めざそう。おちても チェックポイントから すぐ もどれるよ。ジャンプは ながく おすと たかく とぶ。<br>みちが わかれる ところは かんばんを みてね。どうぶつごとに とくいな みちが あるよ！</div>
          <div class="help-card"><b>🐾 とくぎ</b><br>🐰 うさぎ：くうちゅうで もう1かい ジャンプ。Zで ちょうジャンプ<br>🦁 ライオン：Zで まえの ライバルを ぱっくん！ ボールも たべる<br>🐆 チーター：Zで ちょうこうそくダッシュ<br>🐶 いぬ：Zで ねむねむウェーブ。しかけも ねむる。ためると コースじゅう<br>🐱 ねこ：🐾の かべに むかって すすむと のぼれる。Zで とびつき</div>
          <div class="help-card"><b>🎪 ぜんぶいり アスレチック</b><br>🗡️ けん：Z（とくぎボタン）で ナイトを たおすと とびらが ひらく<br>🚗⛵ くるま・ふね：Zで ターボ　🍩 たべもの：ジャンプを れんだ<br>🏊 およぐ：ジャンプを リズムよく　🎪 つなわたり：かたむいたら はんたいへ ←→<br>⛄ ゆきだるま：ふわふわの ゆきを とおると はやく おおきくなる</div>
          <div class="help-card"><b>🕊️ とんで こいで アスレチック</b><br>🕊️ はね：ジャンプを ポンポン タップして とぶ（タップしないと とべない）<br>🤸 でんぐりがえし：ピンに あたると スピードアップ<br>🙃 さかだち：← と → が はんたい（あんしん モードなら そのまま）<br>⏫ トランポリン：おりる ときに ジャンプで もっと たかく<br>🚲 じてんしゃ：ジャンプを れんだすると はやい</div>
          <div class="help-card"><b>🎁 アイテム</b><br>${items}</div>
        </div>
        <div class="row end" style="margin-top:12px"><button class="btn go" data-act="closeHelp" autofocus>わかった！</button></div>
      </div>
    </div>`, actions);
}

export function toast(text) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = text;
  el.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);background:#fff;border:4px solid #ffcf3a;border-radius:99px;padding:8px 18px;font-weight:900;z-index:30;box-shadow:0 4px 0 #0002";
  document.body.append(el);
  setTimeout(() => el.remove(), 1800);
}
