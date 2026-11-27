#!/usr/bin/env bash
# read-push.sh (orcastration-kit): the READ record, checked when a session pushes to the default branch.
#
# scripts/seat-merge.sh checks the record for the merge it makes itself (require_read). A seat that merges by hand never
# runs it, so hooks/git-guard.sh hands every `git push` it sees to this script, which answers with ONE sentence when the
# push would put commits on the remote's default branch that no OTHER session has reviewed, and with nothing otherwise.
#
#   read-push.sh <cwd> <main checkout>      stdin: the guard's lines, a pair per push, fields separated by the unit
#                                           separator (octal 037):
#     RP-DIRS <git -C value, or empty> [<cd target>...]        RP-ARGS [<word after `push`>...]
#
# On only when the main checkout's docs/orchestration/ORCHESTRATION.md says `require_read: yes` in its seat_merge: block
# (and, as for every git-guard rule, `git_guard: on`).
#
# What counts as reviewed, among the commits between <remote>/<default branch> and what the push would send there:
#   - a commit that carries a READ record written by another session (`scripts/seat-merge.sh --read-pass <branch> <sha>`),
#     and every commit under it: the reviewer read the branch at that sha;
#   - a merge commit: its side is judged commit by commit;
#   - a commit that changes only the seat's own paperwork, the block's `allowed_paths:` (same default as seat-merge.sh);
#   - with `read_paths:` in the block (path prefixes): a commit that changes none of them. Only those paths need a review
#     then, and `allowed_paths` is not consulted (for a project whose small changes land without one).
# Any other commit is named in the answer. The pushing session's own record does not count, and its subagents run inside
# its process, so they count as itself (the session's name is read as seat-merge.sh reads it).
#
# Limits, stated: a push made inside a script, an alias or eval is not seen (the guard's own limit); an edit made inside a
# merge commit is not judged; a reviewed commit landed by cherry-pick or rebase is a NEW sha and needs its own record (land
# it by merge, or the reviewer records the new sha); every session runs as the same user, so a record can be forged on
# purpose. This stops a review that was skipped, not one that was faked.
# It never fails its caller: whatever it cannot work out (no remote-tracking branch, an unknown source, another repo) gets
# no answer. Bash 3.2+.
set -u
cwd="${1:-}"; main="${2:-}"
[ -n "$cwd" ] && [ -d "$cwd" ] && [ -n "$main" ] && [ -d "$main" ] || exit 0
conf="$main/docs/orchestration/ORCHESTRATION.md"
[ -f "$conf" ] || exit 0
conf_get() {  # <key>: every value of the key in the seat_merge: block (the reader of scripts/seat-merge.sh)
  awk -v want="$1" '
    /^seat_merge:[[:space:]]*$/ { on=1; next }
    on && /^[[:space:]]+[a-z_]+:/ {
      line=$0; sub(/^[[:space:]]+/, "", line); k=line; sub(/:.*/, "", k)
      if (k == want) { v=line; sub(/^[a-z_]+:[[:space:]]*/, "", v); sub(/[[:space:]]+$/, "", v); print v }
      next }
    on { on=0 }' "$conf"
}
[ "$(conf_get require_read | tail -n1)" = yes ] || exit 0
ALLOWED="$(conf_get allowed_paths | tail -n1)"
[ -n "$ALLOWED" ] || ALLOWED="docs/orchestration/ docs/timeline/build-log.md docs/AI_CONTEXT.md"
READ_PATHS="$(conf_get read_paths | tail -n1)"
NOTES="refs/notes/read-pass"
SEP=$'\037'

session() {  # the same answer as seat_merge_session in scripts/seat-merge.sh (tests/read-push.test.sh pins the two together)
  [ -z "${SEAT_MERGE_SESSION:-}" ] || { printf '%s' "$SEAT_MERGE_SESSION"; return 0; }
  local p=$$ a n=0
  while [ -n "$p" ] && [ "$p" -gt 1 ] 2>/dev/null && [ "$n" -lt 40 ]; do
    a="$(ps -o args= -p "$p" 2>/dev/null)"
    if [[ "$a" =~ (^|/)claude\ --name\ ([^\ ]+) ]]; then printf '%s' "${BASH_REMATCH[2]}"; return 0; fi   # --name is always first
    if [[ "$a" =~ (^|/)claude(\ |$) ]]; then printf 'claude:%s' "$p"; return 0; fi
    p="$(ps -o ppid= -p "$p" 2>/dev/null | tr -d '[:space:]')"; n=$((n+1))
  done
  printf 'human'
}
ME="$(session)"
[ "$ME" != human ] || exit 0   # a person at a terminal pushes on their own word
COMMON="$(cd "$main" 2>/dev/null && cd "$(git rev-parse --git-common-dir 2>/dev/null)" 2>/dev/null && pwd -P)"
[ -n "$COMMON" ] || exit 0

