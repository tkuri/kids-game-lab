function createGameCard(game, index) {
  const article = document.createElement("article");
  article.className = "game-card";
  article.dataset.game = game.id;
  article.style.setProperty("--accent", game.themeColor);
  const link = document.createElement("a");
  link.className = "art-link";
  link.href = `games/${game.id}/${game.entry}`;
  const img = document.createElement("img");
  img.src = `games/${game.id}/${game.thumbnail}`;
  img.alt = `${game.title}の ゲームの ようす`;
  img.width = 640;
  img.height = 360;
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
  content.append(number, title, desc, tags, play);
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
  const response = await fetch(
    new URL("../games/registry.json", import.meta.url),
  );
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
