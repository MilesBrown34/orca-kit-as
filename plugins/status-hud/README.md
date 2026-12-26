# Status HUD

A Claude Code mod that shows, pixel-style in the terminal, what every session is doing and how loaded the machine is.
It is project-agnostic: it knows nothing about any repo until you configure it.

It ships with the orchestration kit as an **optional** component: `/orcastration-kit:kit-init` asks whether to install it (default No), and you can add or remove it any time — just ask Claude.
This copy was renamed from the upstream HUD's `gameMode*` keys to `quietMode*` (and its slash command to `/hud quiet`) to match the kit's quiet mode; an install configured with the old keys must be reconfigured.

Two looks, one setting (`variant`):

- **band**: a framed band of up to 10 rows above the prompt. Host meters on the left, one row per session on the right, mode chips along the bottom.
- **pane**: a side pane about 60 columns wide with a half-block sprite header, bigger meters, a load graph, a clickable session list and the selected session's detail.

Only the sessions named in `showForNames` (default `Orca`, the kit's default seat; kit-init sets it to yours) draw it; every other session still runs the mod and writes its heartbeat, so the shown HUD lists all of them. `/hud band` or `/hud pane` in a hidden session shows it there until that session ends.

**Groups layout** (`layout: groups`):

- **band**: up to 12 rows. One column of session rows (7 shown; `[▼ N more]` / `[▲ N above]` under it scroll 3 rows a click), a narrow PROJECTS column on the right (its title on the top border above it), the keys (CONTEXT, then STATUS) on the top border over the sessions. A console with 10 or 11 rows shows 5 or 6 session rows. When the top border cannot hold the keys, parts go in this order: the account counts, the STATUS key, the CONTEXT key; the PROJECTS title stays.
- **pane**: adds a KEY section (context colors, busy/idle marks, projects); like Artekka's pane, the one context line under the rows is the selected row's.
- **Orchestrator groups**: the session whose name is its project's `seat:` (the team block in `docs/orchestration/ORCHESTRATION.md`) is that project's orchestrator. Its row starts with `[+]`; a click opens its group, `[-]`, with the project's other sessions beneath it (builders first, then `v<N>-` verifiers); names are not indented, and the name, the model column and everything after it line up on every row. Groups start closed, more than one can be open, and the open set is per session. A chat with no orchestrator running sits at the top, with no toggle. A hidden worker past the report mark still raises the `≥350K` alert chip. A session's project is the main checkout of its directory (a sibling in its own worktree counts).
- **Projects key**: up to three projects with an orchestrator running, as the suffix of its name (`Hub-MA` gives `MA`) and a short name from `projectNamesFile` (lines `<project folder> <short name>`, `#` comments; a project listed twice or a line that is not two words refuses the whole file, said once on the status line), else the folder name.
- **Chips**: the session count and the other information from the left, the alerts against the right edge (on a row of their own in the pane), most urgent first. The name of the session you are in is blue.

Switch while running with `/hud band`, `/hud pane` or `/hud off`. The choice is remembered across sessions. `/hud quiet` toggles the kit's quiet mode, `/hud enlist` the second machine's switch. `/hud` alone prints a one-line summary.

## What it shows

- **Every session**: name, account dot (blue = account 1, purple = account 2), context bar and size, busy/shell/idle glyph, and the last tool or prompt as the activity line.
  Colors: green below the amber mark, amber from it, red from the report mark. Every color has a second cue: `~` after the size at amber, `!` at red.
  A session that crosses the report mark **flashes red** for `flashSeconds`.
- **Host**: CPU load against the thread count (with sparkline), RAM, disks, GPU utilization and temperature, VRAM.
- **Windows commit limit** (WSL): amber at `commitWarnPct`, red at `commitCritPct`. This is a real failure mode: Windows hits its commit limit and stops the WSL VM while the Linux side looks fine, with nothing logged inside Linux.
- **Chips**: WORK/QUIET (shown only where the kit's quiet-mode script exists; clickable when both commands are configured; red `failed` for a minute after a failed press), ENLIST/HOME (the second machine's switch, shown only where the kit's enlist script exists and a second machine is named, by `KIT_SECOND_HOST` or the team block's `second_host`; `ENLIST 2h10` shows the time left on a limited enlistment), commit warning, sessions over the report mark, load high, session count.
- **Activity** (each part off until its setting is set):
  - `backgroundState: true`: a session whose turn ended while background work it started still runs shows `◔` bg (it can be talked to but is not done) and `bg: <first job> +N` as its activity, followed by the tracked programs it is running, e.g. `· godot ×2`.
  - `trackApps` or `autoWindowsApps`: one chip per tracked program while it runs (`blender ×2: Mars +1`: the sessions that started and are waiting on it, `+N` for copies no session claims, e.g. ones opened by hand; `running` when none does). `comfyUrl`: ComfyUI's queue while it has jobs.
  - `boardFile`: the project's live version (`live v1.4.2`, from the board's `DEPLOY FREE (live v1.4.2)` line; none recorded, no chip).

