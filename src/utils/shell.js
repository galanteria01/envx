/**
 * POSIX shell quoting — wrap in single quotes, escape inner `'`.
 * Works for bash, zsh, sh, and fish `set -gx`.
 */
export function shellEscape(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

export function formatExport(key, value, shell = "bash") {
  const v = shellEscape(value);
  if (shell === "fish") return `set -gx ${key} ${v};`;
  return `export ${key}=${v}`;
}

export function formatUnset(key, shell = "bash") {
  if (shell === "fish") return `set -e ${key};`;
  return `unset ${key}`;
}

export function detectShell() {
  const shellEnv = process.env.SHELL || "";
  if (shellEnv.includes("fish")) return "fish";
  if (shellEnv.includes("zsh")) return "zsh";
  return "bash";
}

export function getShell() {
  const isWin = process.platform === "win32";
  if (isWin) {
    return { shell: process.env.ComSpec || "cmd.exe", flag: "/c", isWin: true };
  }
  return { shell: process.env.SHELL || "/bin/sh", flag: "-c", isWin: false };
}
