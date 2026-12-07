import { describe, test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import os from "os";
import { runCli } from "./support.js";

function tmpDirs() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "envx-work-"));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "envx-home-"));
  return { work, home };
}

describe("CRUD via CLI", () => {
  let dirs;
  beforeEach(() => {
    dirs = tmpDirs();
    fs.writeFileSync(path.join(dirs.work, ".env.ref"), JSON.stringify({ project: "testproj", env: "development" }, null, 2));
  });
  afterEach(() => {
    fs.rmSync(dirs.work, { recursive: true, force: true });
    fs.rmSync(dirs.home, { recursive: true, force: true });
  });

  test("set and get round-trip", () => {
    let r = runCli(["set", "API_KEY", "hello123"], dirs.work, { ENVX_HOME: dirs.home });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Set API_KEY/);

    r = runCli(["get", "API_KEY"], dirs.work, { ENVX_HOME: dirs.home });
    assert.equal(r.status, 0);
    assert.equal(r.stdout.trim(), "hello123");
  });

  test("set KEY=VALUE syntax", () => {
    let r = runCli(["set", "FOO=bar"], dirs.work, { ENVX_HOME: dirs.home });
    assert.equal(r.status, 0);
    r = runCli(["get", "FOO"], dirs.work, { ENVX_HOME: dirs.home });
    assert.equal(r.stdout.trim(), "bar");
  });

  test("set overwrites existing key", () => {
    runCli(["set", "X", "1"], dirs.work, { ENVX_HOME: dirs.home });
    runCli(["set", "X", "2"], dirs.work, { ENVX_HOME: dirs.home });
    const r = runCli(["get", "X"], dirs.work, { ENVX_HOME: dirs.home });
    assert.equal(r.stdout.trim(), "2");
  });

  test("set preserves other keys and comments", () => {
    runCli(["set", "A", "1"], dirs.work, { ENVX_HOME: dirs.home });
    runCli(["set", "B", "2"], dirs.work, { ENVX_HOME: dirs.home });
    const p = path.join(dirs.home, "testproj", "development.env");
    let raw = fs.readFileSync(p, "utf-8");
    raw = "# header\n" + raw;
    fs.writeFileSync(p, raw);
    runCli(["set", "C", "3"], dirs.work, { ENVX_HOME: dirs.home });
    raw = fs.readFileSync(p, "utf-8");
    assert.match(raw, /# header/);
    assert.match(raw, /A=1/);
    assert.match(raw, /B=2/);
    assert.match(raw, /C=3/);
  });

  test("unset removes key", () => {
    runCli(["set", "TO_DELETE", "gone"], dirs.work, { ENVX_HOME: dirs.home });
    let r = runCli(["unset", "TO_DELETE"], dirs.work, { ENVX_HOME: dirs.home });
    assert.equal(r.status, 0);
    r = runCli(["get", "TO_DELETE"], dirs.work, { ENVX_HOME: dirs.home });
    assert.notEqual(r.status, 0);
  });

  test("unset fails for missing key", () => {
    runCli(["set", "EXISTS", "1"], dirs.work, { ENVX_HOME: dirs.home });
    const r = runCli(["unset", "MISSING"], dirs.work, { ENVX_HOME: dirs.home });
    assert.notEqual(r.status, 0);
  });

  test("keys lists sorted", () => {
    runCli(["set", "Z_KEY", "z"], dirs.work, { ENVX_HOME: dirs.home });
    runCli(["set", "A_KEY", "a"], dirs.work, { ENVX_HOME: dirs.home });
    runCli(["set", "M_KEY", "m"], dirs.work, { ENVX_HOME: dirs.home });
    const r = runCli(["keys"], dirs.work, { ENVX_HOME: dirs.home });
    assert.deepEqual(r.stdout.trim().split("\n"), ["A_KEY", "M_KEY", "Z_KEY"]);
  });

  test("import merges from file", () => {
    runCli(["set", "EXISTING", "old"], dirs.work, { ENVX_HOME: dirs.home });
    const imp = path.join(dirs.work, ".env");
    fs.writeFileSync(imp, "EXISTING=new\nNEW_KEY=hello\n");
    const r = runCli(["import"], dirs.work, { ENVX_HOME: dirs.home });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /Imported 2/);
    assert.equal(runCli(["get", "EXISTING"], dirs.work, { ENVX_HOME: dirs.home }).stdout.trim(), "new");
    assert.equal(runCli(["get", "NEW_KEY"], dirs.work, { ENVX_HOME: dirs.home }).stdout.trim(), "hello");
  });

  test("export and export --names", () => {
    runCli(["set", "FOO", "bar"], dirs.work, { ENVX_HOME: dirs.home });
    runCli(["set", "BAZ", "qux"], dirs.work, { ENVX_HOME: dirs.home });
    let r = runCli(["export"], dirs.work, { ENVX_HOME: dirs.home });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /export FOO=/);
    assert.match(r.stdout, /export BAZ=/);

    r = runCli(["export", "--names"], dirs.work, { ENVX_HOME: dirs.home });
    assert.equal(r.status, 0);
    assert.deepEqual(r.stdout.trim().split("\n"), ["BAZ", "FOO"]);

    r = runCli(["export", "--unset"], dirs.work, { ENVX_HOME: dirs.home });
    assert.equal(r.status, 0);
    assert.match(r.stdout, /unset BAZ/);
    assert.match(r.stdout, /unset FOO/);
  });

  test("invalid key rejected", () => {
    const r = runCli(["set", "123bad", "x"], dirs.work, { ENVX_HOME: dirs.home });
    assert.notEqual(r.status, 0);
  });

  test("value with spaces preserved", () => {
    runCli(["set", "GREETING", "hello world"], dirs.work, { ENVX_HOME: dirs.home });
    const r = runCli(["get", "GREETING"], dirs.work, { ENVX_HOME: dirs.home });
    assert.equal(r.stdout.trim(), "hello world");
  });
});
