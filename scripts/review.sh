#!/usr/bin/env bash
# scripts/review.sh: the auto-merge gate reviewer (SPEC.md section 10). Frozen.
#
#   bash scripts/review.sh                  # lane taken from the branch name lane/<lane>
#   LANE=api bash scripts/review.sh         # override the lane
#   REVIEWER=codex bash scripts/review.sh   # skip Claude and use Codex
#
# Reviews `git diff origin/main...HEAD`. First, a mechanical check fails any
# diff that touches a frozen file or a path outside the lane's ownership; no
# model is called in that case. Otherwise a separate headless reviewer
# (Claude Sonnet, read-only tools; Codex read-only sandbox if Claude fails or
# REVIEWER=codex) gets the SPEC reviewer prompt, the lane context, the diff
# and, for UI lanes, the .shots/*.png screenshots.
#
# Prints PASS or FAIL on the first line, then reasons.
# Exit: 0 PASS, 1 FAIL, 2 could not review (treat as an escalation).
#
# Flags verified on 5 Dec 2026 against `claude --help` (Claude Code 2.1.318)
# and `codex exec --help` (@openai/codex 0.174.0).

set -uo pipefail

root=$(git rev-parse --show-toplevel) || exit 2
cd "$root" || exit 2

branch=$(git rev-parse --abbrev-ref HEAD)
lane=${LANE:-${branch#lane/}}
ui=false
case "$lane" in
  data)    owns="scripts/ lib/sources/ data/" ;;
  api)     owns="app/api/ lib/llm.ts lib/prompts/" ;;
  prompts) owns="lib/prompts/" ;;
  ui-feed) owns="app/page.tsx app/feed/ components/feed/ components/onboarding/"; ui=true ;;
  ui-hype) owns="components/hype/ app/digest/"; ui=true ;;
  *)
    echo "FAIL"
    echo "- not on a lane/<name> branch (got '$branch'); set LANE=<data|api|prompts|ui-feed|ui-hype>"
    exit 2
    ;;
esac

if ! git fetch -q origin main; then
  echo "FAIL"
  echo "- could not fetch origin/main"
  exit 2
fi
base=origin/main

# ---------------------------------------------------------------- mechanical check

# SPEC.md section 10 frozen list, plus app/layout.tsx (HANDOFF.md).
frozen_re='^(lib/schemas\.ts|SPEC\.md|AGENTS\.md|CLAUDE\.md|package\.json|package-lock\.json|scripts/check\..*|scripts/review\.sh|scripts/shots\.ts|app/globals\.css|components/ui/.*|\.env.*|.*/\.env.*|app/layout\.tsx)$'

files=$(git diff --name-only "$base"...HEAD)
if [ -z "$files" ]; then
  echo "FAIL"
  echo "- no changes against origin/main"
  exit 1
fi

problems=()
while IFS= read -r f; do
  [ -z "$f" ] && continue
  if [[ "$f" =~ $frozen_re ]]; then
    problems+=("- $f: frozen file (SPEC.md section 10); this diff must escalate")
    continue
  fi
  [ "$f" = "ESCALATIONS.md" ] && continue
  owned=false
  for p in $owns; do
    if [[ "$f" == "$p"* ]]; then owned=true; break; fi
  done
  $owned || problems+=("- $f: outside lane $lane's paths ($owns)")
done <<< "$files"

