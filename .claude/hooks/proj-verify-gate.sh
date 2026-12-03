#!/usr/bin/env bash
# Added by proj (agent setup). Edits are overwritten; remove this line to keep your own version.
# Stop: before Claude ends a turn with code changes on the branch, run the fast checks. A failure returns a Stop
# "block" decision, so Claude keeps working with the output.
# - Markdown and docs/ alone skip it (AGENTS.md and CLAUDE.md count as code). Without origin/main it always runs.
# - A passing state (HEAD plus the diff) is remembered, so turns that change nothing don't re-run it.
# - After 3 blocked stops in a row in one session it lets the turn end, so a check Claude can't fix never traps it.
# - PROJ_STOP_GATE=off in the environment turns it off. The build stays with CI.
set -uo pipefail

[ "${PROJ_STOP_GATE:-on}" = off ] && exit 0
command -v jq >/dev/null || exit 0
input="$(cat)"
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
git rev-parse --git-dir >/dev/null 2>&1 && [ -d node_modules ] || exit 0

gitdir="$(git rev-parse --absolute-git-dir)"
session="$(jq -r '.session_id // "none"' <<<"$input" 2>/dev/null | tr -cd 'A-Za-z0-9_-')"
tries_file="$gitdir/proj-stop-gate-tries-${session:-none}"
pass() { rm -f "$tries_file"; exit 0; }
has_script() { jq -e --arg s "$1" '.scripts[$s] // empty' package.json >/dev/null 2>&1; }
has_eslint() { [ -e node_modules/.bin/eslint ] && jq -e '.devDependencies.eslint // .dependencies.eslint // empty' package.json >/dev/null 2>&1; }

lint_files=()
base="$(git merge-base HEAD 'origin/main' 2>/dev/null)" || base=HEAD
code_changed=0
while IFS= read -r -d '' file; do
  case "$file" in
    AGENTS.md | CLAUDE.md) code_changed=1 ;;
    docs/* | *.md) ;;
    *) code_changed=1 ;;
  esac
  case "$file" in *.ts | *.tsx | *.mts | *.cts | *.js | *.jsx | *.mjs | *.cjs) [ -f "$file" ] && lint_files+=("$file") ;; esac
done < <(
  git diff --name-only --no-renames -z "$base" --
  git ls-files --others --exclude-standard -z
)
[ "$base" = HEAD ] && code_changed=1
[ "$code_changed" -eq 1 ] || pass

key="$( { git rev-parse HEAD; git diff "$base"; git ls-files --others --exclude-standard -z | xargs -0 shasum -- 2>/dev/null; } | shasum | cut -c1-40)"
pass_file="$gitdir/proj-stop-gate-pass"
[ "$(cat "$pass_file" 2>/dev/null)" = "$key" ] && pass

log="$(mktemp "${TMPDIR:-/tmp}/proj-stop-gate.XXXXXX")" || exit 0
status=0
has_script typecheck && { { echo "== bun run typecheck" && bun run typecheck; } >>"$log" 2>&1 || status=1; }
has_script test && { { echo "== bun run test" && bun run test; } >>"$log" 2>&1 || status=1; }
[ "${#lint_files[@]}" -gt 0 ] && has_eslint && { { echo "== eslint (changed files)" && bun x eslint -- "${lint_files[@]}"; } >>"$log" 2>&1 || status=1; }

if [ "$status" -eq 0 ]; then
  printf '%s\n' "$key" >"$pass_file"
  rm -f "$log"
  pass
fi

tries=$(( $(cat "$tries_file" 2>/dev/null || echo 0) + 1 ))
printf '%s\n' "$tries" >"$tries_file"
if [ "$tries" -gt 3 ]; then
  rm -f "$log"
  pass
fi
{
  echo "The stop gate (.claude/hooks/proj-verify-gate.sh) found failing checks for the changes on this branch. Fix them before finishing, or say why they can't be fixed:"
  tail -80 "$log"
} | jq -Rs '{decision: "block", reason: .}'
rm -f "$log"
exit 0
