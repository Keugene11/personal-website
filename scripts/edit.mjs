// `pnpm edit`: opens the site in edit mode, starting the dev server first if one isn't already running.
import { spawn, exec } from "node:child_process";
const port = process.env.PORT || 3005;
const open = (url) => exec(process.platform === "win32" ? `start "" "${url}"` : process.platform === "darwin" ? `open "${url}"` : `xdg-open "${url}"`);
const dev = spawn("pnpm", ["exec", "next", "dev", "-p", String(port)], { stdio: ["inherit", "pipe", "pipe"], shell: true });
let out = "", opened = false;
const watch = (d) => {
  process.stdout.write(d);
  out += d;
  if (opened) return;
  // Next allows one dev server per folder: if another is running, use its port.
  const other = out.includes("already running") && out.match(/Local:\s+(http:\/\/localhost:\d+)\s*\n[\s\S]*PID/);
  if (other) { opened = true; open(`${other[1]}/?edit=1`); return; }
  // Next prints "Ready" even when it's about to bail out for that reason, so wait a beat before opening.
  if (/Ready in/.test(out)) setTimeout(() => { if (!opened && !out.includes("already running")) { opened = true; open(`http://localhost:${port}/?edit=1`); } }, 1500);
};
dev.stdout.on("data", watch);
dev.stderr.on("data", watch);
dev.on("exit", (c) => process.exit(c ?? 0));
