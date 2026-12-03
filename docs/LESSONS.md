# Distilled Lessons — why the protocol is shaped this way

Each rule below was paid for by a real incident. New lessons land here (with provenance)
and ship to every consuming project on the next kit upgrade — that propagation is the
kit's whole reason to exist.

## Coordination

1. **Claim before work; one owner per row; file fences are hard.**
   *Provenance:* three concurrent sessions partitioned ~15 workstreams in one evening with
   zero file collisions — only because every row carried an explicit file fence and claims
   were committed before work started (origin project, 2026-08-08).
   PRS (2026-11-07): A design that names a file outside the brief's fence is a fence extension
   to ask for before editing, never one to report after.

2. **Worktree isolation for every implementation agent.** Concurrent sessions and their
   subagents never share main's working tree; non-isolated agents silently co-edit files.
   *Provenance:* origin-project memory `feedback_isolate_worktree_for_concurrent_sessions`.

3. **NEVER `git stash` inside a worktree agent.** Stash refs are SHARED across all
   worktrees of a repo; two agents stashing concurrently popped each other's WIP. Prove a
   RED state via `git commit` + `git reset --soft`, or copy files to a scratchpad.
   *Provenance:* origin-project B1/B2 stash collision, 2026-08-08.
   PRS (2026-11-07): `git rebase --autostash` is a stash in disguise; a board-write recipe
   already requires a clean tree, so it is never needed.

4. **Sequential reconciles; exclusive deploy.** Land one worktree at a time onto main;
   claim the DEPLOY row before deploying. Parallel landings lose work; racing a deploy
   corrupts the cutover.
   *Provenance:* origin-project M376/M377 two-session coordination.

5. **Commit board edits immediately.** Uncommitted board state is invisible to other
   sessions and gets swept into someone else's commit.

6. **Stale status docs cause duplicate rebuilds.** A "BUILD pending" line for work that
   was actually finished on a branch nearly caused a full re-implementation. When work
   lands somewhere non-obvious (a held branch), the status doc must say so, with the
   branch name and the reason it's held.
   *Provenance:* origin-project ADR-0041 near-miss, 2026-08-08.

## Verification

7. **Independent verify at every hand-off edge.** A sibling implementation+test pair can
   confabulate the SAME wrong belief — wrong code + wrong test agree, and TDD shows green
   that means nothing. The verifier receives the contract only (spec + diff), never the
   implementer's reasoning, and judges against canonical ground truth (the spec/ADR/
   constants), never against a sibling's test.
   *Provenance:* origin-project memory `feedback_multiagent_false_green_trace_semantics`.

8. **The verifier reports; it never edits.** A verifier that "helpfully" fixes masks the
   drift it exists to catch.

9. **No vacuous green.** A check that found nothing wrong and a check that ran on nothing
   are indistinguishable unless you assert the match/population count — "0 failed" out of
   0 run is not a pass.
   PRS (2026-10-26): A check fed by a file or tool can silently run on less or nothing (see 10):
   count each population, probe selections included (see 69), and tie each pass line to its
   checks.
   PRS (2026-11-07): A check that cannot find one of its inputs says so in its output; a silent
   pass over a missing file, or a test filter matching no test, is a vacuous green (see 152).

10. **Read the REAL pass line, unpiped.** Pipes mask exit codes; a background-task
    completion notification masks a failing exit; a process can print its pass summary and
    then crash in teardown. Assert the literal "N passed / 0 failed" summary AND a clean
    exit, from output you captured yourself.
    *Provenance:* origin-project memories `feedback_pipe_masks_exit_code`,
    `feedback_background_test_notification_masks_exit`.
    PRS (2026-10-26): Score every falsify result and failure count from the full, untruncated
    log, never the gate's shortened output, because a red past the cut reads as a surviving
    mutant (see 9).
    PRS (2026-11-07): Copy the pass line from the log, never retype it (padded spacing fails a
    literal compare); when a listing was piped through `tail` or parallel output interleaves,
    score by the summary count plus a per-name grep of the full log, and read an "aborted" line
    above a normal pass count as a failure.
    PRS (2026-11-14): A gate prints its own pass line from the test runner's exit status (with
    `pipefail`) and keeps the full output in the log; a `tail -N` can cut the runner's count line
    when tests print after it.

11. **Gate red ≠ code red.** Know the project's infra-flake modes (e.g. one test
    container per file saturating Docker) and encode the trusted gate + the never-run
    commands in `ORCHESTRATION.md`. An untrustworthy red wastes every session's time.

12. **Gate green ≠ boots.** Unit-green says nothing about schema/seed/boot integrity;
    migrations need a boot or constraint check in the gate for their change class.
    *Provenance:* origin-project memory `feedback_gate_green_but_boot_crashloops`.

13. **Re-verify subagent claims at reconcile.** "Pre-existing failure", "flake", and
    "done" are claims, not facts, until the reconciler re-runs the named suite in
    isolation and sees it with its own eyes.
    *Provenance:* origin-project memory `feedback_verify_subagent_failure_claims`.
    PRS (2026-10-26): Report only the failures a change adds over an untouched base, and blame a
    merge only when the failing output is not byte-identical on the merge and both parents.
    *Seen: 2 (last 2026-11-11)*

## Scope discipline

14. **Locked constants / spec-locked formulas need the human's sign-off.** Subagents get
    the list of locked items in their brief and treat it as read-only.
    *Provenance:* origin-project memory `feedback_guard_locked_constants_from_subagents`.

15. **The board is institutional memory at the hand-off grain.** Closed rows keep their
    verifier verdict, real gate lines, and released fences — the next session's context
    starts there.
    PRS (2026-11-07): Lists copied from a handover block are hypotheses; rebuild them from the
    board rows before reusing them in a log or a card.

## Orchestrated autonomy (harvest 2026-08-19 → 2026-08-21)

16. **Per-session row-ID prefixes — never a shared counter.** "Read the highest and add one"
    is a read-then-write with no lock; sessions append in different places so git never
    conflicts, both ids go live, and a grep returns two unrelated rows that look deliberate.
    Prefix = session tag (`O7-1`, `FQ-2`); collisions become impossible by construction.
    *Provenance:* six manual reconciliations in two days (origin project).

17. **Milestone/log numbers are allocated through a claimed LOG slot** (same shape as the
    DEPLOY slot). Any shared monotonic counter needs a single allocator while concurrent
    sessions run.
    PRS (2026-11-07): Any id or code minted on a branch collides at the merge; mint on main
    through the allocator in one step.
    *Seen: 2 (last 2026-11-09)*

18. **A verify arc of DEVIATES → fix-roundtrip → delta-PASS is the system WORKING.** The
    verifier's findings are the record's most valuable content; a fully green suite can
    still carry spec drift. Roundtrip fixes land at the layer the finding names, falsified
    one-red-each.
    PRS (2026-11-07): A fix the verifier proposes for a finding is re-checked against the
    finding's own test, so the rule it names becomes true, not merely different.
    PRS (2026-11-14): A fix-round item the seat dictates is a claim too: the re-reader checks its
    wording against the source, not only that the builder applied it.

19. **Announce resource windows on the board** — gate runs, integration/testcontainer runs,
    deploys, AND dev-stack boots on a shared daemon. A sibling's sweeper, deploy, or
    resource-hungry run is a killer for anything it can't see.

20. **After ANY interrupted cherry-pick / rebase sequence: count the picks.** A conflict
    abort can silently DROP a commit from the sequence; compare landed commits against the
    branch's commit list before declaring the landing complete.
    *Provenance:* a green branch's GREEN commit vanished from a landing mid-sequence
    (origin project, 2026-08-21); caught by counting the landed commits against the branch's
    intended list — the byte-diff against the branch tip was the repair's verification,
    not the detection.

21. **Mutation/falsification commands: one explicit target tree, stderr visible.** Never
    leave earlier path guesses in a compound command; never `2>/dev/null` anything that
    edits files; after restore, diff-verify EVERY tree the command string could have
    reached, not just the one the test reads. And a mutant you haven't diff-verified as
    APPLIED proves nothing.
    PRS (2026-11-07): Copy from the committed tree (`git archive`), never the working tree, and
    assert the copied file equals the tip blob; a mutant loop stops on a failed apply or
    restore, never only prints; restore from a copy outside the scratch and `cmp` after (see
    47).

22. **A change that ADDS test output needs one pass through the real gate stage** — gates
    that classify stage output by pattern make output part of the interface; a realistic
    fixture string in test logs can impersonate an infra-error signal and false-RED every
    session's gate. Capture loggers in tests (and assert they fired); never reword a
    fixture away from the real message to dodge a classifier.

23. **Doc-agent diffs are APPEND-ONLY and fact-checked line-by-line before commit.** A
    delegated log write once replaced a 32k-line institutional log with an 82-line stub,
    with fabricated details; `git diff` deletions must be zero for an append, and every
    factual claim is checked against what actually happened.

24. **Retro-before-clear is a HANDSHAKE.** `/clear` destroys unpersisted context; the retro
    converts it into memories and tied-off state. Order: retro order → the session's
    explicit "retro complete" → only then close the terminal and relaunch it with an explicit
    `--model` (a bare `/clear` keeps the old model), one terminal at a time.

25. **No mid-orchestration `/compact`.** Context quality is load-bearing at hand-offs;
    compaction mid-arc loses exactly the correction/decision detail the next phase needs.
    Context pressure → the retro-before-clear handshake instead.

26. **Inserting a step into an ordered, PERSISTED sequence is a migration.** If a cursor
    stores a position and only resolves forward, a mid-list insertion strands everyone
    already past that index — precisely the users it was written to protect. Ship the
    backfill + a guard in the same change. Projects carrying such sequences should elevate
    this into their own CLAUDE.md.
    *Provenance:* a tutorial-step insertion soft-locked the project owner's own account
    (origin project).

27. **Never expose user PII in public channels or shared artifacts** — usernames, emails,
    ids stay out of anything that leaves the project's private surface.

## Multi-session hardening (harvest 2026-08-22 → 2026-09-29)

28. **The INDEX is shared, not just the tree.** Explicit staging protects your commit from
    others' files, not your staged file from THEIR commit. Board writes in the shared
    checkout: HEAD guard → `git diff HEAD --quiet` → `git add <path> && git commit` as one
    command → push. "Nothing added" + "up-to-date" right after a write = you were swept.
    PRS (2026-11-14): Run guard, edit and commit under `set -e` or one `&&` chain; a failed guard
    followed by a newline commits nothing while the assignment messages still go out.

29. **`git pull --rebase` races on the shared `.git/FETCH_HEAD`** ("Cannot rebase onto
    multiple branches"). Use `git fetch origin && git rebase origin/main`. A `cannot lock ref`
    exit is a lost fetch race — retry once; never wrap it in a loop that ends on `sleep`'s 0.

30. **Guard the shared checkout's HEAD before any write.** A sibling's failed `cd` can leave
    it detached on a trial branch; a later push of `HEAD:main` then ships ungated commits.
    Check `git symbolic-ref -q HEAD` = `refs/heads/main`; push `origin main`, never `HEAD:main`.
    PRS (2026-10-26): In multi-worktree sessions run every git write as `git -C <worktree>`,
    since the shell's directory can reset to the shared checkout; reads may stay bare (see 2).

31. **Push a `merge --no-ff` immediately.** A plain rebase before the push linearizes the merge;
    the builder's SHAs never reach origin and a branch stacked on them conflicts later.

32. **Run the gate from inside your own worktree.** A gate script that `cd`s to its own
    directory gates the tree it lives in and prints a legitimate green for a tree you are not in.

33. **Siblings verify siblings — not subagents.** A subagent the seat spawns inherits the seat's
    framing; a peer session has its own context. Nobody verifies their own row, no mutual
    pairs, the verifier reports to the seat, and every verdict says DERIVED or
    CONSISTENCY-CHECKED — only the former is verification.

34. **A dedicated validator that never builds** is independent of every row by construction.
    Hand it READs, re-reads, train checks and falsification; never a build or fix round.

35. **A narrative board briefs its own verifiers.** Keep the board to status; briefs go to the
    builder by message; archive verbatim past ~60 KB and grep archives, never read them whole
    (an unreadable board is the same as no board).
    PRS (2026-11-07): A row narrative written into a memory note reaches the verifier's session
    unasked; narratives stay in the row's scratch or brief, and READY names the notes read.

36. **`ListAgents` is liveness, not readiness.** Terminal uptime survives `/clear`, so a fresh
    context and a spent one look identical. Rosters come from READY signals — otherwise the
    seat waits for siblings while siblings wait for the seat.

37. **Measure context; never estimate it.** Sum input + cache_read + cache_creation off the last
    assistant turn. `bytes ÷ 4` over-reports 30–60% with an unstable bias. The window is not in
    the transcript — read it from the session's own env block; a threshold calibrated for 1M
    never fires on a 200K session before it dies.
    PRS (2026-10-26): Quote every fill number and time stamp from the measuring script or
    `date -u` run in that same turn, never from memory; remembered figures drift.
    PRS (2026-11-07): The env block can show the bare model id without its window suffix; the
    launch arguments (`ps -o args= -p $PPID`) are the truth, and READY takes the window from
    them.
    PRS (2026-11-14): `ctx-fill` takes its default window from the launch flag or the team block,
    never the model string; the seat states each session's window in its READY reply, and a session
    never lowers its window from the env block alone (`/proc/<pid>/cmdline` holds the flag).
    *Seen: 7 (last 2026-11-13)*
    *Home: scripts/ctx-fill.py, reads the launch line; tests/ctx-fill.test.sh (2026-11-14)*

38. **Measure the right object.** Identify a session from an authoritative id, never "most
    recently modified". Checking a property of the wrong object raises confidence, not accuracy.
    PRS (2026-10-26): For your own context fill, take your identity from your own listing or env
    block and measure that session's transcript, because the newest file in the folder may be a
    sibling's.

39. **Recycle launch-first, then SIGTERM.** Open the fresh session, wait until its process
    exists, then SIGTERM (not KILL) the old one — no seat is ever empty and the old transcript
    flushes. Only after "retro complete".

40. **All human approvals route through the seat.** Siblings stop and message the seat; the seat
    batches questions to the human in ONE terminal. Scattered prompts across terminals stall
    silently when nobody is watching that window.

41. **A suite nothing runs rots silently.** A fast DB-free gate is right per change, but some
    exhaustive sweep must run before trains or nightly — a change can be green on its own
    evidence and break a suite one directory over.
    PRS (2026-11-14): A check that needs an interpreter the gate never runs is split so its logic
    runs on saved data in the plain interpreter, and joins the gate as one counted line.

42. **Give a project one folder for its own work, ignored from the first second, and let every maker and reader ask ONE helper where it is.**
    A project that let each session pick a path ended with 131 work trees spread over its parent folder (64 detached read sandboxes nobody
    removed), evidence in three places and a repo that tools scanned twice. What fixed it: (1) one helper (`scripts/work-path.sh`) that scripts,
    skills and hooks call, so no text types a path; (2) the folder git-ignored before the first tree, because `git clean -x` in a checkout that
    holds it deletes every row folder; (3) hooks that refuse a work tree outside its trees folder and a new file or folder directly beside the project, with a named escape; (4) a removal command that
    shares ONE verdict with its poll and refuses anything git would lose; (5) readers that follow a moved folder before they say "missing";
    (6) the key off keeps every old behavior byte for byte, and no step writes the key.
    *Provenance:* the `.work/` layout line of work (two projects, 2026-12-24 to 2026-12-25).

## Enumeration, evidence and honest claims (harvest 2026-08-28)

*One 12-hour orchestrated session, three sibling builders, two deploy trains, nine rows
shipped, two rows killed. Every lesson below came from a verifier finding, a sibling
correcting the orchestrator, or a sibling correcting itself.*

42. **The enumeration is the deliverable; the fix is the easy part.** Two independent rows
    failed identically the same day: each brief said "find every X" and then *illustrated*
    with three examples, and each builder fixed exactly those three. Independent
    re-enumeration found **eight** and **thirteen**. An illustration placed inside a
    requirement gets read AS the requirement. Name the enumeration as the artifact you
    want, and have the verifier rebuild it from scratch rather than check the builder's.
    *Provenance:* origin project — one row guarded 3 of 8 sites, another fixed 6 of 19 comments.
    PRS (2026-10-26): Test a scan's pattern on the real file before it builds the list; a
    verifier rebuilding from a fresh dump reports items newer than the seed's build as seed
    drift.
    PRS (2026-11-07): The population comes from every place the item is stored, and the list
    must be non-empty; for screen text, read the shipped files, never a hand list of constants.
    PRS (2026-11-14): A fix round takes its population again at the fix tip; a list made before the
    fix cannot hold what the fix itself adds.
    *Seen: 2 (last 2026-11-10)*

43. **A term-sweep converges only when every hit gets a written verdict.** Iterative
    "search and fix" rounds do not converge: round 1 found 9, round 2 fixed 6, round 3
    found 11 more. The cause is **not** vocabulary — the searches were fine. A grep over a
    large repo returns mostly noise, so the reader **unconsciously filters by plausibility**
    and a hit in a file that looks like someone else's area is skipped without a decision
    being made. Forcing a typed verdict per hit removes the filter, because "unrelated"
    must be *written* rather than assumed. Generalizes to any audit-by-grep.
    PRS (2026-11-07): Report the raw hit list first, then the verdict per hit; a judged count
    hid five of six hits.

44. **When a fact is documented more than once, fixing ONE copy makes the others harder to
    find** — the fixed copy stops matching your grep and reads as done. Work twin-first:
    find a poison case, look for its bleed twin immediately; fix a mirror, fix its source.
    *Provenance:* one type file carried the same rider doc **four** times; a round whose
    stated purpose was "I fixed one half and left the twin" then fixed the wrong pair.

45. **A component test cannot see a regime that never mounts the component.** A feature
    shipped fully working — and absent on the one device/breakpoint the original reporter
    used — because a different component is substituted there. All its tests rendered the
    component directly. Pin the **composition** that chooses the component, and assert the
    regime is actually active so the test cannot pass by falling through to the other path.
    PRS (2026-10-26): The same holds for entry paths: pin each way into a feature besides its
    top-level entry with a check that measures the change it should cause, not only that the
    page loads.
    PRS (2026-11-07): Probe a lifecycle fix through the running application object, not the
    window alone; the framework's own object can act on the same message first.

46. **A guard that compares NAMES cannot see TYPES.** An entire family of drift guards
    compared key sets; flipping a field's declared type in the *canonical schema* left the
    dedicated drift guard green at 47/47. The only backstop was the compiler, and only
    *incidentally* — one file built typed literals while its neighbor used a cast. Decide
    explicitly whether a guard covers types, and write down which backstop you are relying
    on. Relying on one without knowing it is the failure.
    PRS (2026-10-26): In a check or review, never accept a helper call on the strength of its
    name; open what it returns, by reading its body or calling it on a known case.

47. **A restore check must assert TWO things: tree clean AND the fix still present.** A
    mutation-restore run against a baseline that never carried the fix is a **delete**, not
    a restore — and it prints `nothing to commit, working tree clean` plus a GREEN gate on
    the *pre-fix* SHA. Clean status alone cannot distinguish restored from deleted. Always
    commit GREEN before mutating.
    PRS (2026-10-26): After undoing a planted bug, wipe the compiled cache, or the bug can still
    run; run gates with compiled-file writes off, so cache files never dirty the tree (see 63).
    PRS (2026-11-07): A sync by size and time skips a restore made within the same second; sync
    by checksum, and disable bytecode caches for the run.

48. **A mutant that reds for the wrong reason is not evidence.** A "mutant" that *inserted*
    a duplicate step rather than *relocating* one produced a red — but proved only
    sensitivity to placement, not that the guard catches the reorder it was written for.
    Diff-verify every mutant; a red you wanted is the easiest thing in the world to accept.
    PRS (2026-10-26): A red counts only from a page this run built and from the check predicted
    in writing beforehand, and a mutant's diff must remove or change the guarded line.
    *Seen: 2 (last 2026-11-11)*

49. **Report the non-findings.** An audit that finds a defect in everything it inspects is
    usually an audit performing thoroughness — the useful output is *which* items were wrong
    and *why the others were not*. For a sweep, the negative results are half the
    deliverable: "your two hypotheses are falsified across 39 suites" is what lets an
    orchestrator ship without hedging.

50. **Propose an omission with the evidence that makes it safe, not the conclusion.** "I
    skipped the integration re-run — here is the diff proving nothing in those paths
    changed" is a thirty-second decision. "Should be fine" costs a full re-run.

51. **A test file that overstates its own coverage is worse than a missing test, because
    the next reader stops looking.** A coverage claim is a claim: it needs the same evidence
    as a behavioral one. *Provenance:* a header fixed an over-claim about code scope and
    introduced a fresh one about test coverage **in the same edit** — the tidy sentence
    arrives first, and repairing a claim feels careful enough to skip checking the new one.
    PRS (2026-10-26): A pin that only prints a value the builder claims is the same over-claim:
    mutate the claim away and predict green, and a mutant that survives is the finding.
    PRS (2026-11-07): Every "caught" or "closed" form named in a commit body maps to a test row
    or a mutant id.

52. **The hedge is the untidy part, and a write-up wants a clean rule — whoever is writing.**
    An orchestrator turned a builder's "I ran no sweep" into "patience saved a sibling's
    run," and its "a small piece of evidence" into "a natural experiment." A builder turned
    "three of six sites guarded" into "the state is unreachable." **The self-inflicted case
    is harder to catch, because there is no second party whose qualifier you notice yourself
    dropping.** When a builder qualifies a claim, the qualifier IS part of the finding.
    PRS (2026-11-07): A builder's hedge on its own output ("correct, not rich") is a fix-round
    signal, never a note on the card.
    PRS (2026-11-14): A pass whose brief allowed approved exceptions (skip lists, exception tables)
    is relayed with its exception count, never as "all pass".

53. **Sweeps run from a SHA-pinned worktree, and you must replay your scoping patterns
    against the full file list before claiming coverage.** A shared checkout moves under a
    long sweep as siblings commit, making chunks incomparable and attribution worthless.
    And scoped chunks silently drop anything the patterns miss — one suite matched no chunk
    pattern and had never run; the report would have said "149/149" having run 148. **The
    omission is invisible from inside the chunking.**

54. **A standing instruction that a tool violates automatically is not a standing
    instruction.** "Don't clean the shared containers" was unachievable, because the gate
    invokes that cleanup at stage 1. The fix is a knob (an env var raising the liveness
    floor), not a rule. Corollary: **"I didn't run X" is not the same claim as "X didn't
    run"** — report on the tooling's behavior, not only your own actions.

55. **Couple two changes into one train when the INTERMEDIATE state is worse than either
    endpoint** — not merely because they are related. Shipping an ordering fix without its
    replay-parity companion would have released a version whose own fix made replays lie.

56. **Memory recall runs on the description, not the body — check what a description is
    retrievable BY, not just whether it is correct.** An accurate, indexed, week-old memory
    answered a question three sessions had; none found it, because its description named the
    *subsystem* and never the *tool everyone runs*. **A memory retrievable only by people
    already thinking about its topic is retrievable mainly by people who don't need it.**
    This is a writing-time discipline. The wrong conclusion is "write more memories."

57. **Knowing a rule does not prevent the failure it describes.** A builder cited the
    restore-was-a-delete rule to the orchestrator hours before walking into it. Recall is
    not the bottleneck; *applying a rule while inside the situation it describes* is a
    separate skill. Build the check into the procedure rather than trusting recall.

58. **Killing a row on zero population is a good outcome, not a wasted afternoon.** Two rows
    died that way in one session — one because a backfill described in the *future tense* had
    actually shipped five weeks earlier, so an audit believed the comment over the data.
    Require the population count *before* the build, and say "zero" out loud so nobody
    re-files it.
    PRS (2026-10-26): A number in a code comment carries no commit; before offering one for a
    decision, re-run the measurement on the current base and quote the commit SHA beside each
    number.

59. **Fail-open vs fail-closed is the load-bearing property of any client-side guard.** A
    disable derived from data that may not have loaded must degrade to *enabled* — the
    server's refusal is the real guard. A false disable silently denies a legitimate action
    with no error and no recourse, which is far worse than the dead click it replaced.

60. **A guard that cries wolf gets deleted.** Measure a marker/heuristic set against the real
    corpus before shipping it: a first-choice marker matched three files, two of which were
    unrelated. Precision is what keeps a guard alive long enough to catch anything.

61. **"Not found" is a claim about a search; say what was searched.** "No log found", "no approval"
    and "written nowhere" were wrong because one folder or one machine was searched (9 of 24 such
    claims in one harvest; two of two "missing" logs existed; a failed read under
    load was counted as "not found"). Name every path and every machine in the claim, tell a failed
    read from an empty one, and print the same in any script that says "not found".

62. **A probe that EXECUTES generated shell can fork-bomb the host.** A reader's fuzz case recursed
    without end: about 8,300 orphaned bash processes, roughly 30 GB, killed by hand. Three false
    guards: a plain `timeout` kills only the parent and orphans every child it forked;
    `ulimit -u` counts EVERY process of the user, not the group, so on a busy host a cap of 200
    makes every fork of an innocent case fail and the case reads as a false red; and a cap with no
    sweep leaves survivors. Run each case in its own process group (setsid) with a per-GROUP task cap (a systemd
    scope with TasksMax, else a watchdog that counts the group's members and kills the group) and a
    timeout that kills the whole group (`kill -- -pgid`), then sweep the group after the exit.
    `scripts/capped-run.sh` is that, as one command. Its limit:
    a case that starts its own session escapes the group sweep (setsid, set -m), and the watchdog
    cannot count it; scope mode stops the scope by its unit name, which kills by cgroup, so use
    scope mode for such a case.

63. **A printed CPU reading before a start guards nothing, and a wall-clock limit punishes a pause.** Sessions printed the load
    (98 percent) and started two sim runs in the same command; long proofs had no limit of their own; one host was lost to a
    fork bomb and seven recycles took a server off ssh for 12 minutes. A `timeout` also keeps counting while its job is frozen
    by a hold, so a paused job died for time it never ran. Start every proof, sim or probe over a minute through
    `scripts/job-run.sh`: its own job slots, the throttle's load and memory rule, the hold files read before EACH start (it
    queues, never fails), jobs of one row start in order and rows share the slots (the row with the fewest jobs running goes
    first, a tie goes to the row whose last start is oldest, then arrival), a limit that counts RUNNING time only (the clock pauses with a stopped group: a zombie in the
    group is not a live member; a hung running job still dies), a stop file, the capped-run.sh process cap. A job that stops
    ITSELF (or is stopped by hand) is never ended, by design: its clock pauses and `--status` names it "stopped, not by a
    pause". On a machine hold, stop your own running jobs first (`job-run.sh --pause`), then answer with the count.
    PRS (2026-10-26): The other side is recall: a parser of hand-written markers must accept
    every form the source uses, and an overflow walk must skip hidden content (the opposite
    trap, a missed overflow, is 74).
    PRS (2026-11-07): Count a new check's refusals before and after on the real corpus, with a
    diff, before its first green; a detector right on one kind flagged forty real pieces of
    another.

## Guards, gate logs and worktree git (harvest 2026-10-15)

*One orchestrated day of tool-building rows, each read by a sibling verifier. Every lesson below
came from a verifier finding or a falsify run that went red where the builder expected green.*

61. **A guard that scans state must run before any step that erases what it scans, or read that
    step's record of what it erased.** A guard placed after the erasing step can never fire and
    prints green on every input; prove it red by mutating the writer of its input, not only the
    guard.
    PRS (2026-10-26): A guard's count holds only for the stage it ran at, so run it again after
    the last step that moves its input (see 87).
    PRS (2026-11-14): Mutate a pipeline step by feeding the step's own input (the artifact before
    the step) to every check.

62. **A measuring guard draws its measured landmarks on the output it judges.** A sample too
    sparse to land on the feature can still give a plausible number and a clean log; a
    measurement nobody can see is a measurement nobody can check.
    *Seen: 2 (last 2026-11-11)*

63. **Write the gate log's SHA line after the gate slot is acquired; commit first, and never
    edit the tree while a gate waits unless it runs from a snapshot.** The queue tests the tree as it is when the slot frees,
    so a header written earlier can vouch for code that was never tested. Extends 32.
    PRS (2026-11-07): Untracked files ride into the gate's copy, so dirty counts them; a mutant
    applied in the same worktree while the gate ran voids the run; any commit after the gate
    started restarts it, the record-only commit excepted (see 188); keep every gate log, a rerun
    never overwrites the red one.
    PRS (2026-11-14): A subagent the builder started is an edit in flight: start no gate until it
    has stopped, and read `dirty=` on the gate's start line. The seat runs its own gates in a
    detached worktree of origin/main, since its board writes dirty the shared checkout. Falsify
    result files are named per round, never overwritten.
    *Seen: 2 (last 2026-11-12)*

64. Retired, see 30.

65. **Falsify a path or name filter with its escape variants, and prove each layer bites on its
    own.** A filter can check only the first path segment and let a `..` path through, and a
    layered guard whose inner layer never fires alone is one guard, not two.
    PRS (2026-11-07): Test a filter with a table of (input, expected) rows through its own
    function, every spelling in one build with a plain control among them; escape every
    character the target interpreter treats as a quote, not only ASCII, or pass the value
    through an encoded command or an environment variable.
    PRS (2026-11-14): A guard fixed for the gaps a READ named still has their neighbours open (other
    wordings, Unicode dashes, invisible characters, case, a substring of an exempt word): each delta
    READ re-tests close variants, runs the old guard on each case to label it, and replays the guard
    over the repository history to count false refusals.

66. **A check through a clamped accessor can never fail: compare the underlying value.** A
    getter that caps its result reads exactly the cap on every overflow, so a "does not exceed
    the max" test through it passes on what it should catch.

67. **A probe number that feeds a human ruling is cross-checked by a second path first.**
    Reproduce it another way (a fixture built by the real code path, or a real run) and say both
    agree; a wrong number shapes a ruling that must then be re-asked.
    PRS (2026-11-14): A builder's first measurement relayed to the human is labelled "first count,
    not yet checked"; the builder's own second check often reverses it.

68. Retired, see 74.

69. **An input mutant proves it changed the measured feature before its PASS or FAIL counts.** A
    mutation that moved nothing makes a pass look like proof and a fail look like a hole, so log
    the measured value before and after it, next to the verdict (see 21 and 48 for code
    mutants).
    *Seen: 2 (last 2026-11-09)*

70. Retired, see 48.

71. **"Old data" fixtures are built by the OLD code, in its own worktree.** Fixtures written by
    the new code in "old mode" carry its assumptions, and can pass a migration that real old
    saves would break.

72. **A claim of "within plus or minus N percent" is checked per row, not on the total.** A
    total within tolerance proves only that the errors cancel, so report the change for each
    source and apply the tolerance to each row.

73. **Test a lock's atomicity on the filesystem where the real lock lives.** Exclusive create
    can behave differently on a network-style mount than on local disk, so a race run only on
    local disk says nothing about the mount.
    PRS (2026-11-14): `mkdir` is not atomic on every coreutils build; take a shell mutex with
    noclobber `(set -C; : > f)`, and stress any lock with many concurrent takers, counting the
    winners per round, not only overlaps of the guarded work.