if [ ${#problems[@]} -gt 0 ]; then
  echo "FAIL"
  printf '%s\n' "${problems[@]:0:5}"
  exit 1
fi

# ---------------------------------------------------------------- model review

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
prompt="$tmp/prompt.md"
out="$tmp/reply.txt"

shots=()
if $ui && [ -d .shots ]; then
  while IFS= read -r s; do shots+=("$s"); done < <(find .shots -maxdepth 1 -name '*.png' | sort)
fi

{
  # Reviewer prompt, verbatim from SPEC.md section 10.
  cat <<'EOF'
You are reviewing a diff before it merges to main without a human. Read SPEC.md and lib/schemas.ts.
Reply FAIL if any of these is true, otherwise PASS:
- the diff edits a frozen file or a path outside the lane's ownership
- request or response shapes differ from SPEC.md section 4
- verdict, hype or evidence data was edited by hand rather than produced by a script
- a hype claim can be produced without a URL, or "high" can be assigned with fewer than 2 evidence items
- a secret, API key or .env content is in the diff
- the change adds scope SPEC.md lists as cut
- the UI violates SPEC.md section 11: anything on the avoid list, a colour, font, radius or shadow that is not
  a token, a screen missing its loading, empty or error state, placeholder copy, or (looking at the screenshots
  provided) horizontal scroll, overlapping or clipped content at either width
First line of your reply is exactly PASS or FAIL. Then at most 5 bullet points, each naming a file and line.
Do not suggest code style changes.
EOF
  echo
  echo "Context for this review:"
  echo "- Lane: $lane. It owns: $owns. Every lane may also append to ESCALATIONS.md."
  echo "- Also frozen, in addition to SPEC.md section 10: app/layout.tsx (recorded in HANDOFF.md)."
  echo "- A script already confirmed that every changed file is inside the lane's paths and none is frozen."
  echo "- You are read-only. Do not edit files or run commands; read files in the repo if you need context."
  if [ ${#shots[@]} -gt 0 ]; then
    echo "- Screenshots from npm run shots (open each one with your Read tool):"
    for s in "${shots[@]}"; do echo "  - $root/$s"; done
  elif $ui; then
    echo "- No .shots/*.png were found. A UI lane must run npm run shots before review: reply FAIL for that."
  fi
  echo
  echo "Changed files:"
  printf '%s\n' "$files"
  echo
  echo "The diff (git diff origin/main...HEAD):"
  echo '<diff>'
  git diff "$base"...HEAD
  echo '</diff>'
} > "$prompt"

run_claude() {
  command -v claude >/dev/null 2>&1 || return 127
  # --setting-sources project: skip user-level hooks and plugins so they cannot
  # inject text before the PASS/FAIL line.
  claude -p \
    --model sonnet \
    --tools "Read,Grep,Glob" \
    --allowedTools "Read,Grep,Glob" \
    --permission-mode dontAsk \
    --setting-sources project \
    --no-session-persistence \
    --output-format text \
    < "$prompt" > "$out"
}

run_codex() {
  command -v codex >/dev/null 2>&1 || return 127
  local imgs=()
  for s in "${shots[@]}"; do imgs+=(-i "$s"); done
  # Prompt comes from stdin (no positional PROMPT); the final message goes to $out.
  codex exec \
    --sandbox read-only \
    --ephemeral \
    --color never \
    --output-last-message "$out" \
    "${imgs[@]}" \
    < "$prompt" > /dev/null
}

reviewer=${REVIEWER:-claude}
ok=false
if [ "$reviewer" != "codex" ]; then
  if run_claude && [ -s "$out" ]; then ok=true; reviewer=claude
  else echo "(Claude reviewer failed or is at its limit; trying Codex)" >&2
  fi
fi
if ! $ok; then
  : > "$out"
  if run_codex && [ -s "$out" ]; then ok=true; reviewer=codex; fi
fi
if ! $ok; then
  echo "FAIL"
  echo "- no reviewer could run (claude and codex both failed or are not installed); escalate"
  exit 2
fi

# First non-empty line, ignoring markdown emphasis or heading marks.
verdict=$(tr -d '\r' < "$out" | sed -e 's/^[[:space:]#*`>_-]*//' -e 's/[[:space:]*`_.:]*$//' | grep -m1 -v '^$')

case "$verdict" in
  PASS)
    tr -d '\r' < "$out"
    echo "(reviewer: $reviewer)" >&2
    exit 0
    ;;
  FAIL)
    tr -d '\r' < "$out"
    echo "(reviewer: $reviewer)" >&2
    exit 1
    ;;
  *)
    echo "FAIL"
    echo "- reviewer ($reviewer) reply did not start with PASS or FAIL; escalate. Reply was:"
    tr -d '\r' < "$out" | head -20 | sed 's/^/  /'
    exit 2
    ;;
esac
