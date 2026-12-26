#!/usr/bin/env bash
# Tests for scripts/enlist.sh and the switch it sets: the second machine takes sessions and jobs ONLY while it is
# enlisted. Off (the default), scripts/where-to-run.sh answers `here` for every kind without asking the second machine
# anything, `--on second` is refused (exit 5), and the `draw` kind (image jobs) stays here too. On, placement is the old
# rule by load; `draw` goes to the machine whose GPU is less busy. Every reading comes from a fake /proc
# (WTR_PROC_ROOT), a stand-in ssh (WTR_SSH) and a stand-in nvidia-smi (WTR_NVIDIA_SMI): no network, no real load.
# Run: bash tests/enlist.test.sh
set -u
unset TMUX TMUX_PANE   # never reach the caller's real tmux (tests/no-real-tmux.test.sh)
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EN="$ROOT/scripts/enlist.sh"
WTR="$ROOT/scripts/where-to-run.sh"
pass=0; fail=0
ok()   { pass=$((pass+1)); }
bad()  { fail=$((fail+1)); echo "FAIL $1"; }
eq()   { if [ "$3" = "$2" ]; then ok; else bad "$1: want [$2] got [$3]"; fi; }
has()  { case "$3" in *"$2"*) ok ;; *) bad "$1: want '$2' in: $3" ;; esac; }
hasnt(){ case "$3" in *"$2"*) bad "$1: did not want '$2' in: $3" ;; *) ok ;; esac; }
command -v python3 >/dev/null 2>&1 || { echo "enlist: SKIP (no python3)"; exit 0; }

SB="$(mktemp -d)"; trap 'rm -rf "$SB"' EXIT
GB=$((1024 * 1024))   # kB
T0=1800000000         # the fake clock (epoch seconds)

# mkproc <load1> <cores> <total kB> <avail kB>: this machine's fake /proc
mkproc() {
  local d="$SB/proc" i
  rm -rf "$d"; mkdir -p "$d"
  printf '%s 0.00 0.00 1/100 999\n' "$1" > "$d/loadavg"
  : > "$d/cpuinfo"; for ((i = 0; i < $2; i++)); do printf 'processor\t: %s\n\n' "$i" >> "$d/cpuinfo"; done
  printf 'MemTotal:       %s kB\nMemFree:        1 kB\nMemAvailable:   %s kB\n' "$3" "$4" > "$d/meminfo"
}
mkdir -p "$SB/bin" "$SB/repo/docs/orchestration"
cat > "$SB/bin/fake-ssh" <<'EOF'
#!/usr/bin/env bash
echo call >> "$FAKE_SSH_DIR/calls"
cat > /dev/null
[ "${FAKE_SSH_FAIL:-0}" = 0 ] || exit 255
if [ -n "${FAKE_SSH_OUT:-}" ]; then printf '%s\n' "$FAKE_SSH_OUT"; exit 0; fi
cat "$FAKE_SSH_DIR/second.json"
EOF
# the stand-in nvidia-smi: one line a GPU, from FAKE_GPU ("35" or "10 80")
cat > "$SB/bin/fake-smi" <<'EOF'
#!/usr/bin/env bash
case "$*" in *"--query-gpu=utilization.gpu"*"--format=csv,noheader,nounits"*) ;; *) exit 9 ;; esac
for g in ${FAKE_GPU:-}; do printf '%s\n' "$g"; done
EOF
chmod +x "$SB/bin/fake-ssh" "$SB/bin/fake-smi"
# second <load1> <cores> <total kB> <avail kB> [gpu %]: what the second machine's probe prints
second() {
  local g=""; [ -n "${5:-}" ] && g=", \"gpu_util\": $5"
  printf '{"ok": true, "load": %s, "cores": %s, "mem_total_kb": %s, "mem_avail_kb": %s, "sessions": 0%s}\n' "$1" "$2" "$3" "$4" "$g" > "$SB/second.json"
}
calls() { if [ -f "$SB/calls" ]; then wc -l < "$SB/calls" | tr -d ' '; else echo 0; fi; }
fresh() { rm -rf "$SB/rt" "$SB/calls"; mkdir -p "$SB/rt"; }
team() { printf 'team:\n  seat:             Orca\n%s' "$1" > "$SB/repo/docs/orchestration/ORCHESTRATION.md"; }
# run <script> <env pairs...> -- <args...>   (sets RC OUT ERR). KIT_RUNTIME_DIR holds the flag both scripts share.
run() {
  local s="$1" envs=(); shift
  while [ "$1" != -- ]; do envs+=("$1"); shift; done; shift
  OUT="$(env -u KIT_SECOND_HOST -u WTR_DIR -u WTR_ENLIST_FILE KIT_RUNTIME_DIR="$SB/rt" WTR_PROC_ROOT="$SB/proc" \
    WTR_SSH="$SB/bin/fake-ssh" FAKE_SSH_DIR="$SB" WTR_DSTATE_GAP=0 WTR_REPO="$SB/repo" WTR_NVIDIA_SMI="$SB/bin/fake-smi" \
    ENLIST_NOW="${NOW:-$T0}" WTR_NOW="${NOW:-$T0}" USER=atlas "${envs[@]}" bash "$s" "$@" 2>"$SB/err")"; RC=$?
  ERR="$(cat "$SB/err")"
}
FLAG="$SB/rt/enlist"
H=KIT_SECOND_HOST=you@192.0.2.20

