// Run the installed WorkBuddy runtime; credentials remain inside its native process.
import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import readline from "node:readline";

const [exe, cli] = process.argv.slice(2);
if (!exe || !cli) throw new Error("WorkBuddy installation was not detected");
const version = process.argv.includes("--version");
const child = spawn(exe, [cli, version ? "--version" : "--acp"], {
  windowsHide: true, stdio: ["pipe", "pipe", "pipe"],
  env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", CODEBUDDY_CONFIG_DIR: join(homedir(), ".workbuddy"), WORKBUDDY_CONFIG_DIR: join(homedir(), ".workbuddy") },
});
process.stdin.pipe(child.stdin);
readline.createInterface({ input: child.stdout }).on("line", line => {
  if (version) { process.stdout.write(line + "\n"); return; }
  try { if (JSON.parse(line).jsonrpc === "2.0") process.stdout.write(line + "\n"); } catch { /* Native diagnostics are not ACP frames. */ }
});
child.stderr.pipe(process.stderr);
child.on("error", () => { process.stderr.write("WorkBuddy could not start. Re-scan its installation.\n"); process.exitCode = 1; });
child.on("exit", code => process.exit(code ?? 1));
for (const signal of ["SIGTERM", "SIGINT"] as const) process.on(signal, () => child.kill());
if (!version) process.stdin.on("end", () => child.kill());
