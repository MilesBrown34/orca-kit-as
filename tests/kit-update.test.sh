#!/usr/bin/env bash
# Tests for scripts/kit-update.sh. Sandboxed: a fake Claude config, a fake marketplace and a stub `claude`
# on PATH that records what it was asked and "installs" the marketplace's version. No network.
set -u
unset TMUX TMUX_PANE   # never reach the caller's real tmux (tests/no-real-tmux.test.sh)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; U="$ROOT/scripts/kit-update.sh"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
pass=0; fail=0
has() { case "$3" in *"$2"*) pass=$((pass+1)) ;; *) fail=$((fail+1)); echo "FAIL $1: want '$2' in: $3" ;; esac; }
hasnt() { case "$3" in *"$2"*) fail=$((fail+1)); echo "FAIL $1: did not want '$2' in: $3" ;; *) pass=$((pass+1)) ;; esac; }
rc_is() { [ "$2" = "$3" ] && pass=$((pass+1)) || { fail=$((fail+1)); echo "FAIL $1: want exit $2, got $3"; }; }

export CLAUDE_CONFIG_DIR="$TMP/cfg" KIT_STATE_DIR="$TMP/state" KIT_UPDATE_SESSIONS=0
MP="$TMP/market"; P="$CLAUDE_CONFIG_DIR/plugins"; mkdir -p "$P" "$MP/.claude-plugin" "$KIT_STATE_DIR" "$TMP/bin"
installed() {  # <kit version> <path> [hud]
  local hud=""; [ -n "${3:-}" ] && hud=', "status-hud@mk": [{"scope": "user", "installPath": "/x", "version": "0.1"}]'
  printf '{"version": 2, "plugins": {"orcastration-kit@mk": [{"scope": "user", "installPath": "%s", "version": "%s"}]%s}}\n' "$2" "$1" "$hud" > "$P/installed_plugins.json"
}
offer() { printf '{"name": "mk", "plugins": [{"name": "orcastration-kit", "source": "./", "version": "%s"}]}\n' "$1" > "$MP/.claude-plugin/marketplace.json"; }
printf '{"mk": {"source": {"source": "directory", "path": "%s"}, "installLocation": "%s"}}\n' "$MP" "$MP" > "$P/known_marketplaces.json"
# two installed copies of the kit's scripts, old and new
for v in 1.0 1.1; do mkdir -p "$TMP/cache/$v/scripts"; for f in lib-launch.sh start-team.sh recycle-sibling.sh ctx-fill.py statusline-ctx.sh gate-throttle.sh quiet-mode.sh; do echo "$f $v" > "$TMP/cache/$v/scripts/$f"; done; done
# the stub claude: logs its arguments; "plugin update orcastration-kit@mk" installs the offered version
cat > "$TMP/bin/claude" <<EOF
#!/usr/bin/env bash
echo "\$*" >> "$TMP/claude.log"
if [ "\$1 \$2 \$3" = "plugin list --json" ]; then cat "$TMP/list.json" 2>/dev/null; exit 0; fi
if [ "\$1 \$2 \$3" = "plugin update orcastration-kit@mk" ]; then
  v="\$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' "$MP/.claude-plugin/marketplace.json")"
  sed -i "s|\"installPath\": \"[^\"]*\", \"version\": \"[^\"]*\"|\"installPath\": \"$TMP/cache/\$v\", \"version\": \"\$v\"|" "$P/installed_plugins.json"
fi
exit "\${STUB_RC:-0}"
EOF
chmod +x "$TMP/bin/claude"; export PATH="$TMP/bin:$PATH"

# --- no status command: the start menu's line is the only version check
installed 1.0 "$TMP/cache/1.0"; offer 1.1
out="$("$U" status 2>&1)"; rc_is "status: removed, usage" 64 $?
# --- projects
installed 1.1 "$TMP/cache/1.1"; PR="$TMP/projects"
mkdir -p "$PR/old/docs/orchestration" "$PR/old/scripts" "$PR/new/docs/orchestration" "$PR/new/scripts" "$PR/nokit/scripts"
touch "$PR/old/docs/orchestration/ORCHESTRATION.md" "$PR/new/docs/orchestration/ORCHESTRATION.md"
cp "$TMP/cache/1.0/scripts/"* "$PR/old/scripts/"; cp "$TMP/cache/1.1/scripts/"* "$PR/new/scripts/"; cp "$TMP/cache/1.0/scripts/"* "$PR/nokit/scripts/"
rm "$PR/old/scripts/quiet-mode.sh"   # a project that lacks one gets it from the refresh (the kit's scripts need each other)
commit_all() { git -C "$1" init -q 2>/dev/null; git -C "$1" add -A && git -C "$1" -c user.name=t -c user.email=t@t commit -q -m "${2:-scripts}"; }
commit_all "$PR/old"; commit_all "$PR/new"
out="$("$U" projects --projects "$PR")"
has "projects: the old one listed" "old: lib-launch.sh start-team.sh" "$out"; has "projects: a missing file is listed as +name" "+quiet-mode.sh" "$out"
hasnt "projects: an up-to-date one is not" "new:" "$out"; hasnt "projects: no kit, not listed" "nokit" "$out"
printf 'projects_dir=%s\n' "$PR" > "$KIT_STATE_DIR/launcher.conf"
out="$("$U" projects)"; has "projects: dir from launcher.conf" "old:" "$out"

