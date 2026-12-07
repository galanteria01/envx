import fs from "fs";
import path from "path";
import os from "os";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";

const __filename = fileURLToPath(import.meta.url);
export const REPO = path.resolve(path.dirname(__filename), "..");
export const NODE = process.execPath;

export function runCli(args, cwd = process.cwd(), envExtra = {}) {
  const env = { ...process.env, ...envExtra };
  const entry = path.join(REPO, "src/index.js");
  return spawnSync(NODE, [entry, ...args], { cwd, env, encoding: "utf-8" });
}

export function mkdtemp(prefix = "envx-") {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}
