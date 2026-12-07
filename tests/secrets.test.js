import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import os from "os";
import { projectEnvPath } from "../src/utils/paths.js";
import { loadSecrets } from "../src/core/secrets.js";

function withTempEnvxHome(fn) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "envx-secrets-"));
  const prev = process.env.ENVX_HOME;
  process.env.ENVX_HOME = tmp;
  try { fn(tmp); } finally {
    if (prev === undefined) delete process.env.ENVX_HOME; else process.env.ENVX_HOME = prev;
    fs.rmSync(tmp, { recursive: true });
  }
}

describe("loadSecrets", () => {
  test("throws when file missing", () => {
    withTempEnvxHome(async () => {
      assert.throws(() => loadSecrets("__nonexistent_proj__", "development"), /Secrets not found/);
    });
  });

  test("parses simple keys", () => {
    withTempEnvxHome((tmp) => {
      const p = path.join(tmp, "myproj", "development.env");
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, "FOO=bar\nBAZ=qux\n");
      const s = loadSecrets("myproj", "development");
      assert.equal(s.FOO, "bar");
      assert.equal(s.BAZ, "qux");
    });
  });

  test("ignores comments", () => {
    withTempEnvxHome((tmp) => {
      const p = path.join(tmp, "myproj2", "development.env");
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, "# comment\nFOO=bar\n# another\n");
      const s = loadSecrets("myproj2", "development");
      assert.equal(s.FOO, "bar");
      assert.deepEqual(Object.keys(s), ["FOO"]);
    });
  });

  test("handles quoted values", () => {
    withTempEnvxHome((tmp) => {
      const p = path.join(tmp, "myproj3", "development.env");
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, 'MSG="hello world"\n');
      const s = loadSecrets("myproj3", "development");
      assert.equal(s.MSG, "hello world");
    });
  });
});

describe("projectEnvPath respects ENVX_HOME", () => {
  test("uses custom home", () => {
    const prev = process.env.ENVX_HOME;
    process.env.ENVX_HOME = "/tmp/custom-envx";
    assert.equal(projectEnvPath("proj", "dev"), "/tmp/custom-envx/proj/dev.env");
    if (prev === undefined) delete process.env.ENVX_HOME; else process.env.ENVX_HOME = prev;
  });
  test("defaults to ~/.envx", () => {
    const prev = process.env.ENVX_HOME;
    delete process.env.ENVX_HOME;
    const p = projectEnvPath("proj", "dev");
    assert.equal(p, path.join(os.homedir(), ".envx", "proj", "dev.env"));
    if (prev !== undefined) process.env.ENVX_HOME = prev;
  });
});
