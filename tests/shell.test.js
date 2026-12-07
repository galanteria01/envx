import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { shellEscape, formatExport, formatUnset, detectShell } from "../src/utils/shell.js";

describe("shellEscape", () => {
  test("plain value", () => assert.equal(shellEscape("hello"), "'hello'"));
  test("value with spaces", () => assert.equal(shellEscape("hello world"), "'hello world'"));
  test("value with single quote", () => assert.equal(shellEscape("a'b"), "'a'\\''b'"));
  test("value with multiple single quotes", () => assert.equal(shellEscape("'''"), "''\\'''\\'''\\'''"));
  test("value with dollar", () => assert.equal(shellEscape("$HOME/test"), "'$HOME/test'"));
  test("empty value", () => assert.equal(shellEscape(""), "''"));
  test("numeric coercion", () => assert.equal(shellEscape(123), "'123'"));
});

describe("formatExport", () => {
  test("bash default", () => assert.equal(formatExport("API_KEY", "abc"), "export API_KEY='abc'"));
  test("explicit bash", () => assert.equal(formatExport("K", "v", "bash"), "export K='v'"));
  test("zsh same as bash", () => assert.equal(formatExport("K", "v", "zsh"), "export K='v'"));
  test("fish", () => assert.equal(formatExport("K", "v", "fish"), "set -gx K 'v';"));
  test("fish with tricky value", () => assert.equal(formatExport("K", "a'b", "fish"), "set -gx K 'a'\\''b';"));
  test("space value", () => assert.equal(formatExport("K", "hello world"), "export K='hello world'"));
});

describe("formatUnset", () => {
  test("bash", () => assert.equal(formatUnset("API_KEY"), "unset API_KEY"));
  test("bash explicit", () => assert.equal(formatUnset("API_KEY", "bash"), "unset API_KEY"));
  test("fish", () => assert.equal(formatUnset("API_KEY", "fish"), "set -e API_KEY;"));
  test("zsh same as bash", () => assert.equal(formatUnset("API_KEY", "zsh"), "unset API_KEY"));
});

describe("detectShell", () => {
  test("detects fish", () => {
    const prev = process.env.SHELL;
    process.env.SHELL = "/usr/local/bin/fish";
    assert.equal(detectShell(), "fish");
    process.env.SHELL = prev;
  });
  test("detects zsh", () => {
    const prev = process.env.SHELL;
    process.env.SHELL = "/bin/zsh";
    assert.equal(detectShell(), "zsh");
    process.env.SHELL = prev;
  });
  test("defaults to bash", () => {
    const prev = process.env.SHELL;
    process.env.SHELL = "/bin/bash";
    assert.equal(detectShell(), "bash");
    process.env.SHELL = "/bin/sh";
    assert.equal(detectShell(), "bash");
    process.env.SHELL = prev;
  });
  test("empty SHELL defaults to bash", () => {
    const prev = process.env.SHELL;
    process.env.SHELL = "";
    assert.equal(detectShell(), "bash");
    process.env.SHELL = prev;
  });
});
