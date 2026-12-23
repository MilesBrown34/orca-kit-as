---
paths:
  - "hooks/**"
  - "tests/hook-*.sh"
  - "tests/*guard*.sh"
---
# Command guard rules

Each line was paid for more than once; the number is its lesson in `docs/LESSONS.md`.

- Replay recorded real calls right after the first green, before the mutants and the hand-off: attack cases never show what ordinary work now costs (577).
- A replay or fuzz run with 0 differences counts only after the same script finds a difference already known (579).
- To ask "did the shell really do it?", let the act append to a marker file outside the working folder; never read its output (581).
- A flip from refused to passed is harmless only for the whole class: put the worst payload in that slot and run it on a canary. Judge it alone on the base first; it may be an old gap (582).
- Time every recorded call through old and new side by side, in one run; judge the slow ones and any flip that names the time limit again alone (583).
- Prove "the shared log did not change" by the run's own marker, never by size or hash: other live sessions write to it (584).
- A smarter reading is added beside the old one, and either may refuse; never swap the old one out (586). Text the new reader adds is a view of its own (587).
- Text you drop as harmless (a comment, a here-document body, a quoted string) is attacked on where it ENDS. Prefer reading nothing after the first `<<` to a better parser (588).
- "Harmless" is a program together with its allowed options, never a program name or a flag alone (589).
- Read a variable from the same line's own assignments, list every other way the shell can set that name, and refuse the rest as unknown (591).