## How it works

Every session that runs the mod reports itself and reads everyone else, through plain files in the status directory (default `~/.claude-status-hud`):

| File | Written by | Holds |
|---|---|---|
| `sessions/<id>.json` | each session, every `refreshSeconds` | name, model, account, context used and window, state, activity |
| `host.json` | whichever session finds it older than 5 s | load, RAM, disks, GPU, commit, history for the sparklines |

- **Privacy.** The activity line is the tool's own description (or just its name), never your prompt text, a raw command, a file path or a URL. The status directory is created `0700` and its files `0600`; a directory that already exists (say you point `statusDir` at a shared folder) keeps its mode.
- A session is **gone** after `staleSeconds` without a heartbeat and its file is deleted at twice that. A clean exit deletes its own file.
- **One writer for host metrics.** A session that finds `host.json` stale takes a `mkdir` lock (atomic), runs one shell script for `/proc/loadavg`, `nproc`, `/proc/meminfo`, `df` and `nvidia-smi`, writes the result via tmp file and `mv`, and releases. The others skip. The lock holds an owner token and its start time; only its owner releases it, and a lock older than 60 s (longer than the longest live hold, 25 s) is a dead writer's: one session wins an atomic rename of it and deletes it. Orphaned `.tmp` files are swept after `staleSeconds`.
- The Windows commit reading runs `commitCmd` (about a second) at most every `commitSeconds`.
- The CPU temperature runs `cpuTempCmd` at most every `cpuTempSeconds`; with a reading the CPU line shows `load  temp°C` (the thread count is in the HOST title).
- **Drawing reads state only.** A timer fills the state from the files; the band and pane never shell out or touch the disk when they draw.
- A session's name comes from its `--name` argument and its account from `CLAUDE_CONFIG_DIR`, both read off the parent `claude` process once at start. Override with the `sessionName` option or the `CLAUDE_HUD_NAME` env var.

## Install

With the orchestration kit (recommended): run `/orcastration-kit:kit-init` and answer Yes to the Status HUD question, or ask Claude to "install the status HUD". That runs, for each account the team uses:

```bash
claude plugin install status-hud@artekka-kits --scope project
claude plugin configure status-hud@artekka-kits --values-stdin <<'JSON'
{ "showForNames": "<your seat name>" }
JSON
```

By hand, without the kit's marketplace:

```bash
# one session, for trying it
claude --plugin-dir /path/to/plugins/status-hud

# every session, without installing: add this to the env block of ~/.claude/settings.json
# (and of each extra account's settings.json, e.g. ~/.claude-acct2/settings.json)
CLAUDE_CODE_PLUGIN_DIRS=/path/to/plugins/status-hud
```

The `env` route is a settings edit, so do it deliberately; nothing in the kit makes it for you.

## Configure

All options are `userConfig` fields, shown in `/config` and stored under `pluginConfigs` in settings. To set several at once without editing JSON by hand:

