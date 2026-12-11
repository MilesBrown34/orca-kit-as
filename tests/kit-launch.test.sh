#!/usr/bin/env bash
# Tests for scripts/kit-launch.sh (the project picker) and scripts/kit-word.sh (your word for it).
# Run: bash tests/kit-launch.test.sh   (sandboxed: a fake HOME, nothing is launched)
set -u
unset TMUX TMUX_PANE   # never reach the caller's real tmux (tests/no-real-tmux.test.sh)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; L="$ROOT/scripts/kit-launch.sh"; W="$ROOT/scripts/kit-word.sh"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
pass=0; fail=0
has() { case "$3" in *"$2"*) pass=$((pass+1)) ;; *) fail=$((fail+1)); echo "FAIL $1: want '$2' in: $3" ;; esac; }
hasnt() { case "$3" in *"$2"*) fail=$((fail+1)); echo "FAIL $1: did not want '$2' in: $3" ;; *) pass=$((pass+1)) ;; esac; }
rc_is() { [ "$2" = "$3" ] && pass=$((pass+1)) || { fail=$((fail+1)); echo "FAIL $1: want exit $2, got $3"; }; }
H="$TMP/home"; P="$H/work"; S="$H/.orcastration-kit"
mkdir -p "$P/Kit App/docs/orchestration" "$P/Kit App/scripts" "$P/plain" "$P/Kit App-Test" "$P/_archive"
: > "$P/Kit App/docs/orchestration/ORCHESTRATION.md"; : > "$P/Kit App/scripts/start-team.sh"
mkdir -p "$S"; printf 'projects_dir=~/work\nword=zzgo\n' > "$S/launcher.conf"
pick() { printf '%b' "$1" | env HOME="$H" KIT_LAUNCH_DRY=1 bash "$L" "${@:2}" 2>&1; }
VER="$(sed -n 's/^[[:space:]]*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOT/.claude-plugin/plugin.json" | head -1)"

