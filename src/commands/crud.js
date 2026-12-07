import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { loadEnvRef } from "../core/config.js";
import { loadSecrets } from "../core/secrets.js";
import { projectEnvPath } from "../utils/paths.js";

export const KEY_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

function resolveSecretsPath(overrideEnv) {
  const { project, env } = loadEnvRef();
  const resolvedEnv = overrideEnv || env;
  const secretsPath = projectEnvPath(project, resolvedEnv);
  return { project, env: resolvedEnv, secretsPath };
}

function validateKey(key) {
  if (!KEY_RE.test(key)) {
    console.error(`❌ Invalid key name "${key}". Use /^[A-Za-z_][A-Za-z0-9_]*$/.`);
    process.exit(1);
  }
}

function atomicWriteSecrets(secretsPath, lines) {
  const content = lines.join("\n") + (lines.length ? "\n" : "");
  const tmp = secretsPath + ".tmp." + process.pid;
  try {
    fs.writeFileSync(tmp, content, { mode: 0o600 });
    fs.renameSync(tmp, secretsPath);
    fs.chmodSync(secretsPath, 0o600);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch (_) {}
    throw e;
  }
}

function serializeKv(key, value) {
  const v = String(value);
  if (/[\n\r"'#\s]/.test(v)) {
    return `${key}=${JSON.stringify(v)}`;
  }
  return `${key}=${v}`;
}

export function getCommand(key, options = {}) {
  const { project, env } = loadEnvRef();
  const resolvedEnv = (options && options.env) || env;
  const secrets = loadSecrets(project, resolvedEnv);
  if (!(key in secrets)) {
    console.error(`❌ Key "${key}" not found in ${project}:${resolvedEnv}`);
    process.exit(1);
  }
  console.log(secrets[key]);
}

export function setCommand(key, valueOrUndefined, options = {}) {
  // Commander wiring: program.command("set <key> [value]").action((key, value, opts) => setCommand(key, value, opts))
  // Support `envx set KEY=VALUE` (valueOrUndefined is opts when only KEY=VALUE passed)
  let actualKey = key;
  let actualValue = valueOrUndefined;
  let opts = {};

  // Detect 3-arg vs 2-arg invocation: when 3 args, options is the 3rd param; when 2 args, 2nd is opts
  if (arguments.length === 3 && typeof options === "object" && options !== null) {
    opts = options;
  } else if (arguments.length === 2 && typeof valueOrUndefined === "object" && valueOrUndefined !== null && ("env" in valueOrUndefined || Object.keys(valueOrUndefined).length <= 2)) {
    opts = valueOrUndefined;
    actualValue = undefined;
  }

  if (actualValue === undefined && actualKey && actualKey.includes("=")) {
    const idx = actualKey.indexOf("=");
    actualValue = actualKey.slice(idx + 1);
    actualKey = actualKey.slice(0, idx);
  }

  if (actualValue === undefined) {
    console.error('❌ Missing value. Usage: envx set <KEY> <value> or envx set KEY=VALUE');
    process.exit(1);
  }

  validateKey(actualKey);

  const { secretsPath } = resolveSecretsPath(opts.env);

  if (!fs.existsSync(secretsPath)) {
    fs.mkdirSync(path.dirname(secretsPath), { recursive: true });
    fs.writeFileSync(secretsPath, "", { mode: 0o600 });
    try { fs.chmodSync(secretsPath, 0o600); } catch (_) {}
  }

  const raw = fs.readFileSync(secretsPath, "utf-8");
  const split = raw.split("\n");
  if (split.length && split[split.length - 1] === "") split.pop();
  const lines = split;

  const serialized = serializeKv(actualKey, actualValue);

  let found = false;
  const out = [];
  for (const line of lines) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (m && m[1] === actualKey) {
      if (!found) {
        out.push(serialized);
        found = true;
      }
      // drop duplicates
    } else {
      out.push(line);
    }
  }
  if (!found) out.push(serialized);

  atomicWriteSecrets(secretsPath, out);
  console.log(`✅ Set ${actualKey} in ${secretsPath}`);
}

export function unsetCommand(key, options = {}) {
  const opts = typeof options === "object" && options !== null ? options : {};
  validateKey(key);
  const { secretsPath } = resolveSecretsPath(opts.env);
  if (!fs.existsSync(secretsPath)) {
    console.error(`❌ Secrets file not found: ${secretsPath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(secretsPath, "utf-8");
  const split = raw.split("\n");
  if (split.length && split[split.length - 1] === "") split.pop();
  const lines = split;

  let removed = 0;
  const out = [];
  for (const line of lines) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (m && m[1] === key) {
      removed++;
    } else {
      out.push(line);
    }
  }

  if (removed === 0) {
    console.error(`❌ Key "${key}" not found.`);
    process.exit(1);
  }

  atomicWriteSecrets(secretsPath, out);
  console.log(`✅ Removed ${key}`);
}

export function keysCommand(options = {}) {
  if (typeof options !== "object" || options === null || Array.isArray(options)) options = {};
  const { project, env } = loadEnvRef();
  const resolvedEnv = options.env || env;
  const secrets = loadSecrets(project, resolvedEnv);
  const keys = Object.keys(secrets).sort();
  for (const k of keys) console.log(k);
}

export function importCommand(file, options = {}) {
  let actualFile = file;
  let opts = {};

  if (arguments.length === 2) {
    if (typeof options === "object" && options !== null) opts = options;
    // file may be undefined if invoked as `envx import` with no arg
  } else if (arguments.length === 1) {
    if (typeof file === "object" && file !== null && ("env" in file || Object.keys(file).length <= 2)) {
      opts = file;
      actualFile = undefined;
    } else if (typeof file === "string") {
      opts = {};
    }
  }

  const importPath = actualFile || ".env";
  if (!fs.existsSync(importPath)) {
    console.error(`❌ File not found: ${importPath}`);
    process.exit(1);
  }

  const raw = fs.readFileSync(importPath, "utf-8");
  const parsed = dotenv.parse(raw);
  const entries = Object.entries(parsed);
  if (entries.length === 0) {
    console.log(`No keys found in ${importPath}.`);
    return;
  }

  const { secretsPath, project, env: resolvedEnv } = resolveSecretsPath(opts.env);
  if (!fs.existsSync(secretsPath)) {
    fs.mkdirSync(path.dirname(secretsPath), { recursive: true });
    fs.writeFileSync(secretsPath, "", { mode: 0o600 });
    try { fs.chmodSync(secretsPath, 0o600); } catch (_) {}
  }

  const secretsRaw = fs.readFileSync(secretsPath, "utf-8");
  const split = secretsRaw.split("\n");
  if (split.length && split[split.length - 1] === "") split.pop();
  let out = [...split];

  const keySet = new Set(
    out
      .map((l) => {
        const mm = l.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=/);
        return mm ? mm[1] : null;
      })
      .filter(Boolean)
  );

  let updated = 0;
  let imported = 0;
  for (const [k, v] of entries) {
    if (!KEY_RE.test(k)) {
      console.log(`Skipped invalid key "${k}"`);
      continue;
    }
    const serialized = serializeKv(k, String(v));
    if (keySet.has(k)) {
      out = out.map((line) => {
        const m2 = line.match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=/);
        return m2 && m2[1] === k ? serialized : line;
      });
      updated++;
    } else {
      out.push(serialized);
      keySet.add(k);
    }
    imported++;
  }

  atomicWriteSecrets(secretsPath, out);
  console.log(`✅ Imported ${imported} key(s) into ${project}:${resolvedEnv} (${updated} updated, ${imported - updated} new)`);
}
