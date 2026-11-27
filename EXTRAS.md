# Extras

Every extra this fork adds to Artekka's orchestration kit, as of **v1.0.4** (on Artekka's 0.18.0): 16 in all. Each one is
kept as its own branch (`extra/<id>`) and offered to him on its own; "since" names the release that first carried it.

✨ Feature: something new to use or see · 🐛 Fix: something broken, repaired · 🔧 Update: a change to how the workflow runs.

## Installation settings

- ✨ **Start word**: your start word opens a project menu with the kit's version: start a team, one chat, or set the kit up on a new project; setup asks for the word once per machine; `update_cmd=` adds [u] update the kit; `chat_cmd=` in launcher.conf names the command that starts Claude for [c] one chat and kit-init (default `claude`); `accounts_cmd=` makes every start from the menu ask which account and wait for the answer; reason: no script paths to type (since v1.0.0)
- ✨ **Kit update**: `/orcastration-kit:kit-update` and `scripts/kit-update.sh`: summarize what changed, update the kit and the status bar on a yes, warn that open sessions keep the old version, list projects whose copied scripts are older and refresh them (adding the ones a project lacks) (since v1.0.0)
- ✨ **Account hooks**: optional `pick-account` and `pre-launch` executables in the kit home's `hooks/` folder: a team start or helper restart with no `--account` asks `pick-account` (a restart passes the account it was on); `pre-launch` runs before every claude start with that start's account; a hand-off file may carry `resume=<session id>` to reopen the same conversation, e.g. on another account. No hooks = no change (since v1.0.4)

## Status bar

- ✨ **Status bar**: the status bar as one extra: a setup page (numbered picture, pop-ups, one Done press; opens at kit-init) to pick what is shown; session rows grouped under their orchestrator (`[+]`), your own session in blue; a project key with short names; alerts on the right, most urgent first; chips for each program a session drives (Blender, Godot, Gemini, any Windows program; ComfyUI's queue) and for the live version from the board's `DEPLOY FREE (live <version>)` line; a ◔ state for a session whose background work still runs; the pane shows the same keys as the band and its icon is a setting (koi or helmet); host commands run from the home folder, so a removed worktree cannot break the hook (since v1.0.0)

## Tests, gates and guards

- 🔧 **Skill checks**: `tests/skills-lint.test.sh` refuses a skill or agent with a wrong name, a missing or over-long description, a cited file that does not exist, or a personal home path (`KIT_PRIVATE_WORDS=<file>` adds a word list); `scripts/skill-usage.py <log folder>` shows which kit skills a project's sessions ran (since v1.0.0)
- ✨ **Secrets guard**: a `never_read:` list in ORCHESTRATION.md → Secrets makes the kit's hook refuse reading, searching or naming those paths (Read, Grep, Bash) and send the session to the human; no list, no guard; `allow_read:` lets ONE file through by exact path (in Bash only as `NAME=<file> <program>`, `export NAME=<file>; <program>` or `cat <file> | wc -c`); paths are compared normalized (`//`, `..`, `${HOME}`, quoted or joined words, `cd` targets), and a relative path with no known folder is refused; reason: a key store stays out of a session's reach (since v1.0.1)
- ✨ **Force-push guard**: the git guard also refuses a force-push (`-f`, `--force`, `--force-with-lease`, `--mirror`, a `+branch` refspec; push a new branch instead), `<cmd>; git commit` (a red gate still commits; use `&&`) and `git reset --soft origin/…` (reverts what main gained); a human can still run them in their own terminal (since v1.0.2)
- 🔧 **Falsify checklist**: the falsify skill gets a "Before a result counts" checklist (the break removes or changes the guarded line, moved the value the check reads, the selection was not empty, the prediction names the guard's own failure line, it ran in the gate's mode, the full log is scored, a calibrated check) and four break designs (one per side and path, mutate the guarded value itself, flip the policy constant, paste the guard onto the other kind); reason: a break that changes nothing proves nothing (since v1.0.2)
- ✨ **Gate log evidence**: `gate-throttle.sh --log` refuses a tree with uncommitted or untracked paths (exit 65), voids a run whose tree changed while it ran (exit 66), and says KILLED WHILE QUEUED when killed before the command ran; reason: a gate log must name the tree it tested (since v1.0.4)
- ✨ **Hook time test**: `tests/hook-time.test.sh` times every shipped PreToolUse hook on large inputs against half its limit; reason: a hook past its limit lets the call run unchecked (since v1.0.4)

## Seat, verifier and lessons

- 🔧 **Lessons from the checks**: lessons 61–151 in docs/LESSONS.md (73 live, 18 kept as "Retired, see" lines), the originals unchanged, additions to them after a PRS stamp; the `lessons-clean` skill folds the lines sessions submit under `## Submitted` into numbered lessons (condensed once, never reworded later) and asks the human for lessons to add; `tests/lessons-clean.test.sh` checks the file's shape (since v1.0.0)
- 🔧 **Rules by path and a review checklist**: conventions that bind only some files go in `.claude/rules/<area>.md` with a `paths:` list (loaded only when a session touches a matching file), named on each brief and read by the verifier at origin/main; ORCHESTRATION.md gets a Review checklist that retro appends to and the verifier checks on every row (since v1.0.1)
- 🐛 **Lean board**: a builder's start carries only the seat's live banner (cut at the next heading or 6000 characters); at every seat start the rows earlier seats closed move verbatim to the board archive; the brief template gets a `builds on` line; reason: closed rows on the board are re-read by every session and can pass for current (since v1.0.2)
- 🔧 **Lesson homes**: repeated lessons live in the skill and template text read at that step (board, orchestrate, orient-brief, reconcile, the brief template); a restarted builder's brief carries its row's STATUS.md; reason: a lesson is read where it applies (since v1.0.3)
- 🐛 **Train skills stage by path**: the audit-train and assemble-train regen check stages changes by path (`git ls-files -mo --exclude-standard -z | git update-index --add --remove -z --stdin`), not with `git add -A`; reason: the kit's git guard refuses `git add -A` (since v1.0.4)

## Start and setup

- ✨ **Sweep add-on**: the scheduled disk sweep runs an optional executable last, `disk-sweep-extra --dry-run|--apply <main checkout>` in the kit home's `hooks/` folder (900 s limit; its lines join the report, `freed <KB> <what>` counts toward the total, its exit code never fails the sweep); reason: a machine's own cleanup runs under the sweep's switch, lock, schedule and first-run dry run (since v1.0.4)
