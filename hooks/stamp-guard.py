#!/usr/bin/env python3
"""Stamp guard: a Claude Code PreToolUse hook that refuses a "now" time stamp typed from memory onto the board, a brief or a status file.

Why: sessions write board, brief and status stamps (`**STATUS 19:40Z`, `- 19:40Z 12-04 ... [a1b2c3]`) from an estimate instead of the
clock, and the guess reads as fact. A guessed "now" runs ahead of the clock often enough to catch it: a stamp more than 10 minutes in
the future cannot be a real event. Past stamps are never refused (they are real events being logged). NO-OP unless the kit's safety
guards are on (hooks/lib/kitgate.py).

What it reads: PreToolUse on Edit, Write and Bash whose target is docs/orchestration/AGENT_BOARD.md, docs/orchestration/briefs/*.md or
a STATUS*.md. Only NEW stamps count:
  - Edit: stamps on lines of new_string that are not lines of old_string;
  - Write: stamps whose text is not already in the file on disk;
  - Bash (the command names a target file): stamp text not already in that file on disk, so an old stamp pasted back as a search key
    (`sed -i`, a `python3 - <<EOF` rewrite) passes.
Stamp shapes: a header (`**STATUS`, `**TAKE-OVER`, `**PAUSE`, `**TEAM`, `### HANDOVER [abc123]`, `RESUME POINT`/`RESUME HERE`,
`seated`, `CLAIMED`, then `H:MM`, optional AM/PM and zone) and a log line (`- H:MM Z|AM PT|PM PT MM-DD ... [abc123]`).
An "x" minute (`19:4x`) counts as the end of its ten minutes (19:49). A stamp with no date is the nearest day. Z/UTC is UTC; PT/PST/PDT
is America/Los_Angeles; a stamp with no zone is refused only when it is ahead read as UTC AND as the machine's local time.
Refused: a permissionDecision "deny" naming the stamp and the clock time now. Anything it cannot read FAILS OPEN (allow).
Seam (tests): STAMP_GUARD_NOW = the clock as Unix seconds (default: the real clock).
Wiring: hooks/hooks.json, PreToolUse with matcher Edit|Write|Bash.
"""
import datetime as dt
import importlib.util
import json
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
AHEAD_S = 10 * 60
MAX_FILE = 8 * 1024 * 1024  # a target file larger than this is not read (allow)
HEADER_RE = re.compile(
    r"(?:\*\*(?:STATUS|TAKE-OVER|PAUSE|TEAM)|### HANDOVER(?: \[[0-9a-f]{6}\])?|RESUME (?:POINT|HERE)[^\n|]{0,30}?|seated ~?|CLAIMED)"
    r" ?(\d{1,2}):([0-5][\dx])(?:\s?([AP]M))?\s?(Z|UTC|PT|PST|PDT)?"
)
# [ \t], not \s, at the line start: `^\s*` spans blank lines, and over 200K newlines it ran past a minute (quadratic)
LOG_RE = re.compile(r"^[ \t]*(?:[-*]|\d+[a-z]?\.)[ \t]+(\d{1,2}):([0-5][\dx])\s?(Z|[AP]M PT)\s+(\d\d)-(\d\d)\b.{0,40}\[[0-9a-f]{6}\]", re.M)
TARGET_FILE_RE = re.compile(r"(?:^|/)(?:docs/orchestration/AGENT_BOARD\.md|docs/orchestration/briefs/[^/]+\.md|STATUS[^/]*\.md)$")
TARGET_CMD_RE = re.compile(r"[\w./~-]*(?:AGENT_BOARD\.md|briefs/[\w.-]+\.md|STATUS[\w.-]*\.md)")
LA = "America/Los_Angeles"


def load_lib(name):
    """A sibling module under hooks/lib, loaded by path (python3 -I keeps this script's directory off sys.path)."""
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, "lib", name + ".py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def zone(name):
    from zoneinfo import ZoneInfo
    return dt.timezone.utc if name == "UTC" else (ZoneInfo(name) if name else dt.datetime.now().astimezone().tzinfo)


def stamps(text):
    """(text, hour, minute, ampm, zone name or None, (month, day) or None) for every stamp shape in `text`."""
    out = []
    for m in HEADER_RE.finditer(text):
        h, mi, ap, z = m.groups()
        zn = {"Z": "UTC", "UTC": "UTC", "PT": LA, "PST": LA, "PDT": LA}.get(z) if z else None
        out.append((m.group(0).strip(), int(h), mi, ap, zn, None))
    for m in LOG_RE.finditer(text):
        h, mi, z, mo, d = m.groups()
        ap = z[:2] if z != "Z" else None
        out.append((m.group(0).strip()[:60], int(h), mi, ap, "UTC" if z == "Z" else LA, (int(mo), int(d))))
    return list(dict.fromkeys(out))  # a stamp repeated many times is judged once