same_repo() {  # <dir>: a worktree of the main checkout's repository
  local c; c="$(cd "$1" 2>/dev/null && cd "$(git rev-parse --git-common-dir 2>/dev/null)" 2>/dev/null && pwd -P)"
  [ -n "$c" ] && [ "$c" = "$COMMON" ]
}
others_record() {  # <dir> <commit>: a READ record on it that another session wrote
  git -C "$1" notes --ref="$NOTES" show "$2" 2>/dev/null \
    | awk -v me="$ME" '$1 == "READ" && $2 == "PASS" && $3 == "by" && $4 != "" && $4 != me { f = 1 } END { exit !f }'
}
only_allowed() {  # <dir> <commit>: it needs no record. Every path it changes sits under an allowed prefix (a commit with no
  # path counts); with read_paths, no path it changes sits under one of those.
  git -C "$1" diff-tree --no-commit-id --name-only -r --root "$2" 2>/dev/null \
    | awk -v ap="$ALLOWED" -v rp="$READ_PATHS" 'BEGIN { n = split(ap, P, " "); m = split(rp, R, " ") }
        m { for (i = 1; i <= m; i++) if (index($0, R[i]) == 1) bad = 1; next }
        { ok = 0; for (i = 1; i <= n; i++) if (index($0, P[i]) == 1) ok = 1; if (!ok) bad = 1 } END { exit bad }'
}

judge_source() {  # <dir> <remote> <default branch> <source rev>: prints the answer and returns 0 when the push is refused
  local d="$1" r="$2" def="$3" src="$4" base tip range c unread n=0 list="" noted=()
  base="$(git -C "$d" rev-parse -q --verify "refs/remotes/$r/$def^{commit}" 2>/dev/null)" || return 1
  tip="$(git -C "$d" rev-parse -q --verify "$src^{commit}" 2>/dev/null)" || return 1
  [ "$tip" != "$base" ] || return 1
  range="$(git -C "$d" rev-list "$base..$tip" 2>/dev/null)"; [ -n "$range" ] || return 1
  while read -r _ c; do
    [ -n "$c" ] || continue
    case "$SEP${range//$'\n'/$SEP}$SEP" in *"$SEP$c$SEP"*) others_record "$d" "$c" && noted+=("$c") ;; esac
  done < <(git -C "$d" notes --ref="$NOTES" list 2>/dev/null)
  unread="$(git -C "$d" rev-list --no-merges "$tip" --not "$base" ${noted[@]+"${noted[@]}"} 2>/dev/null)"
  for c in $unread; do
    only_allowed "$d" "$c" && continue
    n=$((n+1))
    [ "$n" -le 3 ] && list="$list${list:+; }$(git -C "$d" log -1 --format='%h %s' "$c" 2>/dev/null | tr -d '\000-\037' | cut -c1-70)"
  done
  [ "$n" -gt 0 ] || return 1
  [ "$n" -le 3 ] || list="$list; and $((n-3)) more"
  printf '%s' "This push would put $n commit(s) on $r/$def that no other session has reviewed (require_read: yes in ORCHESTRATION.md): $list. The session that reviewed the branch records its pass with: bash scripts/seat-merge.sh --read-pass <branch> <sha> (a record on a branch tip covers the commits under it). The pushing session's own record does not count. $( if [ -n "$READ_PATHS" ]; then printf '%s' "Only commits that change these paths need a record: $READ_PATHS"; else printf '%s' "Commits that change only these paths need no record: $ALLOWED"; fi )."
  return 0
}