```bash
claude plugin configure status-hud@artekka-kits --values-stdin <<'JSON'
{
  "variant": "band",
  "contextAmberMark": "300000",
  "contextReportMark": "350000",
  "flashSeconds": "6",
  "commitWarnPct": "85",
  "commitCritPct": "95",
  "mounts": "/",
  "staleSeconds": "120",
  "showForNames": "Orca",
  "quietModeFlagFile": "~/.orcastration-kit/runtime/quiet-mode",
  "quietModeOnCmd": "bash scripts/quiet-mode.sh on",
  "quietModeOffCmd": "bash scripts/quiet-mode.sh off"
}
JSON
```

Installed from the kit's marketplace the id is `status-hud@artekka-kits`; loaded with `--plugin-dir` or `CLAUDE_CODE_PLUGIN_DIRS` it is `status-hud@inline`. A second account needs its own run: `CLAUDE_CONFIG_DIR=~/.claude-acct2 claude plugin configure ...` (kit-init does this for every logged-in `~/.claude-acctN`).

If you edit settings JSON by hand instead, write numbers as numbers (`"contextReportMark": 350000`): a string in a number field stops the module from loading.

The quiet-mode values above are the defaults: the flag file the kit's `scripts/quiet-mode.sh` writes (under `KIT_RUNTIME_DIR` if you set it, else `~/.orcastration-kit/runtime`), and its on and off commands, which run in the session's directory (your repo).

| Option | Default | Meaning |
|---|---|---|
| `variant` | `band` | `band`, `pane` or `off`. `/hud` changes it at run time. |
| `hideItems` | (none) | Comma-separated item ids to switch off; see Items below. |
| `paneIcon` | `helmet` | The pane's sprite: `helmet` or `koi`. |
| `contextAmberMark` | 300000 | Tokens at which a session turns amber. |
| `contextReportMark` | 350000 | Tokens at which it turns red and flashes. Raise or lower it to taste. |
| `flashSeconds` | 6 | Flash length after crossing the report mark. 0 turns the flash off. |
| `commitWarnPct` / `commitCritPct` | 85 / 95 | Windows commit amber and red levels. |
| `commitCmd` | PowerShell one-liner | Prints `<limitKB> <freeKB>`. Empty disables the commit reading (not on WSL). |
| `commitSeconds` | 30 | Minimum seconds between commit readings. |
| `cpuTempCmd` | Linux sensor, else MSI Afterburner's shared readings on Windows | Prints the CPU temperature in °C. On WSL it needs MSI Afterburner running on Windows with CPU temperature in its monitoring list; a reading older than 30 seconds counts as none. Empty disables it. |
| `cpuTempSeconds` | 15 | Minimum seconds between CPU temperature readings. |
| `mounts` | `/` | Comma-separated mount points for the disk meters. |
| `showForNames` | `Orca` | Comma-separated session names that draw the HUD (exact, case-sensitive). Empty shows it in every session. kit-init sets your seat. |
| `statusDir` | `~/.claude-status-hud` | Shared directory. All sessions must use the same one. |
| `sessionName` | (detected) | Override the detected session name. |
| `backgroundState` | false | Show `◔` bg and the job for a session whose turn ended while its background work still runs (else `○` idle). |
| `trackApps` | (none) | Programs that get a chip while running (see Activity), e.g. `blender,godot,gemini`. `label=name` matches another file name. Empty: no program chips. |
| `autoWindowsApps` | false | Any Windows program a session starts and waits on gets a chip under its own name (`krita`, `godot` from `Godot_v4.7-stable_win64.exe`), listed or not. |
| `ignoreApps` | `cmd,powershell,curl,tasklist,…` | Windows programs that never get a chip of their own (helpers run all the time). |
| `windowsAppsCmd` | tasklist one-liner | Prints Windows' running programs (CSV), so programs started outside a session count too. Empty skips Windows. |
| `comfyUrl` | (none) | A ComfyUI server (e.g. `http://127.0.0.1:8188`); its queue gets a chip while it has jobs. Asked through Windows' own curl on WSL (a server on Windows is out of WSL's reach). Empty skips it. |
| `boardFile` | (none) | The project's board, e.g. `docs/orchestration/AGENT_BOARD.md`; the live version comes from its DEPLOY slot line. The last one read is kept in the status dir, so a board rewrite that drops the line does not blank the chip. |
| `refreshSeconds` | 3 | Heartbeat and redraw interval. |
| `staleSeconds` | 120 | When a silent session counts as gone. |
| `layout` | `classic` | `classic` (the looks above) or `groups` (see Groups layout). |
| `projectNamesFile` | `~/.orcastration-kit/hud-projects.conf` | Short names for the groups layout's projects key (see Groups layout). |
| `cpuRedLoad` | 0 | Load at which CPU turns red. 0 means 90% of the thread count. |
| `quietModeFlagFile` | `~/.orcastration-kit/runtime/quiet-mode` | If this file exists, quiet mode is on (cheap check, preferred). A leading `~` means your home. |
| `quietModeStatusCmd` | (none) | Alternative, used when the flag file is empty: exit code 0 means on. |
| `quietModeOnCmd` / `quietModeOffCmd` | `bash scripts/quiet-mode.sh on` / `off` | Run by the Quiet Mode chip and `/hud quiet`. Both are needed for the chip to be clickable. |
| `quietModeRequiresFile` | `scripts/quiet-mode.sh` | The chip shows only when this file exists in the session's directory (or quiet mode is already on). Empty always shows it. |
| `helpOnHover` | `false` | The pane's explanation text (what the WORK/QUIET chip does) leaves the MODE section: it is drawn at the bottom of the pane, only while the pointer is on a chip that can be pressed. Needs a terminal that reports the pointer; `/hud help` always prints the text. |
| `enlistFlagFile` | `~/.orcastration-kit/runtime/enlist` | The flag the kit's `scripts/enlist.sh` writes, read every refresh (cheap check, preferred): enlisted or not, and until when. A leading `~` means your home. |
| `enlistStatusCmd` | (none) | Alternative, used when the flag file is empty: exit code 0 means enlisted, e.g. `bash scripts/enlist.sh status --short`. |
| `enlistOnCmd` / `enlistOffCmd` | `bash scripts/enlist.sh on` / `off` | Run by the ENLIST/HOME chip and `/hud enlist`. Both are needed for the chip to be clickable. `bash scripts/enlist.sh on 4` enlists for 4 hours at a time. |
| `enlistRequiresFile` | `scripts/enlist.sh` | The chip shows only when this file exists in the session's directory and a second machine is named: `KIT_SECOND_HOST` (every project) or the team block's `second_host` (or the machine is already enlisted). Empty always shows it. |

