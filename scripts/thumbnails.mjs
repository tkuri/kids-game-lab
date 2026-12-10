import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { chromiumExecutablePath } from "./chromium.mjs";

// ポータルのカード画像は、原案に添付されたゲームのイメージ画像から作る。
// カードは 16:10 の object-fit: cover なので、タイトルが切れないよう
// 先に 16:10 で切り出しておく（crop は元画像のピクセル座標）。
const WIDTH = 960;
const HEIGHT = 600;
const SOURCES = [
  {
    id: "tousouchuu",
    file: "concept-runner-mode.jpg",
    crop: { x: 0, y: 0, w: 1506, h: 941 },
  },
  {
    id: "keisan-race",
    file: "concept-overview.png",
    // 右上のアイテム枠と下の説明帯は外し、タイトルとカートを大きく見せる
    crop: { x: 0, y: 0, w: 1312, h: 820 },
  },
  {
    id: "tousouchuu2",
    file: "concept-overview.png",
    // 左のチーム表と下のアイテム帯は外し、タイトルとキャラを大きく見せる
    crop: { x: 196, y: 0, w: 1280, h: 800 },
  },
  {
    id: "isekai-life",
    file: "concept-overview.png",
    // 下の「遊び方」帯は小さく読めないので外す
    crop: { x: 40, y: 0, w: 1152, h: 720 },
  },
  {
    id: "chikasheru",
    file: "concept-overview.png",
    crop: { x: 0, y: 0, w: 1448, h: 905 },
  },
  {
    id: "doubutsu-race",
    file: "concept-overview.png",
    // タイトルと5ひきの動物が入るよう、上を少しだけ残して 16:10 に切り出す
    crop: { x: 0, y: 20, w: 1448, h: 905 },
  },
];

function mimeOf(file) {
  return file.endsWith(".jpg") ? "image/jpeg" : "image/png";
}

let browser;
try {
  browser = await chromium.launch({
    executablePath: chromiumExecutablePath(),
    headless: true,
    args: ["--disable-gpu", "--renderer-process-limit=1"],
  });
  const page = await browser.newPage();
  for (const source of SOURCES) {
    const input = new URL(`../games/${source.id}/design/${source.file}`, import.meta.url);
    const bytes = await readFile(input);
    const dataURL = `data:${mimeOf(source.file)};base64,${bytes.toString("base64")}`;
    const output = await page.evaluate(
      async ({ dataURL, crop, width, height }) => {
        const image = new Image();
        image.src = dataURL;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(image, crop.x, crop.y, crop.w, crop.h, 0, 0, width, height);
        return canvas.toDataURL("image/webp", 0.86);
      },
      { dataURL, crop: source.crop, width: WIDTH, height: HEIGHT },
    );
    if (!output.startsWith("data:image/webp;base64,")) throw new Error("WebP export unavailable");
    const target = new URL(`../games/${source.id}/assets/thumbnail.webp`, import.meta.url);
    await writeFile(target, Buffer.from(output.split(",")[1], "base64"));
    console.log(`Saved ${source.id}/assets/thumbnail.webp (${WIDTH}×${HEIGHT})`);
  }
} finally {
  await browser?.close();
}
