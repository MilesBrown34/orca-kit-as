---
name: kit-update
description: Update the installed orchestration kit (and the status HUD) to the newest version the marketplace offers — show what changed, warn that open sessions keep the old version until restarted, run the plugin update on the human's yes, then list kit projects whose copied session scripts are now older and offer to refresh them. Use when the human says "update the kit", "is there a new kit version", "upgrade orcastration-kit".
---

# kit-update

One confirmed update, never an automatic one: open sessions keep the version they started with, so updating under a running team leaves it on mixed versions until each window restarts. The script is `${CLAUDE_PLUGIN_ROOT}/scripts/kit-update.sh` (`run`, `projects`, `refresh`).

## Steps

1. **What changed** — `claude plugin marketplace update <marketplace>` (the part after `@` in `claude plugin list`), then read the newest section of the marketplace copy's `CHANGELOG.md` (the marketplace folder is `installLocation` in `~/.claude/plugins/known_marketplaces.json`) and summarize it in plain words, three lines at most.
2. **Ask once, in plain text:** "Update from <old> to <new> now? Open sessions, this one included, keep <old> until you restart them; a running team keeps working on <old> meanwhile." If a team is mid-task, suggest waiting for a quiet moment.
3. **On yes**, run it without its own question (the human just answered):
   ```bash
   bash "${CLAUDE_PLUGIN_ROOT}/scripts/kit-update.sh" run --yes
   ```
   For a kit installed from a local folder (a `directory` marketplace) add `--reinstall`: Claude Code installs by
   version, so a plain update keeps the old copy when the folder changed without a version bump. `already the newest`
   means nothing new was offered. Report its lines. A failure leaves the old version installed; say so and show the error.
4. **Projects** — the run ends with the projects whose copies of the kit's session scripts (`scripts/start-team.sh` and the others kit-init copies once) differ from the new kit. If it lists any, ask once: "Refresh those copies? No backup copies: git holds the old versions, and a script with edits git does not hold is kept as it is (`KEEP`, exit 3); a kit script the project lacks (`+name`) is added." On yes, for each listed project:
   ```bash
   bash "${CLAUDE_PLUGIN_ROOT}/scripts/kit-update.sh" refresh <project folder>
   ```
   then run that project's gate and commit the refreshed files there by explicit path. A project that edited its copies on purpose: show the difference first and let the human choose.
5. **Close with the restart line:** "Restart open Claude sessions (and the team) to use <new>; `/orcastration-kit:kit-init` in a project adds any new template files it lacks."

## Rules
- Never run the update without the human's yes in this conversation.
- Never refresh a project's scripts without a yes; a `KEEP` file waits for the human (commit or discard its edits), never overwritten.
