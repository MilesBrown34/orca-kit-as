#!/usr/bin/env bash
# run-mutant.sh (orcastration-kit): one mutant, end to end, scored by the names of the tests that failed.
# It refuses a dirty tree, applies one exact replacement that must match ONCE, prints the diff, runs the gate, scores the
# printed failure lines against your prediction, puts the saved bytes back and checks that the tree is clean again.
#
# Usage: run-mutant.sh [--expect <text>]... <tree> <name> <file> <old> <new> <evidence dir> -- <gate command...>
#   --expect  a test name (or any literal text) that must stand on a failure line; once per predicted red. Write the
#             prediction BEFORE the run. Without it the script can only say that something went red.
#   <file>    relative to <tree>. <old> / <new> are literal text ($'...' for tabs and newlines).
#   <evidence dir>  outside <tree>. The gate's whole output goes to <evidence dir>/mutant-<name>.out; a gate argument
#             "{log}" becomes <evidence dir>/mutant-<name>.log, for a gate that writes its own log. Both are read.
# Env: FAIL_RE  what a failure line looks like in YOUR runner's output (grep -E; default "FAIL|ERROR|not ok ").
#      VOID_RE  signs that the run proves nothing (grep -E). It REPLACES the built-in list below (compile, parse and import
#               errors, a refused gate, zero tests), for a suite whose normal output holds one of those words.
#      MUTANT_MEM_CAP  memory limit for the gate's whole process tree, <n>K|M|G or off (default 8G). It needs a systemd user
#               session; elsewhere the script says that no cap is set.
# Exit: 0 KILLED: red, and every --expect stands on a failure line
#       1 SURVIVOR: the gate passed with the mutant applied
#       2 refused, nothing ran (dirty tree, anchor matched 0 or 2+ times, bad arguments)
#       3 the file could not be put back: fix the tree before anything else
#       4 NO RESULT: a build, parse or import error, a refused or missing gate, the memory cap, a red with no failure line, or
#         a gate that printed failure lines and still exited 0 (a chain that lost a red). Fix the setup and run it again
#       5 NOT AS PREDICTED: red, but an --expect is on no failure line: a wrong-reason red, or a weak check
# Never score by exit code alone: read the failure lines it prints, the unpredicted ones too. Bash 3.2+, git, python3.
set -u
usage() { echo "usage: run-mutant.sh [--expect <text>]... <tree> <name> <file> <old> <new> <evidence dir> -- <gate...>" >&2; exit 2; }
say() { echo "run-mutant: $*"; }
refuse() { echo "run-mutant: REFUSED, $*" >&2; exit 2; }

nexp=0
while [ "${1:-}" = "--expect" ]; do
  [ -n "${2:-}" ] || usage
  expect[nexp]=$2; nexp=$((nexp + 1)); shift 2