judge_dir() {  # <dir> <remote or empty> <all: 0|1> [<refspec>...]
  local d="$1" r="$2" all="$3"; shift 3
  local cur def s src dst up u
  same_repo "$d" || return 1
  cur="$(git -C "$d" symbolic-ref -q --short HEAD 2>/dev/null || true)"
  if [ -z "$r" ]; then
    r="$(git -C "$d" config "branch.$cur.pushRemote" 2>/dev/null || git -C "$d" config remote.pushDefault 2>/dev/null || git -C "$d" config "branch.$cur.remote" 2>/dev/null || true)"
    [ -n "$r" ] || r=origin
  fi
  if [ -z "$(git -C "$d" config "remote.$r.url" 2>/dev/null)" ]; then   # a URL or a path: the remote that has it, else origin
    s="$r"; r=origin
    for u in $(git -C "$d" remote 2>/dev/null); do [ "$(git -C "$d" config "remote.$u.url" 2>/dev/null)" = "$s" ] && r="$u"; done
  fi
  def="$(git -C "$d" symbolic-ref -q --short "refs/remotes/$r/HEAD" 2>/dev/null || true)"; def="${def#"$r"/}"
  if [ -z "$def" ]; then
    if git -C "$d" rev-parse -q --verify "refs/remotes/$r/main" >/dev/null 2>&1; then def=main
    elif git -C "$d" rev-parse -q --verify "refs/remotes/$r/master" >/dev/null 2>&1; then def=master
    else return 1; fi
  fi
  if [ $# -eq 0 ]; then
    if [ "$all" = 1 ]; then judge_source "$d" "$r" "$def" "refs/heads/$def" && return 0
    elif [ -n "$cur" ] && [ "$cur" = "$def" ]; then judge_source "$d" "$r" "$def" HEAD && return 0
    elif [ -n "$cur" ] && [ "$(git -C "$d" config push.default 2>/dev/null)" = upstream ]; then
      up="$(git -C "$d" rev-parse -q --abbrev-ref "$cur@{upstream}" 2>/dev/null || true)"
      [ "$up" = "$r/$def" ] && judge_source "$d" "$r" "$def" HEAD && return 0
    fi
    return 1
  fi
  for s in "$@"; do
    s="${s#+}"
    case "$s" in
      *:*) src="${s%%:*}"; dst="${s#*:}" ;;
      HEAD|@) src="$s"; dst="$cur" ;;
      *) src="$s"; dst="$s" ;;
    esac
    dst="${dst#refs/heads/}"
    [ -n "$src" ] && [ "$dst" = "$def" ] || continue
    judge_source "$d" "$r" "$def" "$src" && return 0
  done
  return 1
}

judge_push() {  # <RP-DIRS fields> <RP-ARGS fields>
  local IFS="$SEP" a t at skip=0 dd=0 all=0 del=0 tags=0 base="$cwd" dirs=() args=() pos=() cand=() seen="$SEP"
  read -r -a dirs <<<"$1" || true
  read -r -a args <<<"$2" || true
  IFS=$' \t\n'
  for a in ${args[@]+"${args[@]}"}; do
    if [ "$skip" = 1 ]; then skip=0; continue; fi
    if [ "$dd" = 0 ]; then
      case "$a" in
        --) dd=1; continue ;;
        --all|--branches|--mirror) all=1; continue ;;
        --delete|-d) del=1; continue ;;
        --tags) tags=1; continue ;;
        --repo|--push-option|--receive-pack|--exec|-o) skip=1; continue ;;
        -*) continue ;;
      esac
    fi
    [ -n "$a" ] && pos+=("$a")
  done
  [ "$del" = 0 ] || return 1
  if [ "$tags" = 1 ] && [ "${#pos[@]}" -le 1 ]; then return 1; fi   # `git push --tags` with no refspec sends tags only
  # where the push runs: the hook's folder, every `cd` before it, and `git -C`. All are judged; one refusal refuses.
  cand=("$cwd")
  for t in ${dirs[@]+"${dirs[@]:1}"} "${dirs[0]:-}"; do
    [ -n "$t" ] || continue
    case "$t" in "~") t="$HOME" ;; "~/"*) t="$HOME/${t#"~/"}" ;; esac
    for at in "$t" "$base/$t" "$cwd/$t"; do
      case "$at" in /*) ;; *) continue ;; esac
      [ -d "$at" ] || continue
      at="$(cd "$at" 2>/dev/null && pwd -P)" || continue
      base="$at"
      case "$seen" in *"$SEP$at$SEP"*) ;; *) seen="$seen$at$SEP"; cand+=("$at") ;; esac
      break
    done
  done
  for t in "${cand[@]}"; do
    judge_dir "$t" "${pos[0]:-}" "$all" ${pos[@]+"${pos[@]:1}"} && return 0
  done
  return 1
}

dirs_line=""
while IFS= read -r line || [ -n "$line" ]; do
  case "$line" in
    RP-DIRS"$SEP"*) dirs_line="${line#RP-DIRS"$SEP"}" ;;
    RP-ARGS*) rest="${line#RP-ARGS}"; rest="${rest#"$SEP"}"; judge_push "$dirs_line" "$rest" && exit 0; dirs_line="" ;;
  esac
done
exit 0
