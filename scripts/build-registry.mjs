import { readdir, readFile, writeFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
export const gamesDir = fileURLToPath(new URL("../games/", import.meta.url));
export async function buildRegistry(directory = gamesDir) {
  const games = [];
  for (const folder of await readdir(directory, { withFileTypes: true })) {
    if (!folder.isDirectory() || folder.name.startsWith("_")) continue;
    const data = JSON.parse(
      await readFile(path.join(directory, folder.name, "game.json"), "utf8"),
    );
    if (!/^[a-z][a-z0-9-]*$/.test(folder.name)) throw new Error("Invalid id");
    for (const field of [
      "title",
      "titleKana",
      "description",
      "thumbnail",
      "author",
      "status",
      "version",
      "themeColor",
      "addedAt",
    ])
      if (typeof data[field] !== "string" || !data[field])
        throw new Error(`${folder.name}: ${field} required`);
    if (
      !Array.isArray(data.tags) ||
      !data.tags.every((t) => typeof t === "string")
    )
      throw new Error("Invalid tags");
    // 対象の学年（しょうがく1〜6ねんせい から）。ポータルのカードに表示する。
    const age = data.age;
    if (
      !age ||
      !Number.isInteger(age.minGrade) ||
      age.minGrade < 1 ||
      age.minGrade > 6 ||
      typeof age.note !== "string" ||
      !age.note
    )
      throw new Error(`${folder.name}: age.minGrade (1-6) and age.note required`);
    for (const asset of [data.entry || "index.html", data.thumbnail]) {
      if (asset.includes("..") || /[:\\]/.test(asset) || asset.startsWith("/"))
        throw new Error("Paths must be relative");
      await access(path.join(directory, folder.name, asset));
    }
    games.push({ id: folder.name, ...data, entry: data.entry || "index.html" });
  }
  return games.sort(
    (a, b) => b.addedAt.localeCompare(a.addedAt) || a.id.localeCompare(b.id),
  );
}
export async function checkRegistry() {
  if (
    JSON.stringify(await buildRegistry(), null, 2) + "\n" !==
    (await readFile(path.join(gamesDir, "registry.json"), "utf8"))
  )
    throw new Error("registry is stale: npm run registry");
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  if (process.argv.includes("--check")) {
    await checkRegistry();
    console.log("registry: OK");
  } else {
    await writeFile(
      path.join(gamesDir, "registry.json"),
      JSON.stringify(await buildRegistry(), null, 2) + "\n",
    );
    console.log("registry: generated");
  }
}
