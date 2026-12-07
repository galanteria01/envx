import { detectShell } from "../utils/shell.js";

const BASH_ZSH_BODY = [
  "if ! command -v envx >/dev/null 2>&1; then return 0; fi",
  'local ref_dir=""',
  'local d="$PWD"',
  'while [[ "$d" != "/" && -n "$d" ]]; do',
  '  if [[ -f "$d/.env.ref" ]]; then ref_dir="$d"; break; fi',
  '  d="$(dirname "$d")"',
  "done",
  'if [[ -n "$ref_dir" ]]; then',
  '  if [[ "$ref_dir" != "$_ENVX_REF" ]]; then',
  '    if [[ -n "$_ENVX_LOADED" ]]; then',
  '      for _k in $_ENVX_LOADED; do unset "$_k" 2>/dev/null; done',
  "    fi",
  '    _ENVX_LOADED="$(cd "$ref_dir" && envx export --names 2>/dev/null)"',
  '    if [[ -n "$_ENVX_LOADED" ]]; then',
  '      eval "$(cd "$ref_dir" && envx export 2>/dev/null)" || true',
  "    fi",
  '    _ENVX_REF="$ref_dir"',
  "  fi",
  "else",
  '  if [[ -n "$_ENVX_LOADED" ]]; then',
  '    for _k in $_ENVX_LOADED; do unset "$_k" 2>/dev/null; done',
  '    _ENVX_LOADED=""',
  '    _ENVX_REF=""',
  "  fi",
  "fi",
].join("\n");

const HOOK_SNIPPETS = {
  zsh: [
    "# --- envx auto-load (added by `envx init`) ---",
    "_envx_autoload() {",
    BASH_ZSH_BODY,
    "}",
    "if (( ! $+functions[add-zsh-hook] )); then autoload -Uz add-zsh-hook 2>/dev/null; fi",
    "add-zsh-hook chpwd _envx_autoload 2>/dev/null || true",
    "_envx_autoload",
    "# --- end envx ---",
  ].join("\n"),

  bash: [
    "# --- envx auto-load (added by `envx init`) ---",
    "_envx_autoload() {",
    BASH_ZSH_BODY,
    "}",
    "# bash has no native chpwd hook — use PROMPT_COMMAND (idempotent)",
    'if [[ "$PROMPT_COMMAND" != *"_envx_autoload"* ]]; then',
    '  PROMPT_COMMAND="_envx_autoload${PROMPT_COMMAND:+; $PROMPT_COMMAND}"',
    "fi",
    "_envx_autoload",
    "# --- end envx ---",
  ].join("\n"),

  fish: [
    "# --- envx auto-load (added by `envx init`) ---",
    "function _envx_autoload --on-variable PWD",
    "  if not command -v envx >/dev/null 2>&1",
    "    return 0",
    "  end",
    '  set -l ref_dir ""',
    "  set -l d $PWD",
    '  while test "$d" != "/"',
    '    if test -f "$d/.env.ref"',
    "      set ref_dir $d",
    "      break",
    "    end",
    "    set d (dirname $d)",
    "  end",
    '  if test -n "$ref_dir"',
    '    if test "$ref_dir" != "$_ENVX_REF"',
    "      if set -q _ENVX_LOADED",
    "        for k in $_ENVX_LOADED; set -e $k 2>/dev/null; end",
    "      end",
    "      set -g _ENVX_LOADED (cd $ref_dir; and envx export --names --shell fish 2>/dev/null)",
    '      if test -n "$_ENVX_LOADED"',
    "        set -l _envx_out (cd $ref_dir; and envx export --shell fish 2>/dev/null)",
    "        printf '%s\\n' $_envx_out | source 2>/dev/null; or true",
    "      end",
    "      set -g _ENVX_REF $ref_dir",
    "    end",
    "  else",
    "    if set -q _ENVX_LOADED",
    "      for k in $_ENVX_LOADED; set -e $k 2>/dev/null; end",
    "      set -e _ENVX_LOADED",
    "      set -e _ENVX_REF",
    "    end",
    "  end",
    "end",
    "_envx_autoload",
    "# --- end envx ---",
  ].join("\n"),
};

export function hookCommand(options = {}) {
  const shell = options.shell || detectShell();

  if (!HOOK_SNIPPETS[shell]) {
    console.error(`❌ Unsupported shell: ${shell}. Supported: bash, zsh, fish.`);
    console.error(`   Pass --shell <bash|zsh|fish> explicitly.`);
    process.exit(1);
  }

  console.log(HOOK_SNIPPETS[shell]);
}

export const hookSnippets = HOOK_SNIPPETS;
