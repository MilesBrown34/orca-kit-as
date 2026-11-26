#!/usr/bin/env bash
# Tests for the READ record at push time: hooks/git-guard.sh hands every `git push` to hooks/lib/read-push.sh, which refuses
# a push that would put commits no other session reviewed on the default branch (seat_merge: require_read: yes).
# Run: bash tests/read-push.test.sh
# Safety: every repo is a throwaway under mktemp (a bare "origin", a main checkout, one linked worktree); git config is
# isolated; no network; nothing is ever pushed by the tests (the hook only judges the command text and the repo's state).
set -u
unset TMUX TMUX_PANE   # never reach the caller's real tmux (tests/no-real-tmux.test.sh)
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
HOOK="$ROOT/hooks/git-guard.sh"; LIB="$ROOT/hooks/lib/read-push.sh"; SM="$ROOT/scripts/seat-merge.sh"
pass=0; fail=0
ok()  { pass=$((pass+1)); }
bad() { fail=$((fail+1)); echo "FAIL $1"; }
eq()  { if [ "$3" = "$2" ]; then ok; else bad "$1: want [$2] got [$3]"; fi; }
has() { case "$3" in *"$2"*) ok ;; *) bad "$1: want '$2' in: $3" ;; esac; }
hasnt() { case "$3" in *"$2"*) bad "$1: did not want '$2' in: $3" ;; *) ok ;; esac; }
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
G() { git "$@" >/dev/null 2>&1; }
S="$T/seat"; W="$T/wt"
CONF='git_guard: on\nseat_merge:\n  require_read: yes\n'

# sandbox: T/origin.git (bare), T/seat (the main checkout, on main), T/wt (a linked worktree, on feat). origin/main = the seed.
sandbox() {
  rm -rf "$T/origin.git" "$S" "$W"
  git init -q --bare -b main "$T/origin.git"
  git init -q -b main "$S"
  mkdir -p "$S/docs/orchestration" "$S/src"; : > "$S/docs/orchestration/.kit-hooks"
  printf "$CONF" > "$S/docs/orchestration/ORCHESTRATION.md"; echo base > "$S/src/a.txt"
  G -C "$S" add docs src; G -C "$S" commit -q -m seed; G -C "$S" remote add origin "$T/origin.git"; G -C "$S" push -q origin main
  G -C "$S" worktree add -q "$W" -b feat
}
commit() {  # <dir> <path> <subject>: one commit that changes the path; SHA = its sha
  mkdir -p "$1/$(dirname "$2")"; echo "$3 $RANDOM" >> "$1/$2"; G -C "$1" add "$2"; G -C "$1" commit -q -m "$3"; SHA="$(git -C "$1" rev-parse HEAD)"
}
record() {  # <session> <sha>: that session's READ record, written by the real seat-merge.sh
  SEAT_MERGE_SESSION="$1" SEAT_MERGE_REPO="$S" bash "$SM" --read-pass feat "$2" >/dev/null 2>&1 || bad "seat-merge.sh --read-pass failed for $1 $2"
}
ask() {  # <session> <cwd> <command>: GOT = deny | allow, WHY = the reason, RAW = the hook's output
  local esc; esc="$(printf '%s' "$3" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g')"
  RAW="$(printf '{"session_id":"t","hook_event_name":"PreToolUse","tool_name":"Bash","cwd":"%s","tool_input":{"command":"%s"}}' "$2" "$esc" \
    | SEAT_MERGE_SESSION="$1" PATH="${AWKDIR:+$AWKDIR:}$PATH" bash "$HOOK")"
  case "$RAW" in *'"permissionDecision":"deny"'*) GOT=deny ;; "") GOT=allow ;; *) GOT="other" ;; esac
  WHY="$RAW"
}
want() { ask "$3" "$4" "$5"; eq "$1" "$2" "$GOT"; }   # <label> <deny|allow> <session> <cwd> <command>
AWKDIR=""

