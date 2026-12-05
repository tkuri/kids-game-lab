import http from "node:http";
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
export function startServer(port = 5173) {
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
  server.listen(port, "127.0.0.1", () =>
    console.log(`Kids Game Lab: http://127.0.0.1:${port}`),
  );
  return server;
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const args = process.argv.slice(2),
    pi = args.indexOf("--port");
  const port = Number(
    pi >= 0 ? args[pi + 1] : args[0] || process.env.PORT || 5173,
  );
  const server = startServer(port);
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () => server.close(() => process.exit(0)));
}
