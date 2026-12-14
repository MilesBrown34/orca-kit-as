#!/usr/bin/env bash
# enlist.sh (orcastration-kit): switch the second machine on for sessions and jobs, the way quiet-mode.sh switches new
# gate runs off. The second machine (`second_host` in the team block, see scripts/where-to-run.sh) is used ONLY while it
# is enlisted. Off, the default: scripts/where-to-run.sh answers `here` for every kind and asks the second machine
# nothing over ssh, `where-to-run.sh <kind> --on second` and `recycle-sibling.sh --host` are refused (exit 5), and a
# session that already runs there is still recycled there. On: placement by load, exactly as before.
# Usage: bash scripts/enlist.sh on [HOURS] | off | status [--short] | flag
#   on         enlisted until `off`
#   on HOURS   enlisted for HOURS (a number: 2, 0.5); after that it counts as off and `status` says it ran out
#   off        not enlisted
#   status     ENLISTED (since when, by whom, until when or no time limit) or OFF, then both machines' readings when
#              a second machine is set (scripts/where-to-run.sh --status; --short leaves them out: no ssh call).
#              Exit 0 = enlisted, 1 = off, so a status bar chip can read the exit code.
#   flag       the flag itself (its three lines) while enlisted, nothing while off; exit 0 = enlisted, 1 = off. For
#              the second machine's own status HUD, which shows this switch when KIT_ENLIST_VIA is set there (README,
#              "A second machine"): it asks through that command, so the answer is this machine's, never a copy.
# State: the flag file "$KIT_RUNTIME_DIR/enlist" (default ~/.orcastration-kit/runtime/enlist), the file
#   where-to-run.sh reads. Three lines: since=<epoch seconds>, until=<epoch seconds, or none>, user=<who switched it on>.
#   A flag past its end time, or one that cannot be read, counts as off; `status` removes it.
# Exit codes: 0 · 1 status: off · 64 usage or a bad HOURS · 70 the flag cannot be written (it is NOT on)
# Seams (tests): ENLIST_NOW (epoch seconds).
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
. "$HERE/lib-kit-home.sh" || { echo "enlist: lib-kit-home.sh is missing beside this script" >&2; exit 64; }
usage() { echo "usage: enlist.sh on [HOURS] | off | status [--short] | flag" >&2; exit 64; }
now() { case "${ENLIST_NOW:-}" in ''|*[!0-9]*) date +%s ;; *) printf '%s' "$ENLIST_NOW" ;; esac; }
when() { date -d "@$1" '+%Y-%m-%d %H:%M' 2>/dev/null || date -r "$1" '+%Y-%m-%d %H:%M' 2>/dev/null || printf '@%s' "$1"; }
left() { local s=$(( $1 / 60 )); if [ "$s" -ge 60 ]; then printf '%dh%02d' $((s / 60)) $((s % 60)); else printf '%dm' "$s"; fi; }

case "${1:-}" in on|off|status|flag) ;; *) usage ;; esac
case "$1:$#" in
  on:1|off:1|status:1|flag:1) ;;
  on:2) case "$2" in ''|.*|*.|*[!0-9.]*|*.*.*) usage ;; esac
        awk -v h="$2" 'BEGIN { exit !(h > 0) }' || usage ;;
  status:2) [ "$2" = --short ] || usage ;;
  *) usage ;;
esac
if [ -n "${KIT_RUNTIME_DIR:-}" ]; then RT="$KIT_RUNTIME_DIR"; else RT="$(kit_home)" || exit 70; RT="$RT/runtime"; fi   # kit_home said why
FLAG="$RT/enlist"
WHERE="$HERE/where-to-run.sh"
second_host() { [ -f "$WHERE" ] && bash "$WHERE" --second-host 2>/dev/null; }

line() {   # the one status line; returns 0 enlisted, 1 off. A flag past its end time, or unreadable, is removed.
  local since until user t
  if [ ! -f "$FLAG" ]; then
    echo "enlist: OFF (launches and jobs stay on this machine; bash scripts/enlist.sh on [HOURS] enlists the second machine)"
    return 1
  fi
  since="$(sed -n 's/^since=//p' "$FLAG" | head -n1)"; until="$(sed -n 's/^until=//p' "$FLAG" | head -n1)"
  user="$(sed -n 's/^user=//p' "$FLAG" | head -n1)"; t="$(now)"
  case "$since" in ''|*[!0-9]*) since=bad ;; esac
  case "$until" in none) ;; ''|*[!0-9]*) since=bad ;; esac
  if [ "$since" = bad ]; then
    rm -f "$FLAG"
    echo "enlist: OFF (the flag file could not be read and was removed; bash scripts/enlist.sh on [HOURS] enlists the second machine)"
    return 1
  fi
  if [ "$until" != none ] && [ "$t" -ge "$until" ]; then
    rm -f "$FLAG"
    echo "enlist: OFF (the enlistment ran out at $(when "$until"); launches and jobs stay on this machine; bash scripts/enlist.sh on [HOURS] enlists it again)"
    return 1
  fi
  if [ "$until" = none ]; then
    echo "enlist: ENLISTED since $(when "$since") by ${user:-?}, no time limit (bash scripts/enlist.sh off ends it)"
  else
    echo "enlist: ENLISTED since $(when "$since") by ${user:-?}, until $(when "$until") ($(left $((until - t))) left)"
  fi
  return 0
}
no_second_note() {
  [ -n "$(second_host)" ] || echo "enlist: no second machine is set, so enlisting changes nothing yet (bash scripts/where-to-run.sh --set-second you@address)"
}

case "$1" in
  on)
    t="$(now)"; until=none
    [ $# -eq 2 ] && until="$(awk -v t="$t" -v h="$2" 'BEGIN { printf "%d", t + h * 3600 }')"
    tmp="$FLAG.$$.tmp"
    { mkdir -p "$RT" && printf 'since=%s\nuntil=%s\nuser=%s\n' "$t" "$until" "${USER:-$(id -un 2>/dev/null)}" > "$tmp" \
      && mv -f "$tmp" "$FLAG"; } 2>/dev/null || { rm -f "$tmp" 2>/dev/null; echo "enlist: cannot write $FLAG; the second machine is NOT enlisted" >&2; exit 70; }
    line; no_second_note; exit 0 ;;
  off) rm -f "$FLAG"; line; exit 0 ;;
  status)
    rc=0; line || rc=1
    if [ "${2:-}" != --short ]; then
      if [ -n "$(second_host)" ]; then echo "--- machines (scripts/where-to-run.sh --status)"; bash "$WHERE" --status
      elif [ "$rc" = 0 ]; then no_second_note; fi
    fi
    exit "$rc" ;;
  flag) line >/dev/null || exit 1   # the same reading as status: a flag past its end, or unreadable, is off (and removed)
    cat "$FLAG" 2>/dev/null || exit 1
    exit 0 ;;
esac