# --- refresh
out="$("$U" refresh "$PR/old")"; has "refresh: counts" "7 file(s) refreshed in old" "$out"
cmp -s "$PR/old/scripts/start-team.sh" "$TMP/cache/1.1/scripts/start-team.sh"; rc_is "refresh: copy is the kit's" 0 $?
has "refresh: the old version is in git" "start-team.sh 1.0" "$(git -C "$PR/old" show HEAD:scripts/start-team.sh)"
[ -z "$(ls "$PR/old/scripts/" | grep bak)" ] && [ ! -e "$KIT_STATE_DIR/refresh-backups" ]; rc_is "refresh: no backup copy anywhere (git holds the old version; a copy in the project makes a --log gate refuse)" 0 $?
has "refresh: says where the old versions are" "old versions are in its git history" "$out"
cmp -s "$PR/old/scripts/quiet-mode.sh" "$TMP/cache/1.1/scripts/quiet-mode.sh"; rc_is "refresh: adds the missing one, the kit's copy" 0 $?
[ -x "$PR/old/scripts/quiet-mode.sh" ]; rc_is "refresh: an added script is executable" 0 $?
has "refresh: says it added it" "ADD $PR/old/scripts/quiet-mode.sh" "$out"; true
out="$("$U" projects --projects "$PR")"; has "projects: all match after refresh" "every kit project's script copies match" "$out"
out="$("$U" refresh "$PR/nokit" 2>&1)"; rc_is "refresh: refuses a project without the kit" 1 $?
# unsaved edits are never replaced (there is no backup to bring them back), the rest still is
commit_all "$PR/old" refreshed; cp "$TMP/cache/1.0/scripts/start-team.sh" "$PR/old/scripts/start-team.sh"; commit_all "$PR/old" "start-team back to 1.0"
echo "my own edit" >> "$PR/old/scripts/lib-launch.sh"   # not committed: git cannot give it back
out="$("$U" refresh "$PR/old" 2>&1)"; rc_is "refresh: unsaved edits make it exit 3" 3 $?
has "refresh: says which file it kept" "KEEP $PR/old/scripts/lib-launch.sh" "$out"; has "refresh: the edit is still there" "my own edit" "$(cat "$PR/old/scripts/lib-launch.sh")"
cmp -s "$PR/old/scripts/start-team.sh" "$TMP/cache/1.1/scripts/start-team.sh"; rc_is "refresh: a clean file beside it is still refreshed" 0 $?
mkdir -p "$PR/nogit/docs/orchestration" "$PR/nogit/scripts"; touch "$PR/nogit/docs/orchestration/ORCHESTRATION.md"; cp "$TMP/cache/1.0/scripts/"* "$PR/nogit/scripts/"
out="$("$U" refresh "$PR/nogit" 2>&1)"; rc_is "refresh: refuses a folder that is not a git repository" 1 $?; has "refresh: says why" "not a git repository" "$out"
has "refresh: a refused folder is left as it was" "start-team.sh 1.0" "$(cat "$PR/nogit/scripts/start-team.sh")"; rm -rf "$PR/nogit"
cp "$TMP/cache/1.1/scripts/"* "$PR/old/scripts/"; commit_all "$PR/old" settled
# a folder install is read in place (readFromFolder): projects and refresh compare with that folder, not the installed copy
mkdir -p "$TMP/live/scripts"; for f in lib-launch.sh start-team.sh recycle-sibling.sh ctx-fill.py statusline-ctx.sh gate-throttle.sh quiet-mode.sh; do echo "$f live" > "$TMP/live/scripts/$f"; done
printf '[{"id": "other@mk", "readFromFolder": "/nowhere"}, {"id": "orcastration-kit@mk", "installPath": "%s", "readFromFolder": "%s"}]\n' "$TMP/cache/1.1" "$TMP/live" > "$TMP/list.json"
out="$("$U" projects --projects "$PR")"; has "projects: a folder install compares with the folder" "new: lib-launch.sh" "$out"
out="$("$U" refresh "$PR/new")"; cmp -s "$PR/new/scripts/start-team.sh" "$TMP/live/scripts/start-team.sh"; rc_is "refresh: a folder install copies from the folder" 0 $?
printf '[{"id": "orcastration-kit@mk", "readFromFolder": "%s"}]\n' "$TMP/gone" > "$TMP/list.json"
out="$("$U" projects --projects "$PR")"; has "projects: a folder that is not there falls back to the installed copy" "new: lib-launch.sh" "$out"
rm -f "$TMP/list.json"; cp "$TMP/cache/1.1/scripts/"* "$PR/new/scripts/"
out="$("$U" projects --projects "$PR")"; has "projects: no readFromFolder, the installed copy" "every kit project's script copies match" "$out"

