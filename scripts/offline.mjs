/** Runs Next.js with the offline settings in .env.example. They win over .env.local, so the live store is never reached. */
import { spawn } from "node:child_process";

process.loadEnvFile(".env.example");
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", ...process.argv.slice(2)], { stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 0));