# 1. a commit on main that nobody reviewed: refused, and the answer names it and the command that records a pass
sandbox; commit "$S" src/b.txt "feat: the unread one"; U="$SHA"
want "T1 unread commit: refused" deny Orca "$S" 'git push origin main'
has "T1 names the commit" "${U:0:7} feat: the unread one" "$WHY"; has "T1 names the command" "seat-merge.sh --read-pass <branch> <sha>" "$WHY"
has "T1 says where" "1 commit(s) on origin/main" "$WHY"; has "T1 says a person can" "A human can still push from their own terminal." "$WHY"
if command -v python3 >/dev/null 2>&1; then
  printf '%s' "$RAW" | python3 -I -c 'import json,sys; d=json.load(sys.stdin); assert d["hookSpecificOutput"]["permissionDecision"]=="deny"' 2>/dev/null && ok || bad "T1 the answer is not valid JSON: $RAW"
fi
# 2. the pusher's own record does not count; another session's does
record V1 "$U";   want "T2 the reviewer cannot push on its own record" deny V1 "$S" 'git push origin main'
want "T2 another session's record: allowed" allow Orca "$S" 'git push origin main'
record Orca "$U"; want "T2 two records: each session has the other's" allow V1 "$S" 'git push origin main'
# 3. a hand-made --no-ff merge: the record sits on the branch tip (the merge's second parent)
sandbox; commit "$W" src/c.txt "feat: c1"; commit "$W" src/c.txt "feat: c2"; TIP="$SHA"
G -C "$S" merge --no-ff -m "merge feat" feat
want "T3 merge of an unread branch: refused" deny Orca "$S" 'git push origin main'; has "T3 counts both commits" "2 commit(s)" "$WHY"; has "T3 names c2" "feat: c2" "$WHY"
record V1 "$TIP"; want "T3 merge of a READ branch: allowed" allow Orca "$S" 'git push origin main'
# 4. a fast-forward: the record on the tip covers the commits under it; a commit added after the review needs its own
sandbox; commit "$W" src/c.txt "feat: c1"; commit "$W" src/c.txt "feat: c2"; record V1 "$SHA"; G -C "$S" merge --ff-only feat
want "T4 fast-forward to a READ tip: allowed" allow Orca "$S" 'git push origin main'
commit "$S" src/d.txt "fix: after the review"; LATE="$SHA"
want "T4 a commit after the review: refused" deny Orca "$S" 'git push origin main'
has "T4 names only the late commit" "1 commit(s)" "$WHY"; has "T4 names it" "${LATE:0:7} fix: after the review" "$WHY"; hasnt "T4 not the reviewed ones" "feat: c2" "$WHY"
# 5. a record on a commit outside the pushed range covers nothing
sandbox; commit "$W" src/c.txt "feat: elsewhere"; record V1 "$SHA"; commit "$S" src/b.txt "feat: unread"
want "T5 a record on another branch does not cover main: refused" deny Orca "$S" 'git push origin main'
# 6. the seat's own paperwork needs no record; a commit that also touches code does
sandbox; commit "$S" docs/orchestration/AGENT_BOARD.md "board: a row"
want "T6 board-only commit: allowed" allow Orca "$S" 'git push origin main'
echo x >> "$S/src/a.txt"; echo y >> "$S/docs/orchestration/AGENT_BOARD.md"; G -C "$S" add src docs; G -C "$S" commit -q -m "board and code"
want "T6 board and code in one commit: refused" deny Orca "$S" 'git push origin main'; has "T6 lists the default paths" "docs/orchestration/ docs/timeline/build-log.md docs/AI_CONTEXT.md" "$WHY"
# 7. allowed_paths from the seat_merge: block replaces the default
CONF='git_guard: on\nseat_merge:\n  require_read: yes\n  allowed_paths: notes/ CHANGES.md\n'; sandbox
commit "$S" notes/n.txt "notes: one"; commit "$S" CHANGES.md "changes: one"
want "T7 configured paths: allowed" allow Orca "$S" 'git push origin main'
commit "$S" docs/orchestration/AGENT_BOARD.md "board: a row"
want "T7 the default path is no longer allowed: refused" deny Orca "$S" 'git push origin main'
CONF='git_guard: on\nseat_merge:\n  require_read: yes\n'
# 7b. read_paths: only a commit that changes a listed path needs a record; allowed_paths is not consulted then
CONF='git_guard: on\nseat_merge:\n  require_read: yes\n  read_paths: src/core/ docs/pages/\n'; sandbox
commit "$S" src/b.txt "feat: a small change"; commit "$S" docs/orchestration/AGENT_BOARD.md "board: a row"
want "T7b nothing under a listed path: allowed" allow Orca "$S" 'git push origin main'
commit "$S" src/core/rules.txt "feat: a rule"; CORE="$SHA"
want "T7b a listed path, unread: refused" deny Orca "$S" 'git push origin main'
has "T7b names only that commit" "1 commit(s)" "$WHY"; has "T7b names it" "${CORE:0:7} feat: a rule" "$WHY"
has "T7b says which paths" "Only commits that change these paths need a record: src/core/ docs/pages/." "$WHY"; hasnt "T7b not the other sentence" "need no record" "$WHY"
record V1 "$CORE"; want "T7b a listed path, READ: allowed" allow Orca "$S" 'git push origin main'
echo x >> "$S/src/a.txt"; mkdir -p "$S/docs/pages"; echo y >> "$S/docs/pages/p.md"; G -C "$S" add src docs; G -C "$S" commit -q -m "page and code"
want "T7b a listed and an unlisted path in one commit: refused" deny Orca "$S" 'git push origin main'
CONF='git_guard: on\nseat_merge:\n  require_read: yes\n'
# 8. every way of sending the unread commit to main is refused
sandbox; commit "$S" src/b.txt "feat: unread"; U="$SHA"
while IFS= read -r c; do [ -n "$c" ] || continue; want "T8 refused: $c" deny Orca "$S" "$c"; done <<EOF2
git push
git push origin
git push -u origin main
git push --set-upstream origin main
git push origin HEAD
git push origin HEAD:main
git push origin main:main
git push origin refs/heads/main:refs/heads/main
git push origin $U:main
git push origin ${U:0:9}:refs/heads/main
git push --all origin
git push origin feat main
git push origin feat && git push origin main
FOO=1 git push origin main
bash -c "git push origin main"
git push -o ci.skip origin main
git push $T/origin.git main
git push --tags origin main
EOF2
want "T8 refused from another worktree: cd first" deny Orca "$W" "cd $S && git push"
want "T8 refused from another worktree: git -C" deny Orca "$W" "git -C $S push origin HEAD:main"
want "T8 refused from another worktree: a named branch" deny Orca "$W" 'git push origin main'
want "T8 refused from another worktree: cd by a relative path" deny Orca "$W" 'cd ../seat && git push'
want "T8 refused from another worktree: cd, then git -C" deny Orca "$W" 'cd .. && git -C seat push origin HEAD:main'
# 9. pushes that do not touch main are not judged
while IFS= read -r c; do [ -n "$c" ] || continue; want "T9 allowed: $c" allow Orca "$S" "$c"; done <<EOF2
git push origin feat
git push origin feat:feat
git push origin main:review/main
git push origin HEAD:refs/heads/wip
git push --tags
git push --tags origin
git push --delete origin main
git push origin :main
echo "git push origin main"
git commit -m "then git push origin main"
git log --oneline origin/main..main
EOF2
want "T9 allowed: a bare push from a feature worktree" allow Orca "$W" 'git push'
want "T9 allowed: HEAD from a feature worktree" allow Orca "$W" 'git push origin HEAD'
# 10. off unless the project asks: no require_read, `require_read: no`, no seat_merge: block, git_guard off
for conf in 'git_guard: on\n' 'git_guard: on\nseat_merge:\n  require_read: no\n' 'git_guard: on\nseat_merge:\n  format_cmd: true\n' 'git_guard: off\nseat_merge:\n  require_read: yes\n'; do
  CONF="$conf"; sandbox; commit "$S" src/b.txt "feat: unread"
  want "T10 not asked ($(printf "$conf" | tr '\n' ' ')): allowed" allow Orca "$S" 'git push origin main'
