#!/usr/bin/env bash
# where-to-run.sh (orcastration-kit): WHERE does the next session or job start, this machine or the second one?
# There is no session cap. CPU (the busy share of a machine's total compute) decides where a launch goes; a memory floor
# decides whether it may start.
# The second machine is used ONLY while it is enlisted (scripts/enlist.sh on [HOURS]; off by default, like quiet mode).
#
# Usage:
#   where-to-run.sh <kind>                    print `where-to-run: <here|second> (<reason>)`; 0, or 4 when no machine may take it
#   where-to-run.sh <kind> --on <here|second> may <kind> start on that machine? 0 = yes, 3 = REFUSED (it is the busier
#                                             machine), 4 = REFUSED by the memory floor (nothing overrides it),
#                                             5 = REFUSED: the second machine is not enlisted
#   where-to-run.sh draw                      an image job: print `where-to-run: <here|second> (<reason>) <url>`, the
#                                             image server to send it to (see DRAW below)
#   where-to-run.sh note <kind> <here|second> a launch was just started there: it counts as load until the CPU reading sees it
#   where-to-run.sh --status                  both machines: CPU percent, tasks waiting for a core when full, noted launches,
#                                             available memory, sessions
#   where-to-run.sh --probe                   this machine's reading as one JSON line (what the second machine is asked for;
#                                             `gpu_util`, the busiest GPU in percent, only where nvidia-smi gives one)
#   where-to-run.sh --enlisted                `yes (...)` exit 0, or `no (<why>)` exit 5: is the second machine enlisted?
#   where-to-run.sh --second-host             print the second machine's ssh target (empty when none is set)
#   where-to-run.sh --second-repo             print the project folder on the second machine
#   where-to-run.sh --runs-on-second <Name>   yes | no | unknown: does a session of that name run on the second machine?
#   where-to-run.sh --set-second <target>     write `second_host: <target>` into the team block (the init walkthrough calls it)
#   where-to-run.sh --check-second            is the second machine ready? Names every missing step in plain words; 0 = ready
# Kinds: session, gate, browser, suite. They follow one rule; the kind is named in the answer.
#
# ENLISTED: scripts/enlist.sh writes the flag `enlist` in the kit's runtime folder (beside this script's state folder).
# Not enlisted (no flag, or its end time has passed): every kind answers `here` with the reason `second machine not
# enlisted: scripts/enlist.sh on`, `--on second` is exit 5, `--on here` is not compared with the second machine, and the
# second machine is asked NOTHING (no ssh call: an idle switch costs nothing). --status, --probe, --check-second,
# --second-host, --second-repo and --runs-on-second still work (diagnostics). Enlisted: the rule below, as always.
#
# THE SECOND MACHINE is one ssh target: `second_host: you@address` in the `team:` block of
# docs/orchestration/ORCHESTRATION.md, or KIT_SECOND_HOST (which wins). The project must be cloned there at the same
# place under the home folder (else `second_repo:` in the team block, or KIT_SECOND_REPO), with tmux, python3 and a
# signed-in Claude Code. `--check-second` checks all of it except the sign-in.
#
# HOW IT READS: this machine is read from /proc on every call. The second machine is read with ONE ssh call
# (BatchMode, a 5 s connect timeout) that pipes this script's worker to python3 there, and the answer is kept for
# WTR_N_STALE_S seconds, so many questions in a minute make one call. No reading (the machine is off, no key) = the
# launch is allowed here with a WARNING line. Only what was measured can refuse. A machine that did not answer is not
# asked again for WTR_N_STALE_S seconds, so a second machine that is off costs one wait a minute, not one a launch.
# CPU = the machine's BUSY share of its total compute, 0 to 100 percent, from /proc/stat over a window of at least 2 s
# (the last read is kept in the state folder, so most calls do not wait). A load average is a queue length: it counts tasks
# that wait for the disk, so a machine with 30 such tasks at 5% busy read as full; the busy share never passes 100%.
# The DECISION adds the launches noted in the last WTR_N_PENDING_S seconds (WTR_N_NOTE_LOAD each, as cores) to the busy
# share; the printed "CPU N%" is the measured share alone, and the noted launches print as words ("noted: 1 gate").
# A machine with no busy reading (no /proc/stat, or a second machine on kit 0.22 or older) is judged by the old rule, the
# 1-minute load average minus tasks in D state, a core, and printed as "load a core 0.25".
# The lower number takes the job; an exact tie stays here. --on refuses a machine at WTR_N_BUSY (50%) or more that is also
# WTR_N_GAP (25 points) or more above the other one.
# MEMORY FLOOR = a machine with less available memory than the larger of WTR_N_FLOOR_PCT percent of its memory and
# WTR_N_FLOOR_MB takes nothing new.
# DRAW (image generation, e.g. a ComfyUI server): the team block's `draw_url:` is this machine's image server and
# `second_draw_url:` the second machine's. The job goes to the second machine only while it is enlisted, its
# second_draw_url is set, and its busiest GPU is less busy than this machine's (`nvidia-smi --query-gpu=utilization.gpu`;
# a machine with no nvidia-smi gives no GPU reading and is never chosen; an exact tie stays here). The memory floor does
# not apply to draw: it measures CPU memory, and an image job's memory is on the GPU. No draw_url: one line, exit 64.
#
# Numbers (env; defaults in scripts/where_to_run.py): WTR_N_FLOOR_PCT 15 · WTR_N_FLOOR_MB 3072 · WTR_N_BUSY 0.50 ·
#   WTR_N_GAP 0.25 · WTR_N_STALE_S 60 · WTR_N_PENDING_S 120 · WTR_N_NOTE_LOAD 1 · WTR_N_SSH_S 5
# Exit codes: 0 · 1 --check-second found a missing step · 3 refused, the busier machine · 4 refused by the memory floor ·
#   5 refused: the second machine is not enlisted (also --enlisted's "no") · 64 usage, a bad ssh target, or draw with no
#   (or a bad) draw_url · 69 this system gives no load reading (not Linux or WSL: placement is off, sessions
#   still start here) · 70 broken setup
# Seams (same-user, for tests; not a security boundary): WTR_DIR (the state folder), WTR_PROC_ROOT (a fake /proc),
# WTR_SSH (the ssh program), WTR_REPO (the project folder), WTR_NOW (epoch), WTR_DSTATE_GAP (seconds between the two
# D-state looks, default 1), WTR_BUSY_PCT (a fixed busy reading of this machine), WTR_BUSY_WINDOW (seconds, default 2),
# WTR_BUSY_MAX_AGE (seconds a kept read stays a window, default 60), WTR_DRY=1 (a launcher's dry run asks: the same answer, nothing is written), WTR_ENLIST_FILE
# (the enlist flag; default `enlist` beside WTR_DIR), WTR_NVIDIA_SMI (the nvidia-smi program).
set -u
unset CDPATH
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
command -v python3 >/dev/null 2>&1 || { echo "where-to-run: python3 is not installed, so placement by load is off; sessions still start on this machine" >&2; exit 69; }
if [ -z "${WTR_DIR:-}" ] && [ "${WTR_DRY:-}" = 1 ]; then
  # A launcher's dry run asks: read the state folder if it is there, make and heal nothing (kit_home may do both).
  export WTR_DIR="${KIT_RUNTIME_DIR:-$HOME/.orcastration-kit/runtime}/where-to-run"
elif [ -z "${WTR_DIR:-}" ]; then
  # shellcheck source=lib-kit-home.sh
  . "$HERE/lib-kit-home.sh"
  if [ -n "${KIT_RUNTIME_DIR:-}" ]; then RT="$KIT_RUNTIME_DIR"; else RT="$(kit_home)" || exit 70; RT="$RT/runtime"; fi
  export WTR_DIR="$RT/where-to-run"
fi
exec python3 -I "$HERE/where_to_run.py" "$@"