**What the ENLIST/HOME chip does and when you'll see it:** The chip is the switch for the kit's second machine. HOME (the default) keeps every new session and job on this machine, and the second machine is not even asked for its load; ENLIST lets `scripts/where-to-run.sh` place new ones there by load, as `scripts/enlist.sh on` does (`ENLIST 2h10` counts down an enlistment with an end time; at the end it is HOME again). Sessions already running on the second machine keep running either way. The chip appears only where `scripts/enlist.sh` exists in the session's directory and a second machine is named, by `KIT_SECOND_HOST` for every project or by the team block's `second_host` (or the machine is already enlisted). One machine, no chip. A failed press turns it red with `failed` for a minute, like the quiet chip; `/hud enlist` presses it.

**The same chip on the second machine (`KIT_ENLIST_VIA`, off unless set):** the switch is the main machine's, so chats on the second machine show no chip. Set the environment variable `KIT_ENLIST_VIA` on the second machine to a command that runs the main machine's `scripts/enlist.sh` with the words it is given (`on`, `off`, `flag`) and passes back its output and exit code, and every chat there shows ENLIST/HOME for the main machine's switch, with no script, team block or option needed in the chat's directory. The HUD asks `<command> flag` at most once a minute for all chats together (the answer is kept in `enlist-main.json` in the status directory), a press runs `<command> on` or `<command> off` and asks again, and `HOME ?` or `ENLIST ?` means the main machine did not answer (the last answer is shown, and it is asked again after five minutes or at the next press). The commands run in the chat's directory. A machine that names a second machine of its own (`KIT_SECOND_HOST`) keeps its own switch and ignores the variable.