# ================================================================ enlist.sh
fresh; team ""; mkproc 2.00 8 $((32 * GB)) $((20 * GB)); second 1.00 8 $((32 * GB)) $((20 * GB))
run "$EN" -- status
eq "status, never switched on: exit 1 (off)" 1 "$RC"
has "status, never switched on: OFF" "enlist: OFF" "$OUT"
has "status, off: says how to switch it on" "enlist.sh on" "$OUT"
run "$EN" -- on
eq "on: exit 0" 0 "$RC"
has "on: the status follows" "enlist: ENLISTED" "$OUT"
has "on with no hours: no time limit" "no time limit" "$OUT"
has "on, no second machine set: says enlisting changes nothing yet" "no second machine is set" "$OUT$ERR"
[ -f "$FLAG" ] && ok || bad "on: no flag file at $FLAG"
has "the flag holds the start time" "since=$T0" "$(cat "$FLAG" 2>/dev/null)"
has "the flag holds no end time" "until=none" "$(cat "$FLAG" 2>/dev/null)"
has "the flag holds the user" "user=atlas" "$(cat "$FLAG" 2>/dev/null)"
run "$EN" -- status
eq "status, on: exit 0 (enlisted)" 0 "$RC"; has "status, on: by whom" "atlas" "$OUT"
run "$EN" -- off
eq "off: exit 0" 0 "$RC"; has "off: the status follows" "enlist: OFF" "$OUT"
[ ! -e "$FLAG" ] && ok || bad "off: the flag file is still there"
run "$EN" -- off
eq "off when already off: exit 0" 0 "$RC"

# ---- on HOURS: an end time; after it, it counts as off and the stale flag is cleared
fresh
run "$EN" -- on 2
eq "on 2: exit 0" 0 "$RC"
has "on 2: the end time is recorded" "until=$((T0 + 7200))" "$(cat "$FLAG" 2>/dev/null)"
has "on 2: the time left is shown" "2h00 left" "$OUT"
NOW=$((T0 + 3000)) run "$EN" -- status
eq "50 min in: still enlisted" 0 "$RC"; has "50 min in: 1h10 left" "1h10 left" "$OUT"
NOW=$((T0 + 7140)) run "$EN" -- status
has "1 min before the end: minutes only" "1m left" "$OUT"
NOW=$((T0 + 7200)) run "$EN" -- status
eq "at the end time: off" 1 "$RC"
has "at the end time: says it ran out" "ran out" "$OUT"
[ ! -e "$FLAG" ] && ok || bad "a run-out flag was not cleared"
run "$EN" -- on 0.5
eq "on 0.5 (half an hour): exit 0" 0 "$RC"; has "on 0.5: 30 minutes" "until=$((T0 + 1800))" "$(cat "$FLAG" 2>/dev/null)"
run "$EN" -- on 3
has "on again: the end time is replaced" "until=$((T0 + 10800))" "$(cat "$FLAG" 2>/dev/null)"
eq "on again: one since line" 1 "$(grep -c '^since=' "$FLAG")"

