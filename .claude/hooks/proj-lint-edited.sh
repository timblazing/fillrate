#!/usr/bin/env bash
# Added by proj (agent setup). Edits are overwritten; remove this line to keep your own version.
# PostToolUse (Edit|Write|MultiEdit): lint the file Claude just changed and hand any errors back to it.
# Exit 2 sends stderr to Claude as feedback; anything else stays quiet.
set -uo pipefail
command -v jq >/dev/null || exit 0
file="$(jq -r '.tool_input.file_path // empty' 2>/dev/null)"
case "$file" in *.ts | *.tsx | *.mts | *.cts | *.js | *.jsx | *.mjs | *.cjs) ;; *) exit 0 ;; esac
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
[ -f "$file" ] && [ -e node_modules/.bin/eslint ] || exit 0
jq -e '.devDependencies.eslint // .dependencies.eslint // empty' package.json >/dev/null 2>&1 || exit 0
case "$(cd "$(dirname "$file")" && pwd -P)/" in "$(pwd -P)"/*) ;; *) exit 0 ;; esac
if ! out="$(bun x eslint -- "$file" 2>&1)"; then
  printf 'eslint found problems in %s; fix them:\n%s\n' "$file" "$out" >&2
  exit 2
fi
exit 0