done
[ $# -ge 8 ] && [ "$7" = "--" ] || usage
tree=$1; name=$2; file=$3; old=$4; new=$5; ev=$6; shift 7
case "$name" in *[!A-Za-z0-9._-]*) refuse "the mutant name '$name' may hold only letters, digits, . _ and -" ;; esac
cd "$tree" 2>/dev/null || refuse "no tree at $tree"
top="$(git rev-parse --show-toplevel 2>/dev/null)" || refuse "$tree is not a git tree"
[ -f "$file" ] || refuse "no file $file in $tree"
[ -n "$old" ] || refuse "the old text is empty"
[ -z "$(git status --porcelain)" ] || refuse "the tree has changed or untracked files: commit GREEN first"
mkdir -p "$ev" 2>/dev/null && ev="$(cd "$ev" && pwd -P)" || refuse "cannot make the evidence folder $ev"
case "$ev/" in "$(cd "$top" && pwd -P)"/*) refuse "the evidence folder is inside the tree it judges" ;; esac
cap="${MUTANT_MEM_CAP:-8G}"
case "$cap" in off) ;; *[!0-9KMG]*|[KMG]*|*[0-9]|*[KMG]?*) refuse "MUTANT_MEM_CAP='$cap' is not <n>K, <n>M, <n>G or off" ;; esac

orig="$ev/mutant-$name.orig"; out="$ev/mutant-$name.out"; log="$ev/mutant-$name.log"
rm -f "$out" "$log"
cp -p "$file" "$orig" || refuse "could not save $file"

# a cached .pyc is trusted when its recorded second and size match, so a same-length mutant could run stale code
drop_cache() { case "$file" in *.py) rm -f "$(dirname "$file")/__pycache__/$(basename "$file" .py)".*.pyc ;; esac; return 0; }
applied=0
put_back() {
  [ "$applied" = 1 ] || return 0
  cat "$orig" > "$file" && cmp -s "$orig" "$file"; local ok=$?
  drop_cache
  if [ $ok -ne 0 ] || ! git diff HEAD --quiet; then
    echo "run-mutant: RESTORE FAILED: the tree is not clean; the saved file is $orig" >&2; exit 3
  fi
  applied=0
}
gpid=""; unit=""
stop_gate() {  # the whole process group (or scope), and wait: a child still writing would race the restore
  [ -n "$gpid" ] || return 0
  [ -n "$unit" ] && systemctl --user stop "$unit" >/dev/null 2>&1
  kill -TERM -- "-$gpid" 2>/dev/null; wait "$gpid" 2>/dev/null; gpid=""
}
trap 'stop_gate; put_back; exit 130' INT
trap 'stop_gate; put_back; exit 143' TERM HUP

applied=1
python3 -I - "$file" "$old" "$new" <<'PY' || { put_back; refuse "nothing applied: anchor on a unique block of text"; }
import sys
p, old, new = sys.argv[1:4]
b = open(p, "rb").read()
o, n = (x.encode("utf-8", "surrogateescape") for x in (old, new))
if o == n:
    sys.exit("run-mutant: the old and the new text are the same")
if b.count(o) != 1:
    sys.exit("run-mutant: the old text matched %d times in %s" % (b.count(o), p))
open(p, "wb").write(b.replace(o, n))
PY
say "mutant $name on $file"
git diff --numstat -- "$file"
git diff -- "$file" | grep '^[-+]' | grep -v '^[-+][-+]'
drop_cache

n=0
for a in "$@"; do gate[n]="${a//"{log}"/$log}"; n=$((n + 1)); done
memhit=0
set -m   # the gate gets a process group of its own, so a stop reaches its children too
if [ "$cap" != off ] && command -v systemd-run >/dev/null 2>&1 && systemd-run --user --scope --quiet -- true >/dev/null 2>&1; then
  unit="run-mutant-$$-$RANDOM.scope"
  say "memory cap $cap over the gate's whole process tree"
  systemd-run --user --scope --quiet --unit="$unit" -p MemoryMax="$cap" -p MemorySwapMax=0 -- \
    bash -c 'unset FAIL_RE VOID_RE; exec "$@"' gate "${gate[@]}" >"$out" 2>&1 </dev/null &
else
  [ "$cap" = off ] || say "no memory cap here (no systemd user session)"
  # the gate never inherits FAIL_RE: a gate that runs this script itself would score its own mutants by the outer pattern
  ( unset FAIL_RE VOID_RE; exec "${gate[@]}" ) >"$out" 2>&1 </dev/null &
fi
gpid=$!; set +m
wait "$gpid"; rc=$?; gpid=""
if [ -n "$unit" ]; then
  [ "$(systemctl --user show "$unit" -p Result --value 2>/dev/null)" = oom-kill ] && memhit=1
  systemctl --user reset-failed "$unit" >/dev/null 2>&1
fi
say "gate exit $rc, output $out"
put_back
say "put back, tree clean"

re="${FAIL_RE:-FAIL|ERROR|not ok }"
void='command not found|: Permission denied|gate-throttle: REFUSED|KILLED WHILE QUEUED|^VOID:'
void="$void|SyntaxError|IndentationError|ModuleNotFoundError|ImportError|unittest\.loader\._FailedTest|ERROR collecting"
void="$void|^Ran 0 tests|NO TESTS RAN|error CS[0-9]+|error TS[0-9]+|error\[E[0-9]+\]|error: could not compile"
void="$void|COMPILATION ERROR|[Cc]ompilation failed|Build FAILED|BUILD FAILED|syntax error"
[ -n "${VOID_RE:-}" ] && void="$VOID_RE"
all="$ev/mutant-$name.all"; cat "$out" "$log" 2>/dev/null >"$all"
# a summary that counts zero ("12 passed, 0 FAILED") is no failure line; one that also counts a real one is
fails="$(grep -E "$re" "$all" | awk '{ l = tolower($0) } l ~ /(^|[^0-9])0 (fail|error)/ && l !~ /[1-9][0-9]* (fail|error)/ { next } { print }')"
[ -n "$fails" ] && nfail="$(printf '%s\n' "$fails" | wc -l | tr -d ' ')" || nfail=0
say "$nfail failure lines (FAIL_RE: $re)"
[ "$nfail" -gt 0 ] && printf '%s\n' "$fails" | sed 's/^/  | /'

none() { say "NO RESULT: $1"; tail -n 5 "$all" | sed 's/^/  > /'; rm -f "$all"; exit 4; }
[ "$memhit" = 1 ] && none "the gate hit the memory cap $cap and was stopped (MUTANT_MEM_CAP raises it)"
if [ "$rc" -eq 0 ]; then
  [ "$nfail" -gt 0 ] && none "failure lines, yet the gate exited 0: a chained run lost its red, or FAIL_RE matches a green line"
  rm -f "$all"; say "SURVIVOR: the gate passed with the mutant applied"; exit 1
fi
case "$rc" in
  126|127) none "the gate command is missing or cannot run (exit $rc)" ;;
  64|65|66) none "a gate wrapper refused the run (exit $rc)" ;;
esac
sign="$(grep -m1 -E "$void" "$all")"
[ -n "$sign" ] && none "the code did not build, load or run: $sign"
[ "$nfail" -gt 0 ] || none "red with no failure line"
missing=0; i=0; rest="$fails"
while [ $i -lt $nexp ]; do
  e="${expect[i]}"; i=$((i + 1))
  if printf '%s\n' "$fails" | grep -qF -- "$e"; then say "as predicted: $e"
  else say "PREDICTED, NOT RED: $e"; missing=$((missing + 1)); fi
  rest="$(printf '%s\n' "$rest" | grep -vF -- "$e")"
done
rm -f "$all"
if [ $nexp -eq 0 ]; then say "KILLED, but no --expect was given: compare the lines above with your written prediction"; exit 0; fi
[ -n "$rest" ] && { say "failure lines no --expect names (part of the prediction, or a broken mutant?):"; printf '%s\n' "$rest" | sed 's/^/  ? /'; }
[ $missing -eq 0 ] || { say "NOT AS PREDICTED: $missing of $nexp predicted reds missing: a wrong reason, or a weak check"; exit 5; }
say "KILLED as predicted ($nexp of $nexp)"; exit 0
