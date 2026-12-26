#!/usr/bin/env bash
# kit-update.sh — update the installed orchestration kit (and the status HUD, when installed), then say
# what else needs doing. Nothing updates on its own: open sessions keep the version they started with,
# so an update is something you choose, at a quiet moment.
#
# Usage:
#   kit-update.sh run [--yes] [--reinstall] [--projects DIR]
#                                     1. says how many Claude sessions are open (they keep the old
#                                        version until restarted) and asks before going on (--yes: no ask)
#                                     2. claude plugin marketplace update <marketplace>
#                                     3. claude plugin update orcastration-kit@<marketplace>, and (the HUD's installed
#                                        copy refreshed from the folder when it is behind at the same version)
#                                        status-hud@<marketplace> when it is installed
#                                     4. the project report below
#                                     --reinstall: uninstall and install instead of update, for a kit
#                                     changed without a version bump (Claude Code installs by version)
#   kit-update.sh projects [--projects DIR]
#                                     projects with the kit set up whose copies of the kit's session
#                                     scripts differ from the installed kit (kit-init copies them once
#                                     and never overwrites them). "The installed kit" is the folder sessions
#                                     load it from: the kit's own folder for a folder install, which Claude
#                                     Code reads in place, else the installed copy
#   kit-update.sh refresh <project>   copy the installed kit's session scripts over that project's
#                                     copies (no backups: git holds the old versions; a copy with unsaved
#                                     edits is kept as it is, exit 3)
# DIR defaults to projects_dir= in ~/.orcastration-kit/launcher.conf, else ~/projects.
# Env: CLAUDE_CONFIG_DIR (default ~/.claude), KIT_STATE_DIR (default ~/.orcastration-kit).
# Exit 0 done, 1 failed or declined, 64 usage.
set -uo pipefail

CFG="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
STATE="${KIT_STATE_DIR:-$HOME/.orcastration-kit}"
PLUGIN=orcastration-kit
# The scripts kit-init copies into a project (keep in step with skills/kit-init/SKILL.md step 1).
SESSION_SCRIPTS="lib-launch.sh lib-kit-home.sh start-team.sh recycle-sibling.sh where-to-run.sh where_to_run.py ctx-fill.py statusline-ctx.sh gate-throttle.sh quiet-mode.sh enlist.sh seat-merge.sh lib-waiting-tickets.sh lib-builder-worktree.sh pending-work.sh tmux-session.sh tmux/agents.tmux.conf sibling-shell.sh retro-worktrees.sh docker-cache-cap.sh gate-disk-guard.sh bottleneck-watch.sh lib-prompt-dialog.sh main-checkout-sync.sh sync-main-checkout.sh launched_window.py ctx_marks.py lib-model-tag.sh lib-git-retry.sh lib-conflict-markers.sh lib-mono-clock.sh lib-disk-sweep-launch.sh disk-sweep.sh disk-sweep-cron.sh fast-path.sh lib-fast-path.sh nightly-main.sh nightly-schedule.sh release-check.sh gate-priority.sh worktree-discard.sh lib-worktree-save.sh branch-ledger.sh branch_ledger.py mem-logger.sh lib-work.sh work-path.sh work-trees-poll.sh work-tree-remove.sh work-archive.sh live_session_cwds.py"

usage() { sed -n '6,/^# Exit /p' "$0" | sed 's/^# \{0,1\}//' >&2; exit 64; }
die() { echo "kit-update: $*" >&2; exit 1; }

json() {  # <python expression over j (the parsed file)> <file>: prints the result, '' on any error
  python3 -c 'import json,sys
try:
    j = json.load(open(sys.argv[2])); r = eval(sys.argv[1])
    print("" if r is None else r)
except Exception:
    print("")' "$1" "$2" 2>/dev/null
}

installed_key() {  # the installed kit's "orcastration-kit@<marketplace>"
  json "next((k for k in j.get('plugins', {}) if k.split('@')[0] == '$PLUGIN'), None)" "$CFG/plugins/installed_plugins.json"
}
installed() {  # <field> of the installed kit's (first) record
  json "j['plugins']['$(installed_key)'][0].get('$1')" "$CFG/plugins/installed_plugins.json"
}
marketplace() { local k; k="$(installed_key)"; printf '%s' "${k#*@}"; }
kit_root() {  # the folder sessions load the kit from. Claude Code reads a folder install in place and names that
  # folder as readFromFolder in `claude plugin list --json`; any other install runs from the installed copy.
  local k r=""; k="$(installed_key)"
  r="$(claude plugin list --json 2>/dev/null | python3 -c 'import json,sys
try:
    print(next((p.get("readFromFolder") or "" for p in json.load(sys.stdin) if p.get("id") == sys.argv[1]), ""))
except Exception:
    print("")' "$k" 2>/dev/null)"
  if [ -n "$r" ] && [ -d "$r/scripts" ]; then printf '%s' "$r"; else installed installPath; fi
}

