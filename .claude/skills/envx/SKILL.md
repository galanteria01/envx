---
name: envx
description: Secure env var and secrets management for this repo via envx - use whenever secrets, API keys, tokens, or per-environment config are involved (creating, reading, updating, or wiring env vars for local dev, CI, or shell workflows). Covers envx init, set/get/keys/edit, env management, shell hooks, export/run, and the security model.
---

# envx - secrets without leaks

`envx` keeps real secrets out of the repo. `.env.ref` is committed (pointer `{project, env}`); actual values live in `~/.envx/<project>/<env>.env` with `0600`.

## Golden Rules

1. **Never write secrets to the repo** - no `.env`, `*.env`, inline values in code/config, or pasted tokens in prompts. Use `envx set` instead.
2. **Never commit `~/.envx/` or real env files** - `envx init` patches `.gitignore` (ignores `.env`, `*.env` while keeping `.env.ref`/`!.env.example`).
3. **Prefer `envx` over ad-hoc `export`/`.env`** - atomic writes, `--env` overrides, git-safety, and `doctor` checks.
4. **Ask before inventing env names** - reuse existing ones from `.env.ref` / `envx env list` unless explicitly asked to create a new environment.

## Project Setup Check

Before env work:

```bash
cat .env.ref 2>&1 || echo "no .env.ref - run envx init"
envx env current; envx env list
envx keys
envx doctor
```

If `.env.ref` is missing: `envx init` (or `envx init --project <name>`). Then `envx doctor` to verify perms / tracked `.env` / hook.

`.env.ref` shape: `{ "project": "my-project", "env": "development" }`. Each env -> `~/.envx/<project>/<env>.env`. Override home via `ENVX_HOME` (advanced, useful for tests: `ENVX_HOME=/tmp/...`).

## Command Map

```bash
# Init (creates .env.ref, patches .gitignore, creates ~/.envx/<project>/development.env 0600)
envx init
envx init --project <name>

# Key management (all support --env <env>)
envx set <KEY> <value>        # also: envx set KEY=VALUE
envx get <KEY>                # prints value; exit 1 if missing
envx unset <KEY>              # removes key from file
envx keys                     # sorted key names
envx import [file]            # merge from .env file (default: .env)
envx edit                     # open secrets file in $EDITOR (default vi)

# Envs
envx env list
envx env current
envx env set <env>                         # switch active env in .env.ref
envx env create <name> [--from <env>] [--force]

# Shell integration (recommended)
envx hook [--shell bash|zsh|fish]          # prints snippet; one-time setup:
# zsh:  echo 'eval "$(envx hook)"' >> ~/.zshrc
# bash: echo 'eval "$(envx hook)"' >> ~/.bashrc
# fish: echo 'envx hook --shell fish | source' >> ~/.config/fish/config.fish

# Manual / CI alternatives
envx export [--env <env>] [--shell bash|zsh|fish] [--names] [--unset]
envx run <cmd...> [--env <env>] [--dry-run]   # merged env = process.env + secrets
envx shell [--env <env>]                      # subshell with secrets

# Diagnostics
envx doctor
```

`set`/`unset`/`import` are atomic (temp+rename), preserve comments, dedupe, and auto-quote values with spaces/quotes/newlines. `run`/`shell` refuse if a `.env` is git-tracked - fix with `git rm --cached .env`.

## Common Workflows

**New secret (local dev):**
```bash
envx set API_KEY "sk-..."
envx keys; envx get API_KEY; envx doctor
```

**Migrate from committed `.env`:**
```bash
envx import          # reads .env by default
envx keys
# .gitignore already covers .env; if tracked: git rm --cached .env && git commit
```

**Per-env work:**
```bash
envx env create staging --from development
envx env set staging
envx set DATABASE_URL "postgres://..." --env staging
```

**CI / one-off without touching dotfiles:**
```bash
eval "$(envx export)" && npm run dev
envx run npm start
envx run --dry-run npm start   # preview key names only
```

## Security Model

| At rest | `~/.envx` files are `0600`, optionally `ENVX_HOME`-isolated. No encryption - relies on OS perms + disk encryption. |
| Git guard | `init` patches `.gitignore`; `run`/`shell`/`doctor` flag tracked `.env`. |
| Hook | walk-up from `$PWD` to `/` for `.env.ref`; tracks `_ENVX_LOADED` / `_ENVX_REF` to unload on `cd` out. |
| Not covered | Compromised account, memory dump, `ps` of child - use OS keychain/Vault for that. |

Lock down if flagged: `chmod 600 ~/.envx/**/*.env && envx doctor`.

## Troubleshooting

- `X .env.ref not found` -> `envx init` at repo root.
- `X Secrets not found at ~/.envx/...` -> wrong `--env` or run `envx init`.
- `X A .env file is tracked by git` -> `git rm --cached .env && git commit -m "Remove .env"`.
- `X Invalid key name` -> keys must match `/^[A-Za-z_][A-Za-z0-9_]*$/`.
- Hook not firing -> ensure `eval "$(envx hook)"` is in rc file and shell was restarted; `envx doctor` checks the marker.
