import { cp, readFile, writeFile, readdir, access } from "node:fs/promises";
import path from "node:path";
import { gamesDir, buildRegistry } from "./build-registry.mjs";
const [id, title = "あたらしい ゲーム"] = process.argv.slice(2);
if (!id || !/^[a-z][a-z0-9-]*$/.test(id))
  throw new Error('Usage: npm run new-game -- game-id "タイトル"');
const dest = path.join(gamesDir, id);
try {
  await access(dest);
  throw new Error("Already exists: " + id);
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
await cp(path.join(gamesDir, "_template"), dest, {
  recursive: true,
  errorOnExist: true,
});
async function replace(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await replace(file);
    else
      await writeFile(
        file,
        (await readFile(file, "utf8")).replaceAll("__GAME_ID__", id),
      );
  }
}
await replace(dest);
const file = path.join(dest, "game.json"),
  data = JSON.parse(await readFile(file, "utf8"));
Object.assign(data, {
  title,
  titleKana: title,
  addedAt: new Date().toISOString().slice(0, 10),
});
await writeFile(file, JSON.stringify(data, null, 2) + "\n");
await writeFile(
  path.join(gamesDir, "registry.json"),
  JSON.stringify(await buildRegistry(), null, 2) + "\n",
);
console.log(`Created games/${id}. Next: docs/ADDING_A_GAME.md`);
