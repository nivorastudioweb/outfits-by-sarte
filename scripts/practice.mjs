/**
 * The whole practice store from one command: database, sign-in, sample data and website, on this
 * computer only. It never reaches the live store. What you change is kept until `.local` is deleted.
 *
 *   npm run practice
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

process.loadEnvFile(".env.example");
const node = process.execPath, tsx = "node_modules/tsx/dist/cli.mjs", children = [];
let closing = false;
const close = (code) => { if (closing) return; closing = true; for (const c of children) c.kill("SIGTERM"); setTimeout(() => process.exit(code), 1500); };
const start = (args) => { const c = spawn(node, args, { stdio: "inherit" }); children.push(c); c.on("exit", (code) => close(code ?? 0)); return c; };
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => close(0));
const up = () => fetch("http://127.0.0.1:54321/mailbox?json", { signal: AbortSignal.timeout(1500) }).then((r) => r.ok, () => false);

if (!(await up())) {
  start([tsx, "scripts/local-stack.ts"]);
  for (let i = 0; i < 90 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
  if (!(await up())) { console.error("The practice database did not start."); close(1); }
}
// Adds only what is missing, so prices and stock changed while practising are kept.
if (spawnSync(node, [tsx, "scripts/local-fixtures.ts", "--if-missing"], { stdio: "inherit" }).status) close(1);

// The finished site is quicker to click through than the development one. Build it again only when something changed.
const built = ".next/practice";
const newest = (dir) => Math.max(...readdirSync(dir, { recursive: true }).map((f) => statSync(path.join(dir, f)).mtimeMs));
if (!existsSync(built) || statSync(built).mtimeMs < Math.max(newest("src"), statSync(".next/BUILD_ID").mtimeMs)) {
  rmSync(built, { force: true });
  if (spawnSync(node, ["node_modules/next/dist/bin/next", "build"], { stdio: "inherit" }).status) close(1);
  else writeFileSync(built, "");
}
if (!closing) start(["node_modules/next/dist/bin/next", "start", "-p", process.env.PORT ?? "3000"]);
