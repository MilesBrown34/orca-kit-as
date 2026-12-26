#!/usr/bin/env bash
# Tests for hooks/stamp-guard.py, run as hooks/hooks.json registers it: a NEW "now" stamp more than 10 minutes ahead of the clock on the
# board, a brief or a STATUS file is refused; past stamps, old stamps pasted back (sed, heredoc rewrites), other files and stamps taken
# from `date` pass. Run: bash tests/hook-stamp-guard.test.sh
set -u
unset TMUX TMUX_PANE   # never reach the caller's real tmux (tests/no-real-tmux.test.sh)
. "$(dirname "$0")/lib-hook-test.sh"
command -v python3 >/dev/null 2>&1 || { echo "hook-stamp-guard: SKIP (no python3)"; exit 0; }
python3 -I -c 'import zoneinfo; zoneinfo.ZoneInfo("America/Los_Angeles")' 2>/dev/null || { echo "hook-stamp-guard: SKIP (no zoneinfo)"; exit 0; }
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
R="$TMP/repo"; D="$R/docs/orchestration"; mkdir -p "$D/briefs" "$R/src"
# the board on disk already holds two stamps that run ahead of the test clock (old rows pasted back must still pass)
printf '# Board\n\n**STATUS 19:58Z** Atlas on APP-1\n\n- 19:55Z 12-04 Mars took APP-2 [a1b2c3]\n' > "$D/AGENT_BOARD.md"
NOW=1796412540   # 2026-12-04 19:29:00Z = 11:29 AM PT
J() { python3 -I -c 'import json,sys; t=sys.argv[1]; a=sys.argv[2:]
ti={"Bash":lambda:{"command":a[0]},"Write":lambda:{"file_path":a[0],"content":a[1]},"Edit":lambda:{"file_path":a[0],"old_string":a[1],"new_string":a[2]}}[t]()
print(json.dumps({"tool_name":t,"tool_input":ti,"cwd":"'"$R"'"}))' "$@"; }
run() { wired stamp-guard.py "$1" STAMP_GUARD_NOW="${NOW_AT:-$NOW}" TZ="${TZ_AT:-UTC}"; }
refused() { has "refuses: $1" "deny stamp-guard: REFUSED" "$(run "$2")"; }
allowed() { eq "allows: $1" "allow" "$(run "$2")"; }

# ---- refused: a new stamp more than 10 minutes ahead
refused "an x-minute header 20 min ahead (19:4x = 19:49)" "$(J Edit "$D/AGENT_BOARD.md" "# Board" "# Board
**STATUS 19:4x Z** Atlas")"
out="$(run "$(J Edit "$D/AGENT_BOARD.md" "# Board" "# Board
**STATUS 19:4x Z** Atlas")")"
has "names the stamp" "**STATUS 19:4x Z" "$out"; has "names the clock now" "now 19:29Z 12-04" "$out"; has "says where to take it from" 'take it from `date` in the same command' "$out"
refused "a PT resume point on a new brief (Write)" "$(J Write "$D/briefs/mars.md" "# Mars
RESUME POINT 11:55 AM PT: step 3")"
has "a PT stamp is answered in PT" "now 11:29 AM PT" "$(run "$(J Write "$D/briefs/mars.md" "RESUME POINT 11:55 AM PT")")"
refused "a log line appended by a Bash heredoc" "$(J Bash "cat >> docs/orchestration/AGENT_BOARD.md <<'EOF'
- 19:45Z 12-04 Venus took APP-3 [b2c3d4]
EOF")"
refused "a log line dated tomorrow" "$(J Bash "cat >> $D/AGENT_BOARD.md <<'EOF'
- 19:00Z 12-05 Venus done [b2c3d4]
EOF")"
refused "a STATUS file header in UTC" "$(J Edit "$R/STATUS-mars.md" "a" "**PAUSE 20:00 UTC")"
refused "a Bash python rewrite that adds a new stamp next to an old key" "$(J Bash "python3 - <<'EOF'
p='docs/orchestration/AGENT_BOARD.md'; s=open(p).read()
open(p,'w').write(s.replace('**STATUS 19:58Z**', '**STATUS 20:10Z**'))
EOF")"
TZ_AT=UTC refused "no zone, the machine on UTC: 21 min ahead" "$(J Edit "$D/AGENT_BOARD.md" "x" "**TEAM 19:50 seated")"
TZ_AT=UTC refused "no zone, the machine on UTC: 00:30 is 5 h ahead" "$(J Edit "$D/AGENT_BOARD.md" "x" "**TEAM 00:30 seated")"
NOW_AT=1796428680 refused "the nearest day: 00:20Z just after midnight is ahead of 23:58Z" "$(J Edit "$D/AGENT_BOARD.md" "x" "**STATUS 00:20Z")"

# ---- allowed
allowed "an x-minute header exactly 10 min ahead (19:3x)" "$(J Edit "$D/AGENT_BOARD.md" "x" "**STATUS 19:3xZ")"
allowed "a past stamp" "$(J Edit "$D/AGENT_BOARD.md" "x" "**STATUS 18:40Z** Atlas
- 18:41Z 12-04 Mars done [a1b2c3]")"
allowed "a past stamp hours ago (yesterday's evening row)" "$(J Edit "$D/AGENT_BOARD.md" "x" "- 09:30 PM PT 12-03 Mars done [a1b2c3]")"
allowed "an old stamp pasted back in a Bash heredoc (python rewrite)" "$(J Bash "python3 - <<'EOF'
p='docs/orchestration/AGENT_BOARD.md'; s=open(p).read()
s=s.replace('**STATUS 19:58Z**', '**STATUS ' + __import__('time').strftime('%H:%MZ', __import__('time').gmtime()) + '**')
open(p,'w').write(s)
EOF")"
allowed "an old log row as a sed search key" "$(J Bash "sed -i 's/- 19:55Z 12-04 Mars took APP-2 \[a1b2c3\]/& (done)/' docs/orchestration/AGENT_BOARD.md")"
allowed "an unchanged line kept in an Edit" "$(J Edit "$D/AGENT_BOARD.md" "**STATUS 19:58Z** Atlas on APP-1" "**STATUS 19:58Z** Atlas on APP-1
more text")"
allowed "a Write that keeps the board's old stamps" "$(J Write "$D/AGENT_BOARD.md" "$(cat "$D/AGENT_BOARD.md")
- 19:20Z 12-04 Venus done [b2c3d4]")"
allowed "a stamp taken from date" "$(J Bash "echo \"- \$(date -u +%H:%MZ) 12-04 Venus done [b2c3d4]\" >> docs/orchestration/AGENT_BOARD.md")"
allowed "a file that is not the board, a brief or a STATUS file" "$(J Edit "$R/src/notes.md" "x" "**STATUS 21:00Z")"
allowed "a Bash command that names no target file" "$(J Bash "echo '**STATUS 21:00Z' > notes.txt")"
allowed "a target the hook cannot place (a variable path)" "$(J Bash "echo '**STATUS 21:00Z' >> \"\$B\"/briefs/venus.md")"
TZ_AT=America/Los_Angeles allowed "no zone, the machine on PT: 00:30 read as PT is in the past" "$(J Edit "$D/AGENT_BOARD.md" "x" "**TEAM 00:30 seated")"
allowed "a 12-hour stamp that is no time (13 PM)" "$(J Edit "$D/AGENT_BOARD.md" "x" "**STATUS 13:50 PM PT")"
eq "a Read passes" "allow" "$(run '{"tool_name":"Read","tool_input":{"file_path":"x/docs/orchestration/AGENT_BOARD.md"}}')"
for stdin in 'not json' '' '{}' '{"tool_name":"Edit","tool_input":{}}' '{"tool_name":"Bash","tool_input":{"command":7}}'; do
  eq "fail open on [$stdin]" "allow" "$(run "$stdin")"