# --- kit-launch.sh
out="$(pick '' --list)"
has "list: kit project" "kit  Kit App" "$out"; has "list: plain project" "-    plain" "$out"; hasnt "list: no trial copies" "Kit App-Test" "$out"; hasnt "list: no _ folders" "_archive" "$out"
out="$(pick 'q\n')"; has "menu: titled with the word" "zzgo — pick a project" "$out"
has "menu: names the kit and its version" "orcastration-kit $VER" "$out"
has "menu: a kit project offers team or chat" "kit: team or chat" "$out"
out="$(pick '1\nt\n')"; has "kit project: team runs its own start-team.sh" "RUN in $P/Kit App: bash $P/Kit App/scripts/start-team.sh" "$out"
out="$(pick '1\n C \n')"; has "kit project: one chat (case and spaces ignored)" "RUN in $P/Kit App: claude" "$out"; hasnt "chat: no team" "start-team" "$out"
out="$(pick '1\nx\nq\n')"; hasnt "team/chat: a bad pick runs nothing" "RUN" "$out"; has "team/chat: says what to pick" "Pick t, c, or b" "$out"
out="$(pick '1\nb\nq\n')"; hasnt "team/chat: back returns to the menu" "RUN" "$out"
out="$(pick 't\n' 'Kit App')"; has "named project skips the menu" "start-team.sh" "$out"; hasnt "named: no menu" "pick a project" "$out"
out="$(pick '2\ns\n')"; has "no kit: set it up" "RUN in $P/plain: claude /orcastration-kit:kit-init" "$out"
out="$(pick '2\nc\n')"; has "no kit: plain chat" "RUN in $P/plain: claude" "$out"; hasnt "plain chat has no prompt" "kit-init" "$out"
out="$(pick '2\nb\nq\n')"; hasnt "back returns to the menu" "RUN" "$out"
out="$(pick 'n\nfresh\n')"; has "new project: kit-init in it" "RUN in $P/fresh: claude /orcastration-kit:kit-init" "$out"
[ -d "$P/fresh/.git" ] && pass=$((pass+1)) || { fail=$((fail+1)); echo "FAIL new project is not a git repo"; }
out="$(pick 'n\n../x\nq\n')"; has "new project: refuses a path" "Not a usable folder name" "$out"
out="$(pick '' nope)"; rc_is "unknown project: exit 1" 1 $?
# A git worktree (a .git file) is not a project; before_start runs first, with the folder.
mkdir -p "$P/kit-app-wt"; echo "gitdir: $P/Kit App/.git/worktrees/x" > "$P/kit-app-wt/.git"
hasnt "worktree not listed" "kit-app-wt" "$(pick 'q\n')"
printf 'before_start=~/bin/trust.sh --if-mine\n' >> "$S/launcher.conf"
out="$(pick 'c\n' plain)"; has "before_start runs with the folder" "BEFORE $H/bin/trust.sh --if-mine $P/plain" "$out"
sed -i '/^before_start=/d' "$S/launcher.conf"
# update_cmd: [u] appears only when set, and runs it
out="$(pick 'q\n')"; hasnt "update: no [u] without update_cmd" "[u]" "$out"
out="$(pick 'u\nq\n')"; has "update: u without update_cmd is not a choice" "Pick a number, n, or q." "$out"
printf 'update_cmd=~/bin/kit-up.sh --now\n' >> "$S/launcher.conf"
out="$(pick 'q\n')"; has "update: [u] in the menu" "[u] update the kit" "$out"
out="$(pick 'u\n')"; has "update: u runs update_cmd, ~ expanded" "UPDATE $H/bin/kit-up.sh --now" "$out"
# update_cmd exit 2 = nothing to update: its message shows and the menu stays open
mkdir -p "$H/bin"; printf '#!/bin/sh\necho "You are on the latest."\nexit 2\n' > "$H/bin/kit-up.sh"; chmod +x "$H/bin/kit-up.sh"
out="$(printf 'u\nq\n' | env HOME="$H" KIT_LAUNCH_DRY=1 KIT_LAUNCH_RUN_UPDATE=1 bash "$L" 2>&1)"; rc=$?
has "update: nothing-to-do message" "You are on the latest." "$out"; rc_is "update: back to the menu, then quit" 0 $rc
[ "$(printf '%s' "$out" | grep -c 'pick a project')" -ge 2 ]; rc_is "update: the menu shows again" 0 $?
printf '#!/bin/sh\nexit 5\n' > "$H/bin/kit-up.sh"
printf 'u\n' | env HOME="$H" KIT_LAUNCH_DRY=1 KIT_LAUNCH_RUN_UPDATE=1 bash "$L" >/dev/null 2>&1; rc_is "update: other exits pass through" 5 $?
sed -i '/^update_cmd=/d' "$S/launcher.conf"
# labels= changes only the name the menu shows; a named start takes the folder or the label.
printf 'labels=plain:Architect Desk,nosuch:Ghost,broken\n' >> "$S/launcher.conf"
out="$(pick 'q\n')"; has "labels: the menu shows the label" "Architect Desk" "$out"; hasnt "labels: not the folder name" "] plain " "$out"
has "labels: an unlabelled folder keeps its name" "Kit App" "$out"; hasnt "labels: a label for no folder shows nothing" "Ghost" "$out"
out="$(pick 's\n' 'Architect Desk')"; has "labels: a named start by label opens the folder" "RUN in $P/plain: claude /orcastration-kit:kit-init" "$out"
out="$(pick 's\n' plain)"; has "labels: a named start by folder still works" "RUN in $P/plain: claude /orcastration-kit:kit-init" "$out"
out="$(pick 'b\n' 'Architect Desk')"; has "labels: the project's own screen says the label" "Architect Desk does not have the kit set up yet" "$out"
out="$(pick '' --list)"; has "labels: --list keeps folder names" "-    plain" "$out"
sed -i '/^labels=/d' "$S/launcher.conf"
# chores_cmd: [w] shows only when the command prints a line; [w] runs it with --run; exit 2 keeps the menu
mkdir -p "$H/bin"; printf '#!/bin/sh\n[ "$1" = --short ] && exit 0\necho ran\n' > "$H/bin/chores.sh"; chmod +x "$H/bin/chores.sh"
printf 'chores_cmd=~/bin/chores.sh\n' >> "$S/launcher.conf"
out="$(pick 'q\n')"; hasnt "chores: no [w] when nothing is due" "[w]" "$out"
out="$(pick 'w\nq\n')"; has "chores: w is not a choice when nothing is due" "Pick a number, n, or q." "$out"
printf '#!/bin/sh\nif [ "$1" = --short ]; then echo "clean up: 3 items"; exit 0; fi\necho "Nothing left."; exit 2\n' > "$H/bin/chores.sh"
out="$(pick 'q\n')"; has "chores: [w] with its line" "[w] clean up: 3 items" "$out"
out="$(pick 'w\n')"; has "chores: w runs chores_cmd --run, ~ expanded" "CHORES $H/bin/chores.sh --run" "$out"
out="$(printf 'w\nq\n' | env HOME="$H" KIT_LAUNCH_DRY=1 KIT_LAUNCH_RUN_CHORES=1 bash "$L" 2>&1)"; rc=$?
has "chores: its message shows" "Nothing left." "$out"; rc_is "chores: exit 2 keeps the menu, then quit" 0 $rc
[ "$(printf '%s' "$out" | grep -c 'pick a project')" -ge 2 ]; rc_is "chores: the menu shows again" 0 $?
printf '#!/bin/sh\nsleep 5; echo late\n' > "$H/bin/chores.sh"
out="$(pick 'q\n')"; hasnt "chores: a slow command adds no [w]" "[w]" "$out"
sed -i '/^chores_cmd=/d' "$S/launcher.conf"
# header_cmd replaces the kit line; a silent or failing one falls back to the version.
mkdir -p "$H/bin"; printf '#!/bin/sh\necho "My kit 1.0 + 2 notes"\necho second line\n' > "$H/bin/head.sh"; chmod +x "$H/bin/head.sh"
printf 'header_cmd=~/bin/head.sh\n' >> "$S/launcher.conf"
out="$(pick 'q\n')"; has "header_cmd: its first line" "My kit 1.0 + 2 notes" "$out"; hasnt "header_cmd: only the first line" "second line" "$out"
hasnt "header_cmd: replaces the version line" "orcastration-kit $VER" "$out"
printf '#!/bin/sh\nexit 1\n' > "$H/bin/head.sh"
out="$(pick 'q\n')"; has "header_cmd silent: version line back" "orcastration-kit $VER" "$out"
sed -i '/^header_cmd=/d' "$S/launcher.conf"
# news: runs news_cmd, or says none is set.
out="$(pick '' news)"; has "news: none set" "No news command set" "$out"; has "news: still names the version" "orcastration-kit $VER" "$out"
printf '#!/bin/sh\necho "news from $1"\n' > "$H/bin/news.sh"; chmod +x "$H/bin/news.sh"
printf 'news_cmd=~/bin/news.sh arg1\n' >> "$S/launcher.conf"
out="$(pick '' news)"; has "news: runs news_cmd with its words" "news from arg1" "$out"