# ---- flag: the flag itself for the second machine's own chip (KIT_ENLIST_VIA), nothing while off
fresh; run "$EN" -- flag
eq "flag while off: exit 1" 1 "$RC"; eq "flag while off: prints nothing" "" "$OUT"
run "$EN" -- on 2; run "$EN" -- flag
eq "flag while enlisted: exit 0" 0 "$RC"
eq "flag while enlisted: the flag file's own lines" "$(cat "$FLAG")" "$OUT"
has "flag while enlisted: the end time" "until=$((T0 + 7200))" "$OUT"
run "$EN" ENLIST_NOW=$((T0 + 7200)) -- flag
eq "flag past the end time: exit 1" 1 "$RC"; eq "flag past the end time: prints nothing" "" "$OUT"
[ ! -f "$FLAG" ] && ok || bad "flag past the end time: the flag file is removed"
fresh; printf 'junk\n' > "$FLAG"; run "$EN" -- flag
eq "flag with a garbled file: exit 1" 1 "$RC"; eq "flag with a garbled file: prints nothing" "" "$OUT"

# ---- usage
for a in "on 0" "on -1" "on x" "on 2h" "on 1 2" "flag x" "nonsense" ""; do
  # shellcheck disable=SC2086
  run "$EN" -- $a
  eq "usage: '$a' exits 64" 64 "$RC"
done
fresh; : > "$SB/blocked"
run "$EN" KIT_RUNTIME_DIR="$SB/blocked/rt" -- on
eq "a runtime folder that cannot be made: exit 70" 70 "$RC"; has "cannot write: says it is NOT on" "NOT" "$ERR"

# ---- status shows both machines when a second machine is set (where-to-run.sh --status, not a copy of it)
fresh; run "$EN" $H -- on
run "$EN" $H -- status
eq "status with a second machine: exit 0" 0 "$RC"
has "status with a second machine: this machine's reading" "here   load a core" "$OUT"
has "status with a second machine: the second machine's reading" "you@192.0.2.20" "$OUT"
hasnt "on with a second machine: no 'not set' line" "no second machine is set" "$OUT"
team ""; run "$EN" -- status
hasnt "status with no second machine: no machine readings" "load a core" "$OUT"

# ================================================================ where-to-run.sh gating
# ---- off: every kind stays here, the second machine is never asked
fresh; mkproc 6.00 8 $((32 * GB)) $((20 * GB)); second 0.10 8 $((32 * GB)) $((20 * GB))
for k in session gate browser suite; do
  run "$WTR" $H -- "$k"
  eq "off, $k: exit 0" 0 "$RC"
  has "off, $k: here although the second machine is idle" "where-to-run: here (" "$OUT"
  has "off, $k: the reason names the switch" "second machine not enlisted: scripts/enlist.sh on" "$OUT"
done
eq "off: no ssh call for any kind" 0 "$(calls)"
run "$WTR" $H -- session --on second
eq "off, --on second: exit 5" 5 "$RC"
has "off, --on second: REFUSED, naming the switch" "REFUSED" "$OUT"
has "off, --on second: says how" "scripts/enlist.sh on" "$OUT"
run "$WTR" $H -- session --on here
eq "off, --on here: this machine, not compared with an idle second machine" 0 "$RC"
eq "off, --on: still no ssh call" 0 "$(calls)"
mkproc 0.10 8 $((32 * GB)) $((2 * GB))
run "$WTR" $H -- session
eq "off, this machine under the floor: exit 4 (the second machine is not offered)" 4 "$RC"
has "off, under the floor: says it is not enlisted" "not enlisted" "$OUT"
eq "off, under the floor: no ssh call" 0 "$(calls)"
run "$WTR" $H -- --enlisted
eq "--enlisted, off: exit 5" 5 "$RC"; has "--enlisted, off: no" "no (" "$OUT"
run "$WTR" -- session --on second
eq "no second host at all: --on second is still exit 64" 64 "$RC"

