import http from "node:http";
import os from "node:os";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};
export function startServer(port = 5173, host = "127.0.0.1") {
  const server = http.createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      let target = path.resolve(root, "." + pathname);
      if (
        target !== path.resolve(root) &&
        !target.startsWith(path.resolve(root) + path.sep)
      )
        throw new Error("outside root");
      if (pathname.split("/").some((p) => p.startsWith(".")))
        throw new Error("hidden");
      if ((await stat(target)).isDirectory())
        target = path.join(target, "index.html");
      const data = await readFile(target);
      res.writeHead(200, {
        "Content-Type":
          types[path.extname(target)] || "application/octet-stream",
        "Cache-Control": "no-cache",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(data);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("みつからないよ");
    }
  });
  server.listen(port, host, () => {
    console.log(`Kids Game Lab: http://127.0.0.1:${server.address().port}`);
    if (host === "0.0.0.0") {
      // LAN mode: show addresses phones/tablets on the same Wi-Fi can open.
      for (const list of Object.values(os.networkInterfaces()))
        for (const net of list ?? [])
          if (net.family === "IPv4" && !net.internal)
            console.log(`  スマホから: http://${net.address}:${server.address().port}`);
    }
  });
  return server;
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const args = process.argv.slice(2);
  const option = (name) => {
    const index = args.indexOf(name);
    return index >= 0 ? args[index + 1] : undefined;
  };
  const positional = args.find((arg, i) => !arg.startsWith("--") && !args[i - 1]?.startsWith("--"));
  const port = Number(option("--port") ?? positional ?? process.env.PORT ?? 5173);
  const host = args.includes("--lan") ? "0.0.0.0" : option("--host") ?? process.env.HOST ?? "127.0.0.1";
  const server = startServer(port, host);
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () => server.close(() => process.exit(0)));
}