sync_hud() {  # <marketplace>: a directory marketplace keeps the HUD's installed copy by version, so changes that keep
  # the version never reach it through `plugin update`; copy the folder over the installed copy when they differ.
  local mp="$1" loc src dst
  loc="$(json "j['$mp'].get('installLocation')" "$CFG/plugins/known_marketplaces.json")"; src="$loc/plugins/status-hud"
  dst="$(json "next((p.get('installPath') for p in j['plugins'].get('status-hud@$mp', [])), '')" "$CFG/plugins/installed_plugins.json")"
  [ -n "$loc" ] && [ -d "$src" ] && [ -n "$dst" ] && [ -d "$dst" ] || return 0
  [ "$(cd "$src" && pwd -P)" != "$(cd "$dst" && pwd -P)" ] || return 0
  if diff -rq -x node_modules -x .git "$src" "$dst" >/dev/null 2>&1; then return 0; fi
  rm -rf "${dst:?}"/* "${dst:?}"/.[!.]* 2>/dev/null
  cp -a "$src"/. "$dst"/ && echo "status-hud: the installed copy was behind the folder (same version, newer files); refreshed"
}

projects_dir() {
  local d=""
  [ -f "$STATE/launcher.conf" ] && d="$(sed -n 's/^[[:space:]]*projects_dir[[:space:]]*=[[:space:]]*//p' "$STATE/launcher.conf" | tail -1 | sed 's/[[:space:]]*$//')"
  case "$d" in "~"|"~/"*) d="$HOME${d#\~}" ;; esac
  printf '%s' "${d:-$HOME/projects}"
}

open_sessions() {  # KIT_UPDATE_SESSIONS fixes the count (tests)
  if [ -n "${KIT_UPDATE_SESSIONS:-}" ]; then echo "$KIT_UPDATE_SESSIONS"; return; fi
  pgrep -x claude 2>/dev/null | wc -l | tr -d ' '
}

# A refresh also adds the kit scripts a project lacks, as kit-init does ("it only adds what's missing"): the kit's
# scripts load each other (ctx-fill.py imports launched_window, lib-launch.sh sources lib-model-tag.sh) and the
# seat's skill runs pending-work.sh and bottleneck-watch.sh, so replacing some copies without the rest breaks them.
missing_scripts() {  # <project> <kit root>: the SESSION_SCRIPTS files the kit has and the project lacks
  local f
  for f in $SESSION_SCRIPTS; do [ -e "$1/scripts/$f" ] || [ ! -f "$2/scripts/$f" ] || echo "$f"; done
}

