#!/usr/bin/env bash
# kit-launch.sh — the project picker behind your start word (orcastration-kit).
#
# kit-word.sh install <word> makes <word> run this. It lists the projects in your projects folder;
# picking one with the kit set up (docs/orchestration/ORCHESTRATION.md) offers its team
# (scripts/start-team.sh) or one plain Claude chat there. Picking one without the kit offers to set
# it up (/orcastration-kit:kit-init) or open a plain Claude chat. [n] makes a new project.
# The menu's second line names the installed kit and its version.
#
# Usage: kit-launch.sh [project]      a name in the projects folder skips the menu
#        kit-launch.sh --list         the projects and whether each has the kit, then exit
#        kit-launch.sh news           run news_cmd (below), then exit
# Settings, in ${KIT_STATE_DIR:-~/.orcastration-kit}/launcher.conf (key=value; kit-word.sh writes it):
#   projects_dir=~/projects           where projects live (default ~/projects)
#   before_start=~/bin/trust.sh       optional: a command run before anything starts in a folder, with the
#                                     folder as its last argument (e.g. to mark it trusted in Claude Code)
#   header_cmd=~/bin/kit-status.sh    optional: a command whose first output line replaces the kit/version
#                                     line (e.g. to add your own notes about the kit); 3 s limit
#   news_cmd=~/bin/kit-news.sh        optional: what `<word> news` runs
#   update_cmd=~/bin/kit-update.sh    optional: the menu gains [u] update the kit, which runs it in this
#                                     terminal (e.g. a Claude chat that runs /orcastration-kit:kit-update);
#                                     exit 2 from it means "nothing to update": the menu stays open
#   chat_args=--model sonnet          optional: extra claude arguments for [c] one chat
#   labels=web:Site,api:Backend       optional: the name the menu shows for a project folder (folder:label, comma-
#                                     separated); a named start takes the folder or the label. Only the menu's text
#                                     changes: the folder, its board and its sessions keep the folder's name
#   chores_cmd=~/bin/chores.sh        optional: housekeeping that shows only when due. The menu runs
#                                     `<cmd> --short` (3 s limit); a line from it adds [w] <that line>, and
#                                     [w] runs `<cmd> --run` in this terminal (exit 2 = nothing to do: the
#                                     menu stays open). No line, no [w].
#   chat_cmd=~/bin/my-claude          optional: the command that starts Claude for [c] one chat and for
#                                     kit-init (default: claude), e.g. your own wrapper that picks an account
#   accounts_cmd=~/bin/accounts.sh    optional: every start from this menu (team, chat, kit-init, [u], [w])
#                                     first asks which Claude account to use and waits for the answer. The
#                                     command prints one account per line: its config directory (`-` = the
#                                     default account, CLAUDE_CONFIG_DIR unset), optionally a tab and a note
#                                     (e.g. whether it has room); 5 s limit. The team gets --account <dir> (the
#                                     default: --account 1); the others run with CLAUDE_CONFIG_DIR=<dir> (the
#                                     default: unset) and KIT_ACCOUNT_PICKED=1, so a wrapper that picks accounts
#                                     itself leaves the choice alone. No line printed, no question.
# Folders ending in -Test (trial copies), folders starting with _ (e.g. _archive), git worktrees (a .git
# file, not a folder: a sibling's working copy of another project) and the kit's own folder are not listed.
# Exit 0 done or quit, 1 no such project, 64 usage.
set -uo pipefail

KIT="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.." && pwd)"
STATE="${KIT_STATE_DIR:-$HOME/.orcastration-kit}"
CONF="$STATE/launcher.conf"

conf() {  # <key> -> its value, ~ expanded; '' when unset
  [ -f "$CONF" ] || return 0
  local v; v="$(sed -n "s/^[[:space:]]*$1[[:space:]]*=[[:space:]]*//p" "$CONF" | tail -1 | sed 's/[[:space:]]*$//')"
  case "$v" in "~"|"~/"*) v="$HOME${v#\~}" ;; esac
  printf '%s' "$v"
}
PROJECTS="$(conf projects_dir)"
if [ -z "$PROJECTS" ]; then PROJECTS="$HOME/projects"; fi
WORD="$(conf word)"; [ -n "$WORD" ] || WORD="kit"

has_kit() { [ -f "$1/docs/orchestration/ORCHESTRATION.md" ]; }

