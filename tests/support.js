import fs from "fs";
import path from "path";
import os from "os";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";

const __filename = fileURLToPath(import.meta.url);
export const REPO = path.resolve(path.dirname(__filename), "..");
export const BUN = process.env.BUN ?? path.join(os.homedir(), ".bun/bin/bun");
export const NODE = process.execPath;

export function runCli(args, cwd = process.cwd(), envExtra = {}) {
  const env = { ...process.env, ...envExtra };
  const runner = process.env.CLI_RUNNER === "node" ? NODE : BUN;
  const entry = path.join(REPO, "src/index.js");
  const spawnArgs = runner === NODE ? [entry, ...args] : [entry, ...args];
  // For Bun, we pass via BUN binary; for Node, pass via node binary.
  // `spawnSync(runner, [entry, ...args])` works for both.
  return spawnSync(runner, spawnArgs, { cwd, env, encoding: "utf-8" });
}

export function mkdtemp(prefix = "envx-") {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}