def when(h, mi, ap, tz, md, now):
    """The stamp as an aware datetime in `tz` (None: not a time). No date: the day nearest `now`."""
    minute = int(mi[0]) * 10 + 9 if mi[1] == "x" else int(mi)
    if ap:
        if not 1 <= h <= 12:
            return None
        h = h % 12 + (12 if ap == "PM" else 0)
    if h > 23:
        return None
    local_now = now.astimezone(tz)
    if md:
        best = None
        for y in (local_now.year - 1, local_now.year, local_now.year + 1):
            try:
                c = dt.datetime(y, md[0], md[1], h, minute, tzinfo=tz)
            except ValueError:
                continue
            if best is None or abs(c - now) < abs(best - now):
                best = c
        return best
    base = dt.datetime(local_now.year, local_now.month, local_now.day, h, minute, tzinfo=tz)
    return min((base + dt.timedelta(days=k) for k in (-1, 0, 1)), key=lambda c: abs(c - now))


def ahead(st, now):
    """Seconds the stamp runs ahead of `now` (the least over the zones it may mean), or None when it is not ahead past the limit."""
    _, h, mi, ap, zn, md = st
    gaps = []
    for name in ([zn] if zn else ["UTC", ""]):
        w = when(h, mi, ap, zone(name), md, now)
        if w is None:
            return None
        gaps.append((w - now).total_seconds())
    g = min(gaps)
    return g if g > AHEAD_S else None


def read_file(path):
    try:
        if os.path.getsize(path) > MAX_FILE:
            raise OSError("too large")
        with open(path, encoding="utf-8", errors="replace") as f:
            return f.read()
    except FileNotFoundError:
        return ""


def new_stamps(tool, ti, cwd):
    """The stamps this call adds to a target file ([] when it touches none)."""
    if tool in ("Edit", "Write"):
        path = ti.get("file_path")
        if not isinstance(path, str) or not TARGET_FILE_RE.search(path.replace("\\", "/")):
            return []
        if tool == "Edit":
            new, old = ti.get("new_string") or "", ti.get("old_string") or ""
            if not isinstance(new, str) or not isinstance(old, str):
                return []
            olds = set(old.split("\n"))
            return stamps("\n".join(line for line in new.split("\n") if line not in olds))
        content = ti.get("content")
        if not isinstance(content, str):
            return []
        disk = read_file(path)
        return [s for s in stamps(content) if s[0] not in disk]
    if tool == "Bash":
        cmd = ti.get("command")
        if not isinstance(cmd, str) or not ("AGENT_BOARD" in cmd or "briefs/" in cmd or "STATUS" in cmd):
            return []
        targets = {(m.group(0), cmd[m.start() - 1:m.start()]) for m in TARGET_CMD_RE.finditer(cmd)}
        if not targets:
            return []
        found = stamps(cmd)
        if not found:
            return []
        base = cwd if isinstance(cwd, str) and os.path.isdir(cwd) else os.getcwd()
        disk = []
        for t, before in sorted(targets):
            text = bash_target(base, t, before)
            if text is None:  # a path we cannot place (`"$B"/AGENT_BOARD.md`): old and new stamps look alike, so allow
                return []
            disk.append(text)
        disk = "\n".join(disk)
        return [s for s in found if s[0] not in disk]
    return []


def bash_target(base, t, before):
    """The text of a target file a command names ("" for a new file in a folder that exists; None when the path cannot be placed)."""
    t = os.path.expanduser(t)
    bn = os.path.basename(t)
    first = t if os.path.isabs(t) else os.path.join(base, t)
    for p in (first, os.path.join(base, "docs", "orchestration", bn), os.path.join(base, "docs", "orchestration", "briefs", bn)):
        if os.path.isfile(p):
            return read_file(p)
    after_var = t.startswith("/") and before and not before.isspace() and before not in "'\"=><"
    return "" if os.path.isdir(os.path.dirname(first)) and not after_var and not t.startswith("/" + bn) else None


def clock(now, zn):
    t = now.astimezone(zone(zn or "UTC"))
    if zn == LA:
        return t.strftime("%I:%M %p PT %m-%d").lstrip("0")
    return t.strftime("%H:%MZ %m-%d")


def main():
    try:
        hook = json.load(sys.stdin)
        tool = hook.get("tool_name")
        if tool not in ("Edit", "Write", "Bash"):
            return 0
        ti = hook.get("tool_input") or {}
        cwd = hook.get("cwd") if isinstance(hook.get("cwd"), str) else None
        found = new_stamps(tool, ti, cwd)
        if not found:
            return 0
        seam = os.environ.get("STAMP_GUARD_NOW")
        now = dt.datetime.fromtimestamp(float(seam) if seam else time.time(), dt.timezone.utc)
        bad = [(s, g) for s in found for g in [ahead(s, now)] if g is not None]
        if not bad or not load_lib("kitgate").enabled(cwd):
            return 0
    except Exception:  # fail open: a broken hook must never block all edits
        return 0
    s, g = bad[0]
    reason = (
        f"stamp-guard: REFUSED: the new stamp `{s[0]}` is {int(g // 60)} min ahead of the clock (now {clock(now, s[4])}). "
        "A \"now\" stamp typed from memory reads as fact; take it from `date` in the same command "
        "(e.g. `$(date -u +%H:%MZ)`), then write again."
    )
    if len(bad) > 1:
        reason += f" ({len(bad) - 1} more stamp(s) ahead in this call.)"
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny", "permissionDecisionReason": reason}}))
    return 0


if __name__ == "__main__":
    try:  # one line in the shared block log per block (hooks/lib/blocklog.py); a logger that cannot load changes nothing
        _run = load_lib("blocklog").run
    except Exception:
        _run = None
    sys.exit(_run(main, "stamp-guard") if _run else main())