# ---- diagnostics keep working while off
mkproc 6.00 8 $((32 * GB)) $((20 * GB))
run "$WTR" $H -- --second-host; eq "off: --second-host" "you@192.0.2.20" "$OUT"
run "$WTR" $H FAKE_SSH_OUT=RUNS -- --runs-on-second Sib1; eq "off: --runs-on-second still asks" "yes" "$OUT"
run "$WTR" $H -- --status
eq "off: --status exit 0" 0 "$RC"; has "off: --status reads the second machine" "second load a core" "$OUT"
has "off: --status says it is not enlisted" "not enlisted" "$OUT"
run "$WTR" $H -- --probe; eq "off: --probe exit 0" 0 "$RC"
run "$WTR" $H -- note session second; eq "off: note exit 0" 0 "$RC"

# ---- on: the old rule by load
fresh; run "$EN" -- on
run "$WTR" $H -- session
has "on: the idle second machine takes it" "where-to-run: second (" "$OUT"
eq "on: one ssh call" 1 "$(calls)"
run "$WTR" $H -- --enlisted; eq "--enlisted, on: exit 0" 0 "$RC"; has "--enlisted, on: yes" "yes" "$OUT"
run "$WTR" $H -- session --on second; eq "on, --on second: allowed" 0 "$RC"
# an enlistment that ran out is off again
fresh; run "$EN" -- on 1
NOW=$((T0 + 3600)) run "$WTR" $H -- session
has "ran out: here" "where-to-run: here (" "$OUT"; has "ran out: the reason names the switch" "scripts/enlist.sh on" "$OUT"
eq "ran out: no ssh call" 0 "$(calls)"
NOW=$((T0 + 3599)) run "$WTR" $H -- session
has "one second before the end: still enlisted" "where-to-run: second (" "$OUT"
# a garbled flag is off
fresh; printf 'junk\n' > "$FLAG"
run "$WTR" $H -- session
has "a garbled flag: off" "where-to-run: here (" "$OUT"; hasnt "a garbled flag: no stack trace" "Traceback" "$ERR"
# the dry run of a launcher (WTR_DRY=1) reads the same flag
fresh; run "$EN" -- on
run "$WTR" $H WTR_DRY=1 -- session
has "WTR_DRY: the enlisted flag is read" "where-to-run: second (" "$OUT"
# the seam: WTR_ENLIST_FILE names another flag
fresh
run "$WTR" $H "WTR_ENLIST_FILE=$SB/other-flag" -- session
has "WTR_ENLIST_FILE missing: off" "not enlisted" "$OUT"
printf 'since=%s\nuntil=none\nuser=atlas\n' "$T0" > "$SB/other-flag"
run "$WTR" $H "WTR_ENLIST_FILE=$SB/other-flag" -- session
has "WTR_ENLIST_FILE set: on" "where-to-run: second (" "$OUT"

# ================================================================ draw: image jobs go to the less busy GPU
fresh; mkproc 2.00 8 $((32 * GB)) $((20 * GB)); second 1.00 8 $((32 * GB)) $((20 * GB)) 10
team ""
run "$WTR" $H -- draw
eq "draw with no draw_url: exit 64" 64 "$RC"
has "draw with no draw_url: names the key" "draw_url" "$OUT$ERR"
eq "draw with no draw_url: one line" 1 "$(printf '%s\n' "$OUT$ERR" | grep -c .)"
team "  draw_url:         <image-server-url>
"
run "$WTR" $H -- draw
eq "draw with a placeholder draw_url: exit 64" 64 "$RC"
team "  draw_url:         http://127.0.0.1:8188
  second_draw_url:  http://192.0.2.20:8188