74. **A measuring guard must not let the measured object choose its own landmarks.** Landmarks a
    heuristic finds move with the input they judge, so pin them to something the input cannot
    reshape and fail closed when they are missing (see 62).
    PRS (2026-10-26): A guard whose limits are fractions of a total takes that total only from
    parts the input cannot extend, or refuses an input whose reference parts are unexpected.
    PRS (2026-11-14): The same holds for a statistic of the sample (a share against its own median)
    and for labels the object carries: measure against the baseline's statistic, keep the guard's
    own label table, and attack with the same defect relabelled.

75. Retired, see 48.

76. **After a scripted marker-to-marker cut, grep for the lines it removed.** The range can
    swallow lines meant to stay, and nothing fails until much later; check each removed line was
    meant to go before the next step builds on the file.
    *Seen: 2 (last 2026-11-09)*

77. Retired, see 38.

78. **A lock helper's release removes only the exact line it wrote, and its default owner is
    unique per run.** Fixed default names let two unnamed runs each believe they hold the lock,
    and a release that skips comparing the owner line can free a lock another run has taken
    since (see 73).

79. Retired, see 37.

80. **Parity with the old version is proved on the whole report, not on the numbers you
    picked.** Per-number checks can all pass while rules behave differently: diff the new full
    output against the old, then make the diff fail on purpose (see 40 and 72).
    PRS (2026-10-26): After moving a threshold or scale, probe every input that feeds a rule on
    both versions, reading raw values, never through a clamped accessor (see 66).

81. Retired, see 80.

82. **Never chain a commit after a gate with `;`.** The commit then runs even when the gate
    fails, and the log shows a green-looking commit on red code. Join them with `&&`, or read
    the pass line and commit in a separate step (see 63).
    PRS (2026-11-07): `&&` only after the test command's own exit status, or a grep that matches
    the pass line alone; a grep that matches both outcomes commits red code, and after a pipe
    `$?` is the last command's (use `PIPESTATUS[0]` or no pipe).

83. Retired, see 80.

84. **A test that takes its expected value from the constant it guards cannot fail on that
    constant.** Change the constant and the expectation moves with it, so the check stays green;
    write the ruled value into the test itself (see 48).
    PRS (2026-11-14): The same for a record: a checker that reads its expected value from the record
    it checks proves only that the record agrees with itself; add a mutant that records a wrong but
    self-consistent value for real, not a doctored record.
    *Seen: 6 (last 2026-11-13)*
    *Home: skills/falsify/SKILL.md, mutant "Mutate the guarded value itself" (2026-11-14)*

85. Retired, see 80.

86. **"Every item is covered" comes from a script over the list, never from memory.** Memory
    misses items; loop over the list's real source, print each item with where it is covered,
    and quote that output with its count.
    PRS (2026-11-07): The list is extracted from the final text by a pattern, never hand-picked;
    a hand list missed two SHAs the draft cited.

87. **When a repair pass runs before a check, report the check's count before the repair too.**
    A local cleanup can turn a defect into one the metric no longer measures while the gate
    reads green; a large drop is a finding, not a pass (see 62).

88. **After a machine crash, audit before assigning any work.** A crash can leave unpushed
    branches, uncommitted files, lost gate logs and locks naming dead sessions, so every sibling
    waits until the audit is done.

89. **Relay only a settled human ruling to a builder.** Forwarding each step of the human's
    thinking sends the builder a string of specs, each superseding the last; collect the whole
    answer and confirm it is final first.

90. **A visual check done on thumbnails is not a check; give each property its own measured
    check.** An image can look right at thumbnail size and be wrong at full size, and a metric
    for one property passes errors in another.
    PRS (2026-11-07): A numeric pass still gets one look at full size beside the previous
    version, and each measure's known blind spot (an un-inked shape, a hollow inside) is planted
    as a known-bad.

91. **Prove a new check red on the artifact the human actually rejected, not only on a made-up
    broken case.** An invented case can fail in a way the real one does not; a check that stays
    green on the rejected artifact does not guard that complaint (see 69 and 48).

92. **When inheriting a row, list its scratch files by modification time against the branch
    tip.** A session that ended abruptly can leave unlogged attempts newer than the last commit;
    read, log or discard each one on purpose (see 88).
    PRS (2026-11-14): Check each contract item against the commits, not the handover: the code can
    be committed while a record step (a mutant record) never was.

93. Retired, see 105.

94. **Before proposing how to satisfy a refusing check, trace where the check takes its input.**
    The check may read a live, derived value rather than the stored field, so an edit to the
    input you assumed changes nothing (see 67).

95. Retired, see 9.

96. **A gap you have not isolated is "not explained", never "noise"; a quantity is "display
    only" only after every consumer is traced.** A gap written off as noise hides its cause, and
    a display-only value can feed a rule two calls away (see 72 and 80).

97. **A failure that depends on the path cannot be bisected by one run per commit.** When it
    shows only on some routes, a good run proves nothing: reproduce the fact the crash frame
    names in a minimal script, and prove the fix with a check that can fail (see 48).

98. **A liveness guard compares to the thing it guards; pasted for another kind of object it
    silently aborts.** It then fails every time and quietly stops a scripted run while the lint
    and smoke tests stay green; prove it red by pasting it onto the other kind (see 48 and 97).

99. **A refit that wins back broken bars can quietly move the bars it does not score.** Put
    every bar that must hold into the refit's cost, not only the ones that failed, and report
    all bars before and after (see 62 and 94).

100. **Before wiring an effect to an event, prove the event can fire where the effect lives.**
    If the event never runs there, the hook is dead code that only a probe can reach; show it
    firing from the real path, not the probe (see 105).
    PRS (2026-11-07): An injected failure or delay is shown to take effect before its absence
    counts; a synthetic click moves no focus, so a focus claim is driven with trusted input and
    a control run.

101. **Prove a cause by pinning one path at a time, and measure options as patch scripts on the
    probe's temp copy.** Changing several causes together leaves a better result unattributable,
    and editing the product to try options leaves changes to revert (see 96). A scalar meter can
    move with each fix while the defect stays (see 90). PRS (2026-10-26): When a new random draw
    shifts a seeded run, compare the old code plus only that draw on the same seeds before
    calling it a fault.
    *Seen: 2 (last 2026-11-09)*

102. Retired, see 10.

103. **Size a parallel fan-out by free memory, not by cores.** A fan-out sized by core count can
    start many heavy processes at once and run the machine out of memory; start each heavy
    process only when enough memory is free (see 88).

104. **Stopping a background shell task leaves its child processes running: stop each heavy run
    by the process id recorded at launch.** A leftover child keeps holding memory and locks, and
    a stop by name match can kill your own shell or another session's run.

105. **A READ of a factor in a shared function lists every caller.** A caller may apply the
    factor again or skip it, so grep every caller, quote the list, and state for each whether it
    applies the factor itself.
    PRS (2026-10-26): A test drives each call site or checks its exact call text, because a
    helper can be right while a caller applies its factor again.
    PRS (2026-11-07): The same for a shared style, helper or raised event: list every user
    before changing it; a gate placed on a function gates everything inside it.
    PRS (2026-11-14): Falsify a fix applied at several sites with one mutant per site; a mutant
    reverting the shared helper is caught by whichever row reaches the first site.

106. **After every delivery, assert the delivered file's md5 against its source.** An older or
    partial copy left at the destination can be used as if it were the source, so compare in the
    same command that delivers it and fail the step on a mismatch.

107. **Before a long optimization against extrapolated targets, check the targets can be met
    together.** Targets each extrapolated on its own can drift apart until no solution meets
    them all, and the run stalls for hours (see 99).

108. **Run a long background chain as one script, memory-gated per step, with a status file per
    step.** Separate commands can be reaped partway with nothing to show which step finished;
    per-step status shows exactly where the chain stopped, so it can resume there (see 103 and
    104).

109. Retired, see the falsify skill (its "Discriminating mutant" step).

110. **Falsify a check in the mode the real gate runs it.** A check with a quick and a strict
    mode may be unable to fail in its default one, so use the gate's own flags, environment and
    mode, and make the gate name that mode.
    PRS (2026-11-14): Run it on an archived copy of the commit, so a killed run cannot leave a
    mutant in the worktree.
    *Seen: 2 (last 2026-11-11)*

111. **A stamp that records how something was made counts only if something reads it and stops
    on a mismatch.** A stamp nothing compares with the live settings can never catch a mismatch;
    prove its reader red by changing one setting (see 80).

112. **Before pinning an anchor per frame to a measured extreme, measure the motion the pin
    adds.** Each frame's extreme moves with the content, so the pinned result can bounce more
    than the source drifts (see 90).

113. **Measure a "missing" step's output at every later stage before rewriting it.** A step that
    looks idle may be firing but under-correcting while later stages widen the gap; fix the
    stage where the gap appears, not the one that looks idle.
    PRS (2026-11-07): When every round fails the same way, measure the input for the property
    the target needs before another round.

114. **After a batch fix, a mask-only composite plus an md5 count proves the fix touched only
    what it should.** Re-running the whole pipeline changes pixels outside the fixed area; the
    count of changed outputs must equal the number meant to change (see 80).

115. Retired, see 144.

116. **Judge a guide on every view before spending a long job on it.** A guide right from one
    view can be wrong from another, and the fault shows only after the slow job has run
    (see 107).

117. **A pick-by-eye sheet shows the candidate between fixed anchors, at one scale, on one
    baseline.** Candidates at different sizes and baselines, with numbers on the picture, cannot
    be told apart by eye.

118. Retired, see 61.

119. **When the look is the requirement, a headless check of the model is not the check; read
    the drawn pixels and add a mutant only the pixel read can kill.** The model can hold the
    right numbers while the drawn result is wrong, and a pin beside the draw call cannot see the
    effect (see 84 and 100).
    *Seen: 2 (last 2026-11-12)*

120. **A probe run that dies part-way gives no results: rerun the whole set.** If a cut-off
    run's numbers count, partial results pass as findings; quote only from a complete run (see
    9).
    PRS (2026-11-14): Before diffing two multi-input runs, check each run's end state (exit code,
    the done line, every input named): one input crashing both sides drops every later input from
    both, and the diff still says same.

121. **A metric that ranks things must be run on the reference pair it is meant to rank, and on
    wrong references.** A broken meter can rank candidates against what a person sees; if every
    right pair does not beat every wrong pair, fix or drop it (see 69). PRS (2026-10-26): A
    camera check must fail shifted copies of a good picture and pass the reference itself
    (see 91 and 124).

122. **Before a ladder of edits, test the largest step on the hardest case; calibrate an edit
    check with a null edit and a mutant.** A method's size ceiling only shows on its largest
    step, and an uncalibrated check's fail may be its own quantisation floor (see 74).
    PRS (2026-11-07): Run every agreed pass line on the reference itself before round 1: if the
    reference fails, the lines conflict and no round can pass; a check proven only on known-bads
    can still refuse the right answer.
    PRS (2026-11-14): Before freezing a check file, run its known-bad proofs and known-good
    controls, an exempt case included; a freshly written check is often wrong itself.
    *Seen: 2 (last 2026-11-10)*

123. **A shape gate on an edited outline is relative to the original over the same rows, checked
    at several scales, and reported as a pass fraction.** Absolute bars flag the figure's own
    bends, one scale misses flat-bottomed defects, and a bar at the noise floor passes only in
    pockets of the parameter grid (see 110).

124. **A validator needs a pin that feeds it a planted fault.** A validator run only on clean
    real data has branches nobody has proved: plant a bad copy for each branch and require a
    refusal (see 98). When the fault drops a record, predict one fault per reference to it; a
    different count is a finding (see 48).
    PRS (2026-11-07): Plant the weakest real instance, not the strongest, from literals, never
    from the constants the mutant changes; one single-fault plant per verdict line, each with
    distinct content; re-place plants when the allowed set changes; check the planted state
    exists on disk; plant under the real path and name; plant each wrong kind, a same-hue add
    and a move-out included.
    PRS (2026-11-14): Each self case asserts which rules refused it; a fault two rules both refuse
    leaves either rule free to loosen.
    *Seen: 2 (last 2026-11-08)*

125. Retired, see 9.

126. **Rebase only before the first push; after it, cherry-pick onto the pushed tip and
    re-gate.** A rebase after a push forces a force-push or leaves two histories (see 88).
    PRS (2026-11-14): The seat says "no rebase: commits on top, or merge main in" in the READY or
    assign message of a row whose branch is pushed; a lean builder start teaches rebase-before-work.
    *Seen: 4 (last 2026-11-13)*
    *Home: skills/orient-brief/SKILL.md, step 4 (2026-11-14)*

127. **Compensating a non-deterministic generator's drift needs two rounds that agree first.**
    The drift differs each run, so a one-shot compensation can over-correct; compensate only
    when two independent rounds agree, and once at most.

128. **A design row's seam table includes the owner's earlier rulings on the topic, built or
    not.** A proposal that ignores an unbuilt ruling reopens a settled question, so grep the
    decisions file for the topic before proposing.

129. **Parallel builders in one worktree: exclusive file lists, shared hooks committed first,
    one locked test runner; silent side effects and singletons get their own checks.** A claim
    kept true by a silent side effect needs its own assert and a mutant that removes the effect.

130. **Flip a policy constant once before calling a change green.** The pins that go red are
    tied to the value rather than to the rule; rewrite each relative to the constant, or name it
    as bound.

131. **A steadiness check measures at one fixed scale per route.** A pipeline that normalises
    each frame (to the same height, say) hides exactly the drift a size or steadiness check is
    looking for (see 112).

132. **A two-sided bound needs a mutant per side.** One side can survive a mutant while the
    other side holds the check red, so falsify each side separately and report both results
    (see 48).
    PRS (2026-11-07): A guard over a list needs one plant per entry, never nested; a key used
    twice needs a mutant per use; a character set is sampled one member at a time.
    PRS (2026-11-14): A rule built as `a or b` needs one planted case and one mutant per half.

133. **An automated quick reply to a person can invent facts or promise work nobody started;
    correct it in the full answer and never build on it.** Build only on what the person
    actually said, not on what the quick reply claimed.

134. **While the base model is not agreed, send one proposal, not a fan-out of questions.**
    Detailed questions ask the person to rule on parts of something that may change; open them
    after the base is agreed, one per real fork.

135. **Every async UI action gets one check with a deliberately late stub.** A stub that
    resolves at once hides in-flight races, such as a redraw that re-arms a button while a save
    is still pending.
    PRS (2026-11-07): The delay or gate starts at the test's own action, not at the page's
    subscribe, and stays set until the call is sent.

136. **Before a long redo round, put today's result beside the owner's own reference.** A
    summary of what someone wants can carry the wrong detail, and the whole round then chases it
    (see 107 and 116).

137. Retired, see 101.

138. **Fix a chance flake by forcing the roll at the step, not by counting repeats.** A streak
    of passes proves nothing when the roll barely varies across runs; show the test fails
    exactly when the roll is under the chance (see 97).

139. **A test that passes only because an earlier test reset the state hides an order bug.** Run
    after a different test, it fails; run a new or suspect test alone and after its neighbours,
    and report a flake as "k fails in N runs", never as "flaky" (see 138).
    PRS (2026-11-14): Run setup-removal mutants in the suite's real order and alone; state an
    earlier test left in a shared store can do a later test's setup.
    *Seen: 2 (last 2026-11-09)*

140. **Sort by the parsed value, never by the raw text.** Sorting keys in mixed formats as text
    puts newer items among older ones, so a "latest" pick is wrong.

141. **A new colour key must stay distinct from every existing key after every transform the
    tool applies.** Keys distinct in their raw values can collide after a fade, tint or
    quantise, so two regions read as one.

142. **Before calling a seeded number steady, vary every seed that feeds it and measure the
    spread.** A seed group nobody varied can move the number well outside a band set from one
    seed; set any band from the measured spread (see 72 and 101). Variants that cannot move the
    number read zero spread, so include one that can (see 69).
    PRS (2026-11-07): A target gap below twice the measured noise cannot be enforced; a bound is
    set only after measuring the base.
    PRS (2026-11-14): Before a planted-shift proof against a smoothing fit, compute how much of the
    plant the fit keeps; when the data scatter by about the plant size, report that the rule cannot
    single out a point instead of tuning knobs until the plant passes.

143. **After each merge or rebase that brings in another branch, recount any count both branches
    raised by one.** The merge sees the same edit on both sides and keeps one, with no conflict,
    so the expected count falls one short of the checks that run (see 16).
    *Seen: 3 (last 2026-11-12)*
    *Home: skills/reconcile/SKILL.md, step 2 (2026-11-14)*

144. **A mutant that stays green means a second path recovers: find it before calling the check
    weak.** Mutate both paths together to see the red; the check proves that at least one path
    works, not that the mutated one does (see 51). PRS (2026-10-26): When two fixes cover for
    each other, switch them off in steps from one saved state and score each step from its own
    result.
    PRS (2026-11-07): A later safety net (a fallback, a second pass) repairs the mutant's
    effect, so pin the step with a spy, not only the end result; prove each layer alone where it
    is the only guard, and vary the attack so the other guard cannot apply before calling a
    survivor covered; the converse too: a second path kept as a safety net is proved by mutating
    the first alone, and "X is not load-bearing" is a claim that needs a test able to see X.
    PRS (2026-11-14): Write the overlap of guards into the prediction before the mutants; rebuild
    the old fault in full (every guard off, a race window widened) and see it red before testing
    each guard alone; where two checks guard one thing, keep one or add a case only each catches; a
    survivor can be harmless only for the layout the test builds, so add the layout where it
    matters.
    *Seen: 2 (last 2026-11-09)*

145. **After a change that rebuilds the nodes, look them up again; a held reference reads a
    detached copy.** The detached node never changes, so a test holding it passes whatever the
    live page shows.

146. **A region-average check cannot see a patch edge.** A patch whose average matches its
    surroundings passes a mean check while a hard seam runs along its border; compare the jump
    across the edge with jumps inside, and prove it red on a planted hard edge (see 87 and 124).
    Feathering moves the jump inward, so measure the inner rings too (see 87).
    PRS (2026-11-07): Gate on each member or the minimum, never the average of variants; a ratio
    over a whole ring hides a consistent offset too, so measure the signed step per short run of
    the boundary.

147. Retired, see 121.

148. **A stand-in for a platform API counts only after it is compared with the platform's own
    contract.** A stub can match the real call in one behaviour and miss another (a full-write
    call that replaces the whole document); cite the contract line it was checked against.
    PRS (2026-11-14): Run the real platform call as an oracle on many inputs, new ones included,
    never the builder's own table; the oracle proves itself by disagreeing with the old code
    somewhere.

149. Retired, see 42.

150. **Squash only onto the merge base; read the diff stat before any push.** After main moves,
    a soft reset to `origin/main` plus one commit silently reverts every newer commit on main; a
    file in the stat that the branch never touched is a revert in disguise (see 126).

151. **A tool that skips existing outputs turns a rerun into a no-op.** Move old outputs away
    (never copy them) before rerunning, or they are read as new; a run whose start and end state
    match, with no resource peak, did nothing (see 69 and 80).

## Checks that cannot fail (harvest 2026-10-26 → 2026-11-06)

*Three projects, eleven days of orchestrated rows: a game, a web app and a Windows desktop tool.
Every lesson below came from a verifier finding, a falsify run that went green where red was due,
or a human catching what the checks had passed.*

152. **A check that does not assert the count it expected runs on nothing.** A mean of zero boxes,
    a filter with nothing to filter, a scan with no hits, a test filter matching no test, a guard on
    a default that never saw a real value: each reads as a pass. Require the expected count, a
    non-default start, and a total line of at least one (see 9).
    PRS (2026-11-14): A count check prints a row for every category it must cover and fails when one
    is absent.
    *Seen: 3 (last 2026-11-11)*

153. **A baseline that passes through the code under test is identical by construction.** A "same
    as before" row computed by the mutated function, a setup that rewrites the state after the code
    ran, or a negative pin without the precondition that the old code fails it, cannot go red. Write
    the pre-change value into the pin (see 84).
    PRS (2026-11-14): The same for a label: a mutant that edits only a record's label proves the
    label check, so re-derive the data. A fix row's test file gets a baseline mode in which every
    wrong-state check fails and every normal check passes on the pre-fix code, in one summary line.
    *Seen: 3 (last 2026-11-08)*

154. **A check that dereferences what the mutant removed never runs, and one that clears a cache
    before reading it cannot see what was cached.** Assert the object exists with its own check
    first; read the cache before resetting it.
    *Seen: 2 (last 2026-11-09)*

155. **Pin the invariant, not today's census.** An exact set fails on legitimate growth, and a
    coverage pin that iterates a table misses a category that left the table; pair it with
    membership over the source list (see 86).

156. **A relative check against a reference passes when both sides are wrong the same way.** Pin
    one absolute number beside it (see 124).

157. **A reference in a report counts only when tied to its source.** An id that exists can be the
    wrong one, a number copied from a comment carries no commit, a SHA typed from memory is a
    placeholder, and a page's numbers need a measured source line each. Quote from the command or
    data that made it (see 58).
    PRS (2026-11-14): A sheet that must survive a rebase finds its commit by path (`git log
    --diff-filter=A -- <file>`), never by a typed SHA.

158. **A source-text scan pins a spelling, not a behaviour.** It stays green when the behaviour
    vanishes, goes red when a sibling refactors the shape, and misses aliases, target-typed `new`,
    comments, access modifiers and a value that contains the original as a substring. Drive the code
    and count the effect; use a scan only when nothing can be built, parsed with the language's own
    parser, as an allow-list closed in the first fix round (see 46 and 112).
    PRS (2026-11-14): An in-order substring check passes an inserted statement, so compare the whole
    normalised body; a scan reports what it cannot follow (the module used as a value, exec, a
    run-time load) instead of passing it; drop trigger-file lists and require every call site to
    pass or carry a reason in an allow list that fails on stale entries; treat every name bound to a
    forbidden value as the value; key aliases per function.
    *Seen: 2 (last 2026-11-08)*

159. **Measure the shipped shape.** A pin on a setting, a check on an intermediate, a tune on an
    unfinished output or a tile-level check passes while the finished result is wrong; measure what
    the user gets, with the fault planted, and keep one mutant that preserves the pinned structure
    while breaking the effect (see 119).
    PRS (2026-11-14): A skinned attachment is judged posed with the engine's own bone poses; in the
    rest pose a garment following the wrong bones passes.

160. **A fit or clearance check measures the real worst case.** The longest text the code can
    build, the fullest and emptiest state, every node kind, every start state, every width, every
    phase of a motion; one typical frame passes what the user sees cut (see 122).
    PRS (2026-11-14): A claim in screen pixels is measured at a window larger than the design size
    too; under content-scale stretch a width taken from the design-size rect grows.

161. **A score the content can raise by noise or extremes is gamed.** Specks raised a detail number,
    garish looks met a distance score. Exclude the noise, prove it with a noise plant, and look at
    the output beside the number (see 90).
    PRS (2026-11-14): Clearance and overlap scores pass on degenerate output; gate generated
    geometry on its own size against what it was cut from.

162. **Hash decoded pixels, never image files.** Metadata differs per render while the pixels
    match, so a file hash says "changed" for identical pictures.

163. **A number compared across sides comes from one tool and one setup on both sides.** A ratio
    mixing the builder's reader and the reviewer's measures the readers; re-measure the baseline
    with the candidate's tool (see 67).
    PRS (2026-11-14): Name the reference of a normalised measure in every report line; two tools
    normalising by different parts give one spot two labels.

164. **A pass line re-cut to the code's own worst run minus a margin is fitted.** The verifier
    re-derives it from fresh runs and checks it against the line registered before the build
    (see 142).

165. **A threshold set above what the rule under test can produce never fires.** Count coverage
    over what is reachable, not the full width (see 66).

166. **Check a rule over exactly the region its text names.** A wider region passes on the wrong
    part: a one-colour wall front passed on the top face's tones.

167. **A check that skips bands with too few samples hides the regression that empties them.**
    Where samples are expected, too few is a fail, and the plant empties the sample rather than
    weakening it.

168. **A census counts the pool each state actually reaches, minimum over states.** A lookup that
    prefers a variant leaves the plain pool dead, and a count of plain lines passes unreachable
    text.

169. **A sweep or pin drives the real entry point and reads the drawn result.** An inner function
    fed a hand-built copy of its inputs, a stand-in object or a source asset hides inheritance,
    moved layouts and covered nodes; cover every input the entry accepts, each side and range
    (see 105 and 119).
    PRS (2026-11-14): A probe that places its own camera at a view's named numbers measures neither
    view; render through the app's own camera and scene, and check the numbers mean what the probe
    assumed (a size is not a distance).

170. **A guard defined by the same mask or rule as the operation it checks cannot see that
    operation's leak.** Check the protected classes from an independent rule (see 74).

171. **A virtual-clock browser harness is not real time.** Stalls, unresized canvases and
    mid-animation frames appear only there; confirm a fault in real time, and settle a box-identity
    claim with two base runs or the canvases left out.
    PRS (2026-11-14): Under a virtual clock a page with an open request (a stream, a long poll)
    never finishes, and removing timer waits saves no wall time, since a timed-out wait costs only
    virtual budget.

172. **A pin that drives a live scene stops its clock before acting.** Otherwise its result depends
    on host load; run such a pin twenty times under load before trusting one green (see 139).
    *Seen: 2 (last 2026-11-08)*

## Mutants, REDs and gate runs

173. **A RED counts only when it fails for the predicted cause.** Read the assertion line: a parse
    error, a fixture failure, an earlier refusal or a non-test name is red for the wrong reason,
    and a green guard's reason is checked the same way (see 48).
    PRS (2026-11-14): A refusal test asserts the reason (the message names the bad input), gives the
    bad input a target every later check accepts, and puts the case under test first; a "nothing was
    written" test proves the subject reached the wait; a mutant that deletes a block's only
    statement is a parse error, so replace it with a no-op; a red unlike the prediction can be a
    real bug in the green code: find why, fix, rerun every mutant and record both runs.
    *Seen: 5 (last 2026-11-13)*
    *Home: skills/falsify/SKILL.md, "A refusal case is refused for its own reason" (2026-11-14)*

174. **A mutant's prediction lists every check that reaches the mutated line.** Plants, other
    fixtures and each clause of a branch included, with the term that binds at the measured state
    named first; re-predict old mutants when a fixture gains checks (see 48).

175. **A battery's first run is BASE through the same driver, and any driver edit re-runs BASE.** A
    filter or scorer is run on a known red before its zero counts; reds outside the prediction are
    scored after measuring the unmutated tree's flake rate under the same build condition (see 122).
    PRS (2026-11-14): A stand-in process in a stale or refuse case lives longer than every wait it
    must outlast, with short wait limits so a wrong judgement fails fast.
    *Seen: 3 (last 2026-11-09)*

176. **Read the build line before any test count.** A test step after a failed build runs the old
    binaries and prints a real-looking pass; an incremental build reports zero warnings for what it
    did not compile; "build failed" with no compiler output is a hiccup to rerun; and a restore
    rebuilds before the next run, or the mutant's binary is what runs (see 10).

177. **Acceptance lines that hold on the pre-fix code need their own mutant.** One per kept
    behaviour and per migration path, not only per new behaviour.

178. **A fallback is proven by a plant the primary path cannot handle.** A plant the primary
    handles leaves the fallback unrun.

179. **A retry on a flake signature requires the signature to be the run's whole output.** Otherwise
    a real failure that also prints it is retried into a pass.

180. **A self-test builds its config from the parser's defaults.** One that hands the function its
    own regex never tests the run everyone uses.

181. **A positive control for a list producer checks an entry from the end.** Or that parsing
    consumed the input; first-and-middle entries pass a truncated list.

182. **A value change by find-and-replace also rewrites negative guards.** They then forbid a
    literal that never existed; keep the old literal in forbid-guards or forbid the shape, and
    mutate the old value back by another route.

183. **A focused test run is picked by blast radius, not by edited files.** Every class that loads
    what the change binds, every repo-wide scan guard, both test folders; test strings count as
    product for scans.
    PRS (2026-11-14): Run every whole-tree scanner pin alone before queueing a long gate, and ask
    early for any allow-list line outside the fence.

184. **A new or widened check runs against every open row's artifacts before either merges.**
    Otherwise whichever lands second goes red (see 143).
    *Seen: 2 (last 2026-11-08)*

185. **Rebase onto main before GREEN.** A check merged after your base runs only after the rebase,
    and a gate-count prediction is main's count plus every test the branch adds over its merge
    base, counted by every test attribute the project uses.

186. **After a rebase, re-run every number the commit body quotes and amend the message only.** A
    body carried over holds stale proof (see 63).

187. **Mutants that no longer build are invisible.** Build every listed mutant in the gate or a
    census and fail on a dead anchor; a mutant harness stops when its replace did not apply
    (see 21).
    *Seen: 2 (last 2026-11-11)*

188. **A record-only commit may follow the gated commit when the tree hash is unchanged.** The gate
    log at the code tip stays valid; anything that changes the tree restarts the gate (see 63).
    PRS (2026-11-14): A merge made with the READ's exact trial resolution, whose diff from the gated
    trial touches only coordination files, needs no second gate.

189. **To prove a gate builds a project, plant a compile error and run the gate with a filter that
    matches no test.** The build is identical, nothing runs, and a red proves it compiles.

190. **When a script may not be run whole, cut the one block verbatim, run it in scratch, and probe
    the artifact.** Text pins miss what the block silently needs.

191. **A timeout around a job that waits on a shared lock counts the wait.** Time the work, not the
    queue (see 78).
    PRS (2026-11-14): The symptom is exit 124 with an empty log, which reads like a real timeout;
    read the log's start line before trusting an exit code.
    *Seen: 3 (last 2026-11-09)*
    *Home: scripts/gate-throttle.sh, KILLED WHILE QUEUED; tests/gate-throttle.test.sh (2026-11-14)*

192. **A widened check can run silent past the gate's stall watchdog.** Time it alone first and
    print its own seconds on its pass line.

193. **Print each case as it runs and count a crash as its own fail.** A summary printed at the
    end vanishes when the run dies.

194. **Bisect a slow end-to-end red by diffing the green and red logs to the failing step.** Then
    replay that step from saved state with a harness proven equal to the full check at both ends.

195. **A before/after tally uses the same population and seeds and shows where the moved outcomes
    went.** "62 of 200 to 2 of 300" was 94 to 2 at equal N, most of them moved to a neutral
    outcome.

196. **A counterfactual replay fixes the random draws per decision whatever is chosen.** One shared
    stream measures divergence, not the change (see 101).

197. **A new random draw never shares the simulation's stream.** Run the old chain on the shared
    stream, then draw from its own; a roll that skips the chain shifts every later draw.

198. **A bound checked only with the policy that respects it proves nothing.** Run the greedy
    policy that maximises what the bound limits, and the cap-removed mutant must go red there
    (see 130).

199. **Never run mutants beside your own gate.** Sequence them; a timing test went red from the
    load.

