import { characters } from "../data/characters.js";
import { cosmetics } from "../data/cosmetics.js";
import { items } from "../data/items.js";
import { achievements } from "../data/achievements.js";
import { portrait } from "../render/character-art.js";
import { itemIcons } from "../render/stage-art.js";

export const modes = [
  {
    id: "runner",
    title: "にげる",
    subtitle: "にげて、たすけて、大ぼうけん！",
    character: "piko",
    icon: "✦",
    color: "pink",
  },
  {
    id: "hunter",
    title: "ハンター",
    subtitle: "ダッシュして やさしく タッチ！",
    character: "gurasan",
    icon: "✋",
    color: "purple",
  },
  {
    id: "party",
    title: "わくわくおにごっこ",
    subtitle: "なにが おこるか おたのしみ！",
    character: "ribbon",
    icon: "🌈",
    color: "yellow",
  },
  {
    id: "free",
    title: "じゆうにあそぶ",
    subtitle: "じかんを きにせず、のんびり。",
    character: "poron",
    icon: "☁",
    color: "blue",
  },
];

const labels = {
  glasses: "サングラス",
  hat: "ぼうし",
  ribbon: "リボン",
  tail: "しっぽ",
  color: "いろ",
  trail: "あしあと",
  dance: "かちダンス",
  round: "まんまる",
  heart: "ハート",
  star: "ほし",
  square: "しかく",
  zigzag: "ぎざぎざ",
  knit: "ニット",
  beret: "ベレー",
  crown: "おうかん",
  flowers: "はなかんむり",
  wizard: "まほうつかい",
  pink: "ももいろ",
  blue: "みずいろ",
  yellow: "きいろ",
  puff: "もこもこ",
  cream: "クリーム",
  mint: "ミント",
  lavender: "むらさき",
  peach: "もも",
  white: "しろ",
  sparkle: "きらきら",
  rainbow: "にじ",
  bubble: "シャボン",
  spin: "くるくる",
  hop: "ぴょんぴょん",
  sway: "ゆらゆら",
};
const rewardLabels = {
  participation: "さんか",
  victory: "しょうり",
  escape: "にげきり",
  rescue: "おたすけ",
  mission: "ミッション",
  capture: "タッチ",
  hunterMission: "ミッション",
};
const achievementNames = {
  firstRescue: "はじめての おたすけ",
  tenRescues: "おたすけ 10かい",
  tenMissions: "ミッション 10かい",
  escape: "にげきったよ！",
  allCaught: "みんなに タッチ！",
};
const itemDescriptions = {
  ball: "ハンターを ふわふわの くもに つつむよ。",
  wand: "ちかくの ハンターが すやすや おやすみ。",
  shoes: "にじの あしあとで はやく はしれる！",
  barrier: "シャボンが 1かい タッチを まもるよ。",
  hammer: "おりに ちかづくと すぐに おたすけ！",
  cookie: "おはなに へんしん。みつかりにくいよ。",
  decoy: "ぬいぐるみが おとりに なってくれるよ。",
};
const recordLabels = {
  games: "あそんだ かいすう",
  wins: "かった かいすう",
  rescues: "おたすけ",
  captures: "タッチ",
  missions: "ミッション",
  escapes: "にげきり",
  hunterWins: "ハンターで しょうり",
};

export function characterImage(character, progress, className = "") {
  return /* HTML */ `<img
    class="${className}"
    src="${portrait(character, progress.looks[character.id], 160)}"
    alt="${character.name}"
  />`;
}

function option(value, label, selected) {
  return /* HTML */ `<option value="${value}" ${String(selected) === String(value) ? "selected" : ""}>
    ${label}
  </option>`;
}

function select(name, label, entries, selected) {
  return /* HTML */ `<label class="field"
    ><span>${label}</span
    ><select name="${name}" aria-label="${label}">
      ${entries.map(([value, title]) => option(value, title, selected)).join("")}
    </select></label
  >`;
}

function choiceLabel(name, title) {
  if (name !== "difficulty") return title;
  const [icon, label] = title.split(" ");
  return /* HTML */ `<small>${icon}</small><b>${label}</b>`;
}

function chips(name, label, entries, selected) {
  const choice = entries.some(([value]) => String(value) === String(selected)) ? selected : entries[0][0];
  return /* HTML */ `<fieldset class="choice-field choice-${name}" aria-label="${label}">
    <legend>${label}</legend>
    <div class="chips">
      ${entries
        .map(
          ([value, title]) =>
            /* HTML */ ` <label class="chip">
              <input
                type="radio"
                name="${name}"
                value="${value}"
                ${String(choice) === String(value) ? "checked" : ""}
              />
              <span>${choiceLabel(name, title)}</span>
            </label>`,
        )
        .join("")}
    </div>
  </fieldset>`;
}