# --- run
installed 1.0 "$TMP/cache/1.0" hud; offer 1.1; cp "$TMP/cache/1.0/scripts/start-team.sh" "$PR/new/scripts/start-team.sh"
: > "$TMP/claude.log"
out="$(printf 'n\n' | KIT_UPDATE_SESSIONS=2 "$U" run 2>&1)"; rc_is "run: no is no" 1 $?
has "run: says sessions keep the old version" "2 Claude session(s) are open" "$out"; has "run: declined" "Not updated." "$out"
[ ! -s "$TMP/claude.log" ]; rc_is "run: declined runs nothing" 0 $?
out="$(printf 'y\n' | "$U" run 2>&1)"; rc_is "run: yes updates" 0 $?
log="$(cat "$TMP/claude.log")"
has "run: refreshes the marketplace" "plugin marketplace update mk" "$log"; has "run: updates the kit" "plugin update orcastration-kit@mk" "$log"
has "run: updates the HUD when installed" "plugin update status-hud@mk" "$log"
has "run: before -> after" "orcastration-kit 1.0 -> 1.1" "$out"; has "run: restart advice" "Restart open sessions" "$out"
# the HUD's installed copy is refreshed from the folder when it is behind at the same version (a directory marketplace)
mkdir -p "$MP/plugins/status-hud/lib" "$TMP/hudcache/lib"; echo new > "$MP/plugins/status-hud/lib/a.ts"; echo old > "$TMP/hudcache/lib/a.ts"; echo stale > "$TMP/hudcache/lib/gone.ts"
sed -i "s|\"installPath\": \"/x\"|\"installPath\": \"$TMP/hudcache\"|" "$P/installed_plugins.json"
out="$("$U" run --yes 2>&1)"; has "run: HUD copy refreshed" "installed copy was behind" "$out"
has "run: HUD file copied" "new" "$(cat "$TMP/hudcache/lib/a.ts")"; [ ! -e "$TMP/hudcache/lib/gone.ts" ] && pass=$((pass+1)) || { fail=$((fail+1)); echo "FAIL run: stale HUD file not removed"; }
out="$("$U" run --yes 2>&1)"; hasnt "run: identical HUD copy is left alone" "installed copy was behind" "$out"
has "run: project report after" "new: start-team.sh" "$out"
: > "$TMP/claude.log"; installed 1.1 "$TMP/cache/1.1"
out="$("$U" run --yes 2>&1)"; has "run --yes: no question, already newest" "already the newest" "$out"
hasnt "run: no HUD update when not installed" "status-hud" "$(cat "$TMP/claude.log")"
out="$(STUB_RC=1 "$U" run --yes 2>&1)"; rc_is "run: a failed refresh stops" 1 $?; has "run: says what failed" "could not refresh the marketplace" "$out"
# --- --reinstall reinstalls (a folder kit changed without a version bump)
offer 1.1; installed 1.1 "$TMP/cache/1.1"
: > "$TMP/claude.log"; out="$("$U" run --yes --reinstall 2>&1)"; log="$(cat "$TMP/claude.log")"
has "reinstall: uninstalls" "plugin uninstall orcastration-kit@mk" "$log"; has "reinstall: installs" "plugin install orcastration-kit@mk" "$log"
hasnt "reinstall: no plain update" "plugin update orcastration-kit@mk" "$log"; has "reinstall: says so" "reinstalled from mk" "$out"
out="$("$U" 2>&1)"; rc_is "usage" 64 $?
# the script list must match what kit-init copies
init="$(sed -n 's/^ *for f in \(.*\); do SRC="\$K\/scripts.*/\1/p' "$ROOT/skills/kit-init/SKILL.md")"
mine="$(sed -n 's/^SESSION_SCRIPTS="\(.*\)"$/\1/p' "$U")"
[ -n "$init" ] && [ "$init" = "$mine" ]; rc_is "session-script list matches kit-init's" 0 $?

echo "kit-update: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
