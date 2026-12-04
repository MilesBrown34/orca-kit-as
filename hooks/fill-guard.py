#!/usr/bin/env python3
"""Fill guard: a Claude Code PreToolUse hook that refuses a message quoting this session's context fill wrong.

Why: sessions report their own context fill from memory or a byte estimate ("Fill: about 125K") while the real fill is twice that; the
reader plans hand-overs on the wrong number. The real fill is in the session's own transcript, so the hook checks it. NO-OP unless the
kit's safety guards are on (hooks/lib/kitgate.py).

How: for SendMessage it finds every token-count figure after `fill`, `context` or `ctx` (`fill 243K`, `context: 243,112`,
`ctx ~240K`; percentages are out of scope) and compares it with the real fill: the last assistant record's usage input_tokens +
cache_read_input_tokens + cache_creation_input_tokens, read from the tail (2 MB) of the hook input's transcript_path. A figure more
than 15% off is refused (permissionDecision "deny" naming the real number). Skipped: a limit or another session's figure
("your fill", "the 350K mark", "200K window" after "the", and a figure with `reported`, `measured` or `your` in the 20 characters
before it). No usage record, no transcript, or anything else it cannot read: allow (fail open). It never rewrites the message.
Wiring: hooks/hooks.json, PreToolUse with matcher SendMessage.
"""
import importlib.util
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
TAIL_BYTES = 2 * 1024 * 1024
OFF = 0.15
FIG_RE = re.compile(
    r"(?<!your\s)(?<!his\s)(?<!her\s)(?<!their\s)(?<!the\s)\b(?:fill|context|ctx)\b(?:\s*(?:is|was|now|current|at|of|about|around|[:=~≈(`*]))*"
    r"\s*(?P<n>\d{1,3}(?:,\d{3})+|\d{2,3}(?:\.\d+)?\s?K\b)",
    re.I,
)
RELAYED_RE = re.compile(r"reported|measured|last reported|your", re.I)


def load_lib(name):
    """A sibling module under hooks/lib, loaded by path (python3 -I keeps this script's directory off sys.path)."""
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, "lib", name + ".py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def figures(message):
    """(text, tokens) for each own-fill figure the message quotes."""
    out = []
    for m in FIG_RE.finditer(message):
        if RELAYED_RE.search(message[max(0, m.start() - 20):m.start()]):
            continue
        n = m.group("n")
        if n[-1] in "kK":
            tokens = float(n[:-1].strip()) * 1000
        else:
            tokens = float(n.replace(",", ""))
        out.append((n, int(tokens)))
    return out


def real_fill(path):
    """The fill of the last assistant record that carries usage, from the transcript's tail (0: none found)."""
    size = os.path.getsize(path)
    with open(path, "rb") as fh:
        fh.seek(max(0, size - TAIL_BYTES))
        lines = fh.read().split(b"\n")
    for raw in reversed(lines):
        if b'"assistant"' not in raw or b'"usage"' not in raw:
            continue
        try:
            o = json.loads(raw)
        except ValueError:
            continue  # the first line of the tail is usually cut in half
        if o.get("type") != "assistant":
            continue
        u = (o.get("message") or {}).get("usage") or {}
        fill = sum(int(u.get(k) or 0) for k in ("input_tokens", "cache_read_input_tokens", "cache_creation_input_tokens"))
        if fill:
            return fill
    return 0


def main():
    try:
        hook = json.load(sys.stdin)
        if hook.get("tool_name") != "SendMessage":
            return 0
        message = (hook.get("tool_input") or {}).get("message")
        path = hook.get("transcript_path")
        if not isinstance(message, str) or not isinstance(path, str):
            return 0
        figs = figures(message)
        if not figs:
            return 0
        fill = real_fill(path)
        if not fill:
            return 0
        bad = [f for f in figs if abs(f[1] - fill) > OFF * fill]
        cwd = hook.get("cwd") if isinstance(hook.get("cwd"), str) else None
        if not bad or not load_lib("kitgate").enabled(cwd):
            return 0
    except Exception:  # fail open: a broken hook must never block all messages
        return 0
    reason = (
        f"fill-guard: REFUSED: the message quotes this session's fill as {', '.join(b[0] for b in bad)}, but its transcript says "
        f"{fill // 1000}K ({fill:,} tokens). Run the meter (`python3 scripts/ctx-fill.py`) and paste its current line, then send again. "
        "A figure about another session: write \"reported\" or \"measured\" before it."
    )
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "deny", "permissionDecisionReason": reason}}))
    return 0


if __name__ == "__main__":
    try:  # one line in the shared block log per block (hooks/lib/blocklog.py); a logger that cannot load changes nothing
        _run = load_lib("blocklog").run
    except Exception:
        _run = None
    sys.exit(_run(main, "fill-guard") if _run else main())