200. **A constants tune, and any claim that the gate misses a change, are proven on the full
    gate.** Not on the targeted check.
    *Seen: 2 (last 2026-11-12)*

201. **An intermediate inherited from an earlier round is a new input.** Diff it against the
    accepted file over every protected region before building on it.

202. **Check a fix against the tool's own evaluated output, never your re-derivation of it.** Which
    panel actually moved on a posed frame, not the sign in the code.

## Fakes, real machines and native code

203. **Fakes match the real thing's failures and effects.** Throw as the real call throws, perform
    the destructive effect an ordering rule depends on, fill plausible output before failing,
    record every call rather than the last; and a call spy sees only calls through its seam, so
    other sites assert real state (see 148).
    PRS (2026-11-14): Before changing what code reads from an object, update every stub of that
    object in the tests in the same change.

204. **A kill that depends on the machine proves nothing elsewhere.** A constructor reading real
    sources before the test switches them off, or a guard whose verdict depends on what is
    installed: set a value, then remove the source, and count the real calls with a positive
    control (see 139).

205. **A safety property the test seam stubs away has no guard.** File share modes, map rights:
    mutate each, and pin the survivor.

206. **A mutant that removes a safety guard is stacked with a stub of the side effect and a safety
    net that stays.** It fails toward a temp place, never the real target, runs only the tests that
    cannot write, and a probe that plants binaries starts the child with loader errors silenced.

207. **A guard that makes real defaults throw in tests un-pins what those defaults chose.** Re-pin
    each choice through a seam that takes the refused value, and verify a named stopper with a
    test-owned input, not an environment fact.

208. **SEVERE: a test or probe that can reach a real path injects and pins every one in the module
    initializer.** Every probe class sets them itself whatever the run-wide pins, the real file is
    backed up before the first run, and the real folders are measured before and after (see 14).
    PRS (2026-11-14): Every stubbed run gets the test's own config path explicitly, or it reads the
    machine's real settings.

209. **A guard on a place by the spelling of its path is bypassed by another spelling.** Doubled
    separators, device prefixes, short names, streams, aliases; refuse shapes outside an
    allow-list, compare identity (the final path by handle), refuse a root that contains the real
    folder, and cover every file the writer really opens, temp siblings included (see 65).

210. **An elevated step over a user-writable tree follows junctions and keeps old handles'
    rights.** Work handle-relative on a fresh object created with its final rights; never re-check
    and reuse.
    PRS (2026-11-14): Falsify a link guard with a parent folder swapped for a link after the walk;
    `O_NOFOLLOW` covers only the last path part, so use folder-relative opens.

211. **Native interop: each struct layout gets its own size and offset guard.** A real-path test
    tells a thrown or status fault apart from "source absent" with an independent oracle, and a
    fault record survives every early return.

212. **An event raised during a constructor's own first work fires before any listener exists.** A
    "first seen" pattern snapshots after subscribing, and its test makes the source ready before
    construction.

213. **A create-once named object that a long-lived reader holds open outlives its creator.**
    "Already exists means fatal" then blocks the creator's restart; test restart with the reader
    attached.

214. **A rollback is tested by failing every step after the point of no return, the last
    included.** Fakes hold what the real thing holds (a started service locks its file);
    irreversible steps run last, and what they overwrite is snapshotted first.

215. **Anything parallel tests write in common is written under one lock or per test.** And read
    with shared access; one dropped line turned an unrelated test red.

216. **Each fixture instance gets a unique name and deletes exactly that.** A fixed name deletes a
    leftover the human's machine kept, and names differing only by case are one folder on a
    case-insensitive disk.

217. **A source file compiled into two assemblies needs a mutant per assembly.** One mutant changes
    both copies at once and cannot show that each has its own pin.

218. **An approved list of what code may write is rebuilt from every layer's source.** The driven
    module included: one call the caller cannot gate wrote hundreds of registers.

219. **A guard that keeps private tokens out of a public repo stores only their hashes.**

## Data, UI and shared state

220. **A hold flag shared by several editors is a count or tied to the open editor.** A bool any
    editor's end clears is cleared by the wrong one.

221. **A whole-document replace drops fields the index orders on, and the record vanishes from
    queries.** A stub that sorts but never drops cannot see it (see 148).

222. **A once-only guard kept in a tab or process is per copy.** Claim the action in the shared
    store with a lease and re-read before acting.

223. **A status derived from a link field drifts when any writer repoints the link.** List every
    writer of the key before trusting the derivation.

224. **When a callee can substitute the requested action, cost and legality checks run on the
    action performed.**

225. **A UI target handed to another layer must be connected, displayed and non-zero in size.** A
    hidden empty anchor accepts the wiring and freezes the feature.

226. **A change to shared code is tried on one frozen artifact that still loads it.** No fixture
    covers the archive.

227. **A fix that rounds or reformats an input moves every figure derived from it.** Compare
    derived outputs to base with values outside the new format.

228. **A control that compares whole-state snapshots runs from fresh state.** Every snapshot after
    the first intended difference carries it.

229. **For each text-scan RED, name one wrong fix that would pass it.** Widen until it refuses the
    same fix written another way, and check a review's own fix idea against its REDs (see 9).

230. **Raising the top of an enum: grep every comparison to the old top value.** Not only the
    readers of the field.

231. **An inserted comment goes at the end of a line.** Mid-line it comments out the rest of the
    statement.

232. **When replacing a component, find its users by behaviour, not only by path.** Methods,
    signals, focus; a path grep missed a screen.

## Git, shells and the machine

233. **`--amend` rewrites whatever HEAD is now.** After a conflicted `rebase --continue` that is the
    last replayed commit; after a failed `&&` chain it is the previous commit. Check `git log -1`
    before any amend; repair with `commit-tree` on the same trees.

234. **When your base branch was itself rebased, move your row with `rebase --onto`.** A plain
    rebase replays the old base commits (see 126).

235. **`git commit -- <path>` commits the working file and ignores a staged blob.** To commit a
    version that differs from the working file, stage it and commit with no pathspec, then check
    `git show HEAD:<path>`.

236. **In a generated-file conflict, `checkout --ours` drops the other side's auto-merged hunks.**
    Resolve the conflict hunk only, regenerate, and prove the non-generated diff equals the
    branch's own.

237. **After rebasing onto a sibling's fix of the same thing, run the sibling's committed tests
    unchanged against the merged code.** Remove none.

238. **Before resetting a shared file to an older version, list the commits it undoes.** Carry
    forward each one that is not the mistake (see 23).

239. **Record the base SHA when the worktree is made and use it for every base run.** `origin/main`
    moves as siblings fetch, and a base gate on a newer commit reads as a lost-test regression.
    PRS (2026-11-14): Build the baseline copy from that commit (`git archive`), never the working
    tree or HEAD, and stamp which commit it came from.

240. **A commit or merge message states its scope from `git diff --stat`.** Never from a
    description; "board only" carried twenty-two files.

241. **SEVERE: every destructive command names an absolute path and is never chained after a `cd`
    with `;`.** A failed `cd` ran `rm -rf .git` in the repo root; scratch harnesses make a fresh
    folder per run; a repo with no remote gets a scheduled bundle.

242. **Never match your own command line.** `pkill -f` or `pgrep -f` with a pattern that sits in the
    same command kills or waits on the calling shell; list pids in one call and act in the next,
    or bracket the pattern.
    PRS (2026-11-14): A hook that refuses `-f` patterns can refuse the bracketed form too; list with
    `ps -eo pid,comm | awk` instead.

243. **Never remove the folder your shell stands in.** Every later spawn fails until the next `cd`.

244. **A background job started inside one tool call dies when the call returns, and `&` under the
    tool's own background mode orphans it.** Use the background mode alone, or `setsid`/`nohup`
    for a long gate.

245. **Never SIGSTOP a run under `timeout`.** The wall clock keeps counting and the run is a
    non-result; pause by starting nothing new.

246. **Write scripts and evidence with a quoted heredoc or the file tool, and syntax-check them
    before use.** An unquoted heredoc runs backtick spans and eats backslashes; a tool parameter
    decodes JSON escapes, so a literal backslash sequence is built in a script, never typed.
    *Seen: 3 (last 2026-11-13)*

247. **A scripted edit asserts every anchor matched exactly once and that each line changed, then
    writes once.** A missed anchor leaves a commit claiming an edit that never happened (see 23).

248. **A liveness check by pid also checks the process name.** Pids are reused within minutes.
    PRS (2026-11-14): A pid file is trusted only after the command line proves it is this program
    serving this instance; a pid that fails is reported and removed, never signalled.

249. **Scratch on a shared tmpfs fills from every session at once and stops all of them.** Evidence
    goes on the real disk, and a dead-session sweep checks open handles, not file ages.

250. **Every landing path removes the row's worktree and trims its scratch to text.** Nothing else
    does, and copies pile up by the dozen; a "done" test by ancestry also passes a brand-new
    branch, so a cleanup asks "own commits? fresh? untracked?" and applies only the approved list
    from the same scan; a copy made inside a row's folder refreshes its age (see 4).

251. **Sessions are identified by name and repo.** A host running two projects shares names, so a
    launcher matching by name alone skips a lane or counts the other team.

252. **Evidence paths include the project.** Two seats sharing a row prefix write into one folder,
    and a verifier reads the other project's files.

253. **Rules by path load only for files under the session's own folder.** A builder launched in
    the main checkout editing a sibling worktree never sees them; start builders in their worktree.

## Seat, briefs and the human

254. **Every time stamp comes from the clock inside the command that writes it.** Board, brief,
    evidence and message times typed from an estimate were wrong by up to forty-five minutes and
    read as fact; a relayed time gets the same check.
    *Seen: 3 (last 2026-11-10)*

255. **A rule that lives only in a memory note is rediscovered after it breaks.** A rule a session
    must follow goes into the skill it runs; a rule about a made thing into the tool that makes
    it; when a ruling replaces a rule, every text that states it changes in one commit (see 57).

256. **A procedure moved from an always-read text into an open-on-that-step how-to keeps a trigger
    at a step the reader already meets.** Or it stops happening: a nightly backup stalled unseen
    for a week.

257. **Fields a tool reads from the board are carried forward at every rewrite.** A banner rewrite
    that drops the live-version line blanks the display for days.

258. **A brief's own text is run against the project's rules and guards before it goes out.** A
    brief that bans a word and quotes it contradicts itself; a ruling on a review finding is
    checked against what the vendored API can do; the gate is named as it exists on the row's
    base, not after an unmerged row.

259. **When a design needs what a guard bans, narrow the guard to the one approved site.** Pin that
    site by identifier, add a second-site mutant, name the loosened guard in GREEN-FINAL, and name
    every other row's guard on the same thing in the brief; rulings that clash show only at merge.

260. **A mechanism tagged guessed goes into a brief as an option to measure.** What a brief carries
    safely from a verifier or builder is the symptom and the harness, never the prescribed shape.

261. **A ruling or brief that changes a value an invariant pins is checked against the requirements
    list first.** The population table lists, per item, the invariants it touches.

262. **Measure a ruling's literal effect on the real population before building it.** Taken at its
    word it changed thousands of cases where the target was a hundred.
    *Seen: 2 (last 2026-11-08)*

263. **Before accepting a narrowed scope, re-read the goal's quantifier.** "Every" and "all" against
    the list of what the builder is not touching (see 42).

264. **A population line is marked read or run.** No fix is planned until its RED is red; a
    "present" read from code was not a defect.

265. **A screen described in words gets one still picture of the layout approved before the
    build.** Rules alone built the wrong screen three rounds running.

266. **A feature is done only when a fresh user sees a real value with no manual step.** A
    placeholder pending a script is not done.

267. **Visible changes the human did not ask for are listed and shown before landing.** A review
    recommendation that departs from a decided layout included.

268. **A human ruling given in chat is written to the decisions list the same turn.** Otherwise it
    is re-asked the next day.

269. **A question to the human stands alone.** What it is in plain words, what it settles, the
    options with their effect, a recommendation, and what happens if they say nothing; prefer
    deciding with the default stated.

270. **Check a third-party file's licence before recommending to ship it.** Say the result in the
    same message.

271. **A hand-over file goes where the human actually looks.** Resolve their folder; three sessions
    copied to one he never opens.

272. **An instruction to the user is traced down the path they will take.** Including the state the
    UI shows there: a box the text named was unticked on that path.

273. **A doc that states facts is source-checked claim by claim by a session that did not write
    it.** Help text and hints too: a hint naming a rule's effect is a claim, a page's statement
    about the code is grepped before it is filed, and you open the page yourself before telling
    the owner what it says.
    PRS (2026-11-14): A negative claim ("nothing else was touched") cites the command output that
    proves it, from a tool able to show it, or is dropped.

274. **A session recycled mid-row gets the handover, not the original brief alone.** What passed
    and where the state is; otherwise it restarts step 1.

275. **A validator is relaunched with a READ marker, never the builder brief.** The brief reads as a
    build order (see 34).
    PRS (2026-11-14): A brief whose resume point names the builder's status file leaks its narrative
    to a verifier started on that row; launch verifiers with plain orient and send the contract by
    message.

276. **A lane you wait on is watched.** Subscribe to its idle notice and check its verdict file; a
    sibling can die mid-row with no message, and a turn that ends on "next I will" with no tool
    call sits idle until someone asks (see 36).

277. **Before a large review, a lane checks its fill against the handover mark and says so.**
    PRS (2026-11-14): The seat asks for a measured fill before assigning a new row, never planning
    from an earlier figure.

278. **The verifier recomputes agreed numbers with its own script.** A builder's check exiting 0
    proves only its own definition; a census that reuses the guard's rules inherits its blind
    spots; a verifier's own findings are traced to the value they change and their citations
    re-grepped before sending (see 7).

279. **A READ of a review row rebuilds one area's population from scratch.** And re-tests every
    item marked real for staleness and mis-matching; checking the claims found less than
    rebuilding (see 42).

280. **A "no behaviour change except X" claim is rebuilt from every product hunk by the verifier.**
    And an approved scope widening is read for side effects on every consumer of what it changes.

281. **A verification report states per step what actually ran.** Re-checked, rebuilt, parse only,
    not run; every count derives from that table, limits raised by hand are counted, and a bound
    equal to a sample's own max is not a check (see 49).

282. **A merge trial uses main as it is at trial time.** Check whether it moved since the seat's
    message; a train audit compares each READ's trial base with the landed merge's first parent.
    PRS (2026-11-14): A gate on a trial merge is void once main moves: stop it, re-merge, recount by
    hand, gate again, and report the stopped run as void.

283. **A screenshot is evidence only after its fixture is checked against what the code reads.** One
    control per view; a hand-built fixture was the "bug".

284. **Before moving or archiving files, grep every open row's scripts and briefs for their
    names.** Another row reads them.

285. **Read the shared tool index before writing a helper.** Hand-written mutant runners and scorers
    miscounted reds three times; the shared tool had already solved it.

286. **A version bump greps every spelling of the old version.**

287. **Code is done only after one run on real input.** A change marked done from the edit crashed
    on first use.

## Seat, hand-offs and the record (harvest 2026-11-08 → 2026-11-13)

288. **At a seat take-over, match every row that names an owner against the live roster, and ask
    each verifier to resend its recent verdicts.** A row reassigned to a session recycled before it
    read the message has no owner and sits for hours behind a stale name; verdicts sent to the old
    seat are lost with it (see 36).
    *Seen: 2 (last 2026-11-12)*

289. **Whatever reaches a session only by message is written to a durable file the moment it
    arrives.** Findings, log-entry text, READ files in a session's own scratch and new facts die
    with a recycle. A verdict file holds the findings themselves, not a pointer, and facts a
    verifier must derive go to the board before the builder uses them (see 15).
    *Seen: 3 (last 2026-11-12)*

290. **A verifier told its READ moved to another verifier replies first with its progress and lets
    the seat pick.** A handover lists rows as queued, so a silent stop throws away a near-finished
    READ and the second reader may trip over the first one's evidence; the seat asks before it moves
    a READ.

291. **A row that waits on a human's pick is split before it is parked.** Brief the plan and the
    checks that will judge any outcome as a first phase; only the part the pick decides waits. A
    parked builder behind an open question is idle capacity, and the checks are needed whatever the
    pick.

292. **A builder interrupted with a second task first writes the in-flight row's research state to
    the row's evidence folder.** Findings, sources with line references and what is left; the row
    can then be finished or handed over without redoing the research (see 274).

293. **Context is spent by what a session prints and reads.** Downscale or crop every picture to
    what the judgement needs, print one summary line per run with the detail in a file, read the
    board by banner and grep and result files by section, and write handover lines as rulings are
    made; a round expected to need two windows names where the first hands over (see 37).
    *Seen: 3 (last 2026-11-11)*

294. **A seat ruling names its full reach.** A bound set for one view of a change names every other
    view it touches, and a rule that sorts items into classes states which condition is tested first
    and what decides a tie; otherwise builder and verifier apply it two ways and a fix round follows
    (see 261).

295. **Before briefing a row from a reviewer's note, search the history for a row that already took
    it.** `git log --grep` for the note's source; a handover line can outlive the row that settled
    it, and the builder finds the duplicate only after starting.

296. **The seat relays a sibling's instruction for a physical action word for word.** A paraphrase
    can contradict it, and on a real device the wrong press does real harm (see 89).

297. **A session outside a project's team never commits to its main while the board says
    ORCHESTRATOR ACTIVE.** It sends the change to the seat, which lands it from a branch with a
    READ; an outside commit rides along unreviewed with the seat's next push.

298. **A resource limit on the human's machine comes only from the human's word or switch.** Limits
    a seat writes into briefs on its own ("CPU only", "ask before any GPU run") stall work nobody
    asked to stall; a pre-commit check can refuse such phrases unless they quote the human.

299. **Before calling a row blocked because the planned access is down, try the access the human
    already approved by another route.** A diagnosis can wait on a closed port while the app's own
    read-only API, with the same credential, is open.

300. **A verifier writes its own enumeration to a time-stamped file before it opens the builder's
    document, and says which of the builder's numbers it had already seen.** A count seen first
    anchors the rebuild, and commit subjects or memory index lines often carry the builder's totals
    (see 7 and 279).

301. **When two READ rounds on the same guard still find holes, add an attack-only reader given the
    contract alone.** Incremental re-reads test the last fix; a fresh attacker with no earlier
    verdicts tests the structure (see 33).

302. **From the second wording-only READ round on a docs row, the seat writes a landing bar into the
    brief.** Below the bar a finding is recorded and the row lands, and the reader flags only what
    is false or contradictory; otherwise rounds loop while the finding never moves.

303. **Every total in a message is printed by the script that built its table.** A total typed or
    added by eye can disagree with its own rows, and the seat or the human rules on the wrong figure
    before the correction arrives (see 157).
    *Seen: 3 (last 2026-11-11)*

304. **A handover that calls a tool installed names the exact file it checked.** Check the file each
    step loads before planning on it; a model reported installed can be missing one of its files,
    and an approved plan then rests on the missing half.

305. **The seat stays on the account that owns the shared pages it must write.** An invite across
    accounts may give page reads only, so a picker that sends the seat to the first account with
    room stalls the whole team; launch the seat on the owner account and keep builders off it.

306. **Keep each fix its own change, apart from any feature.** A fix bundled into a feature is lost
    when the feature is removed; after removing one, diff every script it touched against what
    sessions relied on.

## Plants, mutants and test design (harvest 2026-11-08 → 2026-11-13)

307. **A check of change or smoothness first proves its input changes.** A probe of an animated pose
    shows the pose moved, a "changes with X" check asserts its expected values differ across the
    inputs it uses, and a shape check has a did-it-move floor; a still pose or a flat series passes
    every such check (see 152).
    *Seen: 2 (last 2026-11-09)*

308. **A test drives the default the product uses.** A pin that passes the guarded option explicitly
    stays green when the default flips, and a test that sets an identity variable for every run
    never meets the unset default real sessions use; keep one case each way (see 110).

309. **A planted fault fires the same on every case.** Set it from a fixed base on each row (rest
    value plus offset), re-arm it on the test's own per-case event, never on idle input, and print
    how often it fired; otherwise it compounds row by row or fires only on the first case (see 69).

310. **Locate a plant in the mutated object itself, on an input where the check is green.** A
    mutation can reorder derived indices, so the clean object's index points elsewhere; on input
    already red, the planted item merges into an existing one and a count stays flat although the
    check saw it.

311. **A claim of what a check misses comes from a sweep of plant sizes at the worst spot.** Record
    the smallest fault caught at each place; find the worst spot by ranking every eligible spot with
    a cheap model of the check (sparse sampling, a higher local limit), measure the top few, and
    re-plant just under and over each reported edge.
    *Seen: 3 (last 2026-11-12)*

312. **A threshold mutant on sampled data stays green unless a sample sits between the old and new
    edge.** Pick or build the fixture by where its samples lie on both sides of the edge, and name
    in the pin which sample it relies on.

313. **A timed test window is counted in the code's own time and outlasts the guard's poll.** A
    runner at a fixed simulated rate fits too few frames into a wall-clock window, and a poll slower
    than the window hides the guard; check the test's wait knobs before calling a survivor's guard
    dead (see 172).

314. **A seeded state is planted after every step of the harness that empties it.** A stub that
    wipes storage or a fixture that rebuilds a database erases an earlier seed, the check still
    passes, and the mutant reading the seed stays green; spy on those calls before suspecting the
    code (see 139).

315. **A gate that stops at its first failure proves only the first mutant of a bundle.** Run each
    mutant alone, or confirm the gate goes on after a failure, before counting a bundled run.

316. **A scratch tree is checked against its source before each measurement.** A mutant battery
    leaves a copied probe tree holding the last mutant, and copies laid over a test tree go stale
    after a rebase; re-sync, port the patch onto the new base, and check one known count first (see
    239).

317. **A harness that copies tools into scratch resolves every repository path first.** A helper
    deriving the repo from its own location points at the copy; pass the repo path and refuse
    without it, and prove the harness once with no environment set, or a red can come from the copy
    (see 32).

318. **Nothing a running job reads changes until it ends.** No rebase, checkout or mutant in a tree
    a background run or gate still reads, and no edit to a bash script while it runs, since bash
    reads it by offset; stop the run, wait, or work in a copy.
    *Seen: 2 (last 2026-11-11)*

319. **A test that keeps its own copy of a production rule changes in the same row as the rule.**
    Seed one case that only the new branch counts, so a stale copy goes red at once, not the first
    time real data holds that case.

320. **A decoy for "some other owner" lacks the property under test.** A stand-in that recovers by
    itself (a restart policy, a signal handler) makes the check pass for the wrong reason.

321. **A check comparing a candidate with a reference pins the reference by hash and refuses a
    reference that is the candidate.** Otherwise pointing one at the other compares a file with
    itself and passes (see 156).

322. **A frozen fixture of a file other rows will change records its source hash and fails, naming
    what to redo, when the live file differs.** Otherwise the row that fixes the file leaves the
    gate green and the pins stale, and nobody is told.

323. **A self-test that walks the project's real files picks every file and count by name from what
    it reads.** A held file count, a literal line searched in the live file or a position in a list
    fails on the very edit the guard exists for; build plants from the guard's own parsers, turn a
    plant's crash into a red case line, and add real-edit rows on a scratch copy.
    *Seen: 3 (last 2026-11-11)*

324. **A census never walks the file list of the check it guards.** Drop a root and both go blind
    together; give each root its own count from an independent walk, and set floors well below
    today's count, proving the rule with controls (see 155).
    *Seen: 2 (last 2026-11-11)*

325. **A rename test fixture is large enough for git to report a rename.** Check the diff header
    says "rename from"; a tiny edited file becomes a delete plus an add and the case passes for the
    wrong reason.

326. **A run's exit code proves nothing until its error lines are counted.** Engines log script
    errors and exit 0, a runner that counts FAIL lines reads green when a helper fails to parse, and
    a check that prints a failing table but exits 0 is no check; grep each check's own lines and the
    engine's errors (see 10 and 176).
    *Seen: 3 (last 2026-11-12)*

327. **A test shim never acts inside a query.** A hook that clicks when a selector is asked for
    fires inside a check's own wait and performs the step the check should prove; give fixtures
    explicit steps.

328. **A test driver picks its branch by static markup, never by an element drawn from loaded
    data.** An in-memory stub answers before the load event and a real server does not, so the
    driver takes the wrong branch and fails checks of another page.

329. **Before adding to a shared node or record, grep the checks that read it whole.** An element
    put inside a text node changes that text for every reader, and a variant-only field turns an
    equality check red; put additions beside, and measure both of a reviewer's rules before
    designing, since they can conflict.
    *Seen: 2 (last 2026-11-12)*

## Renders, shaders and real hardware (harvest 2026-11-08 → 2026-11-13)

