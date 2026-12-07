import { loadEnvRef } from "../core/config.js";
import { loadSecrets } from "../core/secrets.js";
import { assertNoTrackedEnv } from "../core/git.js";
import { getShell } from "../utils/shell.js";
import { execa } from "execa";

export async function shellCommand(options = {}) {
  assertNoTrackedEnv();

  const { project, env } = loadEnvRef();
  const resolvedEnv = (options && options.env) || env;
  const secrets = loadSecrets(project, resolvedEnv);

  const { shell } = getShell();

  console.log(`🚀 envx shell (${project}:${resolvedEnv}) — type \`exit\` to leave`);

  await execa(shell, [], {
    stdio: "inherit",
    env: { ...process.env, ...secrets },
  });
}
