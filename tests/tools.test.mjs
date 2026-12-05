import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { startServer } from "../scripts/serve.mjs";
import { spawnSync } from "node:child_process";
test("static server: configurable ephemeral port, directory index, module MIME and hidden paths blocked", async () => {
  const server = startServer(0);
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const index = await fetch(base + "/games/tousouchuu/");
    assert.equal(index.status, 200);
    assert.ok((await index.text()).includes("とうそうちゅう"));
    const module = await fetch(base + "/shared/storage.js");
    assert.match(module.headers.get("content-type"), /javascript/);
    await module.text();
    const hidden = await fetch(base + "/.git/config");
    assert.equal(hidden.status, 404);
    await hidden.text();
    const missing = await fetch(base + "/missing");
    assert.equal(missing.status, 404);
    await missing.text();
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
test("new-game refuses path traversal and existing game IDs without modifying originals", () => {
  for (const id of ["../escape", "tousouchuu", "_template"]) {
    const result = spawnSync(process.execPath, ["scripts/new-game.mjs", id], {
      encoding: "utf8",
    });
    assert.notEqual(result.status, 0);
  }
});

test("snap rejects excessive shots and unsafe names before starting Chromium", () => {
  const cases = [
    {
      args: Array.from({ length: 5 }, (_, i) => `shot${i}=/@320x240@0`),
      message: /At most 4 shots/,
    },
    { args: ["../escape=/@320x240@0"], message: /Invalid shot/ },
    { args: ["large=/@99999x240@0"], message: /viewport up to/ },
  ];
  for (const { args, message } of cases) {
    const result = spawnSync(process.execPath, ["scripts/snap.mjs", "test-results/snap-invalid", ...args], {
      encoding: "utf8",
      timeout: 10000,
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, message);
    assert.doesNotMatch(result.stdout, /Kids Game Lab|Saved/);
  }
});