kit_version() {  # the installed kit's version, from its plugin manifest
  sed -n 's/^[[:space:]]*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$KIT/.claude-plugin/plugin.json" 2>/dev/null | head -1
}

kit_line() {  # header_cmd's first line, else "orcastration-kit <version>"
  local hc line=""; hc="$(conf header_cmd)"
  if [ -n "$hc" ]; then
    local -a cmd; read -ra cmd <<<"$hc"
    if command -v timeout >/dev/null 2>&1; then line="$(timeout 3 "${cmd[@]}" 2>/dev/null | head -1)"
    else line="$("${cmd[@]}" 2>/dev/null | head -1)"; fi
  fi
  [ -n "$line" ] || line="orcastration-kit $(kit_version)"
  printf '%s' "$line"
}

# run <dir> <command...>: start it in <dir>, in this terminal. KIT_LAUNCH_DRY=1 prints it instead (tests).
run() {
  local dir="$1" before; shift
  before="$(conf before_start)"
  if [ -n "${KIT_LAUNCH_DRY:-}" ]; then
    [ -z "$before" ] || printf 'BEFORE %s %s\n' "$before" "$dir"
    printf 'RUN in %s: %s\n' "$dir" "$*"; return 0
  fi
  cd "$dir" || { echo "cannot enter $dir" >&2; return 1; }
  if [ -n "$before" ]; then
    local -a cmd; read -ra cmd <<<"$before"
    "${cmd[@]}" "$dir" || echo "    (before_start failed: $before)" >&2
  fi
  exec "$@"
}

claude_cmd() {  # chat_cmd's words, each leading ~ expanded (default: claude); word-split on purpose by its callers
  local w out=""
  for w in $(conf chat_cmd); do case "$w" in "~"|"~/"*) w="$HOME${w#\~}" ;; esac; out="$out${out:+ }$w"; done
  printf '%s' "${out:-claude}"
}

ACCT=()  # the account picked for this start: () none asked, else (<config dir>)
ask_account() {  # accounts_cmd's list, then the human's pick into ACCT; 2 = back, 1 = no input
  ACCT=()
  local ac out l a i d; ac="$(conf accounts_cmd)"; [ -n "$ac" ] || return 0
  local -a cmd lines=(); read -ra cmd <<<"$ac"
  if command -v timeout >/dev/null 2>&1; then out="$(timeout 5 "${cmd[@]}" 2>/dev/null)"; else out="$("${cmd[@]}" 2>/dev/null)"; fi
  while IFS= read -r l; do [ -n "$l" ] && lines+=("$l"); done <<<"$out"
  [ "${#lines[@]}" -gt 0 ] || return 0
  echo "    Which account?"
  for i in "${!lines[@]}"; do
    d="${lines[i]%%$'\t'*}"; l=""; case "${lines[i]}" in *$'\t'*) l="   ${lines[i]#*$'\t'}" ;; esac
    [ "$d" != - ] || d="the default account"
    printf '      [%d] %s%s\n' "$((i+1))" "${d/#$HOME/\~}" "$l"
  done
  while :; do
    read -r -p "    Account [1-${#lines[@]}], [b] back : " a || return 1
    a="$(printf '%s' "$a" | tr -d '[:space:]')"
    case "$a" in [bB]|"") return 2 ;; esac
    if [[ "$a" =~ ^[0-9]{1,4}$ ]]; then a=$((10#$a)); fi   # 08 is eight, never a bad octal number
    if [[ "$a" =~ ^[0-9]+$ ]] && [ "$a" -ge 1 ] && [ "$a" -le "${#lines[@]}" ]; then ACCT=("${lines[a-1]%%$'\t'*}"); return 0; fi
    echo "    Pick a number from the list, or b."
  done
}
acct_env() {  # the env prefix for a start on the picked account (none when nothing was picked)
  [ "${#ACCT[@]}" -gt 0 ] || return 0
  if [ "${ACCT[0]}" = - ]; then printf 'env\n-u\nCLAUDE_CONFIG_DIR\nKIT_ACCOUNT_PICKED=1\n'
  else printf 'env\nCLAUDE_CONFIG_DIR=%s\nKIT_ACCOUNT_PICKED=1\n' "${ACCT[0]}"; fi
}

claude_start() {  # <project> [claude args...]: chat_cmd on the picked account, after the account question
  local p="$1"; shift
  ask_account || return $?
  local -a pre=(); mapfile -t pre < <(acct_env)
  run "$p" ${pre[@]+"${pre[@]}"} $(claude_cmd) "$@"
}

label_of() {  # <project dir>: its labels= name, else the folder name
  local b l pair; b="$(basename "$1")"; l=""
  IFS=',' read -ra pairs <<<"$(conf labels)"
  for pair in ${pairs[@]+"${pairs[@]}"}; do
    [ "${pair%%:*}" = "$b" ] && [ -n "${pair#*:}" ] && [ "$pair" != "${pair#*:}" ] && l="${pair#*:}"
  done
  printf '%s' "${l:-$b}"
}
folder_of_label() {  # <label>: the folder name labels= gives it, else nothing
  local pair; IFS=',' read -ra pairs <<<"$(conf labels)"
  for pair in ${pairs[@]+"${pairs[@]}"}; do
    if [ "$pair" != "${pair#*:}" ] && [ "${pair#*:}" = "$1" ]; then printf '%s' "${pair%%:*}"; return 0; fi
  done
  return 0
}

chat() {  # <project>: one plain Claude chat, with chat_args= when set
  local -a extra=(); read -ra extra <<<"$(conf chat_args)"
  claude_start "$1" ${extra[@]+"${extra[@]}"}
}

start_team() {  # <project>
  local p="$1" st="$1/scripts/start-team.sh"
  ask_account || return $?
  local -a acct=(); [ "${#ACCT[@]}" -eq 0 ] || acct=(--account "${ACCT[0]}")
  [ "${acct[1]:-}" != - ] || acct=(--account 1)
  echo "==> $(label_of "$p"): starting its team"
  # The project's own copy first: it is the version the project's gate was run against.
  if [ -f "$st" ]; then run "$p" bash "$st" ${acct[@]+"${acct[@]}"}
  else run "$p" bash "$KIT/scripts/start-team.sh" --repo "$p" ${acct[@]+"${acct[@]}"}; fi
}

team_or_chat() {
  local p="$1" a=""
  read -r -p "    [t] team   [c] one Claude chat   [b] back : " a || return 1
  case "$(printf '%s' "$a" | tr -d '[:space:]')" in
    [tT]) start_team "$p" ;;
    [cC]) chat "$p" ;;
    [bB]|"") return 2 ;;
    *) echo "    Pick t, c, or b."; return 2 ;;
  esac
}

