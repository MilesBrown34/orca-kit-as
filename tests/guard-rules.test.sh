#!/usr/bin/env bash
# The command-guard rules file (.claude/rules/command-guards.md): it loads for the files it is about, stays short, and every
# lesson number it cites exists in docs/LESSONS.md when that file holds this fork's lessons. Run: bash tests/guard-rules.test.sh
set -u
unset TMUX TMUX_PANE   # never reach the caller's real tmux (tests/no-real-tmux.test.sh)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; F="$ROOT/.claude/rules/command-guards.md"
pass=0; fail=0
ok()  { pass=$((pass+1)); }
bad() { fail=$((fail+1)); echo "FAIL $*"; }
[ -f "$F" ] && ok || { bad "no $F"; echo "guard-rules: $pass passed, $fail failed"; exit 1; }
[ "$(head -n1 "$F")" = "---" ] && ok || bad "no frontmatter on line 1"
globs="$(awk '/^---$/{n++; next} n==1 && /^  - "/{gsub(/^  - "|"$/, ""); print}' "$F")"
[ -n "$globs" ] && ok || bad "no paths: list"
while IFS= read -r g; do   # a glob that matches no tracked file never loads
  [ -n "$(git -C "$ROOT" ls-files -- ":(glob)$g")" ] && ok || bad "paths: '$g' matches no file"
done <<<"$globs"
[ "$(grep -c . "$F")" -le 25 ] && ok || bad "longer than 25 lines: every turn that touches a hook pays for them"
if grep -q '^577\. ' "$ROOT/docs/LESSONS.md"; then
  for n in $(grep -oE '\([0-9]+\)' "$F" | tr -d '()'); do grep -q "^$n\. \*\*" "$ROOT/docs/LESSONS.md" && ok || bad "lesson $n is not in docs/LESSONS.md"; done
fi
echo "guard-rules: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
