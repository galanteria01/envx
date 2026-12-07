import fs from "fs";
import path from "path";
import { loadEnvRef, saveEnvRef } from "../core/config.js";
import { getEnvxHome, projectEnvPath } from "../utils/paths.js";

export function createEnvCommand(name, options = {}) {
  if (!/^[A-Za-z0-9_.-]+$/.test(name)) {
    console.error(`❌ Invalid env name "${name}". Use [A-Za-z0-9_.-].`);
    process.exit(1);
  }
  const { project } = loadEnvRef();
  const dest = projectEnvPath(project, name);
  if (fs.existsSync(dest) && !options.force) {
    console.error(`❌ Environment "${name}" already exists at ${dest}. Use --force to overwrite.`);
    process.exit(1);
  }
  const from = options.from;
  if (from) {
    const src = projectEnvPath(project, from);
    if (!fs.existsSync(src)) {
      console.error(`❌ Source env "${from}" not found at ${src}`);
      process.exit(1);
    }
    const content = fs.readFileSync(src);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content, { mode: 0o600 });
    try { fs.chmodSync(dest, 0o600); } catch (_) {}
    console.log(`✅ Created "${name}" from "${from}": ${dest}`);
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, "# Add your environment variables here\n", { mode: 0o600 });
    try { fs.chmodSync(dest, 0o600); } catch (_) {}
    console.log(`✅ Created environment "${name}": ${dest}`);
  }
}

export function listEnvCommand() {
  const { project } = loadEnvRef();
  const envDir = path.join(getEnvxHome(), project);

  if (!fs.existsSync(envDir)) {
    console.log(`No environment directory found at ${envDir}`);
    return;
  }

  const files = fs.readdirSync(envDir);
  const envFiles = files.filter((f) => f.endsWith(".env"));

  if (envFiles.length === 0) {
    console.log("No environments found.");
    return;
  }

  const envs = envFiles.map((f) => f.replace(/\.env$/, ""));
  console.log("Available environments:");
  envs.forEach((e) => console.log(`  ${e}`));
}

export function setEnvCommand(name) {
  const config = loadEnvRef();
  config.env = name;
  saveEnvRef(process.cwd(), config);
  console.log(`✅ Environment set to "${name}"`);
}

export function currentEnvCommand() {
  const { env } = loadEnvRef();
  console.log(env);
}
