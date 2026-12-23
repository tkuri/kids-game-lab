import { app, debug, params } from "./state.js";
import { progress, audio } from "./runtime.js";
import {
  $,
  menus,
  hud,
  dialogRoot,
  el,
  button,
  toast,
  wallet,
  applyTheme,
  clock,
} from "./dom.js";
import { player, calculateReward } from "../simulation.js";
import {
  DIFFICULTIES,
  ABILITIES,
  TYPES,
  SKINS,
  ACHIEVEMENTS,
} from "../data.js";
import { persist, completeMatch, buySkin } from "../progress.js";
// Callbacks keep screen rendering separate from the animation loop and input controller.
export function createScreens({ startGame, resetDemo, clearInput }) {
  function showTitle() {
    app.screen = "title";
    app.paused = false;
    clearInput();
    dialogRoot.replaceChildren();
    hud.hidden = true;
    $("#pause-button").hidden = true;
    $("#shade").classList.remove("playing");
    document.body.classList.remove("hunter-theme");
    resetDemo();
    menus.replaceChildren();
    const layout = el("section", "title-layout");
    layout.innerHTML =
      '<div class="title-copy"><div class="kicker">あそびの じっけんしつ · GAME 01</div><div class="logo-city" aria-hidden="true"></div><h1 class="game-logo" data-text="とうそうちゅう"><span>とうそうちゅう</span></h1><div class="logo-sub">にげて・たすけて・つかまえろ！</div><p>いつもの まちが、ぼうけんの ぶたいに。<br>なかまと いっしょに、ドキドキの おいかけっこ。</p><div class="title-badges"><span>ひとりで あそべる</span><span>PC・スマホ OK</span><span>1かい 3〜4ぷん</span></div></div>';
    const hero = el("canvas", "title-hero");
    hero.id = "title-hero";
    hero.width = 720;
    hero.height = 800;
    hero.setAttribute("aria-hidden", "true");
    layout.append(hero);
    const menu = el("nav", "title-menu");
    menu.setAttribute("aria-label", "ゲームメニュー");
    menu.innerHTML =
      '<div class="menu-overline"><span><i class="live-dot"></i> LET’S PLAY</span><span>あそびかたを えらぼう</span></div>';
    for (const role of ["runner", "hunter"]) {
      const b = button(
        "",
        `mode-button ${role === "hunter" ? "red" : ""}`,
        () => {
          app.mode = role;
          showPrep();
        },
      );
      b.innerHTML = `<span class="mode-icon">${role === "runner" ? "↗" : "◈"}</span><span><strong>${role === "runner" ? "とうそうしゃ" : "ハンター"}で あそぶ</strong><small>${role === "runner" ? "なかまを たすけて、ゴールへ！" : "ロボットになって、つかまえよう！"}</small></span><span class="chevron">›</span>`;
      menu.append(b);
    }
    const grid = el("div", "menu-grid");
    for (const [icon, text, fn] of [
      ["✧", "スキンショップ", () => showShop()],
      ["♜", "コレクション", showCollection],
      ["▤", "きろく", showRecords],
      ["?", "あそびかた", showHelp],
      ["⚙", "せってい", showSettings],
    ]) {
      const b = button("", text === "せってい" ? "wide" : "", fn);
      b.innerHTML = `<span>${icon}</span> ${text}`;
      grid.append(b);
    }
    menu.append(grid);
    layout.append(menu);
    const footer = el("div", "title-footer");
    footer.innerHTML =
      "<span>STAGE 01　じゅうたくがい / なかまと きょうりょく</span><span>原案: こどもチーム</span>";
    layout.append(footer);
    menus.append(layout);
    wallet();
  }

  function panel(title, back = showTitle) {
    menus.replaceChildren();
    const section = el("section", "panel-screen"),
      content = el("div", "panel"),
      head = el("div", "panel-head");
    head.append(el("h1", "", title), button("‹ もどる", "back-button", back));
    content.append(head);
    section.append(content);
    menus.append(section);
    return content;
  }

  function label(text, note) {
    const l = el("div", "section-label", text);
    if (note) l.append(el("span", "", note));
    return l;
  }

  function showPrep() {
    app.screen = "prep";
    applyTheme();
    const content = panel(
      app.mode === "runner"
        ? "↗ とうそうしゃの じゅんび"
        : "◈ ハンターの じゅんび",
    );
    content.classList.add("prep-panel");
    content.append(label("01　ステージ"));
    const stage = el("div", "stage-card");
    stage.innerHTML =
      '<span class="stage-icon">🏡</span><div><h2>じゅうたくがい</h2><p>こうえん、ほそい みち、かくれられる くさむら。<br>いつもの まちで、さくせんを たてよう。</p></div><span class="check-mark">✓</span>';
    content.append(stage);
    content.append(
      label("02　むずかしさ", "はじめてなら「かんたん」が おすすめ！"),
    );
    const levels = el("div", "difficulty-grid");
    DIFFICULTIES.forEach((d, i) => {
      const b = button(
        "",
        `choice ${i === app.difficulty ? "selected" : ""}`,
        () => {
          app.difficulty = i;
          showPrep();
        },
      );
      b.setAttribute("aria-pressed", String(i === app.difficulty));
      b.innerHTML = `${i === 0 ? '<span class="recommend">おすすめ</span>' : ""}<strong>${d.name}</strong><small>コイン ×${d.multiplier}</small>`;
      levels.append(b);
    });
    content.append(levels);
    if (app.mode === "hunter") {
      content.append(
        label(
          "03　のうりょくを 2つ えらぼう",
          "えらんだものを タップで はずせるよ",
        ),
      );
      const list = el("div", "ability-grid");
      for (const a of ABILITIES) {
        const b = button(
          "",
          `choice ${app.abilities.includes(a.id) ? "selected" : ""}`,
          () => {
            if (app.abilities.includes(a.id))
              app.abilities = app.abilities.filter((id) => id !== a.id);
            else if (app.abilities.length < 2) app.abilities.push(a.id);
            else {
              app.abilities = [app.abilities[1], a.id];
            }
            showPrep();
          },
        );
        b.setAttribute("aria-pressed", String(app.abilities.includes(a.id)));
        b.innerHTML = `<span>${a.icon}</span><div><strong>${a.name}</strong><small>${a.cooldown}びょうで もういちど</small></div>`;
        list.append(b);
      }
      content.append(list);
      content.append(label("04　ハンターの タイプ"));
      const types = el("div", "type-grid");
      for (const t of TYPES) {
        const b = button(
          t.name,
          `choice ${app.hunterType === t.id ? "selected" : ""}`,
          () => {
            app.hunterType = t.id;
            showPrep();
          },
        );
        b.setAttribute("aria-pressed", String(app.hunterType === t.id));
        types.append(b);
      }
      content.append(types);
    }
    const bottom = el("div", "prep-bottom");
    bottom.append(
      el(
        "p",
        "",
        app.mode === "runner"
          ? "きいろい やじるしの そうちを じゅんに！\nはじめの 50びょうは バリアで 1かい まもるよ。"
          : "10びょう まったら スタート。\nあかい めの ロボットが きみだよ。",
      ),
    );
    const start = button("▶ はじめる！", "primary-button", startGame);
    start.disabled = app.mode === "hunter" && app.abilities.length !== 2;
    bottom.append(start);
    const options = el("div", "prep-options");
    options.append(...content.childNodes);
    content.replaceChildren(options, bottom);
  }

  function showPause() {
    if (app.screen !== "game" || app.game.phase !== "playing") return;
    app.paused = true;
    clearInput();
    audio.pause();
    dialogRoot.replaceChildren();
    const cover = el("div", "dialog-cover"),
      box = el("section", "dialog");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "ポーズ");
    box.innerHTML =
      '<div class="pause-icon">Ⅱ</div><h1>ちょっと ひとやすみ</h1><p>じかんは とまっているよ。<br>じゅんびが できたら、つづけよう！</p>';
    const resume = button("▶ つづける", "primary-button", () => {
      app.paused = false;
      audio.unlock();
      dialogRoot.replaceChildren();
      clearInput();
      app.last = performance.now();
    });
    box.append(resume, button("タイトルへ", "back-button", showTitle));
    cover.append(box);
    dialogRoot.append(cover);
    resume.focus();
  }

  function showResult() {
    if (app.screen !== "game") return;
    app.screen = "result";
    clearInput();
    hud.hidden = true;
    $("#pause-button").hidden = true;
    const won = app.game.winner === app.mode,
      p = player(app.game),
      isPreview = debug && params.has("result");
    app.resultData = isPreview
      ? { reward: calculateReward(app.game), newAchievements: [], saved: true }
      : completeMatch(progress, app.game);
    wallet();
    audio.effect("finish");
    const cover = el("div", "dialog-cover"),
      box = el("section", "dialog");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "リザルト");
    box.classList.add("result-dialog", won ? "result-win" : "result-lose");
    const art = el("div", "result-art", won ? "🏆" : "🏁");
    art.setAttribute("aria-hidden", "true");
    box.append(art, el("div", "result-outcome", won ? "しょうり！" : "ざんねん！"));
    box.append(
      el("div", "result-stamp", won ? "✦ MISSION COMPLETE ✦" : "✧ NICE TRY ✧"),
    );
    box.append(
      el(
        "h1",
        "result-title",
        won
          ? app.mode === "runner"
            ? "だっしゅつ せいこう！"
            : app.game.reason === "complete"
              ? "かんぜん しょうり！"
              : "ぼうえい せいこう！"
          : "また チャレンジ！",
      ),
    );
    const subtitle =
      app.mode === "runner"
        ? won
          ? p.status === "escaped"
            ? "やったね！ まちから だっしゅつ！"
            : "なかまが ゴール！ チームの しょうり！"
          : app.game.reason === "timeout"
            ? "じかんぎれ！ つぎは ゴールを めざそう。"
            : "みんな つかまっちゃった！ もういちど！"
        : won
          ? "まちを まもった！ ナイス ハンター！"
          : "とうそうしゃが ゴール！ つぎは つかまえよう。";
    box.append(el("p", "", subtitle));
    const stats = el("div", "result-stats");
    for (const [value, name] of [
      [clock(Math.max(0, app.game.time - app.game.prep)), "あそんだ じかん"],
      [
        app.mode === "runner" ? p.rescues : app.game.firstCaptures.length,
        app.mode === "runner" ? "たすけた なかま" : "はじめての ほかく",
      ],
      ["×" + app.game.config.multiplier, app.game.config.name],
    ]) {
      const stat = el("div");
      stat.append(el("strong", "", value), el("span", "", name));
      stats.append(stat);
    }
    box.append(stats);
    const coins = el("div", "result-coins");
    coins.append(
      el(
        "small",
        "",
        isPreview ? "プレビュー（ほぞんしない）" : "もらった コイン",
      ),
      el("b", "", 0),
    );
    box.append(coins);
    if (app.resultData.reward > 0) {
      const shower = el("div", "coin-shower");
      shower.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 7; i++) {
        const coin = el("i", "", "★");
        coin.style.setProperty("--i", i);
        shower.append(coin);
      }
      coins.append(shower);
    }
    app.coinAnimation = {
      start: performance.now(),
      target: app.resultData.reward,
      element: coins.querySelector("b"),
    };
    if (app.mode === "runner" && p.status !== "escaped")
      box.append(
        el("p", "reward-note", "じぶんが ゴールすると コインが もらえるよ。"),
      );
    if (app.resultData.newAchievements.length) {
      const unlocks = el("div", "unlocks");
      unlocks.textContent =
        "🏅 " +
        app.resultData.newAchievements
          .map((id) => ACHIEVEMENTS.find((a) => a[0] === id)?.[1])
          .join(" / ");
      box.append(unlocks);
    }
    if (!app.resultData.saved)
      box.append(
        el(
          "p",
          "reward-note",
          "このブラウザでは ほぞんできないよ。いまは そのまま あそべるよ。",
        ),
      );
    box.append(
      button("↻ もういちど！", "primary-button", startGame),
      button("タイトルへ", "back-button", showTitle),
    );
    cover.append(box);
    dialogRoot.replaceChildren(cover);
  }

  function showShop(role = app.shopRole) {
    app.screen = "shop";
    app.shopRole = role;
    document.body.classList.toggle("hunter-theme", role === "hunter");
    const content = panel("✧ スキンショップ"),
      tabs = el("div", "tabs");
    for (const r of ["runner", "hunter"])
      tabs.append(
        button(
          r === "runner" ? "とうそうしゃ" : "ハンター",
          r === role ? "selected" : "",
          () => showShop(r),
        ),
      );
    content.append(
      tabs,
      el(
        "p",
        "shop-intro",
        "みためが かわるよ。つよさは みんな おなじ！ きにいった すがたで あそぼう。",
      ),
    );
    const grid = el("div", "shop-grid");
    for (const skin of SKINS[role]) {
      const [id, name, , cost, achievement] = skin,
        owned = progress.owned.includes(role + ":" + id),
        equipped = progress.equipped[role] === id;
      const card = el("article", "skin-card" + (equipped ? " equipped" : "")),
        canvas = el("canvas");
      canvas.width = 180;
      canvas.height = 180;
      canvas.dataset.skin = id;
      canvas.dataset.role = role;
      card.append(canvas, el("h2", "", name));
      const b = button(
        equipped
          ? "✓ きている"
          : owned
            ? "きがえる"
            : achievement
              ? "🔒 じっせきで ゲット"
              : `${cost} G で ゲット`,
        "",
        () => {
          if (buySkin(progress, role, id)) {
            wallet();
            showShop(role);
            toast("きがえたよ！");
          } else
            toast(
              achievement
                ? "コレクションの じっせきに チャレンジ！"
                : "コインを あつめて また きてね！",
            );
        },
      );
      b.disabled = equipped || (!owned && !!achievement);
      card.append(b);
      if (achievement && !owned)
        card.append(
          el("small", "", ACHIEVEMENTS.find((a) => a[0] === achievement)?.[1]),
        );
      grid.append(card);
    }
    content.append(grid);
  }

  function showCollection() {
    app.screen = "collection";
    const content = panel("♜ コレクション");
    content.append(
      el(
        "p",
        "shop-intro",
        `${progress.achievements.length} / ${ACHIEVEMENTS.length} みつけたよ！ しょうごうを えらんで みよう。`,
      ),
    );
    const grid = el("div", "achievement-grid");
    for (const [id, name, title] of ACHIEVEMENTS) {
      const unlocked = progress.achievements.includes(id),
        card = el("article", "achievement-card" + (unlocked ? "" : " locked")),
        body = el("div");
      card.append(el("span", "medal", unlocked ? "🏅" : "◇"));
      body.append(
        el("strong", "", name),
        el("small", "", unlocked ? title : "まだ みつかっていないよ"),
      );
      if (unlocked)
        body.append(
          button(
            progress.title === id ? "✓ えらんでいる" : "しょうごうにする",
            "",
            () => {
              progress.title = id;
              persist(progress);
              showCollection();
            },
          ),
        );
      card.append(body);
      grid.append(card);
    }
    content.append(grid);
  }

  function showRecords() {
    app.screen = "records";
    const content = panel("▤ きろく"),
      grid = el("div", "records-grid");
    for (const role of ["runner", "hunter"]) {
      const stats = progress.records[role],
        card = el("article", "record-card");
      card.append(
        el("h2", "", role === "runner" ? "↗ とうそうしゃ" : "◈ ハンター"),
      );
      for (const [text, value] of [
        ["あそんだ かず", stats.matches + "かい"],
        ["しょうり", stats.wins + "かい"],
        ["さいこうの コイン", stats.best + " G"],
      ]) {
        const row = el("div", "stat-row");
        row.append(el("span", "", text), el("b", "", value));
        card.append(row);
      }
      const clears = el("div", "clears");
      DIFFICULTIES.forEach((d, i) =>
        clears.append(
          el("span", stats.clears.includes(i) ? "done" : "", d.name),
        ),
      );
      card.append(clears);
      grid.append(card);
    }
    content.append(grid);
    if (progress.title)
      content.append(
        el(
          "p",
          "shop-intro",
          "いまの しょうごう：" +
            ACHIEVEMENTS.find((a) => a[0] === progress.title)?.[2],
        ),
      );
  }

  function showHelp() {
    app.screen = "help";
    const content = panel("? あそびかた"),
      grid = el("div", "help-grid");
    for (const [art, title, text] of [
      [
        "🧢 → ✨",
        "01　にげて、さがそう",
        "やじるしの さきに そうちが あるよ。ちかくに いるだけで ミッションが すすむ！",
      ],
      [
        "🧢 ✚ ▥",
        "02　なかまを たすけよう",
        "つかまった なかまの そばで 6びょう。くさむらや ほそい みちで ハンターを まこう。",
      ],
      [
        "★ → 🚪",
        "03　ひかる ゴールへ！",
        "ミッションが おわると ゴールが ひらくよ。ハンターなら、タッチして みんなを つかまえよう！",
      ],
    ]) {
      const card = el("article", "help-step");
      card.append(
        el("div", "illustration", art),
        el("h2", "", title),
        el("p", "", text),
      );
      grid.append(card);
    }
    content.append(grid);
    const keys = el("div", "help-keyboard");
    keys.innerHTML =
      "<b>⌨ PC</b>　WASD / やじるし：いどう　Z・X：アイテム / のうりょく<br>スペース：そうち・たすけるを はやく　C：なかまを よぶ　Esc：ポーズ<br><b>☝ スマホ</b>　ひだりを なぞって いどう。みぎの ボタンを タップ！<br>けむりや かべの むこうは ハンターに みえないよ。つかまっても Cで「たすけて！」";
    content.append(keys);
  }

  function showSettings() {
    app.screen = "settings";
    const content = panel("⚙ せってい");
    const row = (text, control) => {
      const r = el("label", "settings-row");
      r.append(el("span", "", text), control);
      content.append(r);
    };
    const volume = el("input");
    volume.type = "range";
    volume.min = 0;
    volume.max = 100;
    volume.value = progress.settings.volume * 100;
    volume.setAttribute("aria-label", "おとの おおきさ");
    volume.addEventListener("input", () => {
      progress.settings.volume = Number(volume.value) / 100;
      persist(progress);
      wallet();
    });
    row("おとの おおきさ", volume);
    for (const [key, text] of [
      ["effects", "こうかおん"],
      ["music", "BGM"],
    ])
      row(
        text,
        button(
          progress.settings[key] ? "オン" : "オフ",
          "toggle" + (progress.settings[key] ? " on" : ""),
          () => {
            progress.settings[key] = !progress.settings[key];
            persist(progress);
            showSettings();
          },
        ),
      );
    const select = el("select");
    for (const [value, text] of [
      [0.85, "ちいさめ"],
      [1, "ふつう"],
      [1.2, "おおきめ"],
    ]) {
      const option = el("option", "", text);
      option.value = value;
      option.selected = progress.settings.buttonSize === value;
      select.append(option);
    }
    select.addEventListener("change", () => {
      progress.settings.buttonSize = Number(select.value);
      persist(progress);
      wallet();
    });
    row("ボタンの おおきさ", select);
    content.append(
      el(
        "p",
        "save-note",
        "コイン・スキン・きろくは このブラウザに じどうで ほぞんされるよ。ブラウザの データを けすと きろくも きえるよ。おとが なくても あそべるよ。",
      ),
    );
  }
  return {
    showTitle,
    showPrep,
    showPause,
    showResult,
    showShop,
    showCollection,
    showRecords,
    showHelp,
    showSettings,
  };
}