# chat_args: extra arguments for [c] one chat only, never for kit-init or the team.
printf 'chat_args=--allow-dangerously-skip-permissions --model haiku\n' >> "$S/launcher.conf"
out="$(pick 'c\n' plain)"; has "chat_args on a plain chat" "RUN in $P/plain: claude --allow-dangerously-skip-permissions --model haiku" "$out"
out="$(pick 'c\n' 'Kit App')"; has "chat_args on a kit project's chat" "RUN in $P/Kit App: claude --allow-dangerously-skip-permissions --model haiku" "$out"
out="$(pick 's\n' plain)"; hasnt "chat_args not on kit-init" "--model haiku" "$out"
sed -i '/^chat_args=/d' "$S/launcher.conf"

# chat_cmd: the command for [c] one chat and kit-init (default claude); never for the team.
printf 'chat_cmd=env MY_FLAG=1 ~/bin/my-claude\n' >> "$S/launcher.conf"
out="$(pick 'c\n' plain)"; has "chat_cmd on a plain chat" "RUN in $P/plain: env MY_FLAG=1 $H/bin/my-claude" "$out"
out="$(pick 's\n' plain)"; has "chat_cmd on kit-init" "RUN in $P/plain: env MY_FLAG=1 $H/bin/my-claude /orcastration-kit:kit-init" "$out"
sed -i '/^chat_cmd=/d' "$S/launcher.conf"
out="$(pick 'c\n' plain)"; has "no chat_cmd: claude" "RUN in $P/plain: claude" "$out"

