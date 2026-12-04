#!/usr/bin/env bash
# Example addresses in what projects copy or read (scripts, templates, skills, hooks) use the documentation ranges (192.0.2.x, 198.51.100.x, 203.0.113.x; RFC 5737),
# never a private home-network range (RFC 1918): a project's own scan for machine details
# cannot tell an example from a real address, and refuses the kit's copied scripts.
set -u
unset TMUX TMUX_PANE   # a test never reaches the caller's tmux (no-real-tmux.test.sh)
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
pass=0; fail=0
re='(^|[^0-9.])(10\.[0-9]{1,3}|172\.(1[6-9]|2[0-9]|3[01])|192\.168)\.[0-9]{1,3}\.[0-9]{1,3}([^0-9]|$)'
hits="$(git -C "$ROOT" grep -n -I -E "$re" -- scripts templates skills hooks 2>/dev/null || true)"
if [ -z "$hits" ]; then pass=$((pass+1)); else fail=$((fail+1)); echo "FAIL a private-range example address in a shipped file (use 192.0.2.x):"; printf '%s\n' "$hits" | head -10 | cut -c1-160; fi
echo "example-addresses: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
