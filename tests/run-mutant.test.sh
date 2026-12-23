#!/usr/bin/env bash
# Tests for skills/falsify/run-mutant.sh: each verdict (killed, survivor, refused, no result, not as predicted) on a toy project
# with a toy runner, the tree clean after every one, and an interrupted run put back.
# Run: bash tests/run-mutant.test.sh   (needs bash, git, python3; no network)
set -u
unset TMUX TMUX_PANE   # never reach the caller's real tmux (tests/no-real-tmux.test.sh)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; RM="$ROOT/skills/falsify/run-mutant.sh"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.com GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.com
export MUTANT_MEM_CAP=off
unset FAIL_RE VOID_RE
pass=0; fail=0
ok()  { pass=$((pass+1)); }
bad() { fail=$((fail+1)); echo "FAIL $*"; }
R="$T/repo"; E="$T/ev"; mkdir -p "$R"; git -C "$R" init -q -b main
printf 'LIMIT = 5\ndef small(n):\n    return n < LIMIT\ndef twin(n):\n    return n < 9\n' > "$R/app.py"
cat > "$R/gate.py" <<'PY'
import app, sys
bad = 0
for name, got, want in (("small_low", app.small(1), True), ("small_high", app.small(7), False), ("twin_low", app.twin(1), True)):
    if got != want:
        bad += 1; print("FAIL " + name)
