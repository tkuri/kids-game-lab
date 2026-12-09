// 配信時に index.html が main.js?v=<コミット> で読み込む。同じ印を
// registry とサムネイルにも付けて、更新後に古いキャッシュが残らないようにする。
const BUILD = new URL(import.meta.url).searchParams.get("v");

function withBuild(url) {
  if (!BUILD) return url;
  return `${url}?v=${encodeURIComponent(BUILD)}`;
}

// 「◯ねんせい から」と、1〜6ねんせいの目盛りで対象の学年を見せる。
function createAgeInfo(age) {
  const box = document.createElement("div");
  box.className = "age";
  box.setAttribute("aria-label", `しょうがく ${age.minGrade}ねんせい から あそべるよ`);
  const label = document.createElement("span");
  label.className = "age-label";
  label.textContent = `${age.minGrade}ねんせい から`;
  const scale = document.createElement("span");
  scale.className = "age-scale";
  scale.setAttribute("aria-hidden", "true");
  for (let grade = 1; grade <= 6; grade++) {
    const dot = document.createElement("i");
    dot.textContent = String(grade);
    if (grade >= age.minGrade) dot.className = "on";
    scale.append(dot);
  }
  const note = document.createElement("span");
  note.className = "age-note";
  note.textContent = age.note;
  box.append(label, scale, note);
  return box;
}

function createGameCard(game, index) {
  const article = document.createElement("article");
  article.className = "game-card";
  article.dataset.game = game.id;
  article.style.setProperty("--accent", game.themeColor);
  const link = document.createElement("a");
  link.className = "art-link";
  link.href = `games/${game.id}/${game.entry}`;
  const img = document.createElement("img");
  img.src = withBuild(`games/${game.id}/${game.thumbnail}`);
  img.alt = `${game.title}の ゲームの ようす`;
  img.width = 960;
  img.height = 600;
  link.append(img);
  const badge = document.createElement("span");
  badge.className = "card-badge";
  badge.textContent = "あたらしい！";
  link.append(badge);
  const content = document.createElement("div");
  content.className = "card-content";
  const number = document.createElement("small");
  number.textContent = `GAME ${String(index + 1).padStart(2, "0")}`;
  const title = document.createElement("h3");
  title.textContent = game.title;
  const desc = document.createElement("p");
  desc.textContent = game.description;
  const tags = document.createElement("div");
  tags.className = "tags";
  for (const tag of game.tags) {
    const el = document.createElement("span");
    el.textContent = tag;
    tags.append(el);
  }
  const play = document.createElement("a");
  play.className = "play";
  play.href = link.href;
  play.textContent = "あそぶ！";
  const arrow = document.createElement("span");
  arrow.textContent = "▶";
  play.append(arrow);
  const age = createAgeInfo(game.age);
  content.append(number, title, age, desc, tags, play);
  article.append(link, content);
  return article;
}

function createComingCard() {
  const soon = document.createElement("article");
  soon.className = "coming-card";
  soon.innerHTML =
    '<div class="machine" aria-hidden="true">✦<span>?</span></div><span class="eyebrow">NEXT GAME</span><h3>つぎのゲームを<br>じゅんびちゅう…</h3><p>あたらしい ひらめきが<br>もうすぐ やってくるよ。</p><span class="loading-dots" aria-hidden="true">● ● ●</span>';
  return soon;
}

const container = document.querySelector("#games");
// Resolve the registry relative to this module, including subdirectory deployments.
try {
  const registryURL = new URL("../games/registry.json", import.meta.url);
  registryURL.search = "";
  const response = await fetch(withBuild(registryURL.href), { cache: "no-cache" });
  if (!response.ok) throw new Error("registry");
  const games = await response.json();
  container.replaceChildren();
  for (const [index, game] of games.entries()) {
    container.append(createGameCard(game, index));
  }
  container.append(createComingCard());
} catch {
  container.textContent =
    "ゲームを よみこめなかったよ。ページを ひらきなおしてね。";
}