cmd_projects() {
  local dir="$1" root p f n=0 diffs
  root="$(kit_root)"
  [ -d "$root/scripts" ] || die "cannot find the installed kit's scripts (looked in: ${root:-nowhere})"
  [ -d "$dir" ] || { echo "Projects: no folder $dir"; return 0; }
  for p in "$dir"/*/; do
    p="${p%/}"; [ -f "$p/docs/orchestration/ORCHESTRATION.md" ] || continue
    diffs=""
    for f in $SESSION_SCRIPTS; do
      [ -f "$p/scripts/$f" ] && [ -f "$root/scripts/$f" ] && ! cmp -s "$p/scripts/$f" "$root/scripts/$f" && diffs="$diffs $f"
    done
    for f in $(missing_scripts "$p" "$root"); do diffs="$diffs +$f"; done
    [ -n "$diffs" ] || continue
    [ "$n" -gt 0 ] || echo "Projects with older copies of the kit's scripts (kit-update.sh refresh <project> replaces them; +name = missing, the refresh adds it):"
    n=$((n+1)); echo "  $(basename "$p"):$diffs"
  done
  [ "$n" -gt 0 ] || echo "Projects: every kit project's script copies match the installed kit."
}

cmd_refresh() {
  local p="${1:-}" root f n=0 kept=0
  [ -n "$p" ] || usage
  [ -f "$p/docs/orchestration/ORCHESTRATION.md" ] || die "$p does not have the kit set up"
  # No backup copies: git holds every committed version, and a copy left in the project would make every
  # gate-throttle.sh --log there refuse (untracked path). So a script git cannot give back (unsaved edits, or
  # never committed) is never replaced.
  git -C "$p" rev-parse --git-dir >/dev/null 2>&1 || die "$p is not a git repository: a refresh relies on git to keep the old versions"
  root="$(kit_root)"
  for f in $SESSION_SCRIPTS; do
    [ -f "$p/scripts/$f" ] && [ -f "$root/scripts/$f" ] && ! cmp -s "$p/scripts/$f" "$root/scripts/$f" || continue
    if ! git -C "$p" ls-files --error-unmatch "scripts/$f" >/dev/null 2>&1 || ! git -C "$p" diff --quiet HEAD -- "scripts/$f"; then
      echo "KEEP $p/scripts/$f: it has edits git does not hold (commit or discard them, then refresh again)"; kept=$((kept+1)); continue
    fi
    cp "$root/scripts/$f" "$p/scripts/$f" && echo "REFRESH $p/scripts/$f" && n=$((n+1))
  done
  for f in $(missing_scripts "$p" "$root"); do
    mkdir -p "$(dirname "$p/scripts/$f")" && cp "$root/scripts/$f" "$p/scripts/$f" && echo "ADD $p/scripts/$f" && n=$((n+1))
    case "$f" in *.sh|*.py) chmod +x "$p/scripts/$f" ;; esac
  done
  echo "$n file(s) refreshed in $(basename "$p"); the old versions are in its git history (git log -p scripts/<file>); commit them there (explicit paths) once its gate passes."
  [ "$kept" -eq 0 ] || { echo "$kept file(s) kept as they are: they have edits git does not hold."; return 3; }
}

cmd_run() {
  local yes=0 re=0 dir="" mp before after s a
  while [ $# -gt 0 ]; do
    case "$1" in --yes) yes=1 ;; --reinstall) re=1 ;; --projects) shift; dir="${1:?--projects needs a folder}" ;; *) usage ;; esac; shift
  done
  [ -n "$dir" ] || dir="$(projects_dir)"
  [ -n "$(installed_key)" ] || die "$PLUGIN is not installed"
  mp="$(marketplace)"; before="$(installed version)"
  s="$(open_sessions)"
  if [ "$s" -gt 0 ]; then
    echo "$s Claude session(s) are open, this one included if you run this from a chat. They keep $PLUGIN $before until restarted."
  fi
  if [ "$yes" -eq 0 ]; then
    read -r -p "Update $PLUGIN now? [y/N] " a || a=""
    case "$a" in [yY]*) ;; *) echo "Not updated."; return 1 ;; esac
  fi
  claude plugin marketplace update "$mp" || die "could not refresh the marketplace $mp"
  if [ "$re" -eq 1 ]; then
    claude plugin uninstall "$PLUGIN@$mp" || die "could not uninstall $PLUGIN@$mp; $PLUGIN $before is still installed"
    claude plugin install "$PLUGIN@$mp" || die "the reinstall failed: install it with: claude plugin install $PLUGIN@$mp"
  else
    claude plugin update "$PLUGIN@$mp" || die "the plugin update failed; $PLUGIN $before is still installed"
  fi
  if [ -n "$(json "j['plugins'].get('status-hud@$mp')" "$CFG/plugins/installed_plugins.json")" ]; then
    claude plugin update "status-hud@$mp" || echo "kit-update: the status HUD did not update; it keeps working as it was" >&2
    sync_hud "$mp"
  fi
  after="$(installed version)"
  if [ "$re" -eq 1 ]; then echo "==> $PLUGIN $after reinstalled from $mp. Restart open sessions to use it."
  elif [ "$after" = "$before" ]; then echo "==> $PLUGIN $after: already the newest."
  else echo "==> $PLUGIN $before -> $after. Restart open sessions to use it; the old version stays installed until then."; fi
  cmd_projects "$dir"
}

case "${1:-}" in
  run) shift; cmd_run "$@" ;;
  projects) shift; [ "${1:-}" = "--projects" ] && { cmd_projects "${2:?--projects needs a folder}"; exit; }; cmd_projects "$(projects_dir)" ;;
  refresh) shift; cmd_refresh "$@" ;;
  *) usage ;;
esac