330. **An engine setting or visual effect is proven by rendering two values of it, never by reading
    it back.** The renderer can ignore a stored value (a camera mode drops a distance cap, a
    material drops the node's scale) while the pin reads it; look at one render of every new effect,
    then pin the setting that carries it to the screen (see 119).
    *Seen: 2 (last 2026-11-09)*

331. **When the gate cannot run a shader, pin its text by hash and prove its logic on a twin plus a
    real render.** A headless pin on the knob and uniform stays green with a shader branch switched
    off; a CPU twin compared pixel for pixel with a software render makes plants cheap, and one
    render cross-check catches shader-only drift (see 119).
    *Seen: 2 (last 2026-11-11)*

332. **A shader change gets its first draw measured cold on the real GPU, under a watchdog.** A gate
    without a renderer never compiles it, and a shader that matches its twin can still freeze the
    first frame for minutes; change one constant so no cache holds it, and kill the launch at a time
    and memory limit.

333. **A stand-in renderer ranks variants; it does not predict the real hardware.** The ratio
    between the two changes with the kind of code, and memory-hierarchy gains do not exist on a CPU;
    put cheap stand-in variants on the real hardware before choosing or dropping a form.
    *Seen: 2 (last 2026-11-12)*

334. **A fix is accepted on every axis the row names in its first real-hardware run.** The red axis
    gets the attention, and a second hardware run is the scarcest thing a row has.

335. **Tune a pixel rule on an offline twin fed its dumped inputs, then write the real one to match
    the twin exactly.** Prove the dump by re-implementing the old rule offline with zero pixels
    different; a twin sweeps a setting in seconds and shows which layer drew each pixel, where each
    real render costs a minute.

336. **A frame-time verdict on a busy host is taken in a quiet window, with the GPU's own time
    beside each rep.** Count a rep only when the change-off run passes too; under load both fail,
    and swapping the pass line after seeing results makes the verdict noise.

337. **Identity claims start with two runs of the unchanged code.** Builds carry random ids, set
    order and time stamps, and some output lines change every run; mask what moves, prove identity
    by content, and record the unchanged rerun as the noise baseline (see 80).
    *Seen: 4 (last 2026-11-11)*

338. **An animated input is seeked to a fixed time and settled before a diff or a calibration.**
    Frames advance by wall-clock delta, so "frozen after N frames" differs per run, and drift of a
    few units reads as a loop that will not converge.
    *Seen: 2 (last 2026-11-09)*

339. **A byte-identical pixel check is taken with screen-space post effects off in both trees.**
    Glow, bloom and anti-aliasing spread any change outward; give the effect-on view a stated bound.

340. **Where a part shows is taken from the real render with and without it.** A mask render that
    swaps materials runs a different pass and loses near-ties the real material wins; use masks only
    to classify what lies under the changed pixels.

341. **Review pictures in the form they are judged.** Colour references in colour, masks tinted over
    the picture; a greyscale sheet and a dark mask each drove a wrong reading.

## Measures, meshes and pictures (harvest 2026-11-08 → 2026-11-13)

342. **A counted bound is set from every case the check judges.** Measure a noise floor at the
    states the limit will judge, include the rest or no-input case, and take a time limit from every
    logged run, not a recent handful; a bound from quiet or extreme cases refuses the first real one
    (see 142).
    *Seen: 3 (last 2026-11-12)*

343. **A probe hunting a rare state samples every step and logs the full state the first time it
    sees it.** A state that lasts between two events is skipped by sparse sampling, and an unseeded
    source can stop it coming back.

344. **A bound checked at samples holds only at the samples.** A blend sampled per half step, keys
    exact at their anchors and a distance rule checked only at vertices all miss what runs between;
    re-sweep finer, measure in-between states, and measure segment to segment.
    *Seen: 3 (last 2026-11-10)*

345. **Local shape rules are met by a shape arranged globally.** A ribbon wound, folded or looped
    keeps each point near its own neighbours; check each point against its own matched part, add
    global bounds, attack with folds and loops, and state the worst case the rule still admits.
    *Seen: 2 (last 2026-11-10)*

346. **A per-pose distance measure fixes its reference surface at rest.** Taking the closer of two
    surfaces per pose counts a part sweeping past as a jump, and a sign taken from a moving frame
    flips under rigid motion; sign by the closest surface's own normal.

347. **A tolerance merge goes by true distance and caps the group's span.** Rounding to a grid
    leaves near twins across a cell line apart, and a transitive merge chains far past the pair
    distance; test with near twins across a cell line.

348. **Compute small angles in float64 from the rotation's skew part, never from acos of a float32
    quaternion.** The float32 form reads tiny angles as exactly zero, so a tight tolerance looks met
    when it is unmeasured; exact zero on noisy data is the tell.

349. **A tolerance or landmark fitted on one input is checked against the feature on every input.**
    A gap bridge sized for one mesh closes a real gap on another, and a landmark taken from a proxy
    boundary sits off the real one; a verifier rebuilds each landmark by a second definition.

350. **An exact oracle uses the measured code's own reference points.** An oracle anchored slightly
    differently moves its line with the code's and hides a systematic error on every input; check
    where its minimum lies, since a minimum on a boundary is an interpolation gap.

351. **Pick the first element of a shape matched across frames by a feature unique to it.** An
    extremum over near-ties flips between frames and rotates everything bound to it, inviting local
    patches; test the one root-cause fix alone before stacking any.

352. **Surface normals for a dent measure come from an area-weighted disc, not the one-ring.**
    Sliver faces swing one-ring normals and report fake dents on a perfect shape; prove the floor on
    the same mesh projected onto a sphere, and plant known dents with a prediction, since measured
    depth can read under the planted one.

353. **Blended key shapes are solved together, with a term that keeps neighbouring keys smooth.**
    Keys built alone are clean and their in-betweens ripple; a measuring change must still fail the
    old defect, with old and new numbers side by side.

354. **A picture diff builds its allowed area from drawn positions.** Rest-pose positions miss faces
    moved by deformers; include every face touching a changed vertex, by position or normal.

355. **Build the input variant the runtime is verified on, not the build tool's default.** Two
    variants of one mesh can differ exactly where the runtime needs them, and a build on the default
    passes every build-side check.

356. **A "no worse than before" count is compared item by item.** A total can fall while new defects
    appear where old ones were removed; count the new ones beside the total (see 87).

357. **A picture check that caps only the bad direction passes an effect nobody can see.** Pair
    every "softer" or "less" check with a floor measured at the shipped size, and plant the
    too-faint case.

358. **A level-count guard caps each cluster's width and the share outside the counted levels.** A
    smooth ramp shows a few big clusters plus a thin tail, or one wide cluster, and passes as
    banded; run a gradient mutant (see 161).
    *Seen: 2 (last 2026-11-08)*

359. **A noise copy moves its points off the original facets.** A plain midpoint split measures the
    lookup, not the noise; say which copy a noise number came from.

360. **Measure a line's length along it, never as its pieces' box sides.** Joining two pieces into
    one bent piece lowers the box sum with nothing lost.

361. **Measure drawn lines by per-pixel coverage and local width.** Counting pixels near the line
    colour drops anti-aliased pixels, and area over length under-reads tips and curves; define
    outside by component size so holes in the subject are not skipped, and take the floor from
    repeat captures with sub-pixel shifts.

362. **A kink test on a sampled curve normalises by the series' median step and flags isolated
    peaks.** Step ratios fire wherever the slope nears zero; measure the worst smooth case and a
    known corner before picking the threshold.

363. **When a rule combines two measurement methods, preview a change on every method.** One method
    may be blind to the change and report it as free.

## Guards, hooks and secrets (harvest 2026-11-08 → 2026-11-13)

364. **A guard over a file another program reads parses it with that program's own code.** Hand
    patterns leave a bypass wherever the two parsers differ (spaces around "=", a BOM, line breaks
    only the reader splits on); prove a superset by feeding both one corpus.
    *Seen: 2 (last 2026-11-13)*

365. **Input a guard cannot parse is a refusal, never an allow.** Count the parsed rows and refuse
    on zero or on any unparsed line while another source says something is there; a "not dangerous"
    shortcut for unparseable input is safe only where another check refuses it (see 59).

366. **An "edited line is not new" exemption pairs whole lines one to one.** A pool of matched
    phrases across a hunk lets an old phrase move onto a new row.

367. **A hook that passes its time limit is dropped silently and the command runs unchecked.** Bound
    its run time from the worst input: no quadratic string work (bash `${v//[set]/}` under UTF-8,
    shlex on one long word), a budget checked in every slow loop, glob patterns matched as text and
    never expanded on disk; replay thousands of real calls to time it.
    *Seen: 4 (last 2026-11-13)*
    *Home: tests/hook-time.test.sh (2026-11-14)*

368. **A cooperative time budget cannot stop one long library call.** Bound each regex or tokenizer
    call, size-test it with inputs that defeat its look-behinds and anchors, and run cost tests and
    fuzz harnesses in a child with a wall timeout and an address-space cap from the first run, since
    an input can blow up while it is built.
    *Seen: 3 (last 2026-11-12)*

369. **A hook run as `<interpreter> <script>` ends in `|| true`.** A missing script makes the
    interpreter exit 2, which blocks every call in every session.

370. **A command a hook refuses ran none of its parts.** Files its heredoc would have written and
    folders it would have made do not exist; write needed files in their own call, and use absolute
    paths with a marker check.
    *Seen: 2 (last 2026-11-12)*

371. **A tool that installs a git hook writes into the repo's own hooks folder, never through a
    link.** With a global hooks setting, `--git-path hooks` names a folder every repo shares, and
    one install replaces the hook for all of them.

372. **A stale-lock takeover checks that the guarded work is gone, not only its writer.** A child
    outside the pid tree, or a process in another layer, still runs after the writer dies.

373. **An integrity seal covers every field the consumer reads.** A seal over the inputs the guard
    judged, but not what the writer builds from, lets an edit made after the guard through.

374. **A server that takes a key in the query string writes it to its log unless the log line is
    built from the path alone.** A READ sends a throwaway token by every carrier, error paths too,
    and greps the log.

375. **A leak scan seeds from every record of the original and never prints values.** List
    structured stores by key name only; scan loaded values in memory for whole values and fragments,
    printing counts; include deleted and history records, and seed the verifier's scanner
    independently (see 219).

376. **A test stub for a machine probe uses made-up values.** Values just measured on this machine
    ship with a tracked file, and once pushed only a history rewrite removes them.

377. **A route around a key guard through a tool's own config is a bypass to put to the human.**
    Allow shapes may not cover a key given as an argument; present the config route as a conscious
    exception that needs a yes, never as a config line.

378. **A CLI flag passed explicitly overrides the same repo config.** A guard branch written for
    that config can be dead code; a surviving mutant shows it.

379. **A census across account folders dedupes by real path.** Folders can be links to one another,
    doubling every count.

## Live systems, docs and claims (harvest 2026-11-08 → 2026-11-13)

380. **Revoking a login also cuts its open long-lived connections.** A stream or long poll checked
    once at open keeps reading; test the open connection, not only the next request.

381. **A freshness check uses the writer's own time stamp, never the arrival time.** A reconnect or
    a polling read delivers an old record now, and a dead peer reads as live.

382. **A hold with a time cap is tested with an action after the cap fired while the awaited thing
    has not come.** A hold keyed on the pending job outlives the cap and swallows later actions.

383. **A polling check inside a long-lived handler ends the handler quietly when it cannot run.**
    Otherwise it outlives its test's resources and leaks errors into the next test.

384. **A heartbeat write is never pinned to the last version it saw.** A timed-out write still lands
    and moves the version, so every later pinned write is refused for good; order the final write by
    joining the heartbeat thread.

385. **"Who caused this event" is decided from data the event carries.** Compare its cause id with
    that of the event it ends, and treat any actor or parent as the system; another object's current
    state is rewritten milliseconds later and the check races.
    *Seen: 2 (last 2026-11-10)*

386. **A claim about what happens across a reload proves the order of events.** Each step can be
    true while an event fired by the same reload lands first and skips the restore; trace whether
    the change can make the skip condition true.
    *Seen: 2 (last 2026-11-10)*

387. **A UI control is checked against the live service list.** A misspelled service passes every
    state and feature check while every press fails.

388. **A last-changed time is not when the thing changed.** It moves on restart, and a sensor that
    reports only on change keeps its last value when the source goes quiet; read the history store
    before writing "since" or "stopped at".
    *Seen: 2 (last 2026-11-10)*

389. **Convert time stamps with a real zone database and compute durations in UTC.** A fixed offset
    shifts every time before a DST change, and the long day comes out short.

390. **A probe whose negative answer is the evidence must be unable to fail silently.** Read a
    banner by line with a timeout, not a byte count, and keep stderr visible: an unknown flag on a
    minimal shell prints nothing, which reads as "no match" (see 9).

391. **A claim about a live system is checked against that system's own version and format.** An
    export can be reformatted or miss a sidecar file, and a UI's default views change between
    releases; read the live writer's source at the running version.

392. **A runbook command and its control are tested exactly as the reader will run them.** A wrapper
    (ssh, a variable holding a header) re-parses quotes, and a control escaped by hand keeps what
    the bug strips, so both can pass while the real line fails.

393. **A copy of several files taken one after another is taken twice and compared, or
    snapshotted.** A change between the files gives a stale copy that passes every integrity check.

394. **A reads-only row streams remote output back, never to a file on the target.** A redirect
    there is a write and can fill its disk.

395. **Deploy each of several merged rows that touch the same files from its own merge commit.**
    Main holds only the newest version; check the hash the deploy sheet names before copying.

396. **A verifier dates a fact missing from a doc before calling it a deviation.** `git log -S` on
    the board: a fact added after the builder's commit is out of scope.

397. **A citation's line numbers come from the exact file its URL names.** A split or mirrored
    project keeps the text and shifts the lines.

398. **A how-to that depends on unmerged rows marks each such step with the row and the SHA it was
    read at.** Order the steps by what is on main, and grep each named command and file on main
    before sending it for checking.

399. **A review that includes a file in another repository names that file's commit.** A commit
    landing there mid-review makes a correct finding stale; re-fetch and re-diff before reporting.

400. **Port a change to a diverged copy as the new source plus the copy's own delta.** Patch fuzz
    can match a moved line and nest a function inside another; use `--fuzz=0` and check the final
    diff equals the delta.

401. **A release check models what the packager puts in and proves the model on a real package
    first.** A guessed model reports files that are not there, and a data file that only names a
    file is not a load.

402. **A verifier reusing its own script strips every per-case override and prints the as-built
    value.** A leftover override measures the fix round as unfixed.

403. **A text fix in a generated file goes into the generator, with a check that the output equals
    what it writes.** The next regeneration undoes a hand fix.

404. **A dataset that later READs reuse lives in a durable folder with checksums and a README.**
    Scratch is evidence on a cleanup clock, and the first quiet week deletes the baseline.

## Gates, shells and git (harvest 2026-11-08 → 2026-11-13)

405. **When one gate fails the same way on unrelated branches, it is the gate.** One timed run of
    main with a stamp on every line finds the silent step; fix it and widen fixed limits with a knob
    instead of telling builders to retry.

406. **Any fan-out over two workers is a heavy job.** A throttle serialises only what goes through
    it, and a helper's own worker pool beside it starves gates into timeouts; run it through the
    throttle or at two workers, and look at the top processes before rerunning a timed-out gate (see
    103).
    *Seen: 2 (last 2026-11-11)*

407. **A queue wrapper that runs `"$@"` has no `--help`.** Probing it queues a real job that holds a
    slot until killed; read its header and check the queue after any probe.

408. **Anything printed after a verdict line cannot change the exit code.** Under `pipefail`, `|
    head` exits 141 when it shuts the pipe early, failing green runs at random and more often as
    output grows; use `awk 'NR<=N'`, `|| true` and an explicit exit (see 82).
    *Seen: 2 (last 2026-11-12)*

409. **A merge-prep rebase of a branch someone still has checked out goes on a new branch from the
    approved tip.** Git refuses a second checkout, and moving the ref under a running READ changes
    what it reads.

410. **A keep-both merge rule for a notes file is wrong in a rebase.** Each replayed rewording
    conflicts with its own older wording and every version stays; diff the added lines against the
    pre-rebase branch.

411. **Never build a staging list from `git status`.** It lists untracked files, so a tool's stray
    output rides in; name each path, and resolve helper output folders to absolute scratch paths.

412. **After restarting a background run, read only what the new run wrote.** The old log keeps the
    old error until overwritten, and a task can be reported done while its child still runs; check
    the log's time, wait on a done marker, and list processes before relaunching (see 104).

413. **In Python multiprocessing, code that can run in a worker raises an Exception, never
    SystemExit.** A worker's SystemExit kills it and the pool waits forever for the lost task.

414. **A nearest-candidate search with every candidate filtered out widens, then refuses loudly.** A
    fallback to the first element returns an arbitrary one that shows up far downstream; pin it with
    an all-banned case.

## Submitted (not yet cleaned)
- A new check on a produced artifact (a picture, a mesh, a render): measure its noise on a REAL produced output before trusting the bar, not only on the synthetic control; a bar below that noise reads good output as bad, and a distance measured along one axis explodes where the shape runs parallel to that axis (use nearest distance). (2026-12-03, picture-repaint row)
- A check that only counts topology (no open or non-manifold edges) says nothing about geometry: after any step that stitches two meshes together, run the geometric fold and self-crossing check at once, before building on the result. Why: a stitch strip can be topologically perfect while dozens of its triangles face backwards, and every later stage inherits the hidden fault. Case: a 3D build's stitch stage passed its topology checks; the mesh-fold check, first run two stages later, found ~95 % of its red edges in the stitch strip (2026-12-03).
- Before recycling a builder onto its brief, append a RESUME POINT to the brief (what is DONE and never redone, which status file/branch/worktree to resume from, who owns each lane) and push it: a fresh session reads the brief, not the builder's status file, and two of four recycles in one seat restarted finished plans or an old round (2026-12-03).
- A claim about what the user can or cannot see ("invisible in the app") must be tested at every view the user can reach (a free-turning camera = a sweep of angles), not only the default view; word it by what every sampled view showed. (Builder end report 12-03: a default-angle-only claim was refuted by the verifier at the head-on angle.)
- A question a builder writes for the seat inside a plan or map file is not asked until something tracks it: list every open question in the STOP message itself, and before any card tells the human a thing "waits on your answer", name the card that asks it. Why: a question buried in a file is read once and dropped, and the human is then told he owes an answer he was never asked. Case: a size question sat in a plan file for a day; a later card told the human a planned dial waited on his size answer; no card had ever asked it (2026-12-03, a 3D builder row).
- When three fixes in a row clear one of two mirror-image spots and break the other, stop tuning: freeze the best build, show both spots side by side to the human, and let the visible cost decide (seat, 2026-12-03).
- An inside/outside test by crossing parity counts EVERY crossing of the line; a search window may only pick the nearest walls. Case: a gap check counted crossings within 15 cm of the middle while the shapes reached 16-18 cm, so the count went odd and open gaps read as solid on every cut above the lowest one; the check reported 1 bad cut where there were 12. Before trusting a gap check's green, reproduce its scan outside the check on the case it should catch (builder retro, 2026-12-03).
- A "no worse than build X" bar needs X checked for the defect being fixed first: an old build's better number can come from that very defect (its best points were fold vertices), and the bar then protects the artifact (2026-12-03, a 3D builder row).
- A turn or angle bar at a named corner is measured with the resample grid passing THROUGH the corner, never on a grid that happens to fall near it: an off-corner sample rounds the corner off. Case: a bar was set from a reading of 53 deg; through the corner it was 82 deg, and shifting the grid 1-2.5 mm gave anything from 54 to 88. Report the grid-shift spread with the number, and let a split at a named corner never hide the jags beside it (no end skip there). (builder retro, 2026-12-03)
- 2026-12-02 seat: a brief that names a resume sha ("start from X") goes stale as soon as a builder hands over mid-row; twice in one day a fresh builder READY'd on an old sha. Name the branch tip and "the last HANDED OVER section in the status file" instead of a sha.
- A background wait for a commit to land tests the thing itself (the changed file's content, or only commits in <tip seen at start>..origin/main), never a grep over the last N log lines. Why: older commits that mention the same word end the wait at once and read as "landed". Case: a watcher for a hotfix fired on an older board line saying "hotfix assigned", and a second one on a board commit about the same scan; the fix was not merged until a watcher checked the offending line in the file (builder retro, 2026-12-02).
- When a generated output fails a checker with a large count, break the count down by which generated parts each failure sits between (a by-part-pair table, with the checker's own routine) BEFORE changing anything: one builder's 1,256 crossings were two parts folding over themselves (offset directions taken from raw per-point normals), not the suspected sideways slide, and the next round fell to 324 from that one table. (builder retro, 2026-12-02)
- A sibling recycled onto a row that is already built reads its brief and starts the row from scratch (new branch, step 1) unless the assign message names the finished branch + sha and says "do not rebuild"; put "state: built at <sha>, in READ" in every re-assign to a fresh session. (2026-12-02)
- Before assigning a backlog row older than a week, read its external source (the card, issue or ticket) — not the row text: one seat assigned a row whose card the human had closed the day before, and another quoted a rule the human had already dropped, both from stale records (2026-12-02).
- When a mapped or fitted output fails a smoothness check, count the same defect on the TARGET it copies before refining the output, and never let one stalled spot stop a refinement loop everywhere (freeze per element). Why: refinement cannot remove a defect the target itself has, and a smoothing pass applied to a coarse target can multiply it; a global "worst error stopped falling" stop hides every spot that would still improve. Case: three rounds refined a map while the target held 861 sharp creases (a projection-based rounding pass raised them to 10,641; a plain blunt cap gave 97, measured in 16 s), and one stuck corner halted refinement after round 3 with 4,664 splits owed. (builder retro, 2026-12-02)
- A hand-off note names every evidence folder by its full path, never by a nickname ("kit scratch", "the a2 folder"). Why: the next session cannot resolve a nickname from the note, spends many calls searching, and a broad filesystem search can trip a guard on other projects' data. Case: a builder resumed from a status file that cited "kit scratch .../a2/" with no root; finding the folder took a dozen calls and one refused search. (builder retro, 2026-12-01)
- Before writing data that a shared page renders, check how the page draws that field (a summary drawn inside a closed chip grew every chip); and a review card for live data says "reload the page first" when the page reads it once at load. (seat retro, 2026-12-01)
- Work out the two sides of a check from different places, and write expected counts as plain numbers, never from the table the loop runs over; show the check fails when the thing it's about never happened, and give it a self-test with wrong input when every real caller is right. Why: a value compared with its own copy, or a count compared with a formula from the same table, also agrees when both are empty, and a "fails on zero checks" guard misses it when the count check counts itself. Case: a reused-resource test passed with the first use skipped, because both logs it compared were empty; emptying the table of required cases left three tests green with nothing measured. The earlier mutants had caught neither.
- A test recorder never files what it captured under an id the system can hand out again (a client port, a process id): each connection gets its own log object, and its reader takes that object only once the connection has proved it is the new one (after its own response headers), then keeps it. Why: a reused port appends to an old connection's log, so a reader that takes "the second write" gets another connection's bytes or a header block; the check then fails with correct code or passes with wrong numbers, and it happens too rarely to see in a few runs. Case: 11 of 13,440 measurements were wrong, all on a port an earlier request had used; forcing the reuse gave the same wrong size every time.
- A check built on a sum or difference of measurements records every raw measurement and takes each one a second way that shares no code with the first (the receiver's own bytes against the sender's log), and one case makes all of them wrong on purpose to show it notices. Why: equal errors on both sides cancel, so "exactly 0" can pass with every size wrong. Case: a four-way size difference was exactly 0 when the same header block replaced all four lists, and +1 when it replaced two of them.
- A plan approved "as sent" is saved word for word as a file in the row's evidence folder when it is approved, and the rulings name that file. Why: a message lives only in two sessions' logs, and recycling a session loses it. Case: rulings said "approved as sent"; by the time a fresh builder started, both sessions had been replaced, and it had to search old session logs to find the plan (2026-11-30).
- Before giving a fix round to a session already past half its handover mark, measure its fill and allow for reading the code, its tests and the earlier rounds' notes; if that could take it past the report mark, split the round up front (RED and the fix here, proofs in a fresh session). Why: the reading can cost more than the fix. Case: a builder went from 240K to 310K before its first edit, so the proofs had to move to another session (2026-11-30).
- A timing test of something that repeats on a fixed period must vary WHEN it acts across the whole period, use the same points for base and candidate, and record each point; runs at one point count as one point, never as separate samples. Why: a test that acts at a fixed delay after the event that starts the period always lands on the same point, so it passes without trying the slowest case. Case: 60 revokes of a stream re-checked every 0.5 s all closed at 0.300-0.302 s, because each came about 0.7 s after the last event; matching times gave it away (2026-11-30).
- Check the shared queue in one command, read the result, then launch in another; never chain `status && launch`. Why: a status command succeeds even when its output says to wait, so the chain launches anyway. Case: a builder told to let another row's jobs go first printed the queue, with one of them waiting, and launched in the same command; that job happened to get its slot first (2026-11-30).
- After a command has sent a write, every error of ANY type at the write, the re-read, the safety check or the undo is handled as a failed step, never by a list of error types, and the tests raise a made-up error class at each step. Why: a list misses the next type, and the miss skips the safety step as well as the result line. Case: a reply cut right after its status line raised a key error outside the list, so the undo never ran and a late answer stayed hidden behind a closed record; a mutant that only adds that one type to the list still goes red. (2026-11-30, builder)
- When a predecessor seat swapped the work the human asked for for a substitute (cards in place of the rewrite he asked for), the new seat rereads the human's original words and does what they ask; his answers to the substitute are not a yes to the swap (2026-12-01).
- A guard refusal hit by one session is never sent to another session or a 'sanctioned route' to run: asking a peer to do it, or to name a way around it, is the same refused work; only the human decides (2026-12-01).
- A row of variants made by moving one knob needs the clean check on EVERY variant before any picture is shown: the base variant passing proved nothing (1 of 5 clean on the first build; the shifted ones folded where the move met a fixed edge). (2026-12-01, builder)
- (2026-12-01, a seat) When the human describes a screen shape the tool can't do yet (one card with a box per picture), route his exact words to whoever builds the tool and say what works today; never ship a substitute shape that touches many items (N separate cards) without his OK on that exact shape: three wrong substitutes in a row cost a full round each and 96 writes to undo.
- Before running a falsify mutant that moves a boundary, check it against where the plants sit: a mutant that moves an edge onto a plant's exact value, or past no plant, cannot fail, so its 'survived' says nothing. Why: a planned mutant moving a near/over edge from 1.5 + N to 1.5 would have passed plants at 1.5 and 1.5 + N + 0.01 by construction; caught on paper and replaced by one moving it to 1.5 + 2N, which went red. Case: 2026-11-30, a three-mark grade with plants at its edges.
- Before a round builds or widens a tolerance column in a table, name the line of code that reads it when a result is graded; a reader of that round checks it by grep. Why: two fix rounds built a per-cell noise allowance into a target table while the only grading comparison used a fixed 1.5 cm and read no column at all, so the allowance changed no grade. Case: 2026-11-30, a size-target table and the picture pack that grades bodies against it.
- A falsify plant for a max - min (spread) check must move the reading that is currently the extreme one, past it: a shift of any other reading stays inside the range and the check stays green for the wrong reason. Why: a +0.08 plant on the first reading of a stage did not go red; on that stage's max reading it did (1 cell over, as predicted). Case: 2026-11-30, a sub-pixel noise sweep checked against an error bound.
- A smoothness gate on a fitted growth curve is falsified with BOTH a planted jump and a planted flat stretch right after a big step: a per-step cap (no step more than 2x its larger neighbour) rejects jumps but passes flats, so only a second-difference cap stops a staircase. Why: the per-step rule alone let a curve with 0.01 steps right after a 2.25 cm step pass; it looked like a staircase gate because every planted jump failed it. Case: 2026-11-30, an independent read of a per-stage size table.
- Repeat of 63 for long non-gate runs: a heavy run started under the gate queue with --log is voided by any edit to its tree, so work that arrives mid-run (a fix round) goes into a second checkout detached at the run's commit and is fast-forwarded onto the branch after the run ends. Why: a 19-minute picture pack was running when a fix round arrived; editing in place would have voided it. Case: 2026-11-30, a picture-pack lane.
- An exclusion table for a measurement (rows to leave out because something covers the measured edge) is read against the MEASURED edge drawn onto the input, at the measurement's own resolution, never against the input alone. Why: hand zones read by eye from the drawing at 10 cm ticks were off 2-4 cm, because which rows the hand spoils depends on where the measuring rule puts the edge, not on where the hand is drawn; an independent reader found it. Case: 2026-11-30, an outline-vs-drawing check.
- Load every skill a brief names before the first step, not at the step that uses it: a posting or data skill's access rules (which store a builder may read) bind the earlier gathering steps too. Why: a builder gathering the human's past words for a requirements list read the live store directly, which the posting skill (loaded later, for the posting step) forbids builders even read-only. Case: 2026-11-30, a requirements-list lane.
- Seat: when a builder's fill is within ~50K of its report mark at a fix round, hand the round to a fresh builder with a short written map (change locations, test files, run commands, traps) instead of letting it start; a round split mid-way costs more than the map (hub era-14, 2026-11-30).
- An allow-list that judges program code as harmless is fail-closed only when it also covers names rebound in another scope or deleted (the builtin stays reachable), the code's output piped or redirected into anything that runs it, and files other programs load by a fixed name or run as an argument (a build file, a tool's config, a module on the import path, `-m` runners); a reader attacks these three before trusting it. Why: two fix rounds replaced a name list with allow-lists and each still let real reaches through, found only by running the allowed commands on a scratch copy. Case: a guard rule's false-alarm fix, three READ rounds, 2026-11-30.
- A log or status entry takes each row's facts from its merge commit, its gate log's SHA line and its verifier's report, never from the archived board row, which can be a snapshot taken before the merge. Why: four archived rows still read paused or waiting though all four were merged. Case: a milestone log entry, 2026-11-28.
- A claim that a warning shows on every gate is checked against clean builds only: a builder's incremental build can print 0 warnings on a tree that has one. Why: a log entry said every later gate printed the warning; two builder gates printed 0 and the verifier caught it. Case: a milestone log entry, 2026-11-28.
- A text check that refuses named protected places matches by path parts after ONE normalizing pass (home variables and ~ expanded, backslashes read as /, // /./ x/../ collapsed) and lists every protected place explicitly. Why: a plain substring match covered one place only by accident (a parent folder's name was a prefix of the protected folder's), so the switch to part matching silently dropped it until a test named that folder. Case: a request-list content check, 2026-11-29, the builder.
- A mutation-test driver must treat a gate that exits 126/127 (not executable, not found) or prints no pass/fail line as NO RESULT, never as a kill: a run where every mutant "died" with zero failure lines proved nothing (2026-11-27).
- A context-fill number in a report comes from a fresh meter run at the moment of sending, never an estimate (repeat). Why: a builder wrote "fill ~150K" in a RED report from a guess while the meter would have read far higher.
- A bug that only shows after a fixed time limit (a wait that gives up after N seconds) is proven live with a probe that holds past N, old and new code run side by side in the background, all in a throwaway temp folder. Why: script-shape tests showed the limit was gone, but only the live run showed the old code really left the folder behind (gave up at N plus its retries) and the new one removed it.
- A context-fill number in a report comes from a fresh meter run at the moment of sending, never an estimate (repeat). Why: a verifier wrote about 130K from its head; the meter read 179,567 and a correction had to follow. Case: a verifier's report, 2026-11-24.
- A "the page renders the same" proof by DOM snapshot strips inline script elements before comparing, and is shown able to see a real difference first. Why: the page's own script text sits in the body snapshot, so a comment-only change reads as a DOM difference while the drawn page is identical. Case: a base-vs-head page check, 2026-11-24, the verifier.
- A context-fill number in a report comes from a fresh meter run at the moment of sending, never an estimate (repeat). Why: a builder twice wrote a guessed fill in a GREEN-FINAL and had to send a correction (said ~200K, measured 247K). Case: builder hand-off reports, 2026-11-24.
- A script that a durable doc (a recovery or restore guide) tells a future session to run lives in the repo beside that doc, never only in session scratch. Why: scratch is cleaned when the row closes, so the restore step would name a file that no longer exists months later. Case: a cut-over's page-copy helper named by a recovery guide, moved into the repo at a fix round, 2026-11-24.
- A context-fill number in a report or hand-off comes from a fresh meter run at the moment of sending, never from memory or an estimate. Why: a verifier reported about 125K from its head while the meter read 243,921, nearly double, and the seat plans recycles on that number. (2026-11-24, the verifier)
- A check that exempts "not an agent session" by an environment variable is an off-switch unless the rule forbidding changes to that variable covers every command, not only the tool it was first written for; name launchers that start a process outside the session's environment (systemd-run, at, cron) as a stated limit. Why: a session could unset the variable and run the guarded command unchecked. Case: a per-project data check whose identity rule fired only on the key tool (2026-11-21, the verifier).
- A guard that matches protected paths word by word in a command misses a wildcard before the protected name (`cat base/*/home/x`) and a literal path inside inline code (`python3 -c`, `node -e`, `bash -c '...'`); test those shapes explicitly, and compare the shell rule with the file-search tool's rule for the same pattern. Why: both shapes passed while the tool form of the same pattern was refused. (2026-11-21, the verifier)
- A list of leaked copies to delete must be rebuilt by the data's shape, not one file type: the same data also sits as exports (folders of hundreds of JSON files, several MB each). Why: the list removed the database copies and left dozens of export folders of the same data. (2026-11-21, the verifier)
- A SQLite file that may be REPLACED while other processes have it open must not run in WAL mode: SQLite finds its side files by the file's name, so the old file's -wal (kept by the open connections) is replayed onto the new file and readers see old rows under the new file's settings. Use journal_mode=DELETE and refuse (fail closed) when a -wal or -shm sits beside it. Why: a swapped list read as a mix of old and new. Case: a shared sign-in list kept an old device signed in after the list was replaced (2026-11-20, a builder, caught by the verifier).
- In SQLite rollback-journal mode a bookkeeping write on a read path (last-seen, counters) must never wait: a waiting writer holds the PENDING lock, which stalls every other process's reads, so use busy_timeout 0 and skip the write when busy. And SQLite can answer "locked" at once despite busy_timeout (it skips the wait when waiting could deadlock): retry busy answers yourself within the wait and report them as busy, never as a broken file. Why: a held read signed valid users out for its whole length. Case: a sign-in list under a sqlite3 shell (2026-11-20, a builder, caught by the verifier).
- A program that enforces a secret must not be able to read that secret's file itself: store only its hash and compare against the value the key broker HANDS in (and refuse a handed path that points into the secrets folder). Why: if the program can read the key, any session that can run the program passes the check. Case: a pairing access for a device list shared by several projects (2026-11-20, a builder; design point the seat kept as the core).
- A builder that reaches the context report mark mid-row hands over in one pass: commit the green part locally by explicit paths, move any half-ported test file OUT of test discovery (into the row's evidence folder), write STATUS.md with the exact remaining steps and name mappings, then report fill to the seat; a parked file left as test_*.py breaks the next gate run. (2026-11-19, a builder)
- A "decoration hides before content clips" guard must also prove the decoration adds no size to the content itself: measure the clip against the OLD look rendered in the same test (a test theme with the old shape), never "every decoration hidden = fine". And a mutant that restores the old line verbatim after a new clamp can be equivalent (always 0): mutate to the old EFFECT. (2026-11-18, a builder, caught by the verifier)
- A fresh session is not an outside view: one started in the project folder auto-loads the project's rules and memory index, so for an unanchored review hand it only the item, in a folder or chat with no project context (seat, 2026-11-18).
- Before quoting a list from a tool's output to a human, check its length against the count the same output reports: a list printed in processing order (an item removed twice, an item removed and later back within the limit) can disagree with the final count, and the human gets numbers the check never judges. Quote the final state. (2026-11-18, a builder, caught at card drafting)
- An outlier rule ("leave out the point that sticks out") is proven only by planting the same outlier at two sizes and getting the SAME fit: one-pass detection fails it (one big outlier pulls the fit, so its neighbours look out the other way) and so does a smoothing weight chosen with the outlier in; remove worst first, refit, repeat, and re-choose the weight on what is left. A peel loop that still judges removed points never ends. (2026-11-18, a builder, two recorded misses before the fix)
- A file a session wrote and a cleanup deleted can be rebuilt byte-exact by replaying that session's transcript (Write/Edit + file-writing heredocs, in time order, in a sandbox that runs nothing else); prove it against any recorded md5 or output before trusting it. A scratch cleanup that keeps only text must keep code files too (2026-11-18).
- A planted known-bad built for one input (a reference outline) must be shown to land on the real target before its red counts: a plant that cuts the wrong region stays green forever and proves nothing (2026-11-18).
- When a guard has two overlapping checks (a name test and a resolved-path test), assert in the test WHICH reason refused each case. Why: otherwise removing either check alone leaves every case refused by the other, and both mutants survive falsify unnoticed. Case: a path guard's name tests survived until each case asserted its refusal reason.
- Probe any setting read by both a shell reader and another language with a NUL byte in the value. Why: shell command substitution silently drops NUL bytes, so the two readers disagree. Case: a hook read `lo\0cal` as `local` while the Python checker refused it.
- A test that runs many cases against ONE shared fixture (one temp root, one running server) restores that fixture after any case that wrongly changed it, before the next case runs. Why: otherwise one mutant's damage (a help flag that stopped the server) fails every later case, the falsify count overshoots its prediction, and a red run cannot say which case caused it. Case: a help-writes-nothing test predicted 60 failures for one mutant and got 92; the 32 extra were later cases failing on a server the earlier case had stopped.
- A seat repeats a "next do X" line from an earlier seat's banner to the human without checking the row: the row had already merged, and the human was told a wrong order. Before stating what is next, check the row's latest status and git, not the banner text. (seat, 2026-11-17)
- A test of a spec's numbers (a duration, a rate cap, a range) writes the approved numbers as literals in the test, never reads them from the class under test. Why: a test that compares against the class's own constant still passes when that constant is changed, so the spec is unguarded. Case: 2026-11-16, a blink-timing test; a mutant that changed the class's constant would have survived.
- A before/after picture for the human renders "before" from the base commit itself, never from the new build with the old values swapped back in at runtime. Why: everything else the row changed (a renamed switch, a newly shown control) leaks into the "before" half and the human compares against a state that never existed. Case: 2026-11-16, an old-vs-new colour sheet whose old half showed the new settings switch.
- 2026-11-16 seat: an image the human pastes in chat is already on disk (the session's images/<N>.png and the transcript's base64 attachment); builders cannot see the chat, so the seat copies it into the row's evidence folder and names the path in the brief, instead of describing it or asking the human to save it again.
- Before reading a green mutant as a blind check, prove the plant changed the state the check reads (print or assert the planted value at the moment of the check). Why: code elsewhere can overwrite the planted spot every refresh, and the run then looks exactly like a check that cannot fail. Case: 2026-11-16 verifier: a plant on a label's position in its constructor was re-placed by a per-refresh layout call; re-planted in the layout call, the check went red as predicted.
- A verifier that copies live data to probe it puts the copy in its own session scratchpad and deletes it at the end, never in the shared evidence scratch. Why: the evidence folder is read and swept by every project's sessions and outlives the row, so a private project's data stays readable from any project. Case: several copies of one private project's live board found in the shared evidence folder while designing per-project data separation (2026-11-20, found by the verifier).
- A verifier probe that reuses the builder's test helpers is re-checked against those helpers' diff at every re-read: a helper the fix round changed silently changes what the probe tests. Why: a move-loop probe called the builder's drag helper; the fix round made that helper send the edge-drag message, which would have turned the move probe into a drag probe that passes for the wrong reason. Case: 2026-11-27, a window-size row's fix1 re-read.
- A verifier copies its probe files to the evidence folder after their LAST edit, not once after the first run: the seat removes the verifier's worktree when the row lands, and a copy made before a re-read's edits lacks them. Why: the re-read's new probes existed only in the removed tree and had to be rebuilt from the transcript, uncompiled. Case: 2026-11-27, a window-size row's re-read.
- A context-fill number in a report comes from a fresh meter run at the moment of sending, never an estimate (repeat). Why: a verifier wrote about 150K in a verdict message; the meter then read 190,111 and a correction had to follow. Case: 2026-11-27, a window-size READ.
- Before relaunching a long run, copy its exact command from the last run's record (status file, run log, memory note), never rebuild it from the tool's usage text. Why: a flag that looks optional in the usage can be required for the full run, and the miss shows only after the queue wait and the first steps. Case: a 20-minute picture-pack re-run died at its render step with a bare TypeError because the render-copy folder flag was left off; the note holding the full command was not read first.

Last clean: 2026-11-14
- 2026-11-16 A delta READ also re-scans the WHOLE row's new data files for the standing data invariants (parse with duplicate keys kept, schema), not only the delta: a duplicated key block a row added in round 1 passed two full READs and was found only by a later delta reader. Cheap: one parse per new data file.
- 2026-11-15 start-team.sh / lib-launch treat every host session whose --name matches the pool as a running lane of THIS project; a second project on the same host with overlapping lane names makes the launcher skip real lanes (the team came up with 3 of 8, no verifier). Match running lanes by cwd (or repo) as well as name. Workaround: --names with a pool the other project does not use.
- A loop that waits for a gate's test phase (to run something beside it) keys on a line copied from a REAL log of that same gate command, and a "wait until the helper exits" check never uses `pgrep -f <script name>` (it also matches the calling shell's own command line). Why: the wait keyed on a line the gate never printed, so the beside-the-gate runs never happened and the gate finished alone; the pgrep loop then spun to its limit. Case: 2026-11-15, flaky-timing test busy-host proof.
- Repeat of 157: a SHA written into a hand-off message is pasted from `git log`/`git rev-parse` output of that moment, never typed as a prefix from memory. Why: a builder reported a branch tip as "87c…" that never existed; the real tip was another SHA and the seat had to take a correction. Case: 2026-11-16, docs-and-pictures row hand-off.
- 2026-11-16 A check built from recorded mistakes is proven on the wider population too, not only on replays of the recorded cases: count every instance of the mistake in real session logs (by a definition written down first) and report the catch rate next to the false-fire count. Why: a warn-only hook passed all 4 recorded replays and had 0 false fires, yet caught only 43 % of the hand-written helpers it targeted, because most split the job between the script and the calling command; an independent verifier found it, and one more code shape lifted it to 98 % with 0 new false fires.
- 2026-11-20 Measure a path guard's reach with an instrument independent of the guard: run each test in its own process with a throwaway folder bind-mounted over the protected one (an unprivileged mount namespace) and read the throwaway's access time or an inotify count. Why: a guard loaded through an interpreter start-up hook never runs in a child started isolated (`python -I/-E/-S`) or behind a shell or wrapper (`bash -c`, `env`, `timeout`, os.system), so its own zero records said nothing about three tests that still read the real folder on every run and passed only because that folder's files were valid. Case: 2026-11-20, a test path guard READ.

A session that learned a lesson appends one line here the same day:
`- <the rule>. Why: <what goes wrong without it>. Case: <date>, <row or area>.`
No project names, folders or people. Once a week the `lessons-clean` skill turns these lines into
numbered lessons above (or one marked addition to an existing lesson), empties this list and moves
the date.

- A driver that starts a Windows program from WSL never pastes a converted (`wslpath -w`, `\\wsl.localhost\…`) path into shell text: pass it in an environment variable or through a wrapper that converts inside, and treat the build tool's "project file not found" as a non-result. Why: sh halves the leading `\\` inside double quotes, unquoted text or an unquoted heredoc, nothing builds, and a mutant battery scores empty runs. Case: 2026-11-14, sixth break across falsify drivers; fixed with a wrapper + a PreToolUse hook.
- A test that reads process-wide state which other tests switch is serialized with those tests (one non-parallel group), never retried around the race. Why: a retry hides the race instead of removing it. Case: 2026-11-14, colour-theme tests.
- A verifier that must show "the output did not change" builds ONE throwaway probe that compiles on both the base and the head tree (new APIs reached by reflection) and compares raw pixels byte for byte; for a runtime switch it also compares "switched live" against "built already in that state", whose equality proves the switch reaches every drawn element. Why: reading the builder's goldens or renders only consistency-checks the builder, and a colour-property fingerprint misses what is drawn. Case: 2026-11-14, theme READ (both windows 20/20 live == cold; base == head with the new picker collapsed).
- A helper script that hard-codes a worktree path builds and tests the wrong tree once reused for the next row; take the tree as an argument (or use the toolbox runner that does). Why: the run "passes" on another branch's code and the output looks plausible. Case: 2026-11-14, README picture row.
- For a rename that must keep hidden identifiers, prove them unchanged by diffing the sorted list of identifier-shaped string literals between base and tip (one grep | sort | diff), never by reading the builder's census. Why: a census lists what the builder saw; a hidden name derived from a renamed constant or a build property drifts silently. Case: 2026-11-14, a product-rename verification (53 vs 52 literals, the only differences the two approved ones).
- A fact-check of a log entry that summarizes a verification report checks each clause against the report's raw evidence (dumps, diffs), not its headings or verdict line. Why: a heading such as "nothing else changed" often has exceptions listed under it, and a one-line summary drops them, so the append-only log records a false claim for good. Case: 2026-11-14, build-log fact-check (both wrong clauses came from this).
- A privacy scan of a public copy also searches TEST SAMPLE DATA for the build machine's identity (CPU/GPU/board/RAM/drive model strings, PCI/PnP ids, monitor geometry, saved window positions, tool tuning values), built from a list of that machine's parts, with a per-part count that must be 0; user-name/path patterns miss all of these. Why: a scan that was clean on names/paths/keys still shipped one machine's exact hardware set, layout and GPU PCI id in test fixtures; a part-by-part count found them.
- A single-quoted `bash -c '…"$VAR"…'` (through a throttle or any wrapper) sees only EXPORTED variables: export the value first and read the run's own success line, never the exit code. Why: an unexported variable arrives empty, and a Windows tool given an empty path (powershell -File "") can exit 0 having done nothing, a non-result that looks like a pass. Case: 2026-11-14, a validator's package rebuild.
- A verifier writes its verdict (PASS/DEVIATES/BROKEN, DERIVED or not, the findings) to a file in the shared evidence folder, not only in its message to the seat. Why: a later fact check of the log finds only scans and gate logs, and the verdict it cites can only be marked "seat message only". Case: 2026-11-14, a three-pass public-copy READ.
- When a guard change is judged by replaying real tool calls from transcripts, pin the set (a folder of links to the exact transcript files plus a list of their names) and run the old and new guard on that same set in one sitting; never "the newest N" picked at two different times, and dedupe linked folders by real path. Why: newest-N drifts as sessions keep writing, so old-vs-new counts compare different calls and a verifier cannot rebuild them; a linked second-account folder also doubled the count once.
- A log or status-doc writer quotes a verifier's itemised evidence, never its section heading or one-line summary, and does not add a claim the source does not make. Why: a heading such as "outside the tables unchanged" sat above a list of changes outside the tables, and "the other rows keep their place" was inferred from a list that said they moved; both went into the log as fact and the log's own fact check had to send them back. Case: a release log pass, two false clauses caught by the delta READ.
- orient-brief reads `scratch/<year>/<month>/<ROW>/STATUS.md` with no project key, so two projects that reuse a row id inject each other's STATUS into a fresh builder; scope the scratch path by project. (seat, 2026-11-15)
- orient-brief reads the brief from the session's CURRENT worktree, so a brief committed on main after that worktree was cut shows "NO BRIEF"; read it from main (git show main:<path>). (seat, 2026-11-15)
- A seat wrote two guessed clock times on the board (hours off, the human's replies came hours apart); run `date` before writing any time. (seat, 2026-11-15)
- A throttled gate started with a trailing `&` inside a foreground shell call is not a tracked background task: no completion notice arrives and the session can wait on it forever; start long gates as tracked background tasks only. Why: the harness notifies only for tasks it started itself. Case: 2026-11-15, theme row gate.
- Repeat of 47 (bytecode cache), new shape: two equal-length one-line mutants of an imported module made in the same second; the second run loaded the first mutant's cached bytecode and showed its reds. Empty the cache before EACH mutant, not only after the restore. (verifier, 2026-11-15)
- Before predicting a falsify mutant red, probe that the mutated line is the protection that actually holds; and write probe evidence as you go, not at process exit. Why: a redundant line (a value overwritten later, a check another layer already guarantees) gives an equivalent mutant that reads as a wrong prediction, not a hole; a test host can end without running exit handlers, so an exit-time evidence file is never written. Case: 2026-11-15, two window-placement mutants on a redundant start position were equivalent (the window is moved to its saved spot while still hidden); an exit-handler summary file stayed empty under the test runner.
- A mutant applied to a source file that a build step copies or inlines can miss the artifact under test (the test builds from another source, or the fixture CLI silently ignores --mutant): before scoring, check the built artifact differs from the plain build (md5); identical = unapplied, never a survivor or a kill.
- Repeat of the "probe that the mutated line is the protection that actually holds" submission, new shape: a cleanup line removed from a close handler survived because closing first fires a visibility change whose handler already does the same stop; trace every second path that does the work before predicting red, and score such a survivor as near-equivalent, not a gap
- A desktop-UI test or probe that places windows "off-screen" can still show some on the human's monitor (the toolkit clamps popups onto a monitor, a dialog with centre-on-owner and no owner centres on screen, a minimised tool window shows a title stub): run a watcher that lists the test process's visible windows intersecting any monitor during probe runs, and fix the placement before the run, not after
- A guard that decides who may act from a record whose location the caller can move (a --home option, a settings file named by an environment variable) is sidestepped by moving the record: list every input that sets that location and probe each. Why: a fix that closed the option left the settings-file variable open, so a second read found a second route of the same shape. Case: a "seat only" command guard read its holder file from an overridable home folder.
- To compare a flaky check between two trees, interleave the runs (A, B, B, A) under the same load; never run all of one tree, then all of the other. Why: sequential repeats showed the head failing 3 in 40 against 0 in 40 on base; interleaved, both passed 40 in 40. Case: two hub-page timing checks the row under review could not reach.
- Before a falsify mutant, confirm the test loads the file you mutate; when a build step copies or bundles sources, mutate the copy the test actually serves. Why: a mutant on the unused copy runs green and looks like a weak test. Case: a READ mutated a built script beside its .src while the test built its page from the .src (2026-11-15).
- Before blaming a flake on "the tested tree lacks fix X, the clean tree has it", run `git merge-base --is-ancestor X` on BOTH trees and diff the code the test reaches; say the before/after counts as k in N and how likely the clean streak is by chance. Why: the "clean" tree may lack X too (same code, so the difference is noise), and 20 clean runs at a 6 % fail rate happen about 27 % of the time. Case: 2026-11-15, a hub page-test flake in a verifier READ.
- Before writing falsify predictions, count each mutant anchor in its file (`grep -cF "<anchor>" <file>` = 1); a table or block copied from another (a theme built on a base theme) repeats its lines, and the one-match tool refuses those anchors. Why: an anchor that matched twice had to be swapped after the predictions were written, costing a re-recorded prediction. Case: 14 mutants on a colour table whose base rows were byte-copies of another table.
- 2026-11-15 Before scoring any mutant batch, run the same focused command unmutated and read its test COUNT: a filter that matches no test (wrong namespace, a partial class spread over several files, a shell quoting slip) passes or "survives" every mutant (falsify-one exit 1), so two whole batches read as survivors and were non-results. Print the count per run and refuse a zero.
- 2026-11-15 To gate "the branch as it will land" before the merge exists: `git commit-tree $(git merge-tree --write-tree main <tip>) -p main -p <tip> -m …` gives a throwaway merge commit on no branch; gate it in a detached worktree. The later real merge had the same tree outside docs, so the verdict carried over with no second gate.
- brief.sh looks for a row's STATUS.md by row id alone, across every month folder of the shared evidence root, so a recycled builder can be handed another project's month-old STATUS for the same id as if it were its own resume point. Scope the lookup to the current project and month (or require the row's own folder), and print the path it used. Why: a fresh builder was shown a "PARKED … TODO" status from a different project's row with the same id; only noticing the date and topic stopped it resuming the wrong work. Case: 2026-11-15, a builder's lean start.
- 2026-11-16 A fix round in a brief can hold several numbered parts, and a later seat-ruling paragraph that settles ONE of them ("build part 3 this way") reads like the whole assignment; the builder built only the ruled part and the seat caught the gap before the gate. Before the first edit of a fix round, list every numbered part of that round's section and map each to a planned commit; send that map with the claim.
- 2026-11-16 Mid-row focused runs pick tests by the area you changed, but some tests elsewhere scan SOURCE TEXT (no colours, no banned words, no hooks in a folder) and read comments too; a comment written during the change turned the only full gate red. Before the full gate, grep the test tree for the changed file's folder or name and add every test that reads it to the focused filter.
- 2026-11-16 Before calling a base-vs-tip render diff yours, render the base at the branch's merge-base (or rebase first) and rerun the base against itself; for a theme with a random or animated layer compare its element fingerprint, not its picture. Why: main moves mid-row, so a base taken from main's tip shows a sibling's just-merged change as yours, and a random layer differs from itself run to run. Case: a row's proof showed one theme "changed" twice, once from a sibling merge landing during the row and once from its moving background.
- 2026-11-16 An off-screen render probe of an element that debounces its own size (a settle timer) draws nothing when the test only pumps the dispatcher, and the empty picture looks like a size problem; give the element's delay seam an at-once delay and make the probe throw a NON-RESULT when nothing was drawn, instead of handing over a blank render.
- 2026-11-16 A test that re-implements the product's math ("the pixel as the element draws it") keeps passing when the product's formula changes; a verifier mutates the PRODUCT formula, not only its constants, and the durable fix is one shared method both call, or a test that renders the real element.
- A seat order to delete a file races its own correction: a sibling acts on the first message before the second arrives. Before ordering a delete, grep the briefs and open rows for the path; never send "delete X" and then "keep X". (seat, 2026-11-16)
- A verifier asked to find every code shape a source-text scanner misses can find new ones forever. Cap a scanner row at a stated number of fix rounds up front, and name the rest under "Not covered" by ruling. (seat, 2026-11-16)
- 2026-11-16 When a test stops computing a worst case and measures it from the real product instead, check once that the measured value equals the computed worst case. Why: one sample (one frame, one seed, one input) can miss the extreme, so the check quietly gets easier while still looking stricter. Case: a contrast test measured from one rendered frame got a pixel one step dimmer than the brightest the code can draw; the fix took the brightest over many frames, which then matched the old formula exactly.
- 2026-11-16 To prove a change made a test see the real product instead of a copy of its formula, run the SAME product mutant on the base and on the tip: red at tip + green at base is the proof; red at tip alone only shows the test can fail. Then grep every other test for the same copy (one usually survives elsewhere).
- 2026-11-16 A seat writes clock times on the board, briefs and log from `date` (converted to the human's zone), never from its sense of how long ago something was. Why: one seat wrote three wrong times in one night ("1:3x" for 1:0x, "1:2x" for ~1:1x, "1:0x" for 12:50) and each needed a correcting commit, one an errata line in an append-only log. (seat, 2026-11-16)
- 2026-11-16 To commit only your own change to a shared config file another session left dirty, build the index entry from HEAD plus your change (`git show HEAD:f | <apply your edit> > tmp; git update-index --cacheinfo 100644,$(git hash-object -w tmp),f`) and apply the same edit to the working file; never `git add f`, which sweeps the other session's edit into your commit. (seat, 2026-11-16)
- 2026-11-16 A hand-over test sheet states each change against the build the reader has installed, never against an intermediate build only the team ran, and names colours and numbers exactly ("amber from 80 %"), never "the same as X". Why: an audit struck a "uses about 60 MB less than the earlier build" line (the reader never ran that build) and a "same colours as the bar" line (the colours differ). Case: test-build sheet, two audit fix rounds.
- 2026-11-16 A filtered mutant run is scored only after its output names the test meant to catch the mutant (by full name, or by a test count that includes it); a filter that matches no test of the targeted class is a NON-RESULT, never a survivor. Why: a verifier filtered by the test FILE name, but the class inside was a partial of another name, so only an unrelated 20-test class ran and all four mutants "passed", including two the contrast numbers said must fail. Case: 2026-11-16, theme contrast READ, caught only because the predictions disagreed.
- 2026-11-16 A test-only setting that moves where a permission check finds its trust files (credential folder, holder/owner file) is honoured only when the data the command acts on is inside that same throwaway root, and a fix of this kind is re-probed on every gated command, including the ones that need no credential at all. Why: an identity check on the credential file ("is this the real key, by inode?") does not cover a command that writes the data file directly or one that picks the server's own credential folder at start. Case: a fix stopped $HOME from moving the key folder and holder and added a test-root setting guarded by inode identity; with an EMPTY test root a non-owner named itself holder there and paired a full-rights device on the real data with no key read and no trace in the real holder file, and a new test even pinned "empty root = its own holder"; a second route restarted the service on keys made in the root.
- 2026-11-16 A cleanup trap set inside a shell function writes the path into the trap text when it is set (`q=$(printf %q "$tmp"); trap "rm -rf -- $q" EXIT`, plus INT/TERM traps that also exit), and its test counts leftovers on EVERY exit path: normal end, die/exit, and Ctrl+C. Why: an EXIT trap naming a function-local variable fires after the function returned; under `set -u` it errors and removes nothing, while a RETURN trap never fires on exit or a signal. Case: a fix moved a decrypt-folder cleanup from RETURN to EXIT with the local name, its new test covered only the failed-decrypt path, and every SUCCESSFUL run left a full decrypted copy in TMPDIR until an independent re-read caught it.
- 2026-11-16 A "the data must live inside the test root" rule also refuses a root that CONTAINS the real data, and finds where the real data lives without anything the session controls: no `git rev-parse` (GIT_DIR, GIT_COMMON_DIR and PATH steer it) and no settings-file override; read the VCS's own files (`.git` -> gitdir -> commondir) from the code's own path. Why: a parent folder of the real data passes "inside the root" and puts the root's own holder and keys back over the real data. Case: a containment fix for a test-root setting passed a root one level above the real data until a third check was added; the first lookup of the real settings through a git subprocess returned the worktree's own path once GIT_DIR was set (a mutant proved it).
- 2026-11-16 A check that two events happened in a given order ("no redraw between the tap and the write") compares event counts taken at each moment (a hook on the call itself), never timestamps: an observer stamps an event when its callback runs, not when it happened, and two events in the same millisecond tie, so the check goes red on correct code. Why: a page-redraw test failed on the fixed code only on the faster test path. Case: the held redraw ran right after the send and shared its millisecond; counting the redraw calls fixed it, and the fix-removed mutant still went red.
- 2026-11-16 A mutation sweep run at one screen size reports layout mutants that only break at another size as survivors; re-run every survivor at every size the gate runs before calling it a finding. Why: a one-size measurement overstates weak checks and sends builders to "fix" checks that already work. Case: a sweep left 32 of 558 green at the desktop size, 20 of them went red at the phone size, 12 were real.
- 2026-11-16 A containment guard ("a test folder acts only on data inside it") must check EVERY path the guarded commands open or write under that folder (pid, log, report, served-pages, record files), each by realpath and by device+inode, not only the folders or the data files: a link on any one of them (a pid file pointing at the real database) lets an ordinary start overwrite the real data. And a "this mutant is equivalent" claim needs a counter-shape tried before it is accepted (a symlink to an in-folder hard link separates stat from lstat). (READ of a local-service test-root guard, two rounds)
- 2026-11-17 Calling a mutant "equivalent" is a claim to test, not to argue: build the shape that combines two escapes before saying another check covers it. Why: a file-identity check using lstat looked redundant because a symlink is already caught by the "resolves inside the folder" check, but a symlink to a hard link (both inside the folder) of the protected file passes both. Case: a builder reported the survivor as harmless; the next independent read built the combined shape and it reached the protected data.
- 2026-11-17 A test fixture that seeds a date read by a "last N days" window must build that date from now, never write it as a fixed day. Why: the fixed date ages out of the window on a known day and the check then fails on every branch at once, the main branch included, looking like a regression in whatever change was gated that night. Case: a seeded "answered" date 7 days old crossed the page's 7-day window during a gate run; same failure on the old tip, green with the date moved to an hour ago.
- 2026-11-17 A browser test that fails now and then only under load gets a probe copy that logs every request (start, end, status) before anyone widens a wait: a request that fails at once with no HTTP status is the network, not the page, and the runner should label it a non-result. Why: two "page bugs" turned out to be one request dropped between the test browser and the local server, and the page had reported it honestly.
- Probe a test harness's real window size before saying "the tests run at size X": a headless root can differ from the shipped default, and a layout that centres itself then moves every check that reads screen-space rects. Why: such a check compared screen rects with layout constants and went red, and a second one that mixed screen and layout coordinates went blind without failing. Case: a headless root of 64x64 gave a square logical screen and put the layout 280 px down in every check.
- Before scoring a mutant, prove it reached the code under test: find the mutation in the artifact the test actually loads. A pass from a mutant that never reached the page is invalid, not a survivor. Case: a fixture built its own copy from the source file, and the mutant edited the published build output.
- A git guard that reads the typed command does not see git commands inside a script file the session writes and runs; stage by path in scripts too. Case: `commit -am` inside a mutant-runner script passed the guard, the same command typed directly was refused.
- A loop that runs a mutant or test command per line of a list must not feed that list on stdin: read it into an array first and give each run </dev/null. Why: a child that reads stdin (a Windows test runner started from WSL did) swallows the remaining lines, so only the first mutant runs and the loop ends quietly with every exit 0. Case: a verifier's 10-mutant `while read` loop ran 1 mutant; the summary file showed 2 lines and the rest never started.
- 2026-11-16 Before reporting a failure a probe measured (a clip, an overflow, a slow path), check the probe feeds the same inputs the app derives: an off-screen test window kept a fixed size that the real app recomputes on a setting change, so a 24 px clip it showed does not happen at the defaults. Re-measure through the app's own sizing code first.
- 2026-11-17 A seat's own board and brief lines are tracked files: run the repo's tracked-file scans (personal paths, keys) on them before the commit, as for code. A board row with an absolute home path turned the main gate red for about three hours until a builder's gate caught it.
- 2026-11-17 Repeat of 191, new shape: a throttled full gate wrapped in `timeout 1500` sat in the queue behind a quiet-mode hold and was killed before it ran ("KILLED WHILE QUEUED", exit 143, empty log). Start throttled gates as tracked background tasks with no outer timeout; the gate has its own limits. Case: 2026-11-16, a builder's GREEN-FINAL gate.
- 2026-11-17 A test that claims "no per-frame work" but measures only allocation misses work done into reused buffers; also pin the cached data itself (its contents or a hash, unchanged across the measured frames). Why: a verifier's in-place re-blur mutant, real per-frame work with zero allocation, passed a "builds its masks once" test. Case: 2026-11-17, a rendering-cache READ.
- 2026-11-17 A gate written as `a && b && c` stops at the first red part, so a known, excused red in part a hides parts b and c entirely: write multi-part gates unchained, echo each part's exit, and judge each against its own exception list.
- 2026-11-17 Before scoring mutants on a filtered test run, list the tests the clean filtered run actually executed: a substring filter can match unrelated tests (a "Lamp" filter ran "Clamp" tests) and miss the intended ones, so mutants look killed or survive for the wrong reason. And a surviving mutant is a test gap only if the invariant really broke: if another guard still held it, strengthen the mutant to break that guard before reporting a gap. Why: a verifier read run of 15 mutants nearly scored on 1 of 5 target tests, and its own too-weak mutant survived behind an intact cap.
- 2026-11-17 Before picking a performance fix, split the process CPU by thread (label each thread by the module of its start address; the UI thread by id) and A/B each candidate fix as a throwaway probe: the obvious fix (upload only changed pixels, -85 % bytes) measured zero CPU gain because the cost was the framework's whole-window present per frame, not the app's drawing.
- 2026-11-17 When a gate wrapper takes its own --log file, read the pass line from that log, not from the wrapper's redirected stdout. Why: the wrapper writes the build/test lines to --log and prints only its slot line, so a clean exit plus an empty stdout file looks like a gate that printed nothing. Case: a builder grepped the stdout file for the pass line, found none, and had to look again in the log.
- 2026-11-17 Count PASS/FAIL verdicts on the full result line, never on a line already shortened with cut or head, and check the PASS count equals the run count. Why: a test runner often puts its verdict at the end of the line, so a shortened line shows neither PASS nor FAIL and a "0 fails" count proves nothing. Case: a 20-run flake repeat cut each line to 120 characters; FAIL and ALL PASS both counted 0, and only the full-line rerun showed 20 of 20 passing.
- 2026-11-17 A check that cannot measure an input must FAIL it, never SKIP it, and its known-bad set must include the fault in its strongest form. Why: a whole-in-frame check skipped pictures whose border was not one plain colour, and an item cut off by the frame fills the border, so the very fault it guards was skipped; a mild made-up bad passed until a strong one exposed it.
- 2026-11-17 Before a runner script starts calling a new file, grep the tests for the runner's name and give every test that copies it a stand-in in the same commit. Why: tests that copy a runner into a temp tree with stand-ins for its callees miscount on any new callee; two such tests broke in one day.
- 2026-11-17 Read a project CLI's options from its source, or point it at a throwaway home, never `--help` against live data. Why: a refused call still wrote a record into the live data folder, once per call.
- When a change adds a retry or other error handling to the transport layer, check how the test harness plants its faults before trusting a green suite: a harness that injects failures by throwing inside the transport now has every planted fault retried, and a one-shot fault would be silently absorbed. Why: the suite stays green while the fault-injection tests no longer test what they say. Case: a page retry-once change; the browser-side stub threw inside its fetch wrapper for every planted write fault, so every failure test went through the retry unnoticed until a reviewer read the stub.
- A seat taking over on a machine shared with another project's seat asked four idle sessions from ListAgents for READY; all four belonged to the other seat's team. Build the first roster from the board's team line and the team block, and ask only those lanes; an idle row in ListAgents is not yours until its cwd or name says so (2026-11-17).
- 2026-11-17 A browser test that opens a WSL-side test server from Windows on a random free port fails a few percent of runs when Windows has reserved that port (netsh excludedportrange): the navigation is refused once and never retried, so a longer wait never helps. Check the navigation's own error reply and pick ports outside the reserved ranges. Why: a ~1-in-20 "page never came up" flake was this, proven by pinning a reserved vs a free port (3/3 vs 3/3).
- A check that runs again after a create step (re-check after mkdir, verify after write) is its own guard: falsify it alone (disable just the second call); the suite usually stays green. Pin it with a race-shape test that wraps the creating call to plant the bad state just before it runs. Why: a guard no test reaches is not a guard. Case: a key-folder re-check survived its suite until a planted-folder race test was added.
- A test that pins evidence text must plant an input longer than any fallback or truncation window in the code under test. Why: with a short input, a broken extractor still passes through the fallback (e.g. "or else the last 200 chars"). Case: a runner's "keep the failing item in the log" test stayed green with its extractor emptied; a 13-item line showed the evidence lost.
- 2026-11-17 A leak scan for a public page or release must match whole identity strings (full model names), not only tokens split from them, and must be falsified with a planted real identity before its "0 hits" counts. Why: token splitting dropped every piece of a GPU model name (pieces too short or all digits), so a planted model passed the scan silently. Also: headless screenshot helpers that copy only the HTML file miss sibling assets and cut off at the window height; inline assets and measure scrollHeight first.
- 2026-11-18 When one check is fully covered by a stricter rule that runs first or later (a shape pattern that also rejects control characters), the test must assert the refusal's reason, not only that it refused; otherwise disabling the covered check leaves every test green and its falsify mutant survives. Why: an assertion on the reason makes the covered check falsifiable alone, and that stronger assertion also exposed a real bug (a text-mode read turned a lone carriage return into a line break, splitting the row before any check ran). Case: a data import that splits rows on newline only and refuses control characters in every column.
- 2026-11-18 A check whose predicate can throw (a conversion of an unset value inside a filter or any() callback) must handle "unset" explicitly, and falsify runs must count error lines as well as FAIL lines. Why: the thrown call read as "no match", so the check stayed green while the defect was back; the full gate would have failed on the error line, but the check alone was blind. Case: a mutant removed a material setting; the getter returned null, the conversion threw inside the callback, the check passed with 31 errors and 0 FAIL lines; treating null as the bad case made the mutant die with the predicted count.
- Seat take-over after a team relaunch: audit every worktree for an UNRESTORED falsify mutant (a one-line `if False:`-shaped diff) and every READ folder for a verdict file written but never reported; both were found after one relaunch (a mutant one commit away from main; a DEVIATES verdict with 3 findings nobody saw). (2026-11-18)
- A verifier re-derives the event paths from the handlers before trusting a builder's scripted UI test, and drives the paths the builder did not script with trusted input. Why: a builder's all-synthetic test covers the cases the builder imagined; a handler that calls focus() can re-fire the focusin handler that opened the thing it just closed. Case: Escape hid a tooltip, then focus() on its trigger re-opened it, but only after a mouse hover; the builder's test pressed Escape with focus already on the trigger and passed.
- A check that is green alone but red in the full suite: reproduce it alone with the suite's global settings forced (speed, locale, saved options) before guessing, and size every time window from the slowest event at the slowest setting, not a fixed step count. Why: a fixed 30-step hold missed a heartbeat only at the slowest speed, and the suite reached that check at a different speed on different runs. Case: one forced setting reproduced the suite's exact failing numbers; a control run at the normal speed stayed green.
- Repeat of 47 (bytecode cache) through a shared falsify script: a mutant padded to the original line's length, restored within the same second, ran in the next "clean" run and showed a false red. The falsify script itself should run the gate with the bytecode cache off. (builder, 2026-11-18)
- Repeat of 63: a builder committed a new file in the worktree its own gate was running on; the gate wrapper voided the run and it had to be repeated. Queue commits until the gate reports. (builder, 2026-11-18)
- A verifier asked to prove a test never touches a real settings file or live data folder cannot do it by reading the test's env pins. Cover the real path inside a private user+mount namespace with a sentinel on a strictatime tmpfs (bind mount; the real file is never opened), run the suite as the normal user in a nested user namespace (namespace root reads chmod-000 files and fakes reds), and compare the sentinel's atime; a direct read as the control. It caught a test that read the real file on main and proved the fix did not.
- Addition to 404 (code, not only data): a reader or check script written in scratch is lost with it; a later row then holds reports that quote numbers no one can re-run, and must rebuild the checks before it can judge anything. Commit every reader/check to the row's branch the day it is written, even mid-phase. (builder, 2026-11-18)
- To count which call sites of an API that can return null actually return null today, rewrite every call in a throwaway copy into a logging wrapper (excluding the wrapper's own file) and run the suite, then classify from the counts. Why: a static classification of the sites misses values set in loops and guards that test the container, not the value. Case: 89 reads were settled by 1773 logged reads, which found exactly 2 sites that read null; the first static table could not give a count. (builder, 2026-11-18)
- Run a comment stripper only after the paths are read, or make it skip quoted strings: a `//` line-comment rule eats the `scheme://` inside a quoted include or URL, so the path silently becomes `"res:` and that file is never followed. Why: the helper then fails on a real file and blames the wrong thing ("declaration not found"), while its own test used only a relative path. Case: a test helper that resolves shader defaults through includes; a verifier found it with one probe on an absolute-path include.
- A pin that bounds a duration the player feels (a run "lasts 10-30 s") must time it through the screen with the player's speed setting at its default, not the inner model's own clock. Why: a READ found the model's 16 s run took 32.6 s real at the default half-speed setting while the pin, timing the model, stayed green.
- When a feature replaces an old flow's ending, list every side effect the old settle/teardown performed (pay, tips, penalties, memory, refreshes) and rule on each one; a probe of the same session ending on base and tip shows what was silently dropped. Why: a READ found a rebuilt minigame no longer paid its money tip and made walking away free, though no ruling or changelog said so.
- A volume (or flux) computed over an open surface depends on the origin; compare two bodies with one fixed origin, and prove the check on origin shifts in every axis, not one. Why: a READ found a ±5 % volume gate moving 2.3 % per 10 cm of vertical origin shift while its printed leak used only a sideways shift (1.6 %), and each body used its own centroid.
- Before reading a fault-injection sweep's reds as the population, prove the injected harness is inert at zero injection (one page with the cues set to 0 passes, and the injected code parses). Why: an injected comment cut a one-line statement in the test harness, every page went red on a page-error check, and the whole sweep had to be voided and re-run.
- Launch a verifier with the plain orient skill and send its READ contract by message; a lean start that injects a build brief with a take-over section makes a fresh session start building and read the builder notes that disqualify it (seat 2026-11-18).
- A test helper that takes an optional fake-clock (or fake-tool) path positionally must refuse a slot that holds no such tool; otherwise a misplaced argument silently falls back to the real clock and timing cases pass or fail by the wall time. Why: 8 refusal cases of a stamp guard ran on the real clock with the expected message in the clock slot; one went green only when the real time matched.
- A commit-time hook is not a commit-time guarantee: `git rebase --continue` (and clean rebase/cherry-pick picks) run no pre-commit hook, so a guard on staged content must also be checked at pre-push or named as a limit; verify each git flow in a throwaway repo before calling a hook complete.
- A check that reads only where a drive ENDS can pass on a run that went wrong on the way (it climbed what it must not, then fell off the far side): assert the extreme over the whole path; and a check over several views of a spot built per view must hold per view, not "at some view" (another object can stand in). (2026-11-18, falsify survivors)
- When a verdict quotes a margin against a threshold, write both numbers and which side passes ("3.72 vs need 4.01 = red"), never only the gap: a bare "0.29 from red" reads as green and gets copied into the record and the card as a near-miss. Why: a reviewer's wording is pasted verbatim into fix rounds. Case: a verifier wrote a pixel step left a shape check "0.29 deg from red" when 3.72 under a 4.01 need was red; two fix-round texts carried the inverted claim until the next re-read.
- Plant a mutant by replacing the whole condition (`if False:`); prefixing `False and` to a condition that contains `or` leaves the `or` part live (precedence), and the weaker kill reads like a test gap.
- When a fixed wait before a "no extra write" / "exactly N writes" check is replaced by a wait for the FIRST expected write, judge the count on what the page SENT (counted at the call), or keep the old window. Why: waiting for the first answer plus a short pause shrinks the window in which a late duplicate can show, so the check passes blind on exactly the bug it names. Case: a READ planted a duplicate write 600 ms after the first answer; the old 2.5 s wait caught it, the new "first answer + 300 ms" passed it.
- Give every injected-input probe a positive control per input device (an event that must change something) before reading "no change" as a pass. Why: in a headless engine run, synthetic mouse events fed through the input queue or the viewport reached neither the buttons nor the node's input handler, while pad and key events did, so every mouse case read "no change" on the broken code too. Case: a READ's mouse cases were non-results until a click on a visible button also changed nothing; calling the handler directly showed the real behaviour.
- A size or fit measure read from a mesh must count only vertices its triangles use (index mask): imported meshes can keep whole hidden bodies of orphan vertices, and every fit check built on the inflated number passes for the wrong reason; cross-check one measure against a drawn-vertex reader before trusting it. (2026-11-18, READ that found a 1.9x phantom width.)
- Before repeating a verifier's "X from red/failing" claim, check the sign against the threshold yourself (value below a minimum = already red); a copied direction error went into a README and a review card, w3 11-18.
- A `while read` loop whose body runs a program that reads stdin (a test runner, a mutation driver, ssh) silently stops after the first item: that child eats the list. Give every child `< /dev/null` and check the item count in the log before scoring.
- A test that copies a script into a temp tree with stand-ins for each helper it calls breaks silently whenever a row adds a new helper call to that script, and the row's own narrow gate (which runs the script, not the unit suite) stays green; on any edit to such a script run the whole unit suite, and check the copying tests' stand-in lists (seen twice in one week, v2 READ 2026-11-18).
- A gate that runs a drift checker only against frozen copies of today's records proves the checker works, not that the data agrees: a mutant drifting a record outside the frozen set stays green; either run the checker on a live export in a named procedure step or say so in the row (v2 READ 2026-11-18).
- A narrow falsify gate that copies only chosen files into a pre-built scratch copy runs a mutant in any other file unapplied, and it scores as a survivor: copy every file each mutant touches, and read the mutated value in the run output before scoring.
- A new pin that asserts only the outcome (e.g. "money +0") and not the setup it ran at (e.g. the bank under the floor) still passes when its setup silently stops applying: probe each new pin by deleting its setup (prediction first), and put the premise in the assertion (READ 2026-11-18).
- A "no change, no write" check that compares serialized text (JSON dumps) calls 0 vs 0.0 a change and writes a false new version: compare values at any depth, with bools never equal to numbers (READ 2026-11-18).
- A plant meant to show that the OLD check was blind must break only what the check judges: if it also trips another half of the same check (a status text, a redraw a live query triggers), it goes red on the old code too and proves nothing; run every such plant on the old code first, and when a count is added beside a longer wait, falsify the count under the delay that makes only it able to catch the fault. Why: a plant that is red on both sides looks like a pass for the fix. Case: a stray-write plant also redrew the card and wiped its status line (red on base through the text); dropping the new sent-count stayed red until a 700 ms answer delay was added (READ fix round 2026-11-18).
- Falsify a new pin one hop downstream of what it reads, not only at the producer it calls. Why: a pin that re-applies the readers' formula to the producer's output stays green when a reader's own inputs are swapped, so the numbers the pin was meant to protect can move freely. Case: a run-length pin went red on a swap in the function returning the two time terms, but the same swap at the one call site that books them passed every gate while a per-minute rate fell 35 %.
- When a fix guards a time window (wait for a write in flight), probe both edges of it: the step before the guard starts and the gap after the write answers. Why: the guard covers only the middle; the edges hold the same failure. Case: a form waited for its save in flight, but a picture upload before the save and a late change notice after it still sent the old answer.
- Never score a mutant run by the mutation driver's exit code alone when the gate wrapper can refuse to run. Why: a wrapper that refuses a dirty tree exits non-zero, which the driver counts as killed. Case: four mutants were run through a gate wrapper in its logging mode, which refuses uncommitted trees; all four showed killed with zero failure lines and none had run.
- Before the first full run of a spatial candidate-pair search (grid or box join between points, edges and triangles), measure peak memory on ONE slice and chunk it under a cap. Why: pair count grows with density x search radius x chunk size; a check run unmeasured on a dense mesh took 16 GB in under 30 s and the memory reaper killed four other sessions' runs (2026-11-18).
- Mesh checks judge neighbours by welded position, not by vertex id. Why: UV-seam copies share a position but not an id, so a fold across a seam has no face pair and a crossing between seam neighbours reads as a crossing; a planted case on a seamless test mesh cannot show either (2026-11-18).
- Python falsify gates: pass -B (and delete __pycache__ first), never PYTHONDONTWRITEBYTECODE alongside python3 -I. Why: -I ignores every PYTHON* variable, so a same-length mutant's .pyc is reused by later runs and fakes or hides reds.
- `scripts/gate-throttle.sh` has no `--help`: an unknown leading flag is queued and run as the command (`--help` waited in the queue for a slot). Read the header comment for usage; the script could refuse an unknown `--` word before queueing. (verifier lane, 2026-11-18)
- A check that reads its expected values (join rings, open loops, the judged face set) from the same file it judges cannot fail on them; give it the reference as a separate input made from the untouched body. Why: a generator that writes its own reference passes any broken join or hole. Case: a mesh check kit went GREEN on a 1 mm join crack (the moved vertex simply dropped out of the ring list), a hole and an unjudged fold; red only once the reference came from the kept side. (verifier lane, 2026-11-18)
- When a builder adds exclusion rules after seeing the data (rows not judged, areas read as "not applicable"), the report shows the flag table with and without each rule and lists what each one hides. Why: a rule chosen after seeing can quietly move the numbers the human picks from. Case: one added rule hid 12 of 34 flags and another halved the body-free count the recommended amount rested on; neither was visible in the report. (verifier lane, 2026-11-18)
- A planted case that goes red on a different check than predicted is a miss, not a pass: find the confound and re-plant away from it. Why: a test sheet's ring or seam can lie in another check's zone, so that check fires for an incidental reason and hides that the target check is blind. Case: a seam-tear plant went red only because its seam ran into a frame-lock zone; re-planted below the zone, it passed every check. (verifier lane, 2026-11-18)
- A gate copied from a reference result takes the exact recorded value (or rounds away from failing), and the reference is run through its own gate before any other mesh is judged. Why: a bound written as the rounded-down number fails the very result it was copied from, so "no worse than the reference" reads red on the reference itself. Case: a stretch p99 of 7.7646 ruled as "<= 7.76"; the rebuilt reference went red until the gate took the run file's value.
- (Lesson 110 again, 2026-11-18) A mutant batch run in a detached worktree was killed by host memory pressure mid-mutant and left the mutant applied; the next session would have gated a mutant as the tip. Run mutants on an archived copy, or `git status` the mutant tree after any killed run before reading anything from it.
- Before planning a target that sits on the border of a part a brief freezes (kept, locked, out of scope), measure whether the target is reachable with that part held still; if it is not, that is a contradiction for the brief's owner, raised with the numbers before any build. Why: an unreachable target found after the plan costs a card round and a build. Case: a width target sat next to kept geometry whose own outline capped it; a plan, a card and a provisional build ran before the human reframed the problem (2026-11-18).
- A noise bound measured on one source (a reference's re-measurement spread) is applied only to that source; a check that judges a second, exactly-measured input with it needs that input's own bound, or the card names what the borrowed bound hides, with counts. Why: a "no shrink" check reused a hand-drawn reference's 2.9 cm wobble on an exact mesh and hid every real shrink under it while the card said every shrink was flagged.
- An iterative "leave the outliers out" fit chooses its stiffness/weights over the points still in at EVERY step, and is proven by planting one outlier at two sizes: the final fit must be identical. Why: the first step's stiffness was chosen with the outlier in, so the outlier's size changed which other points left and moved the fit by centimetres.
- In a "leave the outliers out" loop, a flagged unit leaves WHOLE, never point by point, and the proof compares EVERY output, not one slice: taking out only the points over the limit made the rest look further out, so the same data settled on two different stable sets depending on the planted outlier's size; and an earlier proof that compared only the planted slice passed while other parts moved. (2026-11-18, a builder, one recorded miss before the fix)
- A verifier proves "every other variant unchanged" by dumping the full drawn state of every variant in every state (template identity, colours, a pixel hash) on base AND head and diffing the two dumps, not by checking the builder's own pinned expectations. Why: a pin can encode the wrong expectation and still pass; the dump diff shows the exact lines that moved and nothing else. Case: a button-style fix was read by a 7-theme x 8-state dump; only the intended theme's hover/press lines differed (2026-11-18).
- A test seam that replaces an OS or framework setting read proves the logic, not the wiring: the verifier also triggers the framework's own change path in-process (e.g. its settings-cache invalidation by reflection) and checks the event the code listens for really fires, without touching the real setting. Why: every seam-based test passes even if the framework never raises that event or keeps a stale cached value. (validator, 2026-11-18)
- To prove a guard by mutation, the mutant must reach the guard alone: a mutant that redirects a path or value usually trips the program's own refusals first, so the red proves those, not the guard; plant a direct touch that swallows its own error, so only the guard can turn the run red. Why: a red from the wrong check reads as proof. Case: a test-only folder guard's first mutant gave 36 reds from the program's own checks and no guard line; a swallowed direct touch then gave OK plus the guard's exit 3.
- "Data format unchanged" after porting a page or tool is proven differentially: run the original and the port against identical throwaway backends with the same seed, drive both the same way in a real browser, and diff the stored records with timestamps and random ids normalised. Why: reading the diff of the code misses writes built elsewhere, and the port's own tests only drive what its author thought of. Case: a ported board page whose screen check never pressed Send; the differential run covered the answer path and found only the ruled field changed.
- When a one-project tool is generalised to many projects, add the checks a single project never needed: one project's settings must not be able to name another project's data, picture or key folders. Why: the original had nothing to collide with, so its tests cannot catch this. Case: project A's settings named project B's data folder, A's hub started on it, and A's read key read B's private record.
- A deny-word check matches substrings ignoring case, with a separate allow list of exact whole words; switching to whole-word regex opens holes (underscore is a word character, so glued spellings escape; entries that start or end with punctuation never match \b), and an allow entry must have a letter or digit glued to the deny word on a side where the deny word itself ends in a letter or digit. Why: each loosening was found only by planting spellings. Case: four fix rounds on one word check; an allowed path-shaped entry still excused whole drive paths.
- A hand-written mutant driver must exit nonzero on any failed check and the mutant must be confirmed applied (print the changed-line count): a driver that always exits 0 makes the falsify tool report every correct red as a survivor, and a pattern that silently missed looks like a blind guard.
- A guard that protects real data (a secrets folder, a live database) is falsified with a probe aimed at a throwaway folder added to the guard's list, never at the real protected path. Why: with the guard mutated off, the probe itself performs the very access the guard exists to stop. Case: 2026-11-19, a test-path guard's falsify stat-ed a made-up name inside the real key folder.
- Every in-process test that loads per-machine settings stands in ALL home-derived paths (own home, settings folder), not only the ones its assertion reaches. Why: a mutant that switches a refusal off lets the code run on past it, onto whatever real paths the test left unpatched. Case: 2026-11-19, a nested-settings refusal mutant reached for the real key folder; only a process-wide path guard stopped it.
- Each subTest case keeps all its assertions inside its own `with self.subTest()` block. Why: an assertion after the block raises as a plain error once the case fails, so the later cases never run and a mutant is scored on one case instead of all. Case: 2026-11-19, a three-case refusal test scored 1 of 3 under its mutant.
- A Python re-exec with `-I` (isolated) also needs `-B` when a clean-tree gate runs it: `-I` ignores PYTHONDONTWRITEBYTECODE, so the child writes __pycache__ into the checkout and the gate voids as "tree changed". Case: 2026-11-19, a service command re-ran itself with -I during tests.
- A guard that refuses one folder overlapping another compares folder identity (device + inode of the folder and of its existing parents), not only resolved path text. Why: realpath keeps two spellings of one folder apart on a case-insensitive filesystem (a Windows drive under WSL), so the guard passes the very folder it must refuse. Case: a per-project settings guard accepted the upper-case spelling of another project's data folder; same folder, `os.path.samefile` True, guard silent.
- A proxy routing proof that reads the config as text (find the host's block, check its target) proves nothing about routing. Why: an earlier, broader matcher (a wildcard host, a header regexp) wins first, and the file on disk may not be what the running process loaded. Prove it with the proxy's own config adapter in first-match order, or require the live file to equal the generated render AND the process to have started after the file's last change. Case: a front-door check passed two hand-edited config files that sent a host to another backend; the proxy's offline `adapt` showed the earlier matcher first.
- 2026-11-19 · seat · ctx-fill prints "window UNKNOWN" for a 1M model launched without `[1m]`, and the orchestrate skill forbids inferring a window from the model id, so a seat claimed 200K and argued with the human. Claude Code's own `~/.claude/cache/model-catalog/*.json` gives `runtime.max_input_tokens` per model id: ctx-fill should read it before printing UNKNOWN.
- 2026-11-19 · seat · A seat started by hand (no `--name`, not under `sibling-shell.sh`) cannot self-recycle in place; `recycle-sibling.sh <seat>` opens a new tab and the human must close the old one. The first seat of a new project should be launched through `start-team.sh`/`recycle-sibling.sh` too.
- A decoy guard that makes a test run red when it touches a forbidden folder must guard EVERY half of what it checks (the listing folder AND the data folder): guarding only the data folder let a mutant that left the listing half real survive, because the data lookup went through the other, still-patched half; mutate each half alone and expect red for each (a hub test-setup row, 2026-11-19). Also never chain `gate; push` with `;`: a push after a printed NOT PASS happened that way.
- To measure which tests touch a protected path, run one process per test with the path in the guard's own code list, and for proof cover the path with a throwaway holding a bad file (private mount namespace) plus an out-of-band open counter: a guard target passed by env var is dropped mid-run when a test restores the environment, one shared run hides later tests behind state an earlier test leaked, and children started in isolated mode load no guard at all. Why: each blind spot reads as "0 touches". Case: a first table found 46 of 164 tests; the bad-file cover then found 3 more an isolated-mode child read unseen.
- 2026-11-20 · validator · A routing proof that compares the page through a proxy with the page on each upstream port proves nothing when the upstreams answer an unauthenticated request identically (same 401 page, same hash): every host "matches" every port. Why: the check then rests on config-equals-render alone. Prove live routing per host by evidence tied to the port: count new closed connections (TIME-WAIT) per upstream port around one request, or send a unique path and find it in exactly one upstream's own request log.
- A negative substring check ("<failure text> not in <output>") passes on any spelling the producer uses that the check did not foresee: take the failure text from the code that writes it (grep its producers), compare case-insensitively, and add a unit fact using the producer's real string. Why: a page's status line said "NOT sent:" in capitals while four checks looked for "Not sent", so a failed send scored as sent. Case: 2026-11-20 builder; found only because a mutant's red differed from its written prediction (see 173).
- LESSON 126 repeated: a fix round on a row branch already pushed for its READ was refreshed with fetch + rebase onto main (the standing refresh rule), which would have needed a force-push; the builder moved the branch back to the pushed tip and stacked the fix there. Why: the refresh rule and 126 both fire at a fix round and the refresh rule is the one in every session's start-up text. Case: 2026-11-20 builder; a fix-round assign message could say "build on your pushed tip, do not rebase".
- A search over a big tree that runs into the shell tool's time limit can return EMPTY output, which reads exactly like "no hits": trust a "nothing found" only from a bounded scan (list the files first, scan them in one process, print how many were scanned) that also finds one known hit in the same run. (2026-11-20, a domain-switch survey: a 2-minute recursive grep came back empty; the one file holding the value turned up only in the bounded rescan)
- A mutant counts as killed only on a TEST failure line, never on the gate's exit code alone: a throttle or guard that refuses to run (a gate log that refuses a dirty tree, which every applied mutant is) exits non-zero with zero failure lines and reads as a kill. Why: a mutant driver judged by exit code reported a red that never ran a test. Case: 2026-11-20, a validator; the driver printed "0 failure lines", rerun without the log option gave the real result (a survivor). Fix the driver: a non-zero exit with no failure line = VOID, not killed.
- A fact a project acts on but kept only in ANOTHER project's memory is invisible to its sessions (the index loads per project): the seat argued a decided value from the human's typo. When a decision spans projects, copy it (or a pointer) into each project that acts on it; check other projects' notes before disputing the human. (2026-11-20, seat)
- A check that ties a session to its project through environment variables must, in the same change, refuse commands that unset or fake those variables, and the test harness should strip them instead of the program gaining a test-only off-switch. Why: the verifier turned the new check off by unsetting one variable, and an off-switch kept for tests was extra production surface a session could reach. Case: per-project board isolation, 2026-11-21.
- A surviving mutant proves a blind guard only if the state it made is really the bad one: compute that the mutant produces the failing condition (the ratio, the value, the overlap) before writing the prediction, and replace a benign survivor with one that does, recording both. Why: a contrast mutant that swapped one text colour for another readable one survived, and read like a guard that checked nothing. Case: a theme contrast guard's falsify run (2026-11-21, a builder).
- A guard that refuses commands which unset an identity variable by listing spellings will leak (a wrapper with an argument before `env -u`, `env -C dir -u`, `env -S`, `exec -c`, `printf -v`, `read`, `declare +x`, `eval V=`, braces, `xargs`/`find -exec`/`bash -c`); when the protected program treats an EMPTY or missing variable as "not an agent", fix it on that side (positive proof, e.g. an agent ancestor process) instead of adding spellings. Why: after a fix round listed the first spellings, 15 more one-liners still unset the variable and the empty value switched the project check off. Case: a per-project data guard's fix-round re-read (2026-11-21, the verifier).
- A colour-contrast test that reads pairs only from rules setting text and background together misses text drawn straight on the page (a text colour with no background of its own); pair such text with the page and card backgrounds, and prove the test with a mutant theme readable on its own badge but not on the page. Why: that mutant kept the test green while the theme was unreadable. Case: a board-theme READ (2026-11-21, the verifier).
- To tell whether a command runs inside an agent session, look at its process tree (an agent process above it) and at every variable the agent sets for its children, not at one marker variable; tie it to its project by that process's own folder, and state only "detached from the tree with every variable unset" as the limit (it cannot be told from a scheduled job). Count only variables the agent itself sets: a terminal launcher's variables survive in a plain terminal. Why: each added spelling of unsetting the marker variable (wrappers, env flags, builtins, inline code) left another one open; the process tree closed them all at once. Case: a per-project data check bypassed by 17 one-line spellings, fixed by an ancestor walk plus the leftover-variable signal (2026-11-21, a builder).
- A service that runs code from the main checkout picks up every merged change at its next restart, and an unplanned reboot is a restart: a row with manual live steps (register a key, pair devices) went live hours early after a reboot and locked users out. Merge such a row right before its live steps, and after any reboot the seat compares each running service's code with the live steps still pending before assigning anything. (era-5 seat, 2026-11-21)
- A seat's order to bring main into a builder's branch that is already on the remote says MERGE, never rebase: a rebase there lands only by force-push, which needs the human's yes. Why: a seat said "rebase" for a fix-round item after another row landed; the builder merged instead and said so, losing nothing. Seat assignment templates for post-landing items should name the merge.
- A verifier runs every mutant against the builder's own tests as well as its own probe, and a mutant the probe kills but the builder's suite survives is a finding: a new rule with no test that can fail. Why: a verifier's probe going red proves the code works today, not that the project's gate will catch the line being dropped later. Case: a guard exception's "real folder only" condition, dropped as a mutant, was caught by the verifier's probe but the builder's whole suite (255 tests) stayed green; one added test closed it.
- A rule enforced by a banned-word list over source text ("this script makes no request", "reads no key") is a consistency check, not a guard: a verifier always tries one mutant that spells the forbidden call indirectly (a name built from pieces, a URL assembled at run time), and a rule that must hold gets a runtime guard (a Content-Security-Policy on the page, a sandbox) plus a test pinning that guard. Why: the word list passes any spelling it does not list, and the green test reads as proof the rule holds. Case: a links page's "no request" rule passed a whole suite with a beacon call whose name and URL were joined from parts.
- A real-browser probe that must prove a page leaves exactly ONCE records every exit (each navigate event, cancelled so later ones are still seen, and each window.open), then asserts the count. Why: a probe that keeps only the last navigation passes a page that first sends the data somewhere else and then goes where it should. Case: a links page's prompt hand-off; a reviewer's mutant added a hidden assign to an outside catcher before the real one and the suite stayed green until the probe counted every exit.
- A mutant counts as killed only when the failing line is the predicted test and assertion; an import or discovery error also exits 1. Why: a falsify driver scores any non-zero exit as a kill, so a mutant run with a test module name the runner cannot import from the tree root read as killed without the guard ever running. Case: a served-stylesheet mutant first scored killed by "ERROR: _FailedTest"; rerun with discover -s <dir> -p <file> showed the real FAIL.
- A page that reloads itself while keeping its #fragment must call history.replaceState(path + hash) then location.reload(); location.replace(path + hash) to the URL it already has is a fragment navigation and never reloads, and any replaceState that rebuilds path + query drops the fragment unless it adds location.hash. Why: both ways lose or keep stale state silently in tests that only check the final URL. Case: a pairing page lost a carried #text at load (query clean-up) and a naive fix never reloaded (mutant: 1 load, not 2).
- 2026-11-22: Paste lines the seat hands the human are one short command each, never an `a && b && c` chain: a terminal broke a long chain mid-line, a bare `sudo systemctl` ran and opened a pager, and the install looked done. Check what really ran (the system log), not the human's "done".
- A design table's option that says "the old behaviour keeps working" must be checked against what the launcher ALWAYS passes, and a migration's compatibility proof must run the way back too when rollback is offered. Why: a wrapper that passes a flag unconditionally makes the "keep the old one for a while" option impossible however the address is routed, and a rollback that rests on a one-way proof is unproven. Case: a table offered "keep the old address, old pairings keep working" for a board moving to a shared program whose launcher always selects the shared device list; a stand-in showed the old pairings refused on every address (and working again after rolling back).
- 2026-11-22 A scan that picks folders by their shape for deletion must not follow symlinks (Python os.path.isdir does), and must list every link target inside a candidate. Why: a folder whose collection entries are only links into live data looks like a copy, and a delete that follows links would wipe the live data. Case: 7 of 5,194 delete candidates were link folders into a live board, found by rescanning with is_dir(follow_symlinks=False).
- A test stand-in must carry the production defaults (permission rules, access rules) before a refusal it gives is read as a finding: a stand-in server started without the default write rule refuses every write by a limited key, which reads exactly like a product defect. Why: the first proof run of a builder-side command was refused by the stand-in, not by the code under test; the real servers always start with that rule. Case: a draft write refused "a draft key may not batch" until the stand-in got the real default rule, then passed.
- A verifier checks fence disjointness against each in-flight row's REAL branch diff (`git diff --stat main...<branch>`), never against the fence the row declared. Why: a design said its first build row overlapped nothing, while the running row's branch already changed a shared settings file outside its declared fence. Case: a backup design table read against a renaming row (2026-11-24, the verifier).
- A design's recovery step ("if X is lost, re-create it with <command>") is run once on a stand-in root before a recommendation rests on it. Why: the recommended "re-pair in minutes" recovery called an init command that refuses while its access key still exists, so the cheap path was blocked in the likeliest loss and the recommendation flipped. Case: a device-list backup fork (2026-11-24, the verifier).
- A row that starts refusing a value the program used to accept (an old code format, a removed option) searches the WHOLE repo for that value at its first step, tests outside its fence included, and re-runs that search after every rebase onto a main that gained merges. Why: another row's test, merged mid-build, still used the old value and broke the final gate; the fix needed a fence exception. Case: a code-format change whose final gate failed on a sibling's freshly merged test (2026-11-24, a builder).
- When a settings or options object reaching a command can be built two ways (from the command line vs loaded from the file), a READ checks every key any reader takes against BOTH producers, not only the one the tests use. Why: the built object dropped one key, so a command worked in every test (which passed all options and took the file path) and was refused on every real run (which passed only the settings file). Case: a publish command refused on every board until a test ran it the way a seat does; two shapes of the same object remain a latent trap.
- A test that starts a long-running server stops it in a cleanup that CHECKS the stop (its exit and that the port no longer answers), and the suite asserts no server it started is left. Why: an unchecked `addCleanup(stop)` failed silently in one test of a pair, and every gate run on every branch afterwards left one more throwaway server running (seven in a day) before anyone looked at the process list.
- A new shared state folder named with the same prefix as the per-project ones (`<prefix>-<name>`) can be taken by a future project's name; give it a character the project-name rule forbids (a leading `_`). Why: a per-project folder and the shared one would silently share files. Case: a nightly-backup run log placed beside per-project seat folders (2026-11-24).
- A seat whose board takes the human's messages starts its listener (the board's wait command, in the background) as part of taking the seat and restarts it after every ping. Why: a seat that only read the inbox when it remembered left a human's board message unseen for about 15 minutes while it worked through sibling reports.
- A human's "pause" stops work and nothing more; a seat never adds a machine-wide throttle (quiet mode, gate holds) on its own reading of why they paused. Why: a seat turned quiet mode on with the pause, the next seat kept it at resume, and every gate sat parked behind a one-line "waiting" message until the human asked why nothing finished.
- A verifier that must read real (non-test) state to prove a change leaves it as it was asks the seat first, builds from scratch copies with every output in scratch, and records sha256 + mtime + size of every real file the run could touch, before and after. Why: "unchanged" with no before/after record is a claim, and a build pointed at the real folder can overwrite what it checks. Case: a links-page check needed the real front-door file; base and head built from a copy matched byte for byte, and the snapshot proved the real folder untouched.
- A probe script that contains a file-removal call is written with the editor tool, never as a shell heredoc, and makes fresh file names instead of deleting old ones. Why: the harness's removal safety check refuses a command it cannot parse, and the whole command (setup included) is lost. Case: a verifier's browser driver, written by heredoc with a cleanup step, was refused before it ran.
- A check with a "nothing to do, pass" early exit (no process found, no file listed) is falsified with a mutant where the detector returns nothing while the thing it looks for is still there, and the check must go red; and after a SIGKILL, wait until the process and its port are really gone before failing or moving on. Why: a lookup that silently misses turns every call site into a silent pass, and a killed server answered on its port for a moment after the kill, so the next test could meet it. Case: a shared test cleanup that stops stand-in servers (2026-11-24, a builder).
- A verifier never accepts "the database file hash was the same before and after" as proof a reader wrote nothing; it checks the open mode (read-only URI) and the journal mode. Why: in WAL mode new writes sit in the -wal file and reach the main file only at a checkpoint, so an equal main-file hash shows nothing about anyone's writes. Case: a builder's read report on a live board store offered an equal hash as its proof; the store runs WAL.
- A printed rollback names the exact backup file the step that made it named, recorded at that step; never "the newest backup next to the file", which can be an older copy from before other changes, or another run's. When the recorded file is missing, say so plainly and send the operator to check by hand. Why: a rollback built on the newest .bak-* could restore a copy predating other changes and undo them too. Case: a one-step add command whose finish step printed the newest .bak-* as the way back (2026-11-24, a builder, caught by the verifier).
- A test that asserts a process was NOT killed must wait for a kill to land before judging (wait with a short timeout, then check), never poll right after the code under test ran. Why: SIGKILL delivery is asynchronous, so an immediate "still alive" check passes even when the code killed it, and the guard looks proven. Case: a cleanup helper limited its kill to its own processes; a mutant that also killed an unrelated listener survived until the test waited one second. (2026-11-24, a builder)
- Repeat of the context-fill rule above: a builder twice sent "about 115K" / "about 190K" fill guesses in reports and had to correct them with the meter (124,522 / 208,469). Why: same as above; the guess ran low both times. Case: a docs row and a READ verdict. (2026-11-24, a builder)
- A refusal test that points the code at a real folder (one a stand-in root cannot hold, such as a parent of the checkout) calls the read-only check, never the path that writes. Why: with the check mutated off during a falsify run, a nightly backup test aimed at a real folder above the checkout was stopped only by a later, unrelated safeguard (the mount check). (2026-11-24)
- A guard that compares paths as text folds case below a case-insensitive mount (WSL /mnt/<letter>/) on both sides, and is not called complete until a Windows-form spelling of the same folder (D:\..., \\wsl.localhost\...) is refused too or recorded as a known gap. Why: a folder protected as /mnt/d/Backups/... was readable as /mnt/d/BACKUPS/..., and cmd.exe/powershell.exe paths passed the guard untouched. (2026-11-24)
- A go-live that writes protected data to a NEW place (a backup folder, an export, a cache) checks first that every access guard covers that place; a guard that learns protected folders from a fixed list of settings keys misses every new key. Why: a seat made a nightly backup live and a later verifier found any other project's session could read the full copies for hours. How to apply: put "another project's session is refused it" in the go-live row's acceptance, proven on a guard stand-in before the deploy.
- A verifier's lean start must not inject the builder's status file into its context; inject the brief and the banner only. Why: a fresh verifier received the builder's status lines automatically and had to ask whether that disqualified it.
- Case-folding a protected path list keeps a case-sensitive check against the original spelling too. Why: a negated glob class compared with the folded name never matches (`[!b]ackups` vs `backups`), while the shell expands it to the real `Backups`, so the fold opened a spelling the unfolded check refused. Case: a path guard folding drive paths, its second fix round, 2026-11-24.
- After making a guard or check stricter, run the whole suite, and when an older test breaks, reshape its stand-in to the real thing's shape instead of loosening the guard. Why: the older test faked a starting server with a shell wrapper, exactly the lookalike shape the new rule must ignore; only the full gate showed it. Case: a stop command that now signals only a real server, 2026-11-24.
- A probe whose target also trips a broader rule cannot see a hole in the rule under test: vary the target's kind (file type, name) until only the rule under test can refuse it. Why: path-guard probes all read database files, which a separate database-copy rule refuses near the root, so glob spellings above a drive mount looked refused; the same spellings on a page or picture file were open. Case: a path guard's third READ, 2026-11-24.
- A verifier's finding is a mechanism, not a location: before reporting, sweep every step that has the same shape and name each one. Why: a re-run flaw (the rollback copy is taken before the checks, and the check passes on already-changed input) was flagged in a fallback step only; the main step held the same two lines and passed a whole extra round unseen. Case: a cut-over plan's two swap steps, 2026-11-24.
- When a mutant gate tests a predicate built from several rules, give the test set at least one decoy that ONLY each rule catches; decoys that all trip one rule let another rule be deleted with every test green. Why: every process-shape decoy also carried a "-c" flag, so removing the "is it an interpreter" rule survived the suite while a `tail -f <script> serve` process would have been signalled. Case: a pidfile stop check, 2026-11-24.
- A context-fill number in a report comes from a fresh meter run at the moment of sending, never an estimate (repeat). Why: a builder wrote a guessed fill in a GREEN-FINAL and had to send a correction; the meter read 30K lower. Case: one fix-round report, corrected by a second message.
- A path check meant to stop a step before it writes compares the path as written (drop only `.` parts and repeated slashes, refuse any `..`) as well as through realpath; normpath alone collapses `..` and accepts a spelling `mkdir` cannot make. Why: `a/x/../b` with x missing and a symlink to the folder both passed a realpath compare, so the step stopped half-done after installing its settings file. Case: a cut-over precheck, fixed with the as-written compare, proven by a realpath-only mutant that let both through.
- A proof harness that evals a command line copied from a doc keeps its own variables under names the line never assigns. Why: the line set `L=…` and the harness kept the line itself in `L`, so the second run tried to execute a path and every result was the harness's, not the line's. Case: a re-run proof that had to be redone in fresh folders.
- A glob guard for a case-insensitive filesystem asks whether a pattern part can match the protected name in SOME letter case, not whether it matches a lower-cased copy case-insensitively, and the matcher is checked against real bash on every case variant of a name. Why: a negated bracket that excludes only the lower letter (`[!b]ackups`) can never match `backups` but bash expands it onto the real `Backups`; fnmatch also reads `[^x]` as a literal caret where bash negates. Case: a key-guard fix round; the any-case matcher agreed with bash on 283 of 284 patterns (the odd one was a word bash cannot glob).
- A test that proves a process was "never signalled" (or left alone) first asserts its decoy is running before the act. Why: a decoy that exits by itself, for instance because a program reads one of the decoy's words as its own option, makes "still not signalled" fail for the wrong reason or a "was it signalled" check pass with nothing to signal. Case: a tail-shaped decoy exited at once on an option-looking word; only a liveness assert before the act exposed it, and the fix was `--` before the words.
- A test fixture is never sized from the limit the test checks (make N files where N = limit + 500): a mutant that raises the limit turns the fixture into an unbounded write. Use a fixed size and assert the limit is below it. Why: a mutant set the limit to 10**9 and the test filled a shared tmpfs to 921K of 1M file slots before its cleanup ran. Case: a guard's path-count budget test, 2026-11-24.
- A context-fill number in a report comes from a fresh meter run at the moment of sending, never an estimate (repeat). Why: a verifier wrote about 150K in a verdict message; the meter read 163,952 and a correction had to follow. Case: a verifier's verdict message, 2026-11-24.
- A verifier's live probe owns every process its commands spawn, including the child a real `restart` or `start` creates, and sweeps for leftovers by its scratch path before it reports. Why: a probe ran the old program's restart to show a false "started", stopped the other stand-in but not the restarted child, and the seat found the server still running from the verifier's scratch folder. Case: a pid-rule verifier pass, 2026-11-24.
- A size-cap check is tested at the boundary byte (exactly the limit passes, one over refuses), not only far over it. Why: `>=` in place of `>` passed every test that used limit + 1 KB; only an exact-boundary probe caught it. Case: a retire verb's request-size cap, 2026-11-24, the verifier.
- When successive READs of one row each find a NEW member of the same defect class, stop ordering fix rounds for members: ship the candidate if the reader confirms no regression vs base, and brief one root rework (judge ground truth instead of imitating it, or remove the route that keeps failing). Why: each round closes the named members and the next READ finds more, while the live gap stays open. Case: a path guard went through three rounds of glob spellings, and a fallback run-order route needed three READs to show it opened data on a stop or re-run.
- A refresh that replaces copied scripts must also bring every file the new versions load, and must not leave untracked backup copies in the project. Why: a new script that imports a helper the project lacks fails on its first run, and an untracked copy makes any gate that refuses untracked paths refuse. Case: an update's new context-fill script imported a helper the refresh never copied; the refresh's backup copies then blocked every logged gate in the main folder.
- When rebuilding a branch from many merges, turn off git's recorded-resolution reuse and check each file against the expected result. Why: a recorded resolution from another context is replayed silently and can carry text from a different change. Case: a status-bar test from one extra appeared inside another extra's merge through a replayed resolution.
- A log entry or status doc that cites a verifier's verdict copies the verdict's scope with it ("PASS, derived on item 5; items 7 and 8 consistency-checked; item 2 and the mutants not derived"), never a bare "PASS, derived". Why: a scoped re-read was written up as a full derived pass, and the row landed with two acceptance items nobody had independently checked; only the log verifier, reading the verdict file itself, caught it, and a post-landing check row had to be opened.
- A scratch-folder sweep never deletes the evidence of a row that is still open, above all the spec picture a build is measured against. Why: a sweep removed the spec image of a theme build while it was in flight; the log still cited the path, and the post-landing check had to re-render the spec from an old probe tree.
- The seat merges a row only after reading the verifier's own report lines for each acceptance item, never on the board cell's summary of the verdict. Why: a seat merged on a board line saying "re-read PASS DERIVED"; the report derived only one item of four, and a post-landing READ had to be ordered.
- A board write in the shared checkout checks that its own change is in the staged diff right before committing (`git diff --cached` shows it); the clean-tree guard at the start only covers that moment. Why: a sibling's write to the same file landed between the seat's guard and its edit, overwrote the seat's new row, and the commit carried only the sibling's line; a later status edit then matched nothing, silently.
- The seat removes a verifier's worktree only after the verifier confirms its probes and evidence are copied out, and never with `--force` on another session's tree. Why: a forced removal deleted a verifier's final probe edits; it rebuilt them from memory of its patch, uncompiled.
- A report that merges several review files places each finding by its own row (its trace cell, its tags), never by the source file's summary header, and states the per-file counts both ways when they differ. Why: a header said "12 ruled, 6 decided by the seat, 23 unspecified" while its rows marked 5 of the "ruled" ones as only partly ruled; counting by the header would have hidden 5 open questions from the human. Case: a combined release review of three code reviews and a licence audit (111 assumptions, 64 left for the human).
- A log or status-doc line that quotes a verifier's verdict copies its scope with it (which items were derived, which only consistency-checked, which never checked), never a bare "PASS DERIVED". Why: a scoped re-read that derived one acceptance item was written up as the row's PASS, and the doc review had to send it back. Case: a milestone log entry quoted an item-5-only re-read as "re-read PASS DERIVED".
- A verifier of a find-every-occurrence change (a rename, a string sweep) builds its own list from the base before opening the builder's, then compares the two as sorted sets of file:line (`comm`), never by count. Why: equal or close counts can hide one line missing on one side and one extra on the other. Case: a rename READ's own 111 lines were a strict subset of the builder's 123; only the set difference showed the 12 extras were history and hidden ids, not missed renames.
- A RED test for "never overwrites the user's file" uses a failure the OLD code survives by overwriting, not one that also blocks the old write: an exclusive lock blocks the old replace too, so the test is green on both; a deny-read permission on the file lets the old replace go through and the new guard stop it. Why: a RED that the old code passes for the wrong reason proves nothing about the guard. Case: a settings-loss fix, 2026-11-27.
- A text-scan guard (a "this word is gone" check over prose or source) matches over the whole text, never line by line, and its self-test includes a phrase broken across a line. Why: prose wraps, so a per-line scan passed while the README still said the removed feature in a phrase split over two lines. Case: a feature-removal row's README scan, 2026-11-27, the builder.
- A project with no git remote breaks the seat poll and merge scripts (pending-work.sh exits 128 on fetch; seat-merge.sh needs origin/<branch>): the scripts should detect "no origin" and fall back to local main, or the overlay should say which manual merge recipe replaces them (2026-11-27).
- A feature that reads live machine state (screen lock, display power, foreground window) gets a test-run-wide fake from a module initializer, and only the tests of the real reader build the real one. Why: a long gate on a PC that locks or lets its monitor sleep would otherwise fail unrelated tests at random. Case: a stop-animation-when-unseen row, 2026-11-27.
- Quote a file:line from `grep -n` output, never by counting rows in a printed range. Why: an off-by-one line sends the next editor to the neighbouring row. Case: a builder told the seat two doc rows to fix and one number was off by one, 2026-11-27.
- A table test that pins already-correct code cannot be RED first; say so at RED and make the falsify record its red proof (one mutant per term the table covers, the failing row named by the test). Why: a builder had to explain at RED that a full-combination table over a correct check passed before any fix; its proof came from dropping each term and watching the named row go red. Case: a native-seam row, 2026-11-28.
- A context-fill number in a report comes from a fresh meter run at the moment of sending, never an estimate (repeat). Why: a builder wrote "~245K" and "~265K" in a receipt and a RED report from memory instead of running the meter. Case: builder reports, 2026-11-27.
- A gate log's "0 Warning(s)" proves nothing when its build did not recompile the test project (an incremental build skips the compile, and with it the analyzers); a verifier who reads warnings builds the test project in a fresh worktree and compares with the base. Why: a new analyzer warning reached main under a builder gate that printed 0 Warning(s). Case: a READ's fresh build showed 1 warning where the gate log said 0, and every later main gate showed it.
- A test fixture with fixed dates goes red, or reads an empty view as "read", once its dates fall out of a "last N days" window the code under test loads; seed every time relative to now and assert the view holds a seeded item, not only that it is non-empty. Why: a browser check written four days earlier failed two checks because its seeded prompts were dated outside a 7-day window, and its "every place read" check passed on the empty-state text. Case: a display-names row, 2026-11-29.
- A verifier's own mutant set includes the lock or other serialising step of any shared-file write, and a concurrent probe is run against that mutant. Why: with the file lock removed every builder test stayed green while 12 parallel adds lost 2-3 requests in each of 3 runs. Case: a request-list READ, 2026-11-29.
- A seat's OK never covers a change to a project's Claude Code settings file (a hook as much as a permission): it changes every session that opens there, so it goes to the human with the exact diff, like a permission request. Why: a seat OKed a builder adding a SessionStart hook as part of a fence extension; the builder refused and sent the diff instead, which was right. Case: a request-list row, 2026-11-29, the seat.
- A how-to paragraph for the human (what to open, where, what to look for) is verified line by line against the code before it goes out: every file path, menu or button name and quoted log text gets a file:line, or it is rewritten. Why: such a paragraph is the human's only way to check a fix that no test can reach, and a wrong path sends him to a dead end. Case: a builder's driver-update check named a log folder and a Settings button that did not exist, and the seat's rewrite said a line "starts with" a text every line carries a timestamp before; the verifier caught both from the logger's code.
- A how-to written for the human names only paths, files and buttons the builder checked in the code this session; anything unchecked is marked unchecked and the seat confirms it before sending. Why: a GREEN report's driver-update how-to named a log folder and a Settings button that do not exist; the verifier caught both. Case: a native-library reload row, 2026-11-29.
- To test code that moves from a build-time native binding to load, free and reload at run time, fake only the loader (load, get export, free) and give it real delegates of the production delegate types, round-tripped through Marshal.GetFunctionPointerForDelegate; make a freed instance throw. Why: the production marshalling and free paths then run with no hardware, and a stale pointer cannot pass a test (all 7 mutants killed). Case: a GPU library reload row, 2026-11-29.
- A seat start lists every inbound channel the human uses (session messages AND any message board or inbox) and starts a listener on each; a seat that only listens to sessions leaves the human's board messages unread for hours (the board's own page shows "seat not listening").
- A question the human must answer gets a number in the SAME list as the others; he answers "1 yes 2 yes" against the last numbered list, so an unnumbered question beside it stays unanswered and his numbers become ambiguous.
- A replay harness that maps recorded real paths into a stand-in root maps each prefix through a placeholder token first (the stand-in may sit under a mapped prefix), and counts only after it reproduces the recorded outcomes on the code version that produced them. Why: the stand-in lay under the home folder, an already-mapped path was mapped a second time, and one recorded refusal read as allowed; running the replay on the guard version of the day showed the mismatch. Case: a path guard's false-alarm replay of 17 recorded refusals.
- A guard that must fail closed lists the forms it can prove harmless and judges everything else as before; a list of dangerous names (walk calls, translator programs, expansion spellings) is a speed bump, because every language reaches the same act through a spelling the list lacks. Build each relaxation as an allow-list, pin every bypass the reader found as a refuse test that is red on the name-list version, and replay real past calls to show the stricter list adds no refusal. Why: a name-list fix let 31 refused commands through in one review; the inverted lists closed all 31 with no recorded false alarm returning. Case: a command guard's false-alarm fix, two fix rounds.
- A replay that checks a hook against recorded calls counts a call as refused only from the hook's own error result (an error flag and text that starts with the hook's message), never from the refusal phrase appearing in the output. Why: commands that printed notes or logs quoting earlier refusals looked refused, and 12 of 3,180 calls falsely failed the trust check. Case: a guard replay before its reverse check.
- A falsify mutant can survive because every test pinned for that rule is also caught by a second rule; pin at least one shape that ONLY the target rule catches, proven by probing it on a copy with just that rule removed. Why: a rule whose every test is doubly covered can be deleted with the suite still green. Case: a guard's "code inside $( ) or ( ) walks" check survived its mutant because each pinned shape also ended with a ")" the output-end check caught; three new shapes ending in "; true)" killed it.
- A proof that runs commands for real in a stand-in folder recounts every `..` climb to the stand-in's own depth, and maps real paths only where a path starts (a relative `x*/home/y` stays relative). Why: the stand-in root is not `/`, so a climb counted for the real machine lands somewhere else, and one climb too many walks out of the stand-in toward real folders. Case: a validator proving guard bypasses with relative climbs through variables.
- A before/after comparison counts as checked only when both sides are judged in the same run, from trees that still exist at the claimed commits. Why: an old output file kept from a tree that was later deleted cannot be traced to its commit. Case: a guard replay whose "before" side came from a tree removed an hour earlier; the validator reran both sides.
- A seat relays a builder's causal or interpretive claim to the human as [Likely] until the independent verifier has re-derived it; only re-measured numbers are [Certain] (a seat passed on an untested interpretation as fact and had to retract it the same hour).
- In a cross-session message, never write a bare hash-like word (an md5, or a sha from a repo other than the project): the message sha guard resolves every such word in the project repo and refuses the send; write it inside a path or say "md5 in <file>". Why: a verifier report bounced twice before reaching the seat. Case: a grader named its scratch-repo commit, then a file md5 (2026-11-30).
- Before measuring sizes in a generated picture, read how it was generated (the guide, pose or depth files and the generation script beside it): a body drawn over a guide carries the guide's pixels-per-metre, and a separately pasted head or hair makes "full height = the stated height" wrong. Why: a validator scaled a figure by hair top to sole and every length came out 4.8 % small; the guide file beside the pictures fixed the scale, and the feet span matched the guide to 1 px. Case: 2026-11-30, a drawing re-measure lane.
- 2026-11-30 (seat, via a builder): a set of pair keys compared against data keyed as sorted pairs silently never matches the unsorted members; normalise both sides, and plant a crossing of each listed pair (an independent READ caught it; the same hole sat in an earlier tool for a whole trial).
- A falsify plant must stay off the rows and pixels the instrument takes its own reference from (a centre column, a front/back choice) and must not touch existing features it can merge with; before scoring, check the plant moved only the fields it targets. Why: a plant that moves the reference moves every number and proves nothing. Case: a planted block covered the one row a side-view tool takes its centre column from and flipped front and back; moved lower, it bridged a drawn hand to the body into one stepped bump.
- A resumed builder re-checks the cause a hand-over file names with one direct probe before trying the fix it proposes, and judges a geometry check only on the mesh density that will ship. Why: the hand-over named the wrong cause (the moved part sank into the still part; the still part was never dragged), and the coarse mesh showed about a quarter of the crossings the shipping density showed, so the listed fixes aimed at the wrong thing. Case: a 3D body rebuild lane, 2026-11-30.
- A planted fault for a geometric check gets its own independent ground truth (a brute-force count of what the plant actually crossed or flipped, with the labels it hit) before the check's output is read, and a check's "no input" guard is tested by deleting the region, not only by an empty input. Why: two of five aimed plants silently missed their target (a dent on one continuous surface, a crossing through the wrong region), which read like the check failing; and a deleted region was relabelled to two stray faces and passed an "== 0" guard. Case: 2026-11-30 validator READ of a mesh-check tool; a label swap on a known crossing then isolated the scoring bug in one run.
- A smoothness limit on a fitted growth curve is written as a LOCAL rule (each step against its neighbours, each second difference against the mean step), never as a global max-step / median-step ratio: the global ratio measures acceleration, so a quantity that really grows slowly early and fast late is forced into a near-straight line. Why: a ratio cap of 3, set before the run, turned a size whose drawn rise is ~0.3 per stage early and ~3.7 per stage late into a straight line missing the late points by 3+ units; a dry run on the previous data showed it before the real fit, and the limit was replaced with the dry-run evidence written down first. Case: 2026-11-30, a per-stage size table fix round.
- When a fitted shape misses its target in a picture, first check the miss lies inside the region the fit's cost compares, and widen that region before adding a new free parameter. Why: a fit compared only from a fixed height up, so a part hanging below it was never scored; a new shape term added for that miss fitted to zero, while lowering the compared edge alone fixed the look and cut the cost from 4.2 to 1.2. Case: 2026-11-30, a 3D body rebuild lane.
- A rule that LEAVES OUT measurements ("everything above X is not the object") is falsified with a plant placed INSIDE the left-out zone, not only with the case it was written for: a plant there must still move the result where the object really is. Why: a cut-everything-above rule removed the case it targeted and also a real contour above it; the planted change sat only on cut rows and moved nothing, and only an independent reader's plant at that height showed the over-cut. Case: 2026-11-30, an outline-vs-drawing check.
- A planted fault that moves NOTHING anywhere, including in the rows a rule leaves out, is a non-result, not proof of blindness: confirm the plant reached the measured input (its own excluded rows must move) before reporting a blind spot; and plant on the positions the measure actually reads (the posed/staged shape), not the rest shape. (2026-11-30, a 3-round outline READ: one plant never applied, one leaked into another band)
- To decide whether two pictures share content (so a number read from both counts once), test the exact pixels each number is read from, never whole-picture or whole-row overlap: flat fills coincide by chance in 30-40 % of the subject between unrelated pictures, while two genuinely composited pictures can still differ in a few shading pixels next to an identical outline. Why: whole-row identity missed a shared back half, and pixel share flagged unrelated pairs; only per-number edge windows separated the two. Case: 2026-11-30, a per-stage size table from generated drawings.
- A line-width (pen) estimate read inward from one outline edge must be cross-checked against the same picture's other edge: shaded fill just inside a line can sit under the "dark" threshold and inflate the width 4x, silently shortening every depth that subtracts it. Why: one drawing's front edge read 12 px against 3 px on its back edge, and two depths came out 1.4 cm short through four rounds until an independent reader caught it. Case: 2026-11-30, a per-stage size table from drawings.
- A silhouette or outline reader that keeps the run of 'body' pixels per row is split by any drawn line inside the figure (clothing straps, seams): before fitting a shape to what it reads, draw the read edge on the source picture and look; a fit can score near-perfect against a misread target (2026-11-30).
- Start a heavy run under the gate throttle from the checkout whose code it runs (cd into that worktree), not from the shared main checkout: the throttle voids a run when ITS checkout's HEAD moves, so another session's board commit there voids a run whose code never changed. Why: an 11-minute picture pack ran tools from a detached read-only worktree but was launched from the main checkout; a docs-only commit by the coordinator during the run marked it VOID, and validity had to be argued by showing the tool worktree's HEAD unchanged and the main diff docs-only. Case: 2026-11-30, a validator lane.
- A pin of another lane's code (a copied measuring tool) is checked for drift against that lane's CODE on its branch, never only against metadata in the data file it produced: the producing lane can change its code without touching the data file's method or version fields. Why: a drift check that compared the data file's 'method' string passed silently after the producer changed its measuring code; a check reading the producer's file on its branch went red at once. Case: 2026-11-30, a picture-pack lane measuring bodies with a copied target-table tool.
- A drift check on a pinned copy of another lane's tool compares EVERY pinned file with the producer's branch, not only the entry-point script: the tool imports helper modules that hold thresholds too. Why: a check that compared only the main script stayed green (exit 0) when the producer changed only a helper's threshold, while the consumer read pictures through that helper. Case: 2026-11-30, a reader planted a one-line change in a helper module on the producer's branch; the fixed check (all four pinned files, missing file loud) went red for each one.
- To prove a measure of a rendered model is independent of a part, plant the change on the MODEL and render it, not only on the rendered picture. Why: a dependency can live in how the picture is made (here the render was centred on the mean of all vertices, so changing one part slid the whole picture by a fraction of a pixel and moved unrelated numbers); bumps painted on 24 finished pictures showed zero cross-talk while a 2 cm bump on the model moved other numbers 1-4 px. Case: a body-measuring tool used to grade generated bodies.
- Before a plant run, dry-check where each plant lands against the measured point it targets, in the measure's own frame. Why: a plant placed in its own frame missed twice (heights taken from one mesh's lowest vertex, the ankle, 9 cm above the soles the measure uses; a 'widest point' window that caught a different body part at large sizes), and the runs scored a broken plant. Case: model-level bumps for an independence proof.
- A summary that averages groups of readings must average what is there and count what it skipped, never drop a whole group that has one missing reading. Why: a probe column that skipped any stage with a null reading reported a worst spread of 0.08 and hid the real worst stage (0.31), so the prediction built on it failed. Case: pixel-phase noise sweep of a picture measure.
- A reader asked to check a rule it proposed itself can only check the build and the population, never the rule: say so in its verdict and give the rule's judgement to a second reader that never saw the proposal (seat, 2026-11-30).
- A by-eye check that "confirms" a picture rule must decide which stroke is the boundary at >= 10x and by continuity from an unambiguous stretch: at 5x a thin boundary line outside a thick foreign stroke was read the wrong way round, the rule was confirmed, and the independent reader found 29 false hits (rows dropped, not biased) one round later.
- A noise bound measured as max - min of a reading over a finite set of sub-pixel shifts is a sample, not a bound: a re-read with other shifts finds 1-2 px more at many cells. Why: a range estimate grows with the number of draws. Case: an error column built from 12 shifts fell short at 42 of 330 cells against 12 different shifts; carry a per-quantity worst over all positions, or a fixed px margin, instead.
- gate-throttle holds one slot per worktree: heavy runs started in parallel from one worktree with `( cmd & )` are refused with the text only on the detached stderr, so they vanish (empty log, no process). Why: the refusal never reaches the log or the caller. Case: two sweeps silently never ran; chain heavy steps in one script under one throttle, or run_in_background so the refusal is seen.
- Before trusting a new cell-by-cell checker, make it reproduce a verdict already on record (the same count of failures on the same inputs), and set its tolerance to the sum of the roundings on both sides. Why: a checker written for a noise bound first reported 9 short cells that were only two 0.01 roundings meeting; at tolerance 0.01 it gave exactly the earlier reader's 42, and only then were its zeros on the new table worth reporting. Case: 2026-11-30, a per-stage error column checked against several sub-pixel sweeps.
- A seat that rules on HOW work is graded (tolerances, pass marks, which rows count) is making the owner's call even when it calls it 'method'; log it with the owner-calls before acting (seat logged 3 late).
- 2026-12-01 seat: a subagent's sort verdicts ("remove", "all answered") merged into a list sent to a peer silently reversed what the seat had told that peer an hour earlier (owed rounds dropped); before sending a list built from a helper's table, diff it against the seat's own earlier statements on the same items.
- To show a human what a reader measured, draw the marks from the reader's own code (import it, never re-implement) and assert its numbers equal the saved run (exit non-zero on any mismatch or zero checks); then look at every picture: two silent reader slips (a tracker jumping onto hair, a tip landing on the root end) showed only on the pictures. (2026-12-01, a picture-check lane)
- When a draft copies text from an earlier doc (a superseded question page, an old card), re-check every claim in it about what the human saw, said or chose against the record before it ships; copied wording carries the old writer's guesses. Why: a builder carried "the pop you could see" from an earlier page into a new card's recommendation, and nothing on record said the human had seen it (the seat fixed it at review). Case: 2026-12-01, a grading-rule question rewritten as cards.
- A version or precondition sent to an operation that doesn't support it can be ignored without an error, so the write only looks protected. Before relying on it, prove that a stale write through that exact operation is refused, and add a mutant that drops the version or switches the operation.
- To review a command's failure messages, put a proxy between the real command and a throwaway server and damage ONE reply at a time (cut, garbled, 5xx, none), both when the request landed and when it didn't, then compare every claim in the message with what the server holds. Why: a stub that only raises errors never shows a message that claims the wrong state.
- When a check feeds a command a series of bad inputs, confirm the starting state before each one, require the refusal to give that input's own reason, and finish by showing that the good input still works. Why: one bad input that gets accepted changes the state, so every later one can be refused for the wrong reason and still pass.
- A timed step that ends when "nothing new has arrived for N seconds" must also check that everything it was waiting for arrived, and compare byte totals from a second, independent counter. Why: an event-level check can't see one large message still in transit on a stream that was already open, so a step ended early and reported 1.0 s where the bytes needed about 8.7 s.
- A safety check that compares a second read with the first must check each reply's shape before it compares them, and tests must plant wrong shapes that raise nothing (an empty object or empty text where a list belongs), in the second read alone and in both reads. Why: looping over an empty object or empty text does nothing and raises nothing, so it looks like "nothing there", matches an empty first read, and gets past a catch for every error type; when both reads are wrong, the checks before the write are skipped too. Case: after a fix that caught every error type, 170 planted failures turned green, but 5 wrong-shape replies still let the action succeed, and in a follow-up test an answer saved in between was left hidden. No reply like that could be produced on a real server, so reachability was reported apart from severity.
- When a reader finds failures by planting faults, ask for a reachability label on each finding BEFORE ordering a fix round, and keep it apart from severity: REACHED (the real system did it, with the steps), NOT REACHED (the code that rules it out, at file:line, plus what was tried) or UNKNOWN. A planted fault never counts as REACHED. Write down which labels will block before the last round starts. Why: a fix round was ordered four minutes before the labels showed that none of its findings had been reached on the real system.
- A RED run proves only the first failing check in each test. After the first green run, list every check that comes after each first failure and give each its own mutant; write each case of a loop as its own subtest before recording RED. Why: the later checks have never run on the old code, so a red test says nothing about them. Case: 18 new tests all failed on the old code, but two of the three ways to cut off a device and the key size check in five places had never run.
- Before shortening a wait, list every timer that depends on it. Why: a loop that wakes a little too early, finds nothing due and starts a full wait again makes its other timer nearly twice as late. Case: taking compression time off a stream's next wait was right for streams that check access every half second, but on streams that only send a 20-second heartbeat it would have made the heartbeat arrive after about 40 seconds (found by reading the code).
- When a verifier checks whether a recorded decision still stands, search later decisions by topic as well as by id, and treat a later decision that changes a whole area (a new art route, a new camera, a new body method) as changing every older decision inside it. Why: later decisions often undo an older one's clause without naming its id, so an id search calls it in force and a note shown to the human states a dead rule as standing. Case: notes for old sprite and camera rulings passed an id search; a later decision that moved every figure off sprites had never named them.
- For a check whose parts are joined with AND, plant at least one bad case per part that is wrong in ONLY that part, and work out each mutant's exact set of failing tests from the code before any run. Why: a case that also breaks another part is refused by that other part, so removing the part it was written for turns no test red. Case: 27 wrong-shape replies covered a three-part 'missing record' check, but every case aimed at one part also broke another; writing the exact predictions showed the gap before the first run, and both mutants then survived as predicted.
- A script that bulk-applies new entries to a shared data file writes only keys that are absent, and the row diffs the file by key against main before committing. Why: one "update all" run overwrote an existing entry that was not the row's to change; the by-key diff caught it.
- A note that summarises a decision is checked against every LATER decision that names it, and against later decisions on the same topic that do not (a direction change often undoes an older clause without naming it). Why: five notes stated parts later decisions had undone.
- A rerun rig that plants faults by replacing a function must count the faults that fired: a row whose fault never fired is a non-result, neither a pass nor a failure. Port the hook in a copy, and first show that the copy gives the old commit's published totals. Why: a refactor that changes which call the code makes silently turns the fault off. Case: the code moved from one file-open call to another; 16 rows came back red although nothing had been planted, and the ported copy passed all 258 on the new code and gave the published 253 and 5 on the old.
- A reader does not give a race a final severity until the harmful combinations have been run (a late user edit, an undo, a slow last reply), each with a one-command control. Why: the harmless version of a race says nothing about the harmful ones, and the control can show the fault doesn't need the race. Case: a reader called an overlap low and non-blocking; the next test printed a false success line, and so did its single-command control.
- Before making an exception to a written "this blocks" rule, write down the results that would refuse the exception, then have the harmful version of the case run before you decide, with a control. Limit each exception to its one finding, and write it before the next candidate exists. Why: a finding that looks harmless is usually the harmless half of the case, and an exception written afterwards bends to fit the result. Case: an overlap reported as low printed a false success line once a late answer and an undo were added, so the pre-written condition turned the exception into a block. Also write conditions that can be met: "true as of the last read" can be checked; "still true when printed" can't.
- A test helper that forces a timing (holds a thread, reuses an address) proves in every run that it did, and fails the test when it didn't; its own removal is one of the mutants. Why: with the hold gone, the test passed whenever the normal timing happened to be right, so "caught every time" rested on a hold nothing checked. Case: a helper held a server's setup until the client started reading, and nothing noticed if the hold was missing; a reviewer asked for the check before the fix went in, and with it every forced test failed once the hold was removed.
- A mutant's prediction counts every failure a run reports, including the second one from a teardown or "no check ran" guard when a test stops early; after one such miss, check every prediction not run yet for the same cause before going on. Why: the mutant was caught for the right reason, but its count was double the prediction, which stops the run and needs a ruling. Case: 6 tests failed before their first check and each failed again at teardown (12 failures, 6 predicted); 3 more predictions not yet run had the same mistake.
- Write each mutant's predicted reason from that mutant's own diff, never as "same as mutant X", and score the reasons as well as the failing tests. Why: a borrowed reason leaves out the mutant's other effects, so an exact match on test names can hide that some of them failed for a reason nobody predicted. Case: two of 74 mutants removed a wrapper that did two jobs; their reason named only one, the test names matched exactly, and the other job caused some of the failures. Both were rerun alone and counted apart from the predicted kills.
- A spec that both the builder and the independent reader use never receives the coordinator's later rulings: those name the builder's results. Builder rulings go in their own file, and the reader gets the spec plus new requirements with no results; while a review is open, commit subjects carry no results either, because a new session is shown the latest ones. Why: the reader can be anchored by a file it was told to trust. Case: rulings listing the builder's surviving mutants were added to the fix spec minutes before the reader would have opened it, and a commit subject had already shown it one count. The reader noticed the subject and reported it; the coordinator then found the file before it was opened.
- Before predicting what a mutant breaks, work out what the test's own setup does when it runs the mutated code, and start the "before" snapshot from there. Why: if setup already makes the mutant's change, the tested run can end in the same state it started from, so the before/after check sees nothing. Case: a mutant that deleted a lock file on every exit was predicted to fail 9 tests and failed 7, the same 7 when rerun alone; the likely cause, from reading the code, was that setup's own run had already deleted the file.
- A probe script compares every result with its saved prediction and exits non-zero on a miss, odd cases included; "all cases ran and the control passed" is a separate line. Why: an exit 0 that only means the cases ran reads as if they matched. Case: a script exited 0 while one case printed 3 lines instead of the predicted 2; only reading the rows by hand showed it (2026-12-01).
- Before you checksum a probe that goes through a real check, run only its control through that same check until it passes; never try the cases under test early. Give those cases their own control too: any other text that depends on the thing you change must still be valid. Why: otherwise the check refuses the page, not the case. Case: one run refused its own control, and the next refused the test cases because the page text still named the old key; only the third run answered the question (2026-12-01).
- When an independent check is too big for one session, split it before anyone sees the code. Describe each part by topic, never by the first checker's own item numbers; give each checker its own plan, predictions and verdict file, and pass only when both pass and no required item is left undone. Why: a checker who must not read the other's plan can't work from its numbering, and a checker who finds out after the code arrives that the plan doesn't fit leaves the rest undone. Case: one reader's plan took 187K tokens and its first test run ended at 273K, so the second half went to a fresh reader with a list of topics before any code was shared (2026-12-01).
- An independent checker measures its context after it has read its required inputs, then promises a list of work. If its share doesn't fit, hand it over before the candidate code arrives. Why: a list made earlier gets withdrawn, and a handover before the code costs little because nothing has been seen. Case: one check's readers used 125K to 175K tokens each on reading, test rigs and controls before their first case, so three sessions took over in turn and the work was split seven ways (2026-12-01).
- In a relay test, matching bytes and a closed connection don't prove the client read the reply; show its next request, its exit or its own line. Close the relay's listener before stopping the server, and probe that it refuses, because a relay still listening turns "connection refused" into a dropped connection. A request held when its client is killed may still be applied, so record whether it was released. Why: each of these can make a client look as if it behaved differently than it did. Case: a relay's checks passed after the client had already timed out, and a killed client's held write was stored later by the relay (2026-12-01).
- Before building toward both a human's reference pictures (or data) and a rule they stated, check the reference against the rule step by step; if the reference itself breaks the rule, stop and ask which wins, with the per-step numbers and one picture. Why: a builder found, before any build, that the drawings grew mostly downward against the human's own "out at least as much as down" guard; building to either would have thrown away a round.
- An owner-facing fix gated on "no answer = wait" stalls for hours while the owner is away; when the owner asks again in plain words, take those words as the go and act, and grow a check list only with the owner told the cost (seat 12-01).
- When a fit loop corrects a shape from measured errors, correct only the rows that measure the thing being fitted, and outside them let the correction fall back to zero; never hold the last error flat past the end. Why: rows past the object read something else (a neighbouring part), and a held-flat correction keeps growing where nothing checks it, so the loop runs away or pushes into a neighbour. Case: a builder fitting a body part to a drawing let rows below the part read the body behind it (the lowest point drifted further each round) and held a width correction flat above the last target row (it grew to 1.8x and pushed skin through a neighbouring part); restricting both fixed it in one run. (builder retro, 2026-12-01)
- When a shape is smoothed after you set it (a filter wider than the feature you are matching), find where the leftover error actually sits before iterating a cap or target on the shape: a cap can only move what the shape itself puts there, and a feature narrower than the filter cannot be reached at all. Why: rounds of capping chase a spill coming from somewhere else and cost the parts that were right. Case: a model's outline sat 2-5 cm past a drawn shelf that drops 18 cm in 2 cm of height; capping the shape harder only cut the shelf back, because the excess was a nearby slope spread upward by the smoothing. (builder retro, 2026-12-02)
- When a new reader is "proven" by matching an older reader's table, check whether the two share the code that does the reading; if they do, the match proves only the wiring (frame, rows, units), so add planted checks (move a known edge by a known amount in a copy of the input, write the expected change first) and at least one deliberate mutant. Why: a shared-code match cannot fail on the part that matters. Case: a drawing reader matched its reference table to 0.00 cm on 78 numbers through shared mask code, while one planted 1 cm move exposed a real misread (a soft shadow taken as part of a drawn line, -0.90 vs -1.07). (builder retro, 2026-12-02)
- A loop that splits a mesh until an error falls under a tolerance must also stop when the error stops falling and must cap its output size; then measure the downstream checker's peak memory on a normal-size input before feeding it anything bigger. Why: a refinement stuck at one crease kept adding points (3.9x the input), and the self-intersection check on it reached 22 GB and starved every other session's gate (2026-12-02).
- seat-merge.sh with an empty seat_merge check list pushes after the format check alone and says so in one line; a project that relies on it must add its gate as a check: line, or the seat runs the gate on main after every merge (two READ-passed rows each gated alone can merge untested together). (2026-12-02, seat)
- A guard that a wrapper already provides must also live in the program itself, at the point it does the guarded act (the send), never at import time; and before counting a falsify mutant, read the diff it applied: two mutants meant to differ can be the same edit. Why: a wrapper-only guard is skipped by a bare call, an import-time guard also stops read-only helpers that merely import the library, and a mutant whose anchor repeats an earlier one proves nothing new. Case: a refuse-without-the-GPU-lock guard first sat at import, so two read-only helpers refused too (a READ found it); and a second mutant meant to re-add the import-time guard only repeated the first removal until its printed diff was reread. (builder retro, 2026-12-02)
- A background job must end with its own exit status: never let a trailing `grep`/`tail` decide it, and create a log folder before the shell redirects into it. Why: the redirect fails before the script runs, and the trailing filter exits 0, so "completed" hides that nothing ran. Case: a picture round launched as `script > logs/r1.log; grep ... logs/r1.log` reported failure only by luck; the fixed relaunch later reported exit 0 while 9 of 13 sets had been refused, visible only in the log. (builder retro, 2026-12-02)
- A mutation run never asks the gate wrapper for its committed-tree evidence log: the mutant is uncommitted on purpose, so a wrapper that refuses dirty trees refuses it before the check runs, and the refusal exit looks like a red. Run the mutant's check without the evidence flag (the mutation tool keeps its own output), and score it by the printed failure lines, never by the exit code. Why: a refused mutant reads as "killed" by exit code alone. Case: a falsify run returned exit 65 with 0 failure lines; the wrapper had refused the dirty tree and the check never ran (2026-12-02).
- A mesh check that counts sharp edges and pass-throughs can pass a surface that looks ragged to the eye; before showing a shape, render a close-up from the angles the human will look at and judge it there, and report "by eye" separately from the counts. Why: the counts measure angles between faces, not how a tight crease reads across coarse triangles. Case: a tightened fold passed the edge-angle check at the base level but showed a sawtooth fringe from the side and at 45 degrees; a wider roll fixed the look at a small cost in outline match (builder retro, 2026-12-02).
- A comment or brief that says a check guards a value 'anywhere between X and Y' is proven only by one mutant per caller path that feeds Y. Why: a guard on one path (the probe) said nothing about a second path (the bots) into the same totals; that mutant survived every gate. Case: a money-check READ, 12-02.
- A stub test for a send guard must fake the network module too, not only the heavy libraries, and a READ proves zero sockets under its own guard-removed mutant with a socket audit hook plus a control run. Why: with only the libraries faked, removing the guard made the test really connect to the local server port, and it went red only because nothing listened there. Case: 2026-12-02 GPU-sender guard follow-up, fixed in one round.
- A process search by command-line pattern (PowerShell Win32_Process CommandLine -like, pgrep -f) matches the query's own command line: a "running" server whose pid changes on every call is the search itself; confirm a server by its health endpoint, not by a process list. (2026-12-02)
- A "lines held" check on a redraw (dark pixel near each reference crease) passes the un-redrawn reference itself, because a shaded render's creases are thin dark valleys; pair it with a "not a copy" check (mean difference from the reference) and prove each on the reference and on a creases-erased plant. (2026-12-02)
- A copy-into-scratch helper that reuses an existing copy when the byte size matches reuses the WRONG file for generated outputs of fixed size (two builds of one mesh are byte-for-byte the same length): always copy, or compare content, never size
- A check that compares against fixed expected text repeats an earlier check's fault and makes a falsify prediction miss by one line; compare the thing before and after the step instead, so one fault = one FAIL line
- A search that keeps the least-changed candidate drifts toward the very defect it is meant to remove; make "defect gone" a hard pass test and minimise change only among candidates that pass. Why: a least-added-material curve search hugged the dent it was meant to fill and failed its own dent check. Case: an outline dent-smoothing tool, 2026-12-02.
- A bend (second-difference) check on values rounded to a step q has a noise floor of about 2q per sample: write fitted values at finer precision than the source, or the check measures the rounding. Why: rows rounded to 0.1 alone gave 0.2 of second difference against a 0.2 limit. Case: the same tool, 2026-12-02.
- A kill test of a background run must kill the program itself: `cd X && prog &` backgrounds a SUBSHELL, so `kill -9 $!` leaves the program running and its own cleanup hides the stray-file bug; start `prog &` after a separate `cd` (or `exec`), then confirm the kill (wait status 137). (2026-12-02, a fixture leaving a mutant file in the tree)
- For an interactive "change a setting, see the mesh" loop, send the vertex positions to a WebGL page in the user's own browser: a 70K-vertex body draws in ~0.1 s even in software GL, while Python per-triangle rasters take 10-25 s per view; and never flip normals by gl_FrontFacing, which turns a mesh's few flipped triangles into specks (2026-12-02, a bust-dial screen lane).
- Before quoting a number from a memory note as a measure of a NEW comparison (e.g. against a reference), re-measure it with the same rule the reference used: a note's 'deep slit' was not the same quantity, and the claim had to be withdrawn (2026-12-02).
- A test that an env var (library path etc.) never leaks must also call the function in the caller's own shell: a call inside $(...) runs in a subshell, which drops any export, so the leak mutant survives. Why: a retry that exported its library path passed every check until one direct call was added (2026-12-02).
- A stub for a 'call fails' case must break only the input the probe broke; a stub that breaks a second read makes the mutant go red at an earlier gate for the wrong reason. Score the failure's detail (exit code, printed line) against the prediction, not only which test went red (2026-12-02).
- When a change makes a script require a new input or output line (a guard that refuses without it), grep every stand-in test that runs that script and update its fixtures in the same change; a stand-in test that no gate runs stays red unseen. Why: a guard added to two scripts broke two cases of a CPU stand-in suite that no gate ran; it sat red for three weeks until an unrelated row ran it. (builder retro, 2026-12-02)
- A shared script that other sessions run straight from its live path (a toolbox helper, a lock or GPU wrapper) is changed in a copy and moved in only once its tests pass; never edit it in place while other lanes run. Why: a running shell script is read as it executes, and every new run picks up a half-done edit. Case: a GPU job wrapper edited in place before its tests were green ran in-progress code in another lane's picture jobs for 10 minutes (no harm seen, by luck).
- A picture check whose bound was set on one kind of scene (bright, hard-edged) can fail other kinds (dark neon, foliage) that are right by eye; prove the bound on a known-bad and a known-good of EACH kind it will judge, or state the kinds it cannot judge (2026-12-02, style-test check).
- A local web tool that changes state on POST must refuse a POST whose Origin is present and is not its own origin: a Host allow-list stops DNS rebinding but not a page on another site, whose browser reaches localhost with the right Host header (READ found it by sending Origin evil.example with Host localhost; 2026-12-02).
- Before calling a picture flaw fixed, picture the unchanged base the same way and count the flaw on both: the same count on the base means the model, not the renderer; rule out depth by moving the near plane (same count = not depth) and normals by face/vertex-normal agreement (2026-12-02).
- A READ PASS is not a gate: the seat merged a tools-only branch with no full gate run (merge script had no checks configured) and its test fixture tripped a repo-wide scan inside the gate, turning main red for every branch. Run the full gate on the branch merged with current main before every merge, tools and tests included; "no user effect" never means "no gate". (2026-12-02)
- A check written to catch a flaw must go red on the rejected examples AND green on the accepted base: run it on the base before agreeing it; a bar the accepted base also fails measures the shape, not the flaw (set it relative to the base), and when the rejected examples share the accepted part exactly, prove the check with a planted flaw instead (2026-12-02, mesh seam check).
- A match score whose absolute value swings with how much signal the input carries (dark or sparse inputs score low everywhere) is judged as a ratio against the same input scored on known-wrong references, not against one absolute bar; and a scoring loop prints which reference each line used, since an unquoted path with a space silently picked the wrong one and faked a fail. (builder retro, 2026-12-02)
- Time an A/B cost claim with the two variants interleaved (A, B, A, B … several reps, medians), never one block per variant, when the machine is shared. Why: on a CPU rasterizer under other sessions' load one block per variant swung 50-180 ms and showed a fake 40 % gap both ways; interleaved medians showed the two equal. Case: 2026-12-02, a see-through shader's lines vs flat fill, cost asked before building.
- Before removing files a row calls dead, check what the LIVE service actually serves (hash the served copies against the repo files) and what the rollback steps still run; a memory or board line saying "only the tests read it" can be stale. Why: a cleanup row premised on a stale note would have deleted helper files that every older live page still loaded; hashing the served folder showed them byte-identical and in use.
- A check written for a mirrored or symmetric build that reads only one side (one camera, one corner, "x > 0") is blind to the other side, and the build is rarely an exact mirror: before accepting a GREEN on such a row, ask the builder for a table of what each check reads (sides, regions, cameras) and give every one-sided check the other side with its own red proof first. Why: a both-sides pass found ~20 folds at the unread corner and a scope gap that let 37 new crossings pass (2026-12-02).
- A "no more flaws than the baseline" check must match each flagged item to its baseline item by identity (here: by geometry, within a measured tolerance), never compare two counts: an edit that splits one baseline item in two counts it twice (false RED), and one new flaw plus one baseline flaw that happens to disappear leaves the count equal (false GREEN). Fail on any flagged item the baseline lacks, and prove that rule red with a net-zero plant (one flaw added, one removed). Why: a count bar read 53 vs 51 when all 53 were the baseline's own 51 edges, two split by a cut; a planted net-zero case passed the count. Case: a mesh proof check, 2026-12-02.
- In a repo several sessions share, origin/<main> can move under you between your merge and your diff (one ref store: any session's fetch updates it), so pin the main sha you merged and diff the branch three-dot (`origin/main...<branch>`) or against that pinned sha; a two-dot diff against a re-fetched origin/main lists the newer main commits as if the branch changed them. Why: a verifier saw an extra board file in a docs-only branch fence and nearly called a deviation; the three-dot diff showed the branch touched exactly its 7 files.
- Before tuning a build toward a numeric shape bar, run the same bar on the untouched baseline with a plot of what the check actually measured: if the baseline fails it, either the measurement is wrong (here an outline ordered by angle round its centre zigzagged on a non-star-shaped cut and invented concave steps) or the bar asks for a change to the approved baseline; both go to the decider as a ruling (typically "no worse than the baseline at the same spot"), never tuned around. Why: a "stays round" bar of 1 mm sag was failed by the approved base itself (0.07 mm) and half its fails were the ordering bug. Case: a mesh proof check, 2026-12-03.
- When a fix to a smoothing or clean-up pass changes nothing (output identical), look for an iterative step after it that forgets its start (a relaxation run to its fixed point): that step, not the input you changed, owns the result; and never edit a script while a batch of its runs is still starting new processes (each item imports the current file, so the batch mixes builds). (seat builder, 2026-12-03)
- A resume pointer for a recycled builder must name a LOCATION ("the last hand-over section of the status file on the branch tip"), never a STEP: a step written into the brief goes stale at the next hand-over, and two fresh sessions in a row started on an already-fixed step from it.
- A check that reads a stored copy of outside data must refuse, with the command to refresh it, when the copy is older than what it checks; never skip quietly or report the copy's gaps as faults.
- Matching a known name inside free text (a title in an answer line) needs equality at a structural anchor, never a substring or prefix test: a prefix match passed twice in review, once on real data.
- A bar set from one measurement inherits that measurement's luck: when the number behind a bar turns out to be an artifact (a grid point, a fold point), re-derive the bar from the clean case before judging against it, instead of keeping or loosening it.
- A memory prediction for a GPU job taken from a tool's README ("13-14 GB") is not a measurement: the node that wrapped the model loaded it without offload and peaked 1.7x higher, over the cap, and the card guard's interrupt did not stop it mid-run, so the session had to hold the GPU lock by hand while the server was killed. Before a first run of an unmeasured node: predict from a measured run of the same node if one exists, keep the lock held until the card is back at baseline, and check that the tool's library build supports the card at all (a library built before the card's chip family loads fine, then dies at the first kernel).
- A fix gated by a condition must read that condition from the check's own output (its own routine on the build before, totals cross-checked against its report), never from a hand-made proxy measure. Why: a proxy gap computed near a corner where two cut lines meet was meaningless there and switched the fix on at both corners, so it broke the clean one. Case: a two-corner mesh fix failed three times (proxy condition true at both corners); the same fix gated by the checker's own crossing list touched only the bad corner and cleared it.
- A row that edits a shared data file is gated by every check that reads the file, not only by its own lane's gate: grep the file's readers and run their gates too. Why: a test in another lane may pin the file's exact contents. Case: a decisions row changed one status in a rule ledger, passed the main test suite and its review, and turned the web-page test suite red on the main branch, because a page fixture pinned that status and the main suite never runs page fixtures.
- When a READ contract says a check guards a property ("change one byte and the checks go red"), falsify that exact claim; a surviving mutant disproves the contract's premise, not the branch, so report it as a gap in the check tool and file it as its own row. Why: a premise nobody tests becomes a guarantee everyone repeats. Case: a recorded-quote field was assumed byte-checked by the gate; one changed word passed every check, so byte-exactness rested on review alone.
- Before rewriting a data file in place by load-and-dump, assert that dumping the unchanged load reproduces the file byte for byte, in that file's own layout (indent, final newline). Why: sibling files in one folder can use different layouts, and a recipe recorded for one silently reflows another, burying a 3-line change in a whole-file diff. Case: a recorded "indent 2 + final newline" recipe failed the assert on a file using indent 1 with no final newline; the assert stopped the rewrite before any write (builder, 2026-12-02).
- Swapping a package's build variant (e.g. a GPU toolkit build) when its version string carries no variant tag needs a forced reinstall with no dependencies, proven first by a dry-run that lists exactly the intended packages. Why: the installer calls a same-version package "already satisfied" and keeps the old build, so the swap silently skips it. Case: one of three GPU libraries was reported satisfied on the first dry-run; the forced dry-run listed all three, and the install then matched (builder, 2026-12-02).
- A picture check whose threshold is the reference's own p99.9 over the whole region is blind to planted defects smaller than the reference's sharpest feature (a real crease set it; a 1 mm planted step passed). Take the threshold from the band the rule targets, leave the reference's own features out, and keep a planted red per size of defect. (2026-12-03)
- A planted known-bad must remove the FEATURE, not just its drawing: a plain 3D render still shows a crease line by its own shadow, so it passes a "line visible" check; and a contrast bound set on one material (white) cannot judge another (dark): make it relative and re-prove on both (2026-12-03, art row, picture checks).
- A seat that hands a builder a board-data copy (a hub export) must name a folder inside the builder's own session scratchpad, never the shared kit scratch: the key guard treats board data there as no one's and refuses the builder's next command on it mid-row; card sources and reports may stay in kit scratch. (12-03, census card drafting)
- A numeric bar (a smallest radius, a width) needs planted known-bad cases just outside it and a known-good just inside it, not only far-off ones, and a resampling step well below the smallest size it must resolve. Why: a knife-sharp planted crease read 2.82 mm against a 3 mm bar with a 1 mm resampling step (it passed by luck of 0.18 mm); at 0.25 mm it read 2.09 and two near-bar plants (2 mm red, 4 mm green) then proved the bar has a margin. Case: 2026-12-03, a soft-crease check on a body mesh.
- Re-run a check's known-bad whenever the input it reads changes structure, even when the check's code and bound do not change: a box-only known-bad that failed on the old layout passed on a denser one, because new parts (signs near corners, props filed under the measured group) fell inside the check's hit radius of plain box edges. Why: a pass from a check whose known-bad was proven on a different input proves nothing about the new one.
- A "part is present" check that looks for edges along the part's mask border passes a REMOVED part whenever that border lies on other edges (a lid rim, a box corner), and a colour test skipped for dark parts hides it further; add a test that the part differs from a thin ring around it (mean colour distance), prove it on a removed AND a recoloured plant per part, and skip it only for the part it measurably cannot see. (art lane, 12-03)
- A geometry check that reads 0.00 on its control proves only the wiring: plant each wrong kind and predict its number first. Here the plants caught two faults a perfect control hid: rounding pixel-centre values (always x.5) with round-half-to-even left every other bin empty, so a 1D overlap compare read 1 px on 2.5 cm errors (use floor); and a min(row-run, column-run) distance read double the shift on parts thinner than the shift (use a growth/Hausdorff distance). (ODN-768, 2026-12-03)
- A scoring script that picks its reference by a name pattern (e.g. "_zoom_" in the file name) silently scores a renamed output against the wrong reference and still prints PASS/FAIL: refuse a name that matches no pattern, or name outputs from the pattern list. Also: a size read by eye on a 3x enlargement was 25 % off the same read on a gridded ruler crop; read edges only on a ruler crop. (art style test, 2026-12-03)
- A number read off a reference picture is a target only where the edge it measures is visible: before aiming at it, check what each sampled row actually hit (an arm, hair, a shadow) and report a bound or band instead when the edge is hidden. Why: a hidden edge silently turns a value into a floor, and a round aimed at it makes the result thinner than the reference allows. Case: a drawn depth of 44.5 came from 39 of 47 rows stopping at an arm in front of the back and 8 rows on hair; the drawing allowed 44-58, and the stand-in at 47.5 was already inside.
- Measure each plant before fixing a new check's bound, and treat "the wrong case scores X" as a prediction to test. Why: a premise from intuition can let a plant pass, and an unmeasured bound can fail every good case. Case: a shape check assumed the rejected shape scored 0 (it scored inside the pass range), and an area-fill bound failed every good picture; both showed only on the first proof run.
- A guide or target built FROM the checked numbers makes those numbers agree by construction: gate the whole shape (outline vs the reference, per zone) before reporting point numbers as agreement; five point checks read ~1 cm while the outline missed by 12 cm. (2026-12-03, picture-job builder)
- A stop test that asks two inputs to agree more tightly than the data ever does never fires, and the loop runs to its cap: measure the inputs' real worst difference on the region that should count as equal, then set the test above it. Why: a run that "ends" only on the cap looks like a logic bug (wrong tangent, bad step) and gets debugged in the wrong place. Case: a surface tracer ended a path when two meshes agreed within 0.1 mm; on the unchanged region they differed by up to 0.196 mm, so 5 of 16 paths circled the body or stalled at an open mesh edge (220 s); with the bound at 0.3 mm all 256 paths ended in 50 s.
- A check whose breaks are only printed (a report, exit 0) cannot stop a merge: when breaks already exist and fixing them is the owner's call, pin today's breaks with their numbers and fail any new one or any pinned one that grows past a margin (a ratchet), with a "drop it" note when one clears. Why: a planted 10x fault in one income source printed ten warnings and the gate passed. Case: a balance check with seven standing breaks; the ratchet turned the same fault into ten failures, and one pin lowered 15% into exactly one.
- A guard that refuses a compound shell command runs none of its parts, setup edits included: after a refusal, re-run each setup step on its own and confirm it applied before trusting outputs that depend on it (a refused `sed` silently left every run writing to the same file).
- A verifier's own mutants beyond the brief's list find what the builder's plants cannot: a planted single-piece case passed while swapping a label that binds several following pieces survived; write one mutant per binding or boundary rule, not only per byte.
- A check that measures how far an edited picture's outline moved cannot see what was painted along that outline (stray coloured scraps, edges left without ink), and an absolute fault check fails on the source art when the source already has the same faults: count only faults that are new against the source picture inside the edited zone, prove it with the source (0), the source plus pixel noise (0) and planted scraps (fail). Why: an 'outline moved 0.00' pass went to review with visible scraps a human found at once. Case: a repaint over hand-drawn art where the art's own background holes, framed by hair, became visible once the hair was painted away.
- A pass bound the coordinator picks before measuring (e.g. a share >= 0.60) must be run on the planted known-bad AND on earlier rejected outputs before round 1: here it passed both the plant (0.622) and two old rejects, while the good builds sat at 0.83; the bound was set between the measured groups instead (2026-12-03, art row, picture checks).
- A picture fault count that passes is not a clean picture: before reporting a picture pass done, look at the deliverable at the size the reviewer sees it (1:1), because many small hand-patched remnants each stay under the count yet read as residue (2026-12-03).
- A gate run in the background as `gate; echo "rc $?"` reports the echo's exit 0: read the gate's own pass line in its log before pushing or reporting green (2026-12-03, a builder pushed a red smoke)
- A drift from a picture or state the human already approved that the builder can restore itself is a fix to make before the card, never an option on it (2026-12-03, seat caught "keep the wall colours" offered as a pick)
