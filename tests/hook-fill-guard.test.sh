#!/usr/bin/env bash
# Tests for hooks/fill-guard.py, run as hooks/hooks.json registers it: a SendMessage that quotes this session's own context fill more than
# 15% off the real fill (the last assistant usage in its transcript) is refused; a correct figure, a relayed or limit figure, a percentage
# and a transcript with no usage pass. Run: bash tests/hook-fill-guard.test.sh
set -u
unset TMUX TMUX_PANE   # never reach the caller's real tmux (tests/no-real-tmux.test.sh)
. "$(dirname "$0")/lib-hook-test.sh"
command -v python3 >/dev/null 2>&1 || { echo "hook-fill-guard: SKIP (no python3)"; exit 0; }
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
rec() {  # rec <input> <cache_read> <cache_creation> -> one assistant transcript record
  printf '{"type":"assistant","message":{"model":"m","role":"assistant","usage":{"input_tokens":%s,"cache_read_input_tokens":%s,"cache_creation_input_tokens":%s,"output_tokens":50}}}\n' "$@"
}
T="$TMP/s.jsonl"   # an older turn at 100K, the last at 243,003
{ echo '{"type":"user","message":{"role":"user","content":"hi"}}'; rec 3 98000 2000; echo '{"type":"user","message":{"role":"user","content":"go"}}'; rec 3 240000 3000; } > "$T"
NOUSE="$TMP/none.jsonl"; echo '{"type":"user","message":{"role":"user","content":"hi"}}' > "$NOUSE"
# a long transcript: 3 MB of older turns, the real record at its end (only the tail is read)
BIG="$TMP/big.jsonl"; python3 -I -c 'import sys; sys.stdout.write(("{\"type\":\"user\",\"message\":{\"content\":\"" + "x" * 1000 + "\"}}\n") * 3000)' > "$BIG"; rec 3 240000 3000 >> "$BIG"
J() { python3 -I -c 'import json,sys; print(json.dumps({"tool_name":"SendMessage","tool_input":{"to":"lead","message":sys.argv[1]},"transcript_path":sys.argv[2],"cwd":sys.argv[3]}))' "$1" "${2:-$T}" "$TMP"; }
run() { wired fill-guard.py "$(J "$@")"; }
refused() { has "refuses: $1" "deny fill-guard: REFUSED" "$(run "$2" "${3:-$T}")"; }
allowed() { eq "allows: $1" "allow" "$(run "$2" "${3:-$T}")"; }

refused "a remembered figure half the real fill" "Done with step 2. Fill: about 125K, going on."
out="$(run "Fill: about 125K")"
has "names the real number" "243K (243,003 tokens)" "$out"; has "names the meter" 'Run the meter (`python3 scripts/ctx-fill.py`) and paste its current line' "$out"
refused "a full token count 17% low" "context is 201,000 now"
refused "an older turn's figure (only the last turn counts)" "ctx ~100K"
refused "a figure in the last 2 MB of a long transcript" "fill 125K" "$BIG"
refused "one wrong figure among right ones" "fill 243K earlier, fill 150K now"
allowed "a correct figure" "fill 243K, 24%"
allowed "a figure within 15%" "context: 260,000"
allowed "a correct figure in a long transcript" "ctx 241K" "$BIG"
allowed "a relayed figure about another session (your fill)" "your fill 268K is near the mark; hand over soon"
allowed "a reported figure about another session" "Mars reported fill 268K at noon"
allowed "a measured figure about another session" "Venus measured: ctx 300K"
allowed "a limit, not a fill" "hand over if your fill reaches 350K; the context 200K window is small"
allowed "a percentage" "fill 45%"
allowed "no figure at all" "step 2 done"
allowed "a transcript with no usage record" "Fill: about 125K" "$NOUSE"
allowed "a transcript that does not exist" "Fill: about 125K" "$TMP/missing.jsonl"
eq "a Bash call passes" "allow" "$(wired fill-guard.py '{"tool_name":"Bash","tool_input":{"command":"echo fill 1K"}}')"
for stdin in 'not json' '' '{}' '{"tool_name":"SendMessage","tool_input":{}}' '{"tool_name":"SendMessage","tool_input":{"message":"fill 125K"}}'; do
  eq "fail open on [$stdin]" "allow" "$(wired fill-guard.py "$stdin")"
done
# the shared block log: a refusal of a live call (one that carries a session id) writes ONE line; an allowed call and a call with no session id write none
BL="$TMP/blocks.log"
live() { J "$1" | python3 -I -c 'import json,sys; d=json.load(sys.stdin); d["session_id"]="sess-7"; print(json.dumps(d))'; }
has "a live call is still refused" "deny fill-guard: REFUSED" "$(wired fill-guard.py "$(live "Fill: about 125K")" KIT_HOOK_BLOCK_LOG="$BL")"
eq "block log: one line for the refusal" "1" "$(wc -l < "$BL" 2>/dev/null | tr -d ' ')"
IFS=$'\t' read -r _ hook kind sess _ reason < "$BL"
eq "block log: hook name" "fill-guard" "${hook:-}"; eq "block log: kind" "deny" "${kind:-}"; eq "block log: session" "sess-7" "${sess:-}"
has "block log: reason" "fill-guard: REFUSED: the message quotes this session's fill as" "${reason:-}"
eq "a live call that passes is still allowed" "allow" "$(wired fill-guard.py "$(live "fill 243K")" KIT_HOOK_BLOCK_LOG="$BL")"
has "a refusal with no session id is still refused" "deny fill-guard: REFUSED" "$(wired fill-guard.py "$(J "Fill: about 125K")" KIT_HOOK_BLOCK_LOG="$BL")"
eq "block log: nothing more for the allowed call and the one with no session id" "1" "$(wc -l < "$BL" 2>/dev/null | tr -d ' ')"
# the kit switch: without the test seam, a folder with no .kit-hooks marker gets nothing refused
eq "the guards switched off: allowed" "allow" "$(printf '%s' "$(J "Fill: about 125K")" | env -i PATH="$PATH" HOME="$HOME" python3 -I "$ROOT/hooks/fill-guard.py"; echo allow)"
finish hook-fill-guard