set_up_or_chat() {
  local p="$1" a=""
  echo "==> $(label_of "$p") does not have the kit set up yet."
  read -r -p "    [s] set it up now   [c] just open a Claude chat there   [b] back : " a || return 1
  case "$a" in
    [sS]*) claude_start "$p" "/orcastration-kit:kit-init" ;;
    [cC]*) chat "$p" ;;
    *) return 2 ;;
  esac
}

update_kit() {  # runs update_cmd= in this terminal (KIT_LAUNCH_DRY=1 prints it); 2 = nothing to update
  local -a cmd pre=(); read -ra cmd <<<"$(conf update_cmd)"
  ask_account || return 2; mapfile -t pre < <(acct_env)
  if [ -n "${KIT_LAUNCH_DRY:-}" ] && [ -z "${KIT_LAUNCH_RUN_UPDATE:-}" ]; then printf 'UPDATE %s\n' "${pre[*]}${pre[*]:+ }${cmd[*]}"; return 0; fi
  ${pre[@]+"${pre[@]}"} "${cmd[@]}"
}

chores_line() {  # chores_cmd --short's first line ('' when unset, silent or slow)
  local cc line=""; cc="$(conf chores_cmd)"; [ -n "$cc" ] || return 0
  local -a cmd; read -ra cmd <<<"$cc"
  if command -v timeout >/dev/null 2>&1; then line="$(timeout 3 "${cmd[@]}" --short 2>/dev/null | head -1)"
  else line="$("${cmd[@]}" --short 2>/dev/null | head -1)"; fi
  printf '%s' "$line"
}

run_chores() {  # runs chores_cmd --run in this terminal (KIT_LAUNCH_DRY=1 prints it); 2 = nothing to do
  local -a cmd pre=(); read -ra cmd <<<"$(conf chores_cmd)"
  ask_account || return 2; mapfile -t pre < <(acct_env)
  if [ -n "${KIT_LAUNCH_DRY:-}" ] && [ -z "${KIT_LAUNCH_RUN_CHORES:-}" ]; then printf 'CHORES %s --run\n' "${pre[*]}${pre[*]:+ }${cmd[*]}"; return 0; fi
  ${pre[@]+"${pre[@]}"} "${cmd[@]}" --run
}

