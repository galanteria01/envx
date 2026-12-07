import fs from "fs";
import path from "path";
import { getEnvxHome, projectEnvPath } from "../utils/paths.js";

const GITIGNORE_RULES = [
  "",
  "# envx — secrets (keep .env.ref / .env.example committed)",
  ".env",
  ".env.local",
  ".env.*.local",
  "*.env",
  "!.env.ref",
  "!.env.example",
  "!.env.sample",
  "",
].join("\n");

function sanitizeProject(name) {
  return String(name).replace(/[^A-Za-z0-9_.-]/g, "-").replace(/^-+|-+$/g, "") || "envx-project";
}

export function initCommand(options = {}) {
  // Support: envx init --project <name>
  const rawName = (options && options.project) || path.basename(process.cwd());
  const project = sanitizeProject(rawName);
  const env = "development";
  const refPath = path.join(process.cwd(), ".env.ref");

  if (rawName !== project) {
    console.log(`ℹ️  Sanitized project name "${rawName}" → "${project}"`);
  }

  if (!fs.existsSync(refPath)) {
    fs.writeFileSync(
      refPath,
      JSON.stringify({ project, env }, null, 2)
    );
    console.log("✅ Created .env.ref");
    console.log("   Tip: commit .env.ref so teammates get the same env pointer (like direnv .envrc).");
  } else {
    try {
      const existing = JSON.parse(fs.readFileSync(refPath, "utf-8"));
      if (existing.project !== project) {
        console.warn(`⚠️  .env.ref already points to project "${existing.project}" (requested "${project}"). Keeping existing.`);
      }
    } catch (_) {}
  }

  const gitignorePath = path.join(process.cwd(), ".gitignore");

  if (fs.existsSync(gitignorePath)) {
    const content = fs.readFileSync(gitignorePath, "utf-8");
    const hasEnvxRules = /^\.env(\b|\.)/m.test(content) || content.includes("# envx");
    if (!hasEnvxRules) {
      fs.appendFileSync(gitignorePath, GITIGNORE_RULES);
      console.log("✅ Updated .gitignore");
    }
  } else {
    fs.writeFileSync(gitignorePath, GITIGNORE_RULES);
    console.log("✅ Created .gitignore");
  }

  // Create .envx directory structure
  const envxHome = getEnvxHome();
  if (!fs.existsSync(envxHome)) {
    fs.mkdirSync(envxHome, { recursive: true });
    try { fs.chmodSync(envxHome, 0o700); } catch (_) {}
    console.log(`✅ Created ${envxHome}`);
  } else {
    try { fs.chmodSync(envxHome, 0o700); } catch (_) {}
  }

  const projectDir = path.join(envxHome, project);
  if (!fs.existsSync(projectDir)) {
    fs.mkdirSync(projectDir, { recursive: true });
    console.log(`✅ Created project directory: ${projectDir}`);
  }

  // Create initial secrets file
  const secretsPath = projectEnvPath(project, env);
  if (!fs.existsSync(secretsPath)) {
    fs.writeFileSync(secretsPath, "# Add your environment variables here\n# Example:\n# API_KEY=your-api-key\n# DATABASE_URL=your-database-url\n", { mode: 0o600 });
    try { fs.chmodSync(secretsPath, 0o600); } catch (_) {}
    console.log(`✅ Created secrets file: ${secretsPath}`);
  }

  console.log("🎉 envx initialized");
  console.log("");
  console.log("Next steps — pick one:");
  console.log("  1. Auto-load on cd (recommended):");
  console.log('     echo \'eval "$(envx hook)"\' >> ~/.zshrc   # or ~/.bashrc');
  console.log('     # restart your shell, then just run: npm run dev');
  console.log("");
  console.log("  2. One-off without changing shell config:");
  console.log('     eval "$(envx export)" && npm run dev');
  console.log("");
  console.log("  3. Traditional (explicit wrapper):");
  console.log("     envx run npm run dev");
}
