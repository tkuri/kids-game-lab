import { spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { startServer } from "./serve.mjs";
// Keep the server in this process, so cleanup uses http.close rather than OS process-tree killing.
const port = process.env.KGL_TEST_PORT === undefined ? 5173 : Number(process.env.KGL_TEST_PORT);
const server = startServer(port);
await once(server, "listening");
try {
  const cli = fileURLToPath(
    new URL("../node_modules/@playwright/test/cli.js", import.meta.url),
  );
  const child = spawn(
    process.execPath,
    [cli, "test", ...process.argv.slice(2)],
    { stdio: "inherit", env: { ...process.env, KGL_EXTERNAL_SERVER: "1", KGL_BASE_URL: `http://127.0.0.1:${server.address().port}` } },
  );
  process.on("SIGINT", () => {
    server.closeAllConnections();
    server.close();
    child.kill();
  });
  const [code] = await once(child, "exit");
  process.exitCode = code ?? 1;
} finally {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  console.log("Preview server stopped.");
}