open_project() { if has_kit "$1"; then team_or_chat "$1"; else set_up_or_chat "$1"; fi; }

new_project() {
  local name="" dir
  read -r -p "    New project name: " name || return 1
  case "$name" in ""|*/*|.*) echo "    Not a usable folder name: '$name'"; return 2 ;; esac
  dir="$PROJECTS/$name"
  [ ! -e "$dir" ] || { echo "    $dir already exists"; return 2; }
  ask_account || return $?   # before the folder exists, so [b] leaves nothing behind
  local -a pre=(); mapfile -t pre < <(acct_env)
  mkdir -p "$dir" && git -C "$dir" init -q && echo "==> made $dir (a new git repo)"
  run "$dir" ${pre[@]+"${pre[@]}"} $(claude_cmd) "/orcastration-kit:kit-init"
}

PROJ=()
list_projects() {
  PROJ=()
  local d
  [ -d "$PROJECTS" ] || return 0
  while IFS= read -r -d '' d; do
    case "$d" in *-Test) continue ;; esac
    [ -f "$d/.git" ] && continue
    [ "$(cd "$d" && pwd -P)" = "$(cd "$KIT" && pwd -P)" ] && continue
    PROJ+=("$d")
  done < <(find "$PROJECTS" -mindepth 1 -maxdepth 1 -type d ! -name '.*' ! -name '_*' -print0 | sort -z)
}

list_projects
case "${1:-}" in
  -h|--help) sed -n '2,/^# Exit /p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
  --list)
    for d in "${PROJ[@]+"${PROJ[@]}"}"; do if has_kit "$d"; then echo "kit  $(basename "$d")"; else echo "-    $(basename "$d")"; fi; done
    exit 0 ;;
  news)
    nc="$(conf news_cmd)"
    [ -n "$nc" ] || { echo "No news command set (news_cmd= in $CONF). Installed: orcastration-kit $(kit_version)."; exit 0; }
    read -ra cmd <<<"$nc"; exec "${cmd[@]}" ;;
  -*) echo "usage: kit-launch.sh [project] | --list | news" >&2; exit 64 ;;
  "") ;;
  *)
    p1="$1"; [ -d "$PROJECTS/$p1" ] || p1="$(folder_of_label "$1")"
    [ -n "$p1" ] && [ -d "$PROJECTS/$p1" ] || { echo "no project '$1' in $PROJECTS" >&2; exit 1; }
    open_project "$PROJECTS/$p1"; exit $? ;;
esac

KLINE="$(kit_line)"
while :; do
  echo ""
  echo "  $WORD — pick a project   ($PROJECTS)"
  echo "  $KLINE"
  echo "  ------------------------------------------------"
  [ "${#PROJ[@]}" -gt 0 ] || echo "  (no projects yet)"
  for i in "${!PROJ[@]}"; do
    if has_kit "${PROJ[i]}"; then tag="kit: team or chat"; else tag="no kit yet"; fi
    printf '  [%d] %-28s %s\n' "$((i+1))" "$(label_of "${PROJ[i]}")" "$tag"
  done
  echo "  ------------------------------------------------"
  CHORE="$(chores_line)"
  [ -z "$CHORE" ] || echo "  [w] $CHORE"
  if [ -n "$(conf update_cmd)" ]; then echo "  [n] new project   [u] update the kit   [q] quit"
  else echo "  [n] new project   [q] quit"; fi
  c=""
  read -r -p "  Select: " c || exit 0
  case "$c" in
    [qQ]) exit 0 ;;
    [nN]) new_project; rc=$?; [ "$rc" -eq 2 ] || exit "$rc" ;;
    [uU]) if [ -n "$(conf update_cmd)" ]; then update_kit; rc=$?; [ "$rc" -eq 2 ] || exit "$rc"
          else echo "  Pick a number, n, or q."; fi ;;
    [wW]) if [ -n "$CHORE" ]; then run_chores; rc=$?; [ "$rc" -eq 2 ] || exit "$rc"
          else echo "  Pick a number, n, or q."; fi ;;
    *)
      if [[ "$c" =~ ^[0-9]+$ ]] && [ "$c" -ge 1 ] && [ "$c" -le "${#PROJ[@]}" ]; then
        open_project "${PROJ[$((c-1))]}"; rc=$?; [ "$rc" -eq 2 ] || exit "$rc"
      else
        echo "  Pick a number, n, or q."
      fi ;;
  esac
done