print("%d passed, %d FAILED" % (3 - bad, bad))
sys.exit(1 if bad else 0)
PY
git -C "$R" add app.py gate.py && git -C "$R" commit -q -m green
printf '__pycache__/\n' >> "$R/.git/info/exclude"
SUM="$(cksum < "$R/app.py")"
# <label> <want exit> <want text> <run-mutant args...>
run() {
  local label=$1 want=$2 text=$3; shift 3
  OUT="$(bash "$RM" "$@" 2>&1)"; RC=$?
  [ "$RC" = "$want" ] && ok || bad "$label: exit $RC, want $want: $OUT"
  case "$OUT" in *"$text"*) ok ;; *) bad "$label: '$text' not in: $OUT" ;; esac
  [ "$(cksum < "$R/app.py")" = "$SUM" ] && [ -z "$(git -C "$R" status --porcelain)" ] && ok || bad "$label: the tree is not clean after it"
}
G="python3 gate.py"
run "killed as predicted" 0 "KILLED as predicted (1 of 1)" --expect "small_high" "$R" m1 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- $G
case "$OUT" in *"-LIMIT = 5"*"+LIMIT = 8"*) ok ;; *) bad "the diff is not printed: $OUT" ;; esac
run "every predicted red" 0 "KILLED as predicted (2 of 2)" --expect small_low --expect twin_low "$R" m2 app.py $'def small(n):\n    return n < LIMIT\ndef twin(n):\n    return n < 9' $'def small(n):\n    return n < 0\ndef twin(n):\n    return n < 0' "$E" -- $G
run "a red nobody predicted is shown" 0 "? FAIL twin_low" --expect small_low "$R" m3 app.py $'def small(n):\n    return n < LIMIT\ndef twin(n):\n    return n < 9' $'def small(n):\n    return n < 0\ndef twin(n):\n    return n < 0' "$E" -- $G
run "no prediction given" 0 "no --expect was given" "$R" m4 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- $G
run "red, but not the predicted one" 5 "PREDICTED, NOT RED: small_low" --expect small_low "$R" m5 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- $G
run "survivor" 1 "SURVIVOR" --expect small_high "$R" m6 app.py "LIMIT = 5" "LIMIT = 6" "$E" -- $G
# a green summary that counts zero failures is not a failure line; a real one in the same shape is
run "a zero count is not a red" 1 "0 failure lines" "$R" m7 app.py "LIMIT = 5" "LIMIT = 6" "$E" -- $G
# --- no result: the run proves nothing
run "a mutant that does not parse" 4 "did not build, load or run" --expect small_low "$R" n1 app.py "return n < LIMIT" "return n <" "$E" -- bash -c 'python3 gate.py || { echo "FAIL small_low"; exit 1; }'
run "a compiler error on a failure line" 4 "error CS0103" --expect small_low "$R" n2 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- bash -c 'echo "app.cs(3,1): error CS0103: The name x does not exist FAIL small_low"; exit 1'
run "a chain that lost its red" 4 "the gate exited 0" --expect small_high "$R" n3 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- bash -c 'python3 gate.py; echo second suite ok'
run "a red with no failure line" 4 "red with no failure line" "$R" n4 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- bash -c 'exit 1'
run "a missing gate" 4 "NO RESULT" "$R" n5 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- ./no-such-gate
run "a wrapper that refused" 4 "refused the run (exit 65)" "$R" n6 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- bash -c 'echo FAIL x; exit 65'
VOID_RE='^NEVER$' run "VOID_RE replaces the built-in signs" 0 "KILLED" --expect small_high "$R" n7 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- bash -c 'echo "note: SyntaxError is what this suite tests"; python3 gate.py'
# --- refused: nothing ran
run "an anchor that matches twice" 2 "matched 2 times" "$R" r1 app.py "return n < " "return n > " "$E" -- $G
run "an anchor that is not there" 2 "matched 0 times" "$R" r2 app.py "LIMIT = 77" "LIMIT = 8" "$E" -- $G
run "no change at all" 2 "are the same" "$R" r3 app.py "LIMIT = 5" "LIMIT = 5" "$E" -- $G
run "evidence inside the tree" 2 "inside the tree" "$R" r4 app.py "LIMIT = 5" "LIMIT = 8" "$R/.git/ev" -- $G
OUT="$(MUTANT_MEM_CAP=8X bash "$RM" "$R" r5 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- $G 2>&1)"; [ $? = 2 ] && ok || bad "a bad cap is not refused: $OUT"
touch "$R/stray"; OUT="$(bash "$RM" "$R" r6 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- $G 2>&1)"; [ $? = 2 ] && ok || bad "a dirty tree is not refused: $OUT"; rm -f "$R/stray"
OUT="$(bash "$RM" "$R" r7 app.py "LIMIT = 5" "LIMIT = 8" "$E" $G 2>&1)"; [ $? = 2 ] && ok || bad "a missing -- is not refused: $OUT"
# --- a gate that writes its own log, and one that must not inherit FAIL_RE
run "{log} is read" 0 "KILLED as predicted" --expect small_high "$R" l1 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- bash -c 'python3 gate.py > "$1"' x "{log}"
export FAIL_RE='FAIL'
run "the gate does not inherit FAIL_RE" 0 "FAIL inner=unset" "$R" l2 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- bash -c 'echo "FAIL inner=${FAIL_RE-unset}"; exit 1'
unset FAIL_RE
# --- stopped in the middle: the bytes come back, and the gate's own child is gone before that
bash "$RM" "$R" s1 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- bash -c 'echo $$ > "$1/gate.pid"; (sleep 60; echo late > app.py) & echo $! > "$1/kid.pid"; wait' x "$T" >/dev/null 2>&1 & P=$!
for _ in $(seq 100); do [ -s "$T/kid.pid" ] && break; sleep 0.1; done
grep -q 'LIMIT = 8' "$R/app.py" && ok || bad "control: the mutant was not in place before the stop"
kill -TERM "$P"; wait "$P"; RC=$?
[ "$RC" = 143 ] && ok || bad "a stopped run exits $RC, want 143"
[ "$(cksum < "$R/app.py")" = "$SUM" ] && ok || bad "a stopped run left the mutant in place"
sleep 0.3; kill -0 "$(cat "$T/kid.pid")" 2>/dev/null && { bad "a stopped run left the gate's child running"; kill "$(cat "$T/kid.pid")"; } || ok
# --- the memory cap, where this machine can set one
if command -v systemd-run >/dev/null 2>&1 && systemd-run --user --scope --quiet -- true >/dev/null 2>&1; then
  export MUTANT_MEM_CAP=64M
  run "the cap stops a mutant that eats memory" 4 "memory cap 64M" "$R" c1 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- python3 -c 'x = bytearray(300 * 1024 * 1024); print("FAIL x")'
  run "a normal gate under the cap" 0 "KILLED as predicted" --expect small_high "$R" c2 app.py "LIMIT = 5" "LIMIT = 8" "$E" -- $G
else echo "SKIP memory cap: no systemd user session here"; fi
grep -qF 'run-mutant.sh' "$ROOT/skills/falsify/SKILL.md" && ok || bad "the falsify skill does not name run-mutant.sh"
echo "run-mutant: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
