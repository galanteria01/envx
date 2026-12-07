import fs from "fs";
import path from "path";
import os from "os";
import { execSync } from "child_process";
import { loadEnvRef } from "../core/config.js";
import { getEnvxHome, projectEnvPath } from "../utils/paths.js";

function hasTrackedEnvNonThrowing() {
  try {
    const output = execSync("git ls-files", { encoding: "utf-8" });
    return !!output.match(/^\.env(\..*)?$/m);
  } catch (_) {
    return false;
  }
}

function hookInstalled() {
  const homeFiles = [
    path.join(os.homedir(), ".zshrc"),
    path.join(os.homedir(), ".bashrc"),
    path.join(os.homedir(), ".bash_profile"),
    path.join(os.homedir(), ".config", "fish", "config.fish"),
  ];
  const markers = ["envx hook", "_envx_autoload"];
  for (const f of homeFiles) {
    try {
      if (fs.existsSync(f) && markers.some((m) => fs.readFileSync(f, "utf-8").includes(m))) {
        return f;
      }
    } catch (_) {}
  }
  return null;
}

export function doctorCommand() {
  let failures = 0;
  let warnings = 0;

  const pass = (msg) => console.log(`  ✅ ${msg}`);
  const warn = (msg) => { console.log(`  ⚠️  ${msg}`); warnings++; };
  const fail = (msg) => { console.log(`  ❌ ${msg}`); failures++; };

  console.log("🩺 envx doctor");
  console.log("");

  let config = null;
  try {
    config = loadEnvRef();
    pass(`.env.ref found — project=${config.project} env=${config.env}`);
  } catch (e) {
    fail((e.message || "").split("\n")[0] || ".env.ref missing");
  }

  if (config) {
    const secretsPath = projectEnvPath(config.project, config.env);
    console.log(`  Secrets path: ${secretsPath}`);
    if (!fs.existsSync(secretsPath)) {
      fail(`Secrets file missing at ${secretsPath}`);
    } else {
      pass("Secrets file exists");
      try {
        const stat = fs.statSync(secretsPath);
        const mode = stat.mode & 0o777;
        const worldReadable = !!(mode & 0o004);
        const groupReadable = !!(mode & 0o040);
        if (mode !== 0o600) {
          if (worldReadable) fail(`Secrets file is world-readable (${mode.toString(8)}); run: chmod 600 ${secretsPath}`);
          else if (groupReadable) warn(`Secrets file is group-readable (${mode.toString(8)}); run: chmod 600 ${secretsPath}`);
          else warn(`Secrets file mode is ${mode.toString(8)} (expected 600)`);
        } else {
          pass("Secrets file permissions 0600");
        }
      } catch (e) {
        warn(`Could not stat secrets file: ${e.message}`);
      }

      try {
        const raw = fs.readFileSync(secretsPath, "utf-8");
        const keys = raw
          .split("\n")
          .map((l) => l.trim())
          .filter((t) => t && !t.startsWith("#") && t.includes("="))
          .map((l) => l.split("=")[0].trim());
        pass(`${keys.length} key(s)`);
        if (keys.length === 0) warn("No keys in secrets file — did you add any?");
      } catch (_) {}
    }

    if (process.env.ENVX_HOME) {
      warn(`ENVX_HOME overridden to ${process.env.ENVX_HOME} (advanced)`);
    }
  }

  if (hasTrackedEnvNonThrowing()) {
    fail("A .env file is tracked by git — remove with `git rm --cached .env`");
  } else {
    pass("No tracked .env files");
  }

  const hookFile = hookInstalled();
  if (hookFile) {
    pass(`Shell hook installed in ${hookFile}`);
  } else {
    warn('Shell hook not found in rc files — run: echo \'eval "$(envx hook)"\' >> ~/.zshrc');
  }

  console.log("");
  if (failures) {
    console.log(`Result: ${failures} failure(s), ${warnings} warning(s)`);
    process.exit(1);
  } else if (warnings) {
    console.log(`Result: OK with ${warnings} warning(s)`);
  } else {
    console.log("Result: all checks passed ✅");
  }
}
