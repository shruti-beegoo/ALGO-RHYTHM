import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { fileURLToPath } from "node:url";
import path from "node:path";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const python = path.join(
  root,
  process.platform === "win32"
    ? ".venv/Scripts/python.exe"
    : ".venv/bin/python",
);
if (!existsSync(python)) {
  console.error(
    "Backend environment missing. Run setup-backend.cmd on Windows, or follow backend/README.md.",
  );
  process.exit(1);
}
for (const port of [8000, 5173]) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", () =>
      reject(
        new Error(
          "Port " +
            port +
            " is in use. Stop your earlier Trustline terminal with Ctrl+C, then restart.",
        ),
      ),
    );
    server.listen(port, "127.0.0.1", () => server.close(resolve));
  }).catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (!child.killed) child.kill();
  process.exitCode = code;
  setTimeout(() => process.exit(code), 500).unref();
}
function run(command, args) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: "inherit",
    windowsHide: true,
  });
  children.push(child);
  child.on("error", (error) => {
    console.error(error.message);
    stop(1);
  });
  child.on("exit", (code) => {
    if (!stopping) stop(code ?? 1);
  });
  return child;
}
console.log(
  "\nTrustline: starting the local API and frontend.\nApp: http://127.0.0.1:5173\nAPI docs: http://127.0.0.1:8000/docs\nCtrl+C stops both services.\n",
);
run(python, [
  "-m",
  "uvicorn",
  "backend.app.main:create_app",
  "--factory",
  "--host",
  "127.0.0.1",
  "--port",
  "8000",
]);
run(process.execPath, [
  path.join(root, "node_modules/vite/bin/vite.js"),
  "--host",
  "127.0.0.1",
  "--port",
  "5173",
  "--strictPort",
]);
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));
process.on("exit", () => {
  for (const child of children) if (!child.killed) child.kill();
});