function heading(title, sub = "") {
  return /* HTML */ `<header class="section-heading">
    <button class="back" data-screen="plaza" aria-label="ひろばへ もどる">←</button>
    <div>
      <small>${sub}</small>
      <h1>${title}</h1>
    </div>
  </header>`;
}

function logo() {
  return /* HTML */ `<svg class="title-logo" viewBox="0 0 730 140" aria-hidden="true">
    <defs>
      <linearGradient id="logo-pink" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#ff9bd1" />
        <stop offset="0.5" stop-color="#f94498" />
        <stop offset="1" stop-color="#a537bd" />
      </linearGradient>
      <linearGradient id="logo-rainbow" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#ff79bd" />
        <stop offset="0.3" stop-color="#ffda62" />
        <stop offset="0.5" stop-color="#8ce0ae" />
        <stop offset="0.75" stop-color="#65bfff" />
        <stop offset="1" stop-color="#b474e8" />
      </linearGradient>
    </defs>
    <g
      font-family="system-ui, sans-serif"
      font-weight="1000"
      stroke="white"
      stroke-width="11"
      stroke-linejoin="round"
      paint-order="stroke fill"
    >
      <text
        x="16"
        y="109"
        font-size="86"
        textLength="590"
        lengthAdjust="spacingAndGlyphs"
        fill="url(#logo-pink)"
      >
        とうそうちゅう
      </text>
      <text x="625" y="116" font-size="120" fill="url(#logo-rainbow)" transform="rotate(7 660 80)">2</text>
    </g>
  </svg>`;
}

