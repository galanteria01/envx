import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import os from "os";
import { fileURLToPath } from "url";
import { runCli } from "./support.js";

const __filename = fileURLToPath(import.meta.url);

describe("CLI smoke", () => {
  test("--version is 1.0.0", () => {
    const r = runCli(["--version"]);
    assert.equal(r.status, 0);
    assert.equal(r.stdout.trim(), "1.0.0");
  });

  test("--help lists new commands", () => {
    const r = runCli(["--help"]);
    assert.equal(r.status, 0);
    for (const cmd of ["get", "set", "unset", "keys", "import", "doctor", "export", "hook", "shell", "env", "run"]) {
      assert.match(r.stdout, new RegExp(cmd));
    }
  });

  test("env --help includes create", () => {
    const r = runCli(["env", "--help"]);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /create/);
  });

  test("export --help flags", () => {
    const r = runCli(["export", "--help"]);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /--names/);
    assert.match(r.stdout, /--unset/);
  });

  test("hook --help shell flag", () => {
    const r = runCli(["hook", "--help"]);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /--shell/);
  });

  test("doctor exits when no .env.ref (fail)", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "envx-smoke-"));
    try {
      const r = runCli(["doctor"], tmp);
      assert.equal(r.status, 1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  test("hook outputs walk-up markers", () => {
    const bash = runCli(["hook", "--shell", "bash"]);
    assert.equal(bash.status, 0);
    assert.match(bash.stdout, /_envx_autoload/);
    assert.match(bash.stdout, /while/);
    assert.match(bash.stdout, /_ENVX_LOADED/);
    assert.match(bash.stdout, /PROMPT_COMMAND/);

    const zsh = runCli(["hook", "--shell", "zsh"]);
    assert.match(zsh.stdout, /add-zsh-hook/);

    const fish = runCli(["hook", "--shell", "fish"]);
    assert.match(fish.stdout, /--on-variable PWD/);
    assert.match(fish.stdout, /_ENVX_LOADED/);
  });

  test("export without project fails cleanly", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "envx-smoke2-"));
    try {
      const r = runCli(["export"], tmp);
      assert.notEqual(r.status, 0);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