# accounts_cmd: every start asks which account and waits; the team gets --account, a chat CLAUDE_CONFIG_DIR.
mkdir -p "$H/bin" "$H/acct2"; printf '#!/bin/sh\nprintf "%%s\\tacct 1: has room\\n" "$HOME/acct1"\nprintf "%%s\\n" "$HOME/acct2"\n' > "$H/bin/accts"; chmod +x "$H/bin/accts"
printf 'accounts_cmd=~/bin/accts\n' >> "$S/launcher.conf"
out="$(pick 't\n2\n' 'Kit App')"; has "accounts: the list is shown" "[1] ~/acct1   acct 1: has room" "$out"; has "accounts: a line without a note" "[2] ~/acct2" "$out"
has "accounts: the team gets --account" "RUN in $P/Kit App: bash $P/Kit App/scripts/start-team.sh --account $H/acct2" "$out"
out="$(pick 'c\n1\n' plain)"; has "accounts: a chat gets the config dir" "RUN in $P/plain: env CLAUDE_CONFIG_DIR=$H/acct1 KIT_ACCOUNT_PICKED=1 claude" "$out"
out="$(pick 's\n2\n' plain)"; has "accounts: kit-init asks too" "RUN in $P/plain: env CLAUDE_CONFIG_DIR=$H/acct2 KIT_ACCOUNT_PICKED=1 claude /orcastration-kit:kit-init" "$out"
out="$(pick 't\n9\nx\n1\n' 'Kit App')"; has "accounts: a bad pick asks again" "Pick a number from the list, or b." "$out"; has "accounts: then the good pick runs" "--account $H/acct1" "$out"
out="$(pick 't\n' 'Kit App')"; hasnt "accounts: no answer, nothing starts" "RUN" "$out"
out="$(pick '1\nt\nb\nq\n')"; hasnt "accounts: [b] goes back without a start" "RUN" "$out"; [ "$(printf '%s\n' "$out" | grep -c 'pick a project')" = 2 ] && pass=$((pass+1)) || { fail=$((fail+1)); echo "FAIL accounts: [b] did not show the menu again"; }
out="$(pick 'n\nfresh2\nb\nq\n')"; [ ! -e "$P/fresh2" ] && pass=$((pass+1)) || { fail=$((fail+1)); echo "FAIL accounts: [b] on a new project left its folder"; }
out="$(pick 'n\nfresh3\n2\n')"; has "accounts: a new project on the picked account" "RUN in $P/fresh3: env CLAUDE_CONFIG_DIR=$H/acct2 KIT_ACCOUNT_PICKED=1 claude /orcastration-kit:kit-init" "$out"
out="$(pick 't\n02\n' 'Kit App')"; has "accounts: a leading zero is still a number" "--account $H/acct2" "$out"
cp "$H/bin/accts" "$TMP/accts.bak"; printf '#!/bin/sh\nfor n in 1 2 3 4 5 6 7 8 9 10; do echo "$HOME/a$n"; done\n' > "$H/bin/accts"
out="$(pick 't\n08\n' 'Kit App')"; has "accounts: 08 is account 8, not a bad octal number" "--account $H/a8 " "$out$(printf ' ')"
out="$(pick 't\n010\n' 'Kit App')"; has "accounts: 010 is account 10, not 8" "--account $H/a10" "$out"
cp "$TMP/accts.bak" "$H/bin/accts"
# "-" names the default account: no config dir for a chat (unset), --account 1 for the team
printf '#!/bin/sh\nprintf -- "-\\tacct 1\\n"\nprintf "%%s\\n" "$HOME/acct2"\n' > "$H/bin/accts"
out="$(pick 'c\n1\n' plain)"; has "accounts: the default account is named" "[1] the default account   acct 1" "$out"; has "accounts: default = unset for a chat" "RUN in $P/plain: env -u CLAUDE_CONFIG_DIR KIT_ACCOUNT_PICKED=1 claude" "$out"
out="$(pick 't\n1\n' 'Kit App')"; has "accounts: default = --account 1 for the team" "scripts/start-team.sh --account 1" "$out"
printf 'update_cmd=~/bin/upd\n' >> "$S/launcher.conf"
out="$(pick 'u\n2\n')"; has "accounts: [u] asks too" "UPDATE env CLAUDE_CONFIG_DIR=$H/acct2 KIT_ACCOUNT_PICKED=1 $H/bin/upd" "$out"
out="$(pick 'u\nb\nq\n')"; hasnt "accounts: [b] on [u] runs nothing" "UPDATE" "$out"
sed -i '/^update_cmd=~\/bin\/upd$/d' "$S/launcher.conf"
printf '#!/bin/sh\nif [ "$1" = --short ]; then echo "clean up: 1 item"; exit 0; fi\nexit 0\n' > "$H/bin/chores2.sh"; chmod +x "$H/bin/chores2.sh"; printf 'chores_cmd=~/bin/chores2.sh\n' >> "$S/launcher.conf"
out="$(pick 'w\n2\n')"; has "accounts: [w] asks too" "CHORES env CLAUDE_CONFIG_DIR=$H/acct2 KIT_ACCOUNT_PICKED=1 $H/bin/chores2.sh --run" "$out"
out="$(pick 'w\nb\nq\n')"; hasnt "accounts: [b] on [w] runs nothing" "CHORES" "$out"
sed -i '/^chores_cmd=~\/bin\/chores2.sh$/d' "$S/launcher.conf"
printf '#!/bin/sh\nexit 0\n' > "$H/bin/accts"
out="$(pick 'c\n' plain)"; has "accounts: an empty list asks nothing" "RUN in $P/plain: claude" "$out"; hasnt "accounts: no question" "Which account" "$out"
sed -i '/^accounts_cmd=/d' "$S/launcher.conf"
out="$(pick 't\n' 'Kit App')"; hasnt "no accounts_cmd: no question" "Which account" "$out"; has "no accounts_cmd: team as before" "scripts/start-team.sh" "$out"; hasnt "no accounts_cmd: no --account" "--account" "$out"

