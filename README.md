# envx

Safe environment variable manager that prevents secret leaks by storing secrets outside your repository.

📦 **npm**: https://www.npmjs.com/package/@galanteria01/envx

## Features

- 🔒 **Secure** — secrets live in `~/.envx/` with `0600` perms, never in your repo
- 🛡️ **Git-safe** — blocks tracked `.env` files and patches `.gitignore`
- 🚀 **Zero-friction shell integration** — auto-load on `cd` (direnv-like walk-up) or `eval "$(envx export)"`
- 🔄 **Multi-environment** — `development`, `staging`, `production` each with its own file
- 🩺 **Diagnostics** — `envx doctor` checks perms, tracked files, and hook setup

## Installation

```bash
npm install -g @galanteria01/envx
# or locally
npm install @galanteria01/envx
# or one-off
npx @galanteria01/envx init
```

Requires **Node.js** `>=18.0.0`. Works with Bun as well (`bunx @galanteria01/envx`).

## Quick Start

```bash
envx init
# add secrets
envx set API_KEY hello123
envx set DATABASE_URL postgres://localhost:5432/mydb

# verify
envx keys
envx get API_KEY
envx doctor
```

`.env.ref` is intentionally **committed** to git (like `direnv`'s `.envrc`) — it only holds `{project, env}` pointer, not secrets. `envx init` patches `.gitignore` to ignore real secret files while keeping `.env.ref` and `.env.example` tracked.

## Shell Setup (recommended)

Secrets auto-load when you `cd` into (or anywhere under) an envx project and unload when you leave — no `envx run` prefix needed.

Add the hook once per shell:

```bash
# zsh
echo 'eval "$(envx hook)"' >> ~/.zshrc
# bash
echo 'eval "$(envx hook)"' >> ~/.bashrc
# fish
echo 'envx hook --shell fish | source' >> ~/.config/fish/config.fish
```

Then:

```bash
cd my-project            # secrets loaded
npm run dev              # just works
cd ..                    # secrets unloaded
```

Manual alternatives:

| Workflow | Command |
|---|---|
| One-shot | `eval "$(envx export)" && npm run dev` |
| Explicit wrapper | `envx run npm run dev` |
| Subshell | `envx shell` then `exit` |
| Names only | `envx export --names` |

The hook walks up the directory tree to find `.env.ref` (like `direnv`) and tracks loaded keys in `_ENVX_LOADED` / `_ENVX_REF` to unload cleanly.

## Command Reference

### Project setup

```bash
envx init                 # create .env.ref, .gitignore, ~/.envx/<project>/development.env (0600)
```

`.env.ref` should be committed — teammates get the env pointer on `git pull`.

### Key management

```bash
envx set <KEY> <value>    # set a key (also: envx set KEY=VALUE)
envx get <KEY>            # print value (exit 1 if missing)
envx unset <KEY>          # remove a key (file-level)
envx keys                 # list key names (sorted)
envx import [file]        # merge from a .env file (default: .env)

# per-env overrides
envx set FOO bar --env staging
envx get FOO --env staging
```

### Running commands

```bash
envx run <cmd...> [--env <env>] [--dry-run]
envx run npm start
envx run "npm test && npm run build"
```

### Export / shell

```bash
envx export                          # shell export lines (POSIX-quoted)
envx export --names                  # key names only
envx export --unset                  # unset lines (use with eval)
envx export --shell fish             # fish syntax
envx shell [--env <env>]             # subshell with secrets
envx hook [--shell bash|zsh|fish]    # print auto-load snippet
```

### Environments

```bash
envx env list
envx env current
envx env set <env>                   # switch active env in .env.ref
envx env create <name> [--from <env>] [--force]
```

### Diagnostics

```bash
envx doctor               # .env.ref, secrets file, perms 0600, tracked .env, hook
envx edit                 # open secrets in $EDITOR (default vi)
```

## Environments

Active env lives in `.env.ref`:

```json
{ "project": "my-project", "env": "production" }
```

Each env is a file `~/.envx/my-project/<env>.env`:

```bash
# ~/.envx/my-project/development.env
API_KEY=...
DATABASE_URL=...
```

Create and switch:

```bash
envx env create production --from development
envx env set production
```

## How It Works

1. `envx init` creates `.env.ref` (`{project, env}`), patches `.gitignore`, and creates `~/.envx/<project>/development.env` with `0600`.
2. `envx set/get/keys` mutate that file atomically (write temp + rename, preserve comments, dedupe).
3. `envx run` loads via `dotenv`, checks `git ls-files` for tracked `.env`, then `execa` with merged env.
4. `envx hook` prints a shell function that walks up from `$PWD` to `/` for `.env.ref`; on change it unloads old keys and `eval`s `envx export`.

## Security Model

| Property | Value |
|---|---|
| At rest | Plaintext `.env` in `~/.envx` with `0600` (read/write owner only). No encryption; relies on OS file perms and disk encryption. Override home via `ENVX_HOME` env var (advanced). |
| Git guard | `assertNoTrackedEnv` runs before `run`/`shell`; `envx doctor` warns if `.env` is tracked. |
| Hook leak | Hook unloads keys on `cd` out of an envx project via `_ENVX_LOADED`. Secrets do **not** auto-expire when you close the shell; they remain as env vars until unset or new shell. Treat as live shell state (same as `direnv`). |
| Threat model | Protects against accidental commit of `.env`. Does **not** protect against a compromised user account, memory dump, or `ps` of child processes; use OS keychain/Vault for those needs. |

Lock down perms if flagged:

```bash
chmod 600 ~/.envx/**/*.env
envx doctor   # re-check
```

## Troubleshooting

| Message | Fix |
|---|---|
| `❌ .env.ref not found` | `envx init` in repo root |
| `❌ Secrets not found at ~/.envx/...` | `envx init` or create file; check `envx doctor` |
| `❌ A .env file is tracked by git` | `git rm --cached .env && git commit -m "Remove .env"` |
| `❌ Invalid key name` | Keys must match `/^[A-Za-z_][A-Za-z0-9_]*$/` |
| Secrets not loading after `cd` | Ensure `eval "$(envx hook)"` in rc file and restart shell; `envx doctor` checks for hook marker |

## Muse Skill

This repo ships a bundled skill at `.agent/skills/envx/SKILL.md`. In Muse, run `/envx` to let the agent manage envx for you — onboarding (`init`, `doctor`), secrets CRUD, per-env work, and shell-hook setup — without ever writing secrets to the repo.

```
/envx set up envx for this project
/envx rotate the API key for staging
/envx migrate my .env into envx
```

You can also trigger the skill implicitly by saying things like "add this API key securely" or "wire up env vars for CI" — the skill's description covers those phrasings.

## Development

```bash
npm install
npm test            # node --test (51 tests)
npm run build       # copies src/ → dist/ (also runs on prepublishOnly)
node dist/index.js --help
```

Tests: `node --test` runs `tests/shell.test.js`, `config.test.js`, `secrets.test.js`, `crud.test.js`, `smoke.test.js` (see `tests/support.js`; uses `node` runner — no `bun` required in CI).

CI: single job on `ubuntu-latest` / Node 22 — `npm ci`, `npm test`, `npm run build` (see `.github/workflows/ci.yml`).

## Contributing

- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Contributing Guide](CONTRIBUTING.md)
- [Security Policy](SECURITY.md)

## License

ISC — see [LICENSE](LICENSE).
