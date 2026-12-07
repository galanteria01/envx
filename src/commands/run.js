import { execa } from "execa";
import { loadEnvRef } from "../core/config.js";
import { loadSecrets } from "../core/secrets.js";
import { assertNoTrackedEnv } from "../core/git.js";
import { getShell } from "../utils/shell.js";

export async function runCommand(cmd, options = {}) {
  assertNoTrackedEnv();

  const { project, env } = loadEnvRef();
  const resolvedEnv = (options && options.env) || env;
  const secrets = loadSecrets(project, resolvedEnv);

  console.error(`🚀 Running with envx (${project}:${resolvedEnv})`);

  if (options.dryRun) {
    console.error("[Dry Run]");
    console.log(Object.keys(secrets).join(", "));
    return;
  }

  const mergedEnv = { ...process.env, ...secrets };

  if (!Array.isArray(cmd) || cmd.length === 0) {
    const err = new Error("❌ No command provided.");
    err.exitCode = 1;
    throw err;
  }

  try {
    if (cmd.length === 1) {
      const { shell, flag } = getShell();
      await execa(shell, [flag, cmd[0]], { stdio: "inherit", env: mergedEnv });
      return;
    }
    await execa(cmd[0], cmd.slice(1), { stdio: "inherit", env: mergedEnv });
  } catch (e) {
    // Forward child exit code; execa sets exitCode.
    if (e.exitCode !== undefined) {
      const err = new Error(e.shortMessage || e.message);
      err.exitCode = e.exitCode;
      throw err;
    }
    throw e;
  }
}
