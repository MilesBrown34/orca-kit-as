#!/usr/bin/env bash
# Tests for the optional own sweep that scripts/disk-sweep.sh runs last (<kit home>/hooks/disk-sweep-extra).
# Run: bash tests/disk-sweep-extra.test.sh
# Safety: every repo is a throwaway under mktemp; HOME, the kit state folder, the temp folder and the report folder are temp;
# `df` is a FAKE script and docker is a missing program. The extra sweep is a FAKE script that only writes into the sandbox.
set -u
unset TMUX TMUX_PANE KIT_SWEEP_SCRATCH KIT_SWEEP_AUTO KIT_SWEEP_LAUNCH KIT_SWEEP_CRON_SWEEP KIT_SWEEP_EXTRA KIT_SWEEP_EXTRA_TIMEOUT KIT_SWEEP_FLOOR_GB
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DS="$ROOT/scripts/disk-sweep.sh"; DW="$ROOT/scripts/disk-sweep-cron.sh"
pass=0; fail=0
ok()  { pass=$((pass+1)); }
bad() { fail=$((fail+1)); echo "FAIL $1"; }
eq()  { if [ "$3" = "$2" ]; then ok; else bad "$1: want [$2] got [$3]"; fi; }
has() { case "$3" in *"$2"*) ok ;; *) bad "$1: want '$2' in: $3" ;; esac; }
hasnt() { case "$3" in *"$2"*) bad "$1: did not want '$2' in: $3" ;; *) ok ;; esac; }
SB="$(cd "$(mktemp -d)" && pwd -P)"; trap 'rm -rf "$SB"' EXIT
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t
G() { git "$@" >/dev/null 2>&1; }
FDF="$SB/fakedf"
printf '#!/usr/bin/env bash\necho "Filesystem 1024-blocks Used Available Capacity Mounted"\necho "fake 999999999 1 %s 40%% /"\n' "$((100 * 1024 * 1024))" > "$FDF"; chmod +x "$FDF"
git init -q --bare -b main "$SB/origin.git"
git clone -q "$SB/origin.git" "$SB/work" 2>/dev/null; G -C "$SB/work" checkout -q -b main
echo hi > "$SB/work/README.md"; G -C "$SB/work" add README.md; G -C "$SB/work" commit -q -m seed; G -C "$SB/work" push -q origin main
mkdir -p "$SB/home/.orcastration-kit/hooks" "$SB/tmp" "$SB/reports"
WORK="$(cd "$SB/work" && pwd -P)"; EX="$SB/home/.orcastration-kit/hooks/disk-sweep-extra"; CALLS="$SB/calls"
# ds [env...] -- [args...]: the sweep from the main checkout with the sandbox's HOME, temp folder and report folder
ds() {
  local envs=()
  while [ $# -gt 0 ] && [ "$1" != -- ]; do envs+=("$1"); shift; done
  [ "${1:-}" = -- ] && shift
  (cd "$SB/work" && env HOME="$SB/home" KIT_SWEEP_TMP="$SB/tmp" KIT_SWEEP_DOCKER="$SB/no-such-docker" KIT_SWEEP_DF="$FDF" \
    KIT_SWEEP_REPORT_DIR="$SB/reports" ${envs[@]+"${envs[@]}"} bash "$DS" --repo "$SB/work" "$@" 2>&1; echo "rc=$?")
}
extra() {  # <body lines>: (re)writes the fake extra sweep; it always records its arguments first
  { printf '#!/usr/bin/env bash\necho "$*" >> "%s"\n' "$CALLS"; printf '%s\n' "$@"; } > "$EX"; chmod +x "$EX"; : > "$CALLS"
}

# 1. no extra sweep: one "skipped" line, like every absent piece
out="$(ds)"; has "T1 no file: skipped" "skipped: no extra sweep (an executable $EX adds one)" "$out"; has "T1 rc 0" "rc=0" "$out"
extra 'echo hello'; chmod -x "$EX"
out="$(ds)"; has "T1 a file that is not executable: skipped" "skipped: no extra sweep" "$out"; eq "T1 it was not run" "" "$(cat "$CALLS")"
# 2. a dry run passes --dry-run and the main checkout; its lines join the output and the report; freed lines count
extra 'echo "would clean two old rows"' 'echo "freed 2048 old renders"' 'echo "freed lots of space"'
out="$(ds)"
eq "T2 called once with --dry-run and the main checkout" "--dry-run $WORK" "$(cat "$CALLS")"
has "T2 a plain line is shown" "disk-sweep: extra: would clean two old rows" "$out"
has "T2 a freed line is counted, in dry-run words" "disk-sweep: would remove old renders (2 MB)" "$out"
has "T2 the total names the class" "extra 2 MB" "$out"
has "T2 a freed line without a number is a plain line" "disk-sweep: extra: freed lots of space" "$out"
rep="$(ls "$SB/reports"/*-dry-run.txt 2>/dev/null | tail -n1)"
has "T2 the report carries the lines" "extra: would clean two old rows" "$(cat "$rep" 2>/dev/null)"
hasnt "T2 the exit marker stays inside" "extra-exit" "$out"
# 3. --apply passes --apply
extra 'echo "freed 1024 one row"'
out="$(ds -- --apply)"; eq "T3 called with --apply" "--apply $WORK" "$(cat "$CALLS")"; has "T3 applied words" "disk-sweep: removed one row (1 MB)" "$out"
out="$(ds -- --apply --dry-run)"; eq "T3 --dry-run wins over --apply" "--dry-run $WORK" "$(tail -n1 "$CALLS")"
# 4. its failure is reported and never fails the sweep; a hung one is cut off
extra 'echo "half done"' 'exit 3'
out="$(ds)"; has "T4 the exit code is named" "the extra sweep exited 3" "$out"; has "T4 its lines are kept" "extra: half done" "$out"; has "T4 the sweep still succeeds" "rc=0" "$out"
has "T4 the report is still written" "disk-sweep: report " "$out"
extra 'sleep 30'
t0=$SECONDS; out="$(ds KIT_SWEEP_EXTRA_TIMEOUT=1)"; [ $((SECONDS - t0)) -le 15 ] && ok || bad "T4 a hung extra sweep held the sweep for $((SECONDS - t0)) s"
has "T4 a hung one is named" "the extra sweep exited " "$out"; has "T4 the sweep still succeeds after a hang" "rc=0" "$out"
# 5. KIT_SWEEP_EXTRA names another file
printf '#!/usr/bin/env bash\necho "from the other one"\n' > "$SB/other"; chmod +x "$SB/other"; extra 'echo "default"'
out="$(ds KIT_SWEEP_EXTRA="$SB/other")"; has "T5 the named file runs" "extra: from the other one" "$out"; hasnt "T5 the default does not" "extra: default" "$out"
# 6. the scheduled run: the off switch stops it; the first run is a dry run, the next one applies
extra 'echo "ran"'
cron() { (cd "$SB/work" && env HOME="$SB/home" KIT_SWEEP_TMP="$SB/tmp" KIT_SWEEP_DOCKER="$SB/no-such-docker" KIT_SWEEP_DF="$FDF" bash "$DW" --repo "$SB/work" >/dev/null 2>&1); }
: > "$SB/home/.orcastration-kit/disk-sweep.off"; cron; eq "T6 switched off: not run" "" "$(cat "$CALLS")"
rm -f "$SB/home/.orcastration-kit/disk-sweep.off"; cron; eq "T6 first scheduled run: dry" "--dry-run $WORK" "$(cat "$CALLS")"
cron; eq "T6 second scheduled run: applies" "--apply $WORK" "$(tail -n1 "$CALLS")"
# 7. the docs say how
has "T7 the script header names the file" "hooks/disk-sweep-extra" "$(sed -n 1,60p "$DS")"
has "T7 the README names the file" "hooks/disk-sweep-extra" "$(cat "$ROOT/README.md")"

echo "disk-sweep-extra: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
