#!/usr/bin/env bash
# The CLAUDE.md section loads in every session of every project, so a rule only one step needs lives in that step's skill:
# how to write a skill in retro, the log + status-doc routine in post-feature. Run: bash tests/section-trim.test.sh
set -u
unset TMUX TMUX_PANE   # never reach the caller's real tmux (tests/no-real-tmux.test.sh)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
pass=0; fail=0
want() { if grep -qF -- "$3" "$ROOT/$2"; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL $1: '$3' is not in $2"; fi; }
gone() { if grep -qF -- "$3" "$ROOT/$2"; then fail=$((fail+1)); echo "FAIL $1: '$3' is still in $2"; else pass=$((pass+1)); fi; }
S=templates/CLAUDE-section.md
want "the section file is the one read" "$S" "### The non-negotiables"
want "the end marker survives" "$S" "<!-- /orcastration-kit -->"
gone "skill writing left the section" "$S" "### Skill authoring"
gone "the doc routine left the section" "$S" "### Doc routine"
want "retro says how to write a skill" skills/retro/SKILL.md "never commands, flags, guards or pass/fail assertions"
want "post-feature holds the doc routine" skills/post-feature/SKILL.md "append the log entry AND refresh the status doc"
want "post-feature checks the log is append-only" skills/post-feature/SKILL.md "append-only for the log and fact-checked"
echo "section-trim: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
