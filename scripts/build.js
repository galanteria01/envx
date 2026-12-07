import fs from "fs-extra";
import fsSync from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function build() {
  try {
    const rootDir = path.join(__dirname, "..");
    await fs.copy(path.join(rootDir, "src"), path.join(rootDir, "dist"));
    // Ensure CLI entry is executable for npm bin
    try {
      fsSync.chmodSync(path.join(rootDir, "dist", "index.js"), 0o755);
    } catch (_) {}
    console.log("✅ Build complete: files copied to dist/");
  } catch (error) {
    console.error("❌ Build failed:", error);
    process.exit(1);
  }
}

build();