# --- kit-word.sh
RC="$H/.bashrc"; printf 'alias ll=ls\ntaken() { :; }\n' > "$RC"
w() { env HOME="$H" SHELL=/bin/bash bash "$W" "$@" 2>&1; }
out="$(w install 'Bad Word')"; rc_is "bad word: exit 64" 64 $?
out="$(w install taken)"; rc_is "a function in the rc file: refused" 1 $?; has "says what it is" "already names a function" "$out"
out="$(w install ls)"; rc_is "a PATH command: refused" 1 $?
out="$(w install ll)"; rc_is "an alias: refused" 1 $?
out="$(w install zzgo --projects '~/work')"; rc_is "install: exit 0" 0 $?
has "block in rc" 'zzgo() { bash "'"$S"'/bin/kit-launch" "$@"; }' "$(cat "$RC")"
has "rc kept" "alias ll=ls" "$(cat "$RC")"
[ -x "$S/bin/kit-launch" ] && pass=$((pass+1)) || { fail=$((fail+1)); echo "FAIL no shim"; }
has "conf saved" "projects_dir=~/work" "$(cat "$S/launcher.conf")"
out="$(w install zzgo)"; rc_is "re-install of the same word: fine" 0 $?
n="$(grep -c '^# >>> orcastration-kit word >>>$' "$RC")"; [ "$n" = 1 ] && pass=$((pass+1)) || { fail=$((fail+1)); echo "FAIL want one block, got $n"; }
out="$(w install taken --replace)"; rc_is "--replace takes a used word" 0 $?
hasnt "the old word's block is gone" "zzgo()" "$(cat "$RC")"
out="$(w show)"; has "show: the word" "word: taken" "$out"
# The block really defines a working function, and the shim falls back to the recorded kit.
out="$(env HOME="$H" PATH="/usr/bin:/bin" KIT_LAUNCH_DRY=1 bash -c ". '$RC' >/dev/null 2>&1; type -t taken; printf 'q\n' | taken" 2>&1)"
has "word is a function" "function" "$out"; has "word opens the picker" "pick a project" "$out"
out="$(w remove)"; hasnt "remove: block gone" "orcastration-kit word" "$(cat "$RC")"; has "remove: rest kept" "taken() { :; }" "$(cat "$RC")"

echo "kit-launch: $pass passed, $fail failed"
[ "$fail" -eq 0 ]
