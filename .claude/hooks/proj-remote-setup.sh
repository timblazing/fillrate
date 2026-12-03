#!/usr/bin/env bash
# Added by proj (agent setup). Edits are overwritten; remove this line to keep your own version.
# SessionStart: in a Claude Code on the web session (a fresh cloud machine), install dependencies so the other hooks
# and the tests work. Local sessions skip it. stdout reaches Claude.
set -uo pipefail
[ "${CLAUDE_CODE_REMOTE:-}" = true ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
marker="node_modules/.proj-remote-install-ok"
lock="$(cat package.json bun.lock 2>/dev/null | shasum | cut -c1-40)"
[ "$(cat "$marker" 2>/dev/null)" = "$lock" ] && exit 0
corepack enable >/dev/null 2>&1 || true
if bun install >/dev/null 2>&1; then
  printf '%s\n' "$lock" >"$marker"
else
  echo "bun install failed in this cloud session; run it before testing."
fi
exit 0
