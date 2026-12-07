import { loadEnvRef } from "../core/config.js";
import { loadSecrets } from "../core/secrets.js";
import { formatExport, formatUnset, detectShell } from "../utils/shell.js";

export function exportCommand(options = {}) {
  const { project, env } = loadEnvRef();
  const resolvedEnv = options.env || env;
  const secrets = loadSecrets(project, resolvedEnv);
  const shell = options.shell || detectShell();
  const keys = Object.keys(secrets).sort();

  if (options.names) {
    for (const k of keys) console.log(k);
    return;
  }

  if (options.unset) {
    for (const k of keys) console.log(formatUnset(k, shell));
    return;
  }

  for (const k of keys) {
    console.log(formatExport(k, secrets[k], shell));
  }
}
