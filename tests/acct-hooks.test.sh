#!/usr/bin/env bash
# Tests for the optional launch hooks (pick-account, pre-launch) and the hand-off `resume=` key
# (docs/MULTI-ACCOUNT.md, "Automatic account choice"). Run: bash tests/acct-hooks.test.sh   Linux only.
# Nothing real is launched: every `claude` is a stub (tests/inplace-harness.sh) or LAUNCH_CMD_OVERRIDE.
unset TMUX TMUX_PANE   # never reach the caller's real tmux (tests/no-real-tmux.test.sh)
SUITE=acct-hooks
. "$(dirname "$0")/inplace-harness.sh"
W() { WRAPPER_ARGS=("$@"); run_wrapper ${WENV[@]+"${WENV[@]}"}; }
hooks() { mkdir -p "$SB/home/.orcastration-kit/hooks"; printf '%s' "$SB/home/.orcastration-kit/hooks"; }

# H1. resume=<id> reopens that conversation for ONE launch: --resume <id> just before the prompt.
sandbox; n=$(nameFor H1)
stage_handoff 1 "$(handoff 'sonnet[1m]' high '' 'redo the step')
resume=0b1c2d3e-aaaa-4bbb-8ccc-123456789abc"
stage_handoff 2 "$(handoff 'sonnet[1m]' '' '' 'fresh')"
W "$n" --model 'opus[1m]'
eq "H1 three launches" 3 "$(nlaunch)"
eq "H1 the resumed launch" "--name|$n|--model|sonnet[1m]|--effort|high|--resume|0b1c2d3e-aaaa-4bbb-8ccc-123456789abc|redo the step|" "$(argv_of 2)"
eq "H1 resume is not carried to the next launch" "--name|$n|--model|sonnet[1m]|fresh|" "$(argv_of 3)"

# H2. A malformed resume id is refused like any bad hand-off: nothing launched from it.
sandbox; n=$(nameFor H2)
stage_handoff 1 "$(handoff haiku '' '' p)
resume=abc;rm -rf x"
W "$n" --model 'opus[1m]'
eq "H2 only the first launch" 1 "$(nlaunch)"; has "H2 says why" "bad resume id" "$ERR"; eq "H2 non-zero" 1 "$RC"

# H3. The pre-launch hook runs before EVERY start, with that start's CLAUDE_CONFIG_DIR.
sandbox; n=$(nameFor H3); h="$(hooks)"
printf '#!/bin/sh\necho "${CLAUDE_CONFIG_DIR:-default}" >> "%s/pre.log"\n' "$SB" > "$h/pre-launch"; chmod +x "$h/pre-launch"
stage_handoff 1 "$(handoff haiku '' "$SB/acct2" p)"
W "$n" --model 'opus[1m]'
eq "H3 two launches" 2 "$(nlaunch)"
eq "H3 hook ran before each, with its account" "default,$SB/acct2" "$(paste -sd, "$SB/pre.log")"
# a failing hook is reported and the launch goes on
sandbox; n=$(nameFor H3b); h="$(hooks)"; printf '#!/bin/sh\nexit 7\n' > "$h/pre-launch"; chmod +x "$h/pre-launch"
W "$n" --model haiku
eq "H3b still launched" 1 "$(nlaunch)"; has "H3b failure reported" "pre-launch hook failed" "$ERR"
# no hook: unchanged behaviour (covered by sibling-shell.test.sh), and a non-executable file is ignored
sandbox; n=$(nameFor H3c); h="$(hooks)"; printf '#!/bin/sh\nexit 7\n' > "$h/pre-launch"
W "$n" --model haiku
hasnt "H3c non-executable hook ignored" "pre-launch hook failed" "$ERR"; eq "H3c launched" 1 "$(nlaunch)"

# H4. pick-account: start-team / recycle-sibling with no --account ask the hook; --account wins over it.
sandbox; h="$(hooks)"; A2="$SB/home/.claude-acct2"; mkdir -p "$A2"; : > "$A2/.credentials.json"
printf '#!/bin/sh\necho "$1" > "%s/pick.arg"; echo "%s"\n' "$SB" "$A2" > "$h/pick-account"; chmod +x "$h/pick-account"
RS="$ROOT/scripts/recycle-sibling.sh"
out="$(env HOME="$SB/home" LAUNCH_CMD_OVERRIDE='bash -c sleep 30;: {name}' bash "$RS" --dry-run --terminal manual --repo "$ROOT" ZzPick 2>&1)"
has "H4 recycle with no flag takes the hook's account" "CLAUDE_CONFIG_DIR=$A2 " "$out"
eq "H4 no old session: hook asked with no account" "" "$(cat "$SB/pick.arg")"
out="$(env HOME="$SB/home" LAUNCH_CMD_OVERRIDE='bash -c sleep 30;: {name}' bash "$RS" --dry-run --terminal manual --repo "$ROOT" --account 1 ZzPick 2>&1)"
hasnt "H4 --account 1 beats the hook" "CLAUDE_CONFIG_DIR=" "$out"
# inherited account is passed to the hook, which may keep it
env CLAUDE_CONFIG_DIR="$A2" bash -c 'exec -a "bash -c sleep 30;: ZzInh" sleep 30' & PIDS+=($!); sleep 0.5
printf '#!/bin/sh\necho "$1" > "%s/pick.arg"; echo "$1"\n' "$SB" > "$h/pick-account"
out="$(env HOME="$SB/home" LAUNCH_CMD_OVERRIDE='bash -c sleep 30;: {name}' bash "$RS" --dry-run --terminal manual --repo "$ROOT" ZzInh 2>&1)"
eq "H4 hook gets the inherited account" "$A2" "$(cat "$SB/pick.arg")"
has "H4 hook keeps it" "CLAUDE_CONFIG_DIR=$A2 " "$out"
# a failing hook changes nothing
printf '#!/bin/sh\nexit 3\n' > "$h/pick-account"
out="$(env HOME="$SB/home" LAUNCH_CMD_OVERRIDE='bash -c sleep 30;: {name}' bash "$RS" --dry-run --terminal manual --repo "$ROOT" ZzNone2 2>&1)"
has "H4 failing hook reported" "pick-account failed" "$out"; hasnt "H4 failing hook: default account" "CLAUDE_CONFIG_DIR=" "$out"
# start-team asks it too
printf '#!/bin/sh\necho "%s"\n' "$A2" > "$h/pick-account"
repo="$SB/repo"; mkdir -p "$repo"; git -C "$repo" init -q
out="$(env HOME="$SB/home" bash "$ROOT/scripts/start-team.sh" --dry-run --terminal manual --repo "$repo" 2>&1)"
has "H4 start-team with no flag takes the hook's account" "CLAUDE_CONFIG_DIR=$A2" "$out"

finish