done
# the shared block log: a refusal of a live call (one that carries a session id) writes ONE line; an allowed call and a call with no session id write none
BL="$TMP/blocks.log"
live() { printf '%s' "$1" | python3 -I -c 'import json,sys; d=json.load(sys.stdin); d["session_id"]="sess-7"; print(json.dumps(d))'; }
AHEAD="$(J Edit "$D/AGENT_BOARD.md" "x" "**STATUS 21:00Z")"; PAST="$(J Edit "$D/AGENT_BOARD.md" "x" "**STATUS 19:20Z")"
logrun() { wired stamp-guard.py "$1" STAMP_GUARD_NOW="$NOW" TZ=UTC KIT_HOOK_BLOCK_LOG="$BL"; }
has "a live call is still refused" "deny stamp-guard: REFUSED" "$(logrun "$(live "$AHEAD")")"
eq "block log: one line for the refusal" "1" "$(wc -l < "$BL" 2>/dev/null | tr -d ' ')"
IFS=$'\t' read -r _ hook kind sess _ reason < "$BL"
eq "block log: hook name" "stamp-guard" "${hook:-}"; eq "block log: kind" "deny" "${kind:-}"; eq "block log: session" "sess-7" "${sess:-}"
has "block log: reason" "stamp-guard: REFUSED: the new stamp" "${reason:-}"
eq "a live call that passes is still allowed" "allow" "$(logrun "$(live "$PAST")")"
has "a refusal with no session id is still refused" "deny stamp-guard: REFUSED" "$(logrun "$AHEAD")"
eq "block log: nothing more for the allowed call and the one with no session id" "1" "$(wc -l < "$BL" 2>/dev/null | tr -d ' ')"
# the kit switch: without the test seam, a repo with no .kit-hooks marker gets nothing refused
git init -q "$R" 2>/dev/null
eq "the guards switched off: allowed" "allow" "$(printf '%s' "$(J Edit "$D/AGENT_BOARD.md" "x" "**STATUS 21:00Z")" | env -i PATH="$PATH" HOME="$HOME" STAMP_GUARD_NOW=$NOW python3 -I "$ROOT/hooks/stamp-guard.py"; echo allow)"
finish hook-stamp-guard