done
CONF='git_guard: on\nseat_merge:\n  require_read: yes\n'
# 11. a person at a terminal is never judged; nothing to push is allowed; a repo with no remote branch is allowed
sandbox; commit "$S" src/b.txt "feat: unread"
want "T11 a person: allowed" allow human "$S" 'git push origin main'
sandbox; want "T11 nothing new: allowed" allow Orca "$S" 'git push origin main'
G -C "$S" update-ref -d refs/remotes/origin/main; commit "$S" src/b.txt "feat: unread"
want "T11 no remote-tracking branch: allowed (nothing to compare with)" allow Orca "$S" 'git push origin main'
# 12. another repository is not this project's business
sandbox; commit "$S" src/b.txt "feat: unread"; git init -q -b main "$T/elsewhere"; commit "$T/elsewhere" x.txt "x"
want "T12 a push in another repo: allowed" allow Orca "$S" "cd $T/elsewhere && git push origin main:other"
# 13. the tokenizer's push lines never leak: check-only mode still prints the rule id or nothing
out="$(printf '{"tool_input":{"command":"git push origin main"}}' | GIT_GUARD_CHECK_ONLY=1 bash "$HOOK")"; eq "T13 check-only, a push: nothing printed" "" "$out"
out="$(printf '{"tool_input":{"command":"git stash; git push origin main"}}' | GIT_GUARD_CHECK_ONLY=1 bash "$HOOK")"; eq "T13 check-only, a blocked command beside a push: the rule alone" "stash" "$out"
ask Orca "$S" 'git stash && git push origin main'; has "T13 an earlier rule wins" "git stash is blocked" "$WHY"
# 14. the same answers under every awk on this machine (the push lines are built in awk)
for a in gawk mawk nawk busybox; do
  if [ "$a" = busybox ]; then command -v busybox >/dev/null 2>&1 && busybox awk 'BEGIN{exit 0}' 2>/dev/null || continue
  else command -v "$a" >/dev/null 2>&1 || continue; fi
  AWKDIR="$T/awk-$a"; mkdir -p "$AWKDIR"
  if [ "$a" = busybox ]; then printf '#!/bin/sh\nexec busybox awk "$@"\n' > "$AWKDIR/awk"; else printf '#!/bin/sh\nexec %s "$@"\n' "$(command -v "$a")" > "$AWKDIR/awk"; fi
  chmod +x "$AWKDIR/awk"
  want "T14 [$a] unread: refused" deny Orca "$W" "cd $S && git push origin HEAD:main"
  want "T14 [$a] a feature push: allowed" allow Orca "$S" 'git push origin feat'
done
AWKDIR=""
# 15. both halves name a session the same way: the function is the same text in seat-merge.sh and read-push.sh
body() { awk -v f="$2" '$0 ~ "^" f "\\(\\) \\{" { on=1; next } on && /^}/ { exit } on' "$1"; }
a="$(body "$SM" seat_merge_session)"; b="$(body "$LIB" session)"
[ -n "$a" ] && [ "$a" = "$b" ] && ok || bad "T15 seat_merge_session (seat-merge.sh) and session (read-push.sh) differ: a session would be named two ways"
# 16. the docs say where the record is checked
has "T16 seat-merge.sh names the push check" "hooks/lib/read-push.sh" "$(sed -n 1,90p "$SM")"
has "T16 the template names the push check" "git push" "$(grep 'require_read' "$ROOT/templates/ORCHESTRATION.md")"
has "T16 the template names read_paths" "only a commit that changes one of them needs a READ record" "$(grep 'read_paths' "$ROOT/templates/ORCHESTRATION.md")"

echo "read-push: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