export function screenHTML(screen, state) {
  const { progress, config, wardrobeRole, wardrobeSlot, collectionTab } = state;
  if (screen === "plaza")
    return /* HTML */ `<div class="plaza-screen">
      <nav class="topbar">
        <a class="portal-link" href="../../">← ゲームセンター</a
        ><span class="star-wallet">✦ ${progress.stars}<small>スター</small></span>
      </nav>
      <div class="plaza-title">
        <span class="eyebrow">にげて！ たすけて！ つかまえて！</span>
        <h1 aria-label="とうそうちゅう2">${logo()}</h1>
        <p>ふわふわワールドのおにごっこ</p>
        <span class="tiny-note">ちいさな なかまと、おおきな わくわく。</span>
      </div>
      <div class="plaza-actions">
        <button class="primary play" data-screen="modes">あそぶ！ <span>➜</span></button>
        <div class="plaza-links">
          <button data-screen="wardrobe">♧<span>きせかえ</span></button
          ><button data-screen="collection">✦<span>コレクション</span></button
          ><button data-screen="settings">⚙<span>せってい</span></button
          ><button data-screen="help">？<span>あそびかた</span></button>
        </div>
      </div>
      <span class="plaza-tap">なかまを タップしてみてね ♡</span>
    </div>`;

  if (screen === "modes")
    return /* HTML */ `<section class="sheet modes-sheet">
      ${heading("なにして あそぶ？", "きょうは どんな おにごっこ？")}
      <div class="mode-grid">
        ${modes
          .map(
            (mode) =>
              /* HTML */ ` <button class="mode-card ${mode.color}" data-mode="${mode.id}">
                <span class="mode-illustration">
                  ${characterImage(
                    characters.find((c) => c.id === mode.character),
                    progress,
                  )}
                  <i>${mode.icon}</i>
                </span>
                <strong>${mode.id === "party" ? "わくわく<br>おにごっこ" : mode.title}</strong>
                <small>${mode.subtitle}</small>
                <span class="mode-go">あそぼう ➜</span>
              </button>`,
          )
          .join("")}
      </div>
      <p class="footnote">どちらの チームも、みんな なかま。</p>
    </section>`;

  if (screen === "setup") {
    const role = config.mode === "hunter" ? "hunter" : config.role;
    const selected = characters.find((c) => c.id === progress.selected[role]);
    return /* HTML */ `<section class="sheet setup-sheet">
      ${heading("じゅんびしよう！", modes.find((m) => m.id === config.mode)?.title ?? "にげる")}
      <form id="setup-form">
        <div class="setup-layout">
          <div class="character-picker">
            ${
              ["party", "free"].includes(config.mode)
                ? chips(
                    "role",
                    "どっちで あそぶ？",
                    [
                      ["runner", "☺ にげる なかま"],
                      ["hunter", "😎 ハンター"],
                    ],
                    config.role,
                  )
                : ""
            }
            <span class="eyebrow">きょうの なかま</span>
            <div id="selected-preview">${characterImage(selected, progress)}</div>
            <strong>${selected.name}</strong>
            <div class="custom-time" ${[120, 180, 300, 600].includes(config.durationSec) ? "hidden" : ""}>
              <button type="button" data-minutes="-1" aria-label="1ふん へらす">−</button>
              <label
                ><input
                  aria-label="じぶんで きめる（1〜15ふん）"
                  name="customMinutes"
                  type="number"
                  min="1"
                  max="15"
                  value="${Math.max(1, Math.round(config.durationSec / 60))}"
                />ふん</label
              >
              <button type="button" data-minutes="1" aria-label="1ふん ふやす">＋</button>
            </div>
            <div class="character-options">
              ${characters
                .filter((c) => c.role === role)
                .map(
                  (c) =>
                    /* HTML */ `<button
                      type="button"
                      data-character="${c.id}"
                      class="character-option ${selected.id === c.id ? "selected" : ""}"
                      ${progress.unlocked.includes(c.id) ? "" : "disabled"}
                      aria-label="${c.name}"
                    >
                      ${characterImage(c, progress)}${progress.unlocked.includes(c.id) ? "" : "<span>🔒</span>"}
                    </button>`,
                )
                .join("")}
            </div>
          </div>
          <div class="setup-options">
            ${chips(
              "stageId",
              "ばしょ",
              [
                ["garden", "🌼 ふわふわガーデン"],
                ["candy", "🍭 おかしのくに"],
              ],
              config.stageId,
            )}
            ${chips(
              "durationChoice",
              "じかん",
              [
                [120, "2ふん"],
                [180, "3ふん"],
                [300, "5ふん"],
                [600, "10ふん"],
                ["custom", "じぶんで"],
              ],
              [120, 180, 300, 600].includes(config.durationSec) ? config.durationSec : "custom",
            )}
            ${chips(
              "difficulty",
              "むずかしさ",
              [
                ["nonbiri", "☺ のんびり"],
                ["kantan", "★ かんたん"],
                ["futsuu", "★★ ふつう"],
                ["muzukashii", "★★★ むずかしい"],
                ["mechamuzu", "★★★★ めちゃむず"],
              ],
              config.difficulty,
            )}
            <div class="field-row">
              ${chips(
                "runnerCount",
                role === "hunter" ? "にげる なかま" : "なかま（じぶんも）",
                (role === "hunter" ? [4, 6, 8] : [4, 5, 6]).map((n) => [n, `${n}にん`]),
                config.runnerCount,
              )}${chips(
                "hunterCount",
                "ハンター",
                (role === "hunter" ? [1, 2, 3] : config.mode === "free" ? [0, 1, 2, 3] : [1, 2, 3]).map(
                  (n) => [n, `${n}にん`],
                ),
                config.hunterCount,
              )}
            </div>
            ${chips(
              "events",
              "わくわくイベント",
              [
                ["on", "🌈 あり"],
                ["off", "☁ なし"],
              ],
              config.events ? "on" : "off",
            )}
            ${
              config.mode === "free"
                ? /* HTML */ `
                    <label class="check-field">
                      <input name="missions" type="checkbox" ${config.missions ? "checked" : ""} />
                      ミッションも あそぶ
                    </label>
                    <small>じゆうモードは じかんが ずっと つづくよ。</small>
                  `
                : ""
            }
          </div>
        </div>
        <footer class="sheet-footer">
          <p>
            ${role === "hunter" ? "ちかづくだけで タッチ！ ボタンで ダッシュ。" : "アイテムも おたすけも、ちかづくだけ。"}
          </p>
          <button type="submit" class="primary">スタート！ ➜</button>
        </footer>
      </form>
    </section>`;
  }

  if (screen === "wardrobe") {
    const selected = characters.find((c) => c.id === progress.selected[wardrobeRole]);
    const choices = cosmetics.filter((c) => c.slot === wardrobeSlot);
    return /* HTML */ `<section class="sheet wardrobe-sheet">
      ${heading("きせかえ", `✦ ${progress.stars} スター`)}
      <div class="tabs">
        <button data-role="runner" class="${wardrobeRole === "runner" ? "active" : ""}">にげる なかま</button
        ><button data-role="hunter" class="${wardrobeRole === "hunter" ? "active" : ""}">ハンター</button>
      </div>
      <div class="wardrobe-layout">
        <div class="wardrobe-preview">
          ${characterImage(selected, progress)}
          <h2>${selected.name}</h2>
          <div class="character-options">
            ${characters
              .filter((c) => c.role === wardrobeRole)
              .map(
                (c) =>
                  /* HTML */ `<button
                    class="character-option ${c.id === selected.id ? "selected" : ""}"
                    data-shop-character="${c.id}"
                    aria-label="${c.name}"
                  >
                    ${characterImage(c, progress)}<small
                      >${progress.unlocked.includes(c.id) ? c.name : `✦ ${c.price}`}</small
                    >
                  </button>`,
              )
              .join("")}
          </div>
          <button class="quiet" data-reset-look="${selected.id}">もとの すがた</button>
        </div>
        <div class="wardrobe-items">
          <div class="tabs slot-tabs">
            ${Object.entries(labels)
              .filter(([key]) =>
                ["hat", "glasses", "ribbon", "tail", "color", "trail", "dance"].includes(key),
              )
              .map(
                ([key, title]) =>
                  /* HTML */ `<button data-slot="${key}" class="${wardrobeSlot === key ? "active" : ""}">
                    ${title}
                  </button>`,
              )
              .join("")}
          </div>
          <div class="cosmetic-grid">
            ${choices
              .map((c) => {
                const unlocked = progress.unlocked.includes(c.id);
                const equipped = progress.looks[selected.id]?.[c.slot] === c.value;
                const look = { ...progress.looks[selected.id], [c.slot]: c.value };
                return /* HTML */ `<button
                  class="cosmetic-card ${equipped ? "selected" : ""}"
                  data-cosmetic="${c.id}"
                  ${!unlocked && progress.stars < c.price ? 'aria-disabled="true"' : ""}
                >
                  <img src="${portrait(selected, look, 120)}" alt="" /><strong>${labels[c.value]}</strong
                  ><small
                    >${equipped ? "♥ つけてるよ" : unlocked ? "つける" : `✦ ${c.price} で こうかん`}</small
                  >
                </button>`;
              })
              .join("")}
          </div>
          <p class="footnote">
            スターは おにごっこで もらえるよ。<br />みためが かわるだけ。つよさは みんな おなじ！
          </p>
        </div>
      </div>
    </section>`;
  }

  if (screen === "collection")
    return /* HTML */ `<section class="sheet">
      ${heading("コレクション", "あつめた おもいで")}
      <div class="tabs">
        ${[
          ["characters", "なかま"],
          ["items", "アイテムずかん"],
          ["records", "きろく"],
        ]
          .map(
            ([id, title]) =>
              /* HTML */ `<button data-collection="${id}" class="${collectionTab === id ? "active" : ""}">
                ${title}
              </button>`,
          )
          .join("")}
      </div>
      <div class="collection-content">
        ${
          collectionTab === "characters"
            ? /* HTML */ `<div class="collection-grid">
                ${characters
                  .map(
                    (c) => /* HTML */ `
                      <article class="collection-card ${progress.unlocked.includes(c.id) ? "" : "locked"}">
                        ${characterImage(c, progress)}
                        <strong>${c.name}</strong>
                        <small
                          >${progress.unlocked.includes(c.id) ? "♥ なかま！" : `きせかえで ✦ ${c.price}`}</small
                        >
                      </article>
                    `,
                  )
                  .join("")}
              </div>`
            : collectionTab === "items"
              ? /* HTML */ `<div class="item-grid">
                  ${items
                    .map(
                      (item) =>
                        /* HTML */ `<article class="item-card">
                          <b>${itemIcons[item.id]}</b>
                          <div>
                            <strong>${item.name}</strong>
                            <p>${itemDescriptions[item.id]}</p>
                          </div>
                        </article>`,
                    )
                    .join("")}
                </div>`
              : /* HTML */ `<div class="record-grid">
                    ${Object.entries(progress.totals)
                      .map(
                        ([key, value]) =>
                          /* HTML */ `<article><b>${value}</b><span>${recordLabels[key]}</span></article>`,
                      )
                      .join("")}
                  </div>
                  <h2>きらきらの おもいで</h2>
                  <div class="achievement-grid">
                    ${achievements
                      .map(
                        (a) => /* HTML */ `
                          <article>
                            ${progress.achievements.includes(a.id) ? "✦" : "○"} ${achievementNames[a.id]}
                            <small>${progress.totals[a.stat]} / ${a.goal}</small>
                          </article>
                        `,
                      )
                      .join("")}
                  </div>`
        }
      </div>
    </section>`;

  if (screen === "settings")
    return /* HTML */ `<section class="sheet narrow">
      ${heading("せってい", "すきな あそびかたに")}
      <form id="settings-form">
        <label class="setting"
          ><span>おと</span
          ><input name="sound" type="checkbox" ${progress.settings.sound ? "checked" : ""} /></label
        ><label class="setting"
          ><span>BGMの おおきさ</span
          ><input
            name="bgmVolume"
            aria-label="BGMの おおきさ"
            type="range"
            min="0"
            max="1"
            step="0.1"
            value="${progress.settings.bgmVolume}" /></label
        >${select(
          "buttonSize",
          "ボタンの おおきさ",
          [
            [1, "ふつう"],
            [1.2, "おおきい"],
            [1.4, "もっと おおきい"],
          ],
          progress.settings.buttonSize,
        )}<label class="setting"
          ><span>うごきを へらす</span
          ><input
            name="reducedMotion"
            type="checkbox"
            ${progress.settings.reducedMotion ? "checked" : ""} /></label
        ><label class="setting"
          ><span>イベントを はじめから ON</span
          ><input name="defaultEvents" type="checkbox" ${progress.settings.defaultEvents ? "checked" : ""}
        /></label>
      </form>
      <p class="footnote">この ブラウザに じどうで ほぞんするよ。</p>
      <button class="quiet delete-data" data-delete>データを けす</button>
    </section>`;

  if (screen === "help")
    return /* HTML */ `<section class="sheet help-sheet">
      ${heading("あそびかた", "うごかす ＋ ボタンひとつ")}
      <div class="help-grid">
        <article>
          ${characterImage(characters[0], progress)}
          <h2>① にげよう！</h2>
          <p>
            やじるし・WASDで うごかそう。<br />タッチは ひだりがわを すーっと。<br />マウスは いきたい
            ところを クリック！
          </p>
        </article>
        <article>
          ${characterImage(characters[6], progress)}
          <h2>② ボタンで ぴょん！</h2>
          <p>
            アイテムは ちかづくだけで ひろうよ。<br />みぎしたの ボタンか スペースで つかおう。<br />ハンターなら
            ダッシュ！ タッチは じどう。
          </p>
        </article>
        <article>
          <span class="help-heart">♡</span>
          <h2>③ なかまを たすけよう！</h2>
          <p>
            おりに ちかづくと じどうで おたすけ。<br />つかまっても なかまが きてくれるよ。<br />ひとりでも
            にげきれば チームの かち！
          </p>
        </article>
      </div>
      <p class="footnote">Ⅱ ボタンか Escで ひとやすみ。おとが なくても あそべるよ。</p>
    </section>`;

  if (screen === "result") {
    const { result, resultGame } = state;
    const won = resultGame.outcome === resultGame.config.role;
    const memories = [
      ...result.newUnlocks.map(
        (id) => characters.find((c) => c.id === id)?.name ?? labels[id.split(":")[1]] ?? "きせかえ",
      ),
      ...result.newAchievements.map((id) => achievementNames[id]),
    ];
    return /* HTML */ `<section class="sheet result-sheet" role="dialog" aria-label="リザルト">
      <span class="eyebrow">みんなで あそんで、みんな なかま。</span>
      <h1>${won ? "やったね！" : "がんばったね！"}</h1>
      <p>${resultGame.outcome === "runner" ? "にげる チームの かち！" : "ハンターチームの かち！"}</p>
      <div class="result-dancers">
        <canvas id="result-canvas" aria-label="なかまも ハンターも いっしょに ダンス"></canvas>
      </div>
      <div class="reward-total">✦ <b>+${result.rewards.total}</b><span>にじいろスター</span></div>
      <div class="reward-breakdown">
        ${Object.entries(result.rewards)
          .filter(([key, value]) => key !== "total" && value > 0)
          .map(([key, value]) => /* HTML */ `<span>${rewardLabels[key]} <b>+${value}</b></span>`)
          .join("")}
      </div>
      ${memories.length ? /* HTML */ `<div class="unlocks">✦ あたらしい おもいで！ ${memories.join(" ・ ")}</div>` : '<p class="footnote">また いっしょに あそぼうね。</p>'}
      <footer class="result-buttons">
        <button class="secondary" data-screen="plaza">ひろばへ</button
        ><button class="primary" data-retry>もういちど！ ➜</button>
      </footer>
    </section>`;
  }
  return "";
}
