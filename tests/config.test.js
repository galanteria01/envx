import { describe, test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import os from "os";
import { loadEnvRef, saveEnvRef } from "../src/core/config.js";

function mkdtemp() { return fs.mkdtempSync(path.join(os.tmpdir(), "envx-cfg-")); }

describe("loadEnvRef", () => {
  test("throws when .env.ref missing", () => {
    const dir = mkdtemp();
    assert.throws(() => loadEnvRef(dir), /\.env\.ref not found/);
    fs.rmSync(dir, { recursive: true });
  });

  test("throws on invalid JSON", () => {
    const dir = mkdtemp();
    fs.writeFileSync(path.join(dir, ".env.ref"), "not json");
    assert.throws(() => loadEnvRef(dir));
    fs.rmSync(dir, { recursive: true });
  });

  test("throws when project or env missing", () => {
    const dir = mkdtemp();
    fs.writeFileSync(path.join(dir, ".env.ref"), JSON.stringify({ project: "p" }));
    assert.throws(() => loadEnvRef(dir), /Invalid \.env\.ref/);
    fs.rmSync(dir, { recursive: true });
  });

  test("loads valid config", () => {
    const dir = mkdtemp();
    fs.writeFileSync(path.join(dir, ".env.ref"), JSON.stringify({ project: "myapp", env: "staging" }));
    const cfg = loadEnvRef(dir);
    assert.equal(cfg.project, "myapp");
    assert.equal(cfg.env, "staging");
    fs.rmSync(dir, { recursive: true });
  });
});

describe("saveEnvRef", () => {
  test("round-trips", () => {
    const dir = mkdtemp();
    saveEnvRef(dir, { project: "x", env: "dev" });
    const cfg = loadEnvRef(dir);
    assert.equal(cfg.project, "x");
    assert.equal(cfg.env, "dev");
    fs.rmSync(dir, { recursive: true });
  });
});
