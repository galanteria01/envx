#!/usr/bin/env node

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { runCommand } from "./commands/run.js";
import { createEnvCommand, listEnvCommand, setEnvCommand, currentEnvCommand } from "./commands/env.js";
import { editCommand } from "./commands/edit.js";
import { exportCommand } from "./commands/export.js";
import { shellCommand } from "./commands/shell.js";
import { hookCommand } from "./commands/hook.js";
import { getCommand, setCommand, unsetCommand, keysCommand, importCommand } from "./commands/crud.js";
import { doctorCommand } from "./commands/doctor.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
let version = "0.0.0";
try {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf-8"));
  if (pkg.version) version = pkg.version;
} catch (_) {}

const program = new Command();

program
  .name("envx")
  .description("Safe env variable manager that prevents secret leaks")
  .version(version);

program
  .command("init")
  .description("Initialize envx in this repository")
  .option("--project <name>", "Override project name (default: directory basename)")
  .action(initCommand);

program
  .command("run")
  .description("Run a command with injected environment variables")
  .argument("<cmd...>", "Command to run")
  .option("--env <env>", "Override environment")
  .option("--dry-run", "Preview secrets without running command")
  .action(async (cmd, opts) => {
    try {
      await runCommand(cmd, opts);
    } catch (e) {
      console.error(e.message);
      process.exit(e.exitCode ?? e.code ?? 1);
    }
  });

const envCommand = new Command()
  .name("env")
  .description("Manage environments")
  .action(() => envCommand.outputHelp());

envCommand
  .command("create <name>")
  .description("Create a new environment")
  .option("--from <env>", "Copy from an existing environment")
  .option("--force", "Overwrite if already exists")
  .action(createEnvCommand);

envCommand
  .command("list")
  .description("List available environments")
  .action(listEnvCommand);

envCommand
  .command("set <env>")
  .description("Set current environment")
  .action(setEnvCommand);

envCommand
  .command("current")
  .description("Show current environment")
  .action(currentEnvCommand);

program.addCommand(envCommand);

program
  .command("edit")
  .description("Edit your secrets file in $EDITOR")
  .action(editCommand);

program
  .command("export")
  .description("Print shell export statements (use with: eval \"$(envx export)\")")
  .option("--env <env>", "Override environment")
  .option("--shell <shell>", "Shell syntax: bash, zsh, fish (default: auto-detect)")
  .option("--names", "Print key names only (one per line)")
  .option("--unset", "Print unset statements instead of exports")
  .action(exportCommand);

program
  .command("shell")
  .description("Open a subshell with secrets loaded")
  .option("--env <env>", "Override environment")
  .action(shellCommand);

program
  .command("hook")
  .description("Print shell hook for auto-loading secrets on cd (eval with: eval \"$(envx hook)\")")
  .option("--shell <shell>", "Shell: bash, zsh, fish (default: auto-detect)")
  .action(hookCommand);

program
  .command("get <key>")
  .description("Print the value of a key")
  .option("--env <env>", "Override environment")
  .action((key, opts) => getCommand(key, opts));

program
  .command("set <key> [value]")
  .description("Set a key (VALUE or KEY=VALUE)")
  .option("--env <env>", "Override environment")
  .action((key, value, opts) => setCommand(key, value, opts));

program
  .command("unset <key>")
  .description("Remove a key from the secrets file")
  .option("--env <env>", "Override environment")
  .action((key, opts) => unsetCommand(key, opts));

program
  .command("keys")
  .description("List key names for the current environment")
  .option("--env <env>", "Override environment")
  .action((opts) => keysCommand(opts));

program
  .command("import [file]")
  .description("Import keys from a .env file (default: .env)")
  .option("--env <env>", "Override environment")
  .action((file, opts) => importCommand(file, opts));

program
  .command("doctor")
  .description("Run diagnostics")
  .action(doctorCommand);

// Allow `envx run -- <cmd...>` to be parsed as plain run; commander already handles `--` as
// end-of-options, but ensure exit codes propagate.
program.exitOverride();
try {
  await program.parseAsync(process.argv);
} catch (e) {
  // commander throws CommanderError with exitCode/code; re-emit cleanly.
  if (e.code === "commander.helpDisplayed" || e.code === "commander.version") process.exit(0);
  console.error(e.message);
  process.exit(e.exitCode ?? 1);
}