The Quiet Mode chip is hidden unless a flag file or status command is configured and the script above exists here. It is a button: click it while the band has focus (click the band, or ctrl+x then tab), or use `/hud quiet`. `/hud help` explains it. If you use your own on/off commands, set `quietModeRequiresFile` to an empty value to keep the chip.

**What the WORK/QUIET chip does and when you'll see it:** The chip is a switch for the kit's quiet mode. QUIET holds every NEW test/gate run started through `scripts/gate-throttle.sh` while you use the machine yourself; runs already going finish, and WORK lets new ones start normally. It only helps if your team runs its gate through that throttle, so the chip appears only when `scripts/quiet-mode.sh` exists in the session's directory (or quiet mode is already on). No throttle, no chip. If a press fails, the chip turns red and says `failed` for a minute, and the toast says why. `/hud help` repeats this, and `quietModeRequiresFile` changes the file it looks for (empty always shows the chip).

## Items

Every drawn item has an id for `hideItems`; unknown ids are ignored. `dot` is the account dot at the start of each session row (the row starts two columns earlier without it).

| Area | Ids |
|---|---|
| Host | `host-title`, `cpu`, `history`, `ram`, `win`, `gpu`, `vram`, `disk`, `disk2` |
| Sessions | `sessions-title`, `dot`, `context-key`, `state-key`, `projects-key`, `model`, `bar`, `tokens`, `state`, `activity` |
| Chips | `work-mode`, `count`, `live`, `apps`, `warnings` |

`disk2` is any disk after the first; `warnings` is every alert chip. `live`, `apps` and `projects-key` switch off the live-version chip, the program chips (with the ComfyUI queue) and the groups layout's PROJECTS column where those are drawn.

The setup page (`docs/status-hud-guide.html` in the kit, opened set to your current settings by `bash scripts/hud-guide.sh open`) shows each item numbered on a picture drawn by this plugin's own layout code: point at a number for a pop-up, click it to jump to the item in the list, pick the layout and whether background work shows, keep or remove each item, and press Done. The page is served to this machine only (`scripts/hud-guide-server.py`), so Done saves through `bash scripts/hud-guide.sh apply` (only `layout`, `backgroundState`, `paneIcon` and known `hideItems` ids) for each `--account` it was opened for; `open --file` opens it as a plain file instead, where Copy my choices gives one line to paste to Claude; `open --try` is the same page in try mode, where Done only shows what it would save and no setting changes. After a layout change, rebuild the page with `bash scripts/hud-guide.sh build` (node 22.18 or later; `tests/hud-guide.test.sh` fails while it is out of date).

## Develop

```bash
tsc -p .                              # type-check (the engine lays .claude-plugin/types when it loads the mod)
claude plugin validate .
claude plugin test .
npx tsx scripts/preview.ts band 180   # print the band for sample data; also: pane 60, band 100 10, band 180 10 1
```

Layout and logic are plain modules in `lib/`; `hooks/register.tsx` only wires them to the engine. Tests use fakes for files and processes, plus an engine-level mock world in `tests/world.ts`.

## Limits

- Known issue (accepted): the stale-lock takeover can in theory hit an ABA race: if a writer's lock is judged dead and renamed away at the same instant a new owner takes it, the new owner's run may be removed. The worst case is one missed host reading, since the next refresh simply retries.

- Host readings come from /proc (`/proc/loadavg`, `/proc/meminfo`) plus `nproc`, `df` and `nvidia-smi`, so they work on Linux and WSL. On macOS (no /proc) no host reading is taken: the host meters stay empty, while every session row, context bar and chip works as usual. The GPU meters need `nvidia-smi`.
- Terminal and desktop surfaces only (the engine raises the band there); other surfaces get nothing.
- The Windows commit reading needs WSL interop. On a machine without it, set `commitCmd` empty.
- A peer's context is visible only if that peer runs the mod too; a session without it is absent from the list.