"
run "$WTR" $H FAKE_GPU=90 -- draw
eq "draw, off: exit 0" 0 "$RC"
eq "draw, off: here, naming the switch, then the url" "where-to-run: here (second machine not enlisted: scripts/enlist.sh on) http://127.0.0.1:8188" "$OUT"
eq "draw, off: no ssh call" 0 "$(calls)"
run "$EN" -- on
run "$WTR" $H FAKE_GPU=90 -- draw
has "draw, on, the second GPU is less busy: second" "where-to-run: second (" "$OUT"
has "draw, on: the second machine's url" ") http://192.0.2.20:8188" "$OUT"
has "draw, on: the reason names both GPUs" "here 90%, second 10%" "$OUT"
run "$WTR" $H "FAKE_GPU=5 80" -- draw
has "draw: the busiest GPU of a machine counts (80 against 10)" "where-to-run: second (" "$OUT"
second 1.00 8 $((32 * GB)) $((20 * GB)) 60
rm -f "$SB/rt/where-to-run/second.json"
run "$WTR" $H FAKE_GPU=30 -- draw
has "draw: this GPU is less busy: here" "where-to-run: here (" "$OUT"; has "draw, here: this machine's url" ") http://127.0.0.1:8188" "$OUT"
second 1.00 8 $((32 * GB)) $((20 * GB)) 30
rm -f "$SB/rt/where-to-run/second.json"
run "$WTR" $H FAKE_GPU=30 -- draw
has "draw: a tie stays here" "where-to-run: here (a tie" "$OUT"
second 1.00 8 $((32 * GB)) $((20 * GB))
rm -f "$SB/rt/where-to-run/second.json"
run "$WTR" $H FAKE_GPU=90 -- draw
has "draw: no GPU reading there (no nvidia-smi): here" "where-to-run: here (" "$OUT"; has "draw: says the second machine gives no GPU reading" "no GPU reading" "$OUT"
second 1.00 8 $((32 * GB)) $((1 * GB)) 5
rm -f "$SB/rt/where-to-run/second.json"
run "$WTR" $H FAKE_GPU=90 -- draw
has "draw: the memory floor does not apply (GPU work)" "where-to-run: second (" "$OUT"
run "$WTR" $H FAKE_GPU= -- draw
has "draw: no GPU reading here: stays here" "where-to-run: here (" "$OUT"
team "  draw_url:         http://127.0.0.1:8188
"
run "$WTR" $H FAKE_GPU=90 -- draw
has "draw: no second_draw_url: here" "where-to-run: here (" "$OUT"; has "draw: names the missing key" "second_draw_url" "$OUT"
run "$WTR" FAKE_GPU=90 -- draw
has "draw: no second machine: here" "where-to-run: here (no second machine is set)" "$OUT"
team "  draw_url:         http://127.0.0.1:8188
  second_draw_url:  http://192.0.2.20:8188
"
rm -f "$SB/rt/where-to-run/second.json"
run "$WTR" $H FAKE_SSH_FAIL=1 FAKE_GPU=90 -- draw
eq "draw: the second machine does not answer: exit 0" 0 "$RC"; has "draw: no answer: here" "where-to-run: here (" "$OUT"
team "  draw_url:         not a url
"
run "$WTR" $H -- draw
eq "draw: a draw_url that is not http(s): exit 64" 64 "$RC"

# ---- the probe carries the GPU reading (optional); no nvidia-smi = no field
fresh; mkproc 2.00 8 $((32 * GB)) $((20 * GB))
run "$WTR" "FAKE_GPU=12 47" -- --probe
has "--probe: the busiest GPU" '"gpu_util": 47' "$OUT"
run "$WTR" "WTR_NVIDIA_SMI=$SB/bin/none" -- --probe
eq "--probe without nvidia-smi: exit 0" 0 "$RC"; hasnt "--probe without nvidia-smi: no gpu field" "gpu_util" "$OUT"
run "$WTR" FAKE_GPU=garbage -- --probe
hasnt "--probe with a garbled nvidia-smi answer: no gpu field" "gpu_util" "$OUT"

echo "enlist: $pass passed, $fail failed"; [ "$fail" -eq 0 ]
