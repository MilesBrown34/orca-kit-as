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
   *PRS (2026-12-04):* A verifier checks fence overlap against each in-flight row's real branch diff
   (`git diff --stat main...<branch>`), never against the fence the row declared; a running row had
   already changed a shared settings file outside its fence.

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
   *PRS (2026-12-04):* An off-screen render probe of an element that debounces its own size (a
   settle timer) draws nothing when the test only pumps the dispatcher, and the blank picture reads
   as a size problem: give the element's delay seam an at-once delay and make the probe throw a
   NON-RESULT when nothing was drawn.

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
    *PRS (2026-12-04):* A background job ends with its own exit status, never a trailing `grep` or
    `tail`, and its log folder exists before the shell redirects into it; otherwise the redirect
    fails before the script runs and the filter's exit 0 reads as "completed".
    *PRS (2026-12-04):* A gate wrapper that takes its own `--log` file writes the build and test
    lines there and prints only its slot line, so read the pass line from that log, never the
    redirected stdout. Count PASS and FAIL on full lines, never on lines shortened by `cut` or
    `head` (the verdict sits at the line's end), and check that the PASS count equals the run count.
    *PRS (2026-12-04):* A loop that waits for a gate's phase (to run something beside it) keys on a
    line copied from a real log of that same gate command: a guessed line was never printed, so the
    beside-the-gate runs never happened and the gate finished alone.
    *Seen: 2 (last 2026-12-03)*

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
    *PRS (2026-12-04):* A builder's causal or interpretive claim relayed to the human is marked
    likely until the independent verifier has re-derived it; only re-measured numbers go out as
    certain.
    *Seen: 2 (last 2026-11-11)*

## Scope discipline

14. **Locked constants / spec-locked formulas need the human's sign-off.** Subagents get
    the list of locked items in their brief and treat it as read-only.
    *Provenance:* origin-project memory `feedback_guard_locked_constants_from_subagents`.
    *PRS (2026-12-04):* A ruling on how work is graded (tolerances, pass marks, which rows count) is
    the owner's call even when it is called method; log it with the owner's calls before acting on
    it.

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
    *PRS (2026-12-04):* A delta re-read also re-runs the standing data checks (a parse that keeps
    duplicate keys, the schema) over every data file the whole row added, not only the delta: a
    duplicated key block from round 1 passed two full reads and was found only by a later delta
    reader.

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
    *PRS (2026-12-04):* A narrow falsify gate that copies only chosen files into a pre-built scratch
    copy runs a mutant in any other file unapplied, and it scores as a survivor: copy every file
    each mutant touches and read the mutated value in the run output. A hand-written mutant driver
    exits non-zero on any failed check and prints the changed-line count; one that always exits 0
    makes every correct red read as a survivor.
    *PRS (2026-12-04):* A mutant on a source file that a build step copies, bundles or inlines can
    miss what the test loads (the test builds from another source, or a fixture tool silently
    ignores its mutant option): mutate the copy the test actually serves, and before scoring check
    that the built artifact differs from the plain build (md5); identical means unapplied, neither
    survivor nor kill.

22. **A change that ADDS test output needs one pass through the real gate stage** — gates
    that classify stage output by pattern make output part of the interface; a realistic
    fixture string in test logs can impersonate an infra-error signal and false-RED every
    session's gate. Capture loggers in tests (and assert they fired); never reword a
    fixture away from the real message to dodge a classifier.

23. **Doc-agent diffs are APPEND-ONLY and fact-checked line-by-line before commit.** A
    delegated log write once replaced a 32k-line institutional log with an 82-line stub,
    with fabricated details; `git diff` deletions must be zero for an append, and every
    factual claim is checked against what actually happened.
    *PRS (2026-12-04):* Fact-check each clause against the report's raw evidence (dumps, diffs),
    never its headings or verdict line, and the writer quotes the itemised evidence and adds no
    claim the source lacks: a heading "outside the tables unchanged" sat above a list of changes
    outside the tables, and an inference from a list that said rows moved went into the append-only
    log as fact.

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
    *PRS (2026-12-04):* Right before committing a board write, check that `git diff --cached` holds
    your own change: the clean-tree guard covers only its own moment, and a sibling's write that
    landed between guard and edit overwrote the new row while the commit carried only the sibling's
    line.
    *PRS (2026-12-04):* To commit only your own change to a shared file another session left dirty,
    build the index entry from HEAD plus your edit (`git show HEAD:f | <edit> > tmp; git
    update-index --cacheinfo 100644,$(git hash-object -w tmp),f`) and apply the same edit to the
    working file; `git add f` sweeps the other session's edit into your commit.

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
    *PRS (2026-12-04):* Start a heavy run under the gate throttle from the checkout whose code it
    runs: the throttle voids a run when its own checkout's HEAD moves, so another session's board
    commit in the shared main checkout voids a run whose code never changed.
    *PRS (2026-12-04):* A helper script that hard-codes a worktree path builds and tests the
    previous row's tree once reused; take the tree as an argument. The run passes on another
    branch's code and its output looks plausible.

33. **Siblings verify siblings — not subagents.** A subagent the seat spawns inherits the seat's
    framing; a peer session has its own context. Nobody verifies their own row, no mutual
    pairs, the verifier reports to the seat, and every verdict says DERIVED or
    CONSISTENCY-CHECKED — only the former is verification.
    *PRS (2026-12-04):* A reader asked to check a rule it proposed can check only the build and the
    population, never the rule: it says so in its verdict, and the rule goes to a second reader that
    never saw the proposal.
    *PRS (2026-12-04):* A fresh session is not an outside view either: one started in the project
    folder loads the project's rules and memory index, so an unanchored review gets only the item,
    in a folder or chat with no project context.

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
    *PRS (2026-12-04):* When the launch line carries no window, read it from the agent's own model
    catalog (its per-model maximum input tokens) before reporting the window as unknown; a seat
    shown "unknown" assumed the smaller window and argued with the human.
    *Seen: 16 (last 2026-11-27)*
    *Home: scripts/ctx-fill.py, reads the launch line; tests/ctx-fill.test.sh (2026-11-14)*

38. **Measure the right object.** Identify a session from an authoritative id, never "most
    recently modified". Checking a property of the wrong object raises confidence, not accuracy.
    PRS (2026-10-26): For your own context fill, take your identity from your own listing or env
    block and measure that session's transcript, because the newest file in the folder may be a
    sibling's.

39. **Recycle launch-first, then SIGTERM.** Open the fresh session, wait until its process
    exists, then SIGTERM (not KILL) the old one — no seat is ever empty and the old transcript
    flushes. Only after "retro complete".
    *PRS (2026-12-04):* A seat started by hand (no session name, outside the team launcher) cannot
    recycle in place, and the human must close the old tab; launch even a new project's first seat
    through the team start script.

40. **All human approvals route through the seat.** Siblings stop and message the seat; the seat
    batches questions to the human in ONE terminal. Scattered prompts across terminals stall
    silently when nobody is watching that window.

41. **A suite nothing runs rots silently.** A fast DB-free gate is right per change, but some
    exhaustive sweep must run before trains or nightly — a change can be green on its own
    evidence and break a suite one directory over.
    PRS (2026-11-14): A check that needs an interpreter the gate never runs is split so its logic
    runs on saved data in the plain interpreter, and joins the gate as one counted line.
    *PRS (2026-12-04):* A change that makes a script require a new input or output line greps every
    stand-in test that runs the script and updates its fixtures in the same change; a stand-in suite
    no gate runs stayed red for weeks.
    *PRS (2026-12-04):* A script that gains a call to a new helper breaks every test that copies it
    into a temp tree with stand-ins, while the row's narrow gate, which runs the script itself,
    stays green: grep the tests for the script's name, give each copy the new stand-in in the same
    commit, and run the whole unit suite.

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
    *PRS (2026-12-04):* `python3 -I` ignores every PYTHON* variable, PYTHONDONTWRITEBYTECODE
    included: pass `-B` and delete `__pycache__` first, in falsify runs and in any `-I` re-exec that
    a clean-tree gate runs, or a same-length mutant's cache is reused and the child's cache voids
    the gate as "tree changed".
    *Seen: 3 (last 2026-11-18)*

48. **A mutant that reds for the wrong reason is not evidence.** A "mutant" that *inserted*
    a duplicate step rather than *relocating* one produced a red — but proved only
    sensitivity to placement, not that the guard catches the reorder it was written for.
    Diff-verify every mutant; a red you wanted is the easiest thing in the world to accept.
    PRS (2026-10-26): A red counts only from a page this run built and from the check predicted
    in writing beforehand, and a mutant's diff must remove or change the guarded line.
    *PRS (2026-12-04):* The converse: a survivor proves a blind guard only when the mutant really
    makes the bad state. Compute that it produces the failing condition (the ratio, the value, the
    overlap) before writing the prediction, and replace a benign survivor (one readable colour
    swapped for another) with one that does, recording both.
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
    *PRS (2026-12-04):* A check built from recorded mistakes is also measured for recall on the
    wider population: count every instance of the mistake in real session logs by a definition
    written down first, and report the catch rate beside the false-fire count. A warn-only hook that
    passed every recorded replay with no false fires caught under half its targets, because most
    split the job between the script and the calling command.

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
    *PRS (2026-12-04):* Draw the marks shown to a human with the reader's own code (import it, never
    re-implement it), assert the drawn numbers equal the saved run (non-zero exit on a mismatch or
    on zero checks), then look at every picture; two reader slips (a tracker jumping onto hair, a
    tip landing on the root end) showed only there.
    *Seen: 3 (last 2026-11-30)*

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
    *Seen: 3 (last 2026-11-18)*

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
    *PRS (2026-12-04):* A plant that moves nothing anywhere, not even in the rows a rule leaves out,
    is a non-result, not proof of blindness. A rig that plants by replacing a function counts the
    faults that fired (a refactor of which call the code makes turns it off) and, ported, first
    reproduces the old commit's published totals; a geometric plant gets a brute-force ground truth
    of what it crossed before the check's output is read. Dry-check where each plant lands in the
    measure's own frame (its height origin, its search window), and plant on the shape the measure
    reads (posed, not rest).
    *PRS (2026-12-04):* Prove it at the moment of the check (print or assert the planted value
    there): code elsewhere can overwrite the planted spot every refresh, as a per-refresh layout
    call re-placed a label planted in its constructor, and the run then looks exactly like a check
    that cannot fail.
    *Seen: 3 (last 2026-11-18)*

70. Retired, see 48.

71. **"Old data" fixtures are built by the OLD code, in its own worktree.** Fixtures written by
    the new code in "old mode" carry its assumptions, and can pass a migration that real old
    saves would break.

72. **A claim of "within plus or minus N percent" is checked per row, not on the total.** A
    total within tolerance proves only that the errors cancel, so report the change for each
    source and apply the tolerance to each row.
    *PRS (2026-12-04):* The same for a check built on a sum or difference of measurements: record
    every raw measurement, take each one a second way that shares no code with the first (the
    receiver's own bytes against the sender's log), and include one case that makes all of them
    wrong on purpose; equal errors cancel, so "exactly 0" passed with every size wrong.

73. **Test a lock's atomicity on the filesystem where the real lock lives.** Exclusive create
    can behave differently on a network-style mount than on local disk, so a race run only on
    local disk says nothing about the mount.
    PRS (2026-11-14): `mkdir` is not atomic on every coreutils build; take a shell mutex with
    noclobber `(set -C; : > f)`, and stress any lock with many concurrent takers, counting the
    winners per round, not only overlaps of the guarded work.
    *PRS (2026-12-04):* The verifier's own mutant set removes the lock of every shared-file write
    and runs a concurrent probe on that mutant; with the lock gone every builder test stayed green
    while parallel adds lost requests in every run.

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
    *PRS (2026-12-04):* Nor `status && launch` on a shared queue: a status command exits 0 when its
    output says to wait, so the chain launches anyway; check in one command, read the result, launch
    in the next.
    *Seen: 2 (last 2026-11-19)*

83. Retired, see 80.

84. **A test that takes its expected value from the constant it guards cannot fail on that
    constant.** Change the constant and the expectation moves with it, so the check stays green;
    write the ruled value into the test itself (see 48).
    PRS (2026-11-14): The same for a record: a checker that reads its expected value from the record
    it checks proves only that the record agrees with itself; add a mutant that records a wrong but
    self-consistent value for real, not a doctored record.
    *PRS (2026-12-04):* Nor can a fixture sized from the limit it checks (limit + 500 files): a
    mutant that raises the limit turns it into an unbounded write that filled a shared tmpfs; use a
    fixed size and assert the limit sits below it.
    *PRS (2026-12-04):* The same for a check that reads its expected values (join rings, open loops,
    the judged face set) from the file it judges: a broken join simply drops out of the list it
    reads. Give it the reference as a separate input made from the untouched source.
    *PRS (2026-12-04):* The same for a test that re-implements the product's formula: a verifier
    mutates the product formula, not only its constants, and the durable fix is one shared method or
    a test of the real element. To prove a change made the test see the product, run the same
    product mutant on base and tip (red at tip, green at base), then grep the other tests for the
    same copy.
    *PRS (2026-12-04):* The two sides of a check come from different places, and expected counts are
    written as plain numbers: a value compared with its own copy, or a count against a formula over
    the table the loop runs on, also agrees when both are empty, and a "fails on zero checks" guard
    misses it when the count check counts itself. Show the check fails when its event never
    happened, and give it a self-test with wrong input when every real caller is right.
    *Seen: 7 (last 2026-11-16)*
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
    *PRS (2026-12-04):* For a mesh, render close-ups from the angles the human will look from and
    report "by eye" apart from the counts, which measure face angles, not how a crease reads; read
    sizes off a gridded ruler crop, since a read by eye on an enlargement was a quarter off.
    *PRS (2026-12-04):* A by-eye check that confirms a picture rule decides which stroke is the
    boundary at 10x or more, following it from an unambiguous stretch; at 5x a thin boundary beside
    a thick foreign stroke was read the wrong way round, and the rule was confirmed on false hits.
    *Seen: 2 (last 2026-12-03)*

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
    *PRS (2026-12-04):* Every injected-input probe gets a positive control per input device: in a
    headless engine, synthetic mouse events reached no handler while key events did, so every mouse
    case read "no change" on broken code too. A verifier re-derives the event paths from the
    handlers and drives the ones the builder did not script with trusted input; a test seam over an
    OS setting is joined by one in-process trigger of the framework's own change path, proving the
    awaited event really fires.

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
    *PRS (2026-12-04):* `cd X && prog &` backgrounds a subshell, so `kill $!` leaves the program
    running; start it after a separate `cd` or with `exec`, and confirm the kill by its wait status
    (137).

105. **A READ of a factor in a shared function lists every caller.** A caller may apply the
    factor again or skip it, so grep every caller, quote the list, and state for each whether it
    applies the factor itself.
    PRS (2026-10-26): A test drives each call site or checks its exact call text, because a
    helper can be right while a caller applies its factor again.
    PRS (2026-11-07): The same for a shared style, helper or raised event: list every user
    before changing it; a gate placed on a function gates everything inside it.
    PRS (2026-11-14): Falsify a fix applied at several sites with one mutant per site; a mutant
    reverting the shared helper is caught by whichever row reaches the first site.
    *Seen: 2 (last 2026-12-02)*

106. **After every delivery, assert the delivered file's md5 against its source.** An older or
    partial copy left at the destination can be used as if it were the source, so compare in the
    same command that delivers it and fail the step on a mismatch.

107. **Before a long optimization against extrapolated targets, check the targets can be met
    together.** Targets each extrapolated on its own can drift apart until no solution meets
    them all, and the run stalls for hours (see 99).
    *PRS (2026-12-04):* The same for a human's reference pictures and a rule they stated: check the
    reference against the rule step by step before building, and when it breaks the rule, ask which
    wins with the per-step numbers and one picture.
    *PRS (2026-12-04):* The same for a target beside a part the brief freezes: measure whether it is
    reachable with that part held still, and if it is not, raise the contradiction to the brief's
    owner with the numbers before any plan or build.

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
    *PRS (2026-12-04):* The same for screen sizes: a mutation sweep run at one size reports mutants
    that break only at another as survivors; re-run each survivor at every size the gate runs before
    calling it a finding (of 32 survivors at the desktop size, 20 went red at the phone size).
    *Seen: 3 (last 2026-11-18)*

111. **A stamp that records how something was made counts only if something reads it and stops
    on a mismatch.** A stamp nothing compares with the live settings can never catch a mismatch;
    prove its reader red by changing one setting (see 80).
    *PRS (2026-12-04):* The same for a tolerance or allowance column in a target table: before a
    round builds or widens one, name the line of code that reads it when a result is graded, and a
    reader checks it by grep; two rounds built a per-cell allowance while the only grading
    comparison used a fixed bar and read no column.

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
    *PRS (2026-12-04):* The same for a claim about what the user can or cannot see: test it at every
    view the user can reach (a free camera means a sweep of angles) and word it by what the sampled
    views showed; a default-view claim was refuted at the head-on angle.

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
    *PRS (2026-12-04):* A 0.00 on the control proves only the wiring: predict each wrong kind's
    number before planting it. Plants caught pixel-centre values (always x.5) rounded half-to-even
    emptying every other bin (use floor), and a min(row-run, column-run) distance doubling on parts
    thinner than the shift (use a Hausdorff distance).
    *Seen: 2 (last 2026-11-08)*

125. Retired, see 9.

126. Retired, removed.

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
    *PRS (2026-12-04):* One mutant per binding or boundary rule, not only per byte: a label that
    binds several following pieces survived where a single-piece plant passed; the verifier writes
    mutants beyond the brief's list.
    *PRS (2026-12-04):* A cap is tested at its exact boundary (the limit passes, one over refuses),
    not only far over it: `>=` in place of `>` passed every test at limit + 1 KB.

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
    *PRS (2026-12-04):* A helper that forces a timing (holds a thread, reuses an address) proves in
    every run that it did and fails the test when it did not, and its removal is one of the mutants;
    otherwise the test passes whenever the natural timing happens to be right.

139. **A test that passes only because an earlier test reset the state hides an order bug.** Run
    after a different test, it fails; run a new or suspect test alone and after its neighbours,
    and report a flake as "k fails in N runs", never as "flaky" (see 138).
    PRS (2026-11-14): Run setup-removal mutants in the suite's real order and alone; state an
    earlier test left in a shared store can do a later test's setup.
    *PRS (2026-12-04):* A test that reads process-wide state other tests switch joins them in one
    non-parallel group; a retry hides the race instead of removing it. Before blaming a flake on a
    fix one tree lacks, check with `git merge-base --is-ancestor` that the clean tree really has it,
    diff the code the test reaches, and say how likely the clean streak is by chance: 20 clean runs
    at a 6 % fail rate happen about 27 % of the time.
    *PRS (2026-12-04):* A test that runs many cases against one shared fixture (one temp root, one
    running server) restores it after any case that wrongly changed it, before the next case runs:
    otherwise one mutant's damage (a help flag that stopped the server) fails every later case, the
    falsify count overshoots its prediction, and the red cannot say which case caused it.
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
    *PRS (2026-12-04):* A re-check after a create step (check again after mkdir, verify after write)
    is its own guard: disable only that call, which usually leaves the suite green, and pin it with
    a race test that wraps the creating call to plant the bad state just before it runs.
    *PRS (2026-12-04):* Probe before predicting that the mutated line is the protection that holds:
    a redundant line (a value overwritten later, a check another layer guarantees) gives an
    equivalent mutant that reads as a wrong prediction. Write probe evidence as the probe runs, not
    at exit; a test host can end without running exit handlers.
    *Seen: 6 (last 2026-11-17)*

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
    *PRS (2026-12-04):* A stand-in server starts with the production defaults (permission and access
    rules) before a refusal it gives is read as a finding; one started without the default write
    rule refused a limited key exactly like a product defect.

149. Retired, see 42.

150. **Squash only onto the merge base; read the diff stat before any push.** After main moves,
    a soft reset to `origin/main` plus one commit silently reverts every newer commit on main; a
    file in the stat that the branch never touched is a revert in disguise (see 126).

151. **A tool that skips existing outputs turns a rerun into a no-op.** Move old outputs away
    (never copy them) before rerunning, or they are read as new; a run whose start and end state
    match, with no resource peak, did nothing (see 69 and 80).
    *PRS (2026-12-04):* A copy helper that reuses an existing copy of the same byte size reuses the
    wrong file for fixed-size outputs (two builds of one mesh); always copy or compare content,
    never size.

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
    *PRS (2026-12-04):* A check with a "nothing to do, pass" early exit is falsified by a mutant
    whose detector returns nothing while the thing it looks for is still there; a lookup that
    silently misses turns every call site into a pass.
    *PRS (2026-12-04):* A filtered mutant run is scored only after the unmutated run of the same
    command lists the tests it executed and they include the one meant to catch the mutant: a filter
    by file name ran an unrelated class (the target was a partial class of another name), a
    substring filter matched unrelated tests ("Lamp" ran "Clamp"), and whole batches read as
    survivors. Print the count per run and refuse zero.
    *Seen: 3 (last 2026-11-11)*

153. **A baseline that passes through the code under test is identical by construction.** A "same
    as before" row computed by the mutated function, a setup that rewrites the state after the code
    ran, or a negative pin without the precondition that the old code fails it, cannot go red. Write
    the pre-change value into the pin (see 84).
    PRS (2026-11-14): The same for a label: a mutant that edits only a record's label proves the
    label check, so re-derive the data. A fix row's test file gets a baseline mode in which every
    wrong-state check fails and every normal check passes on the pre-fix code, in one summary line.
    *PRS (2026-12-04):* A new reader that matches an old one through shared reading code proves only
    the wiring, and a guide built from the checked numbers makes them agree; add planted moves with
    the expected change written first plus a mutant, and gate the whole shape before quoting point
    numbers.
    *PRS (2026-12-04):* A new pin that asserts only the outcome ("money +0") still passes when its
    setup silently stops applying: delete the setup as a probe, prediction first, and put the
    premise in the assertion.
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
    *Seen: 2 (last 2026-11-16)*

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
    *PRS (2026-12-04):* A "this word is gone" scan over prose or source matches over the whole text,
    never line by line, and its self-test includes a phrase broken across a line; prose wraps, so a
    per-line scan passed a removed feature still named across two lines.
    *PRS (2026-12-04):* A rule that must hold ("makes no request", "reads no key") gets a runtime
    guard (a content-security policy, a sandbox) and a test pinning it; a banned-word list over the
    source is a consistency check, and the verifier always tries a mutant that builds the forbidden
    name or URL from pieces.
    *Seen: 2 (last 2026-11-08)*

159. **Measure the shipped shape.** A pin on a setting, a check on an intermediate, a tune on an
    unfinished output or a tile-level check passes while the finished result is wrong; measure what
    the user gets, with the fault planted, and keep one mutant that preserves the pinned structure
    while breaking the effect (see 119).
    PRS (2026-11-14): A skinned attachment is judged posed with the engine's own bone poses; in the
    rest pose a garment following the wrong bones passes.
    *PRS (2026-12-04):* A geometry check is judged on the mesh density that ships; a coarse mesh
    showed about a quarter of the crossings.

160. **A fit or clearance check measures the real worst case.** The longest text the code can
    build, the fullest and emptiest state, every node kind, every start state, every width, every
    phase of a motion; one typical frame passes what the user sees cut (see 122).
    PRS (2026-11-14): A claim in screen pixels is measured at a window larger than the design size
    too; under content-scale stretch a width taken from the design-size rect grows.
    *PRS (2026-12-04):* When a test stops computing the worst case and measures it from the real
    product, check once that the measured value equals the computed one: one frame, seed or input
    can miss the extreme, so the check gets easier while looking stricter.
    *PRS (2026-12-04):* A timing test of something that repeats on a fixed period varies when it
    acts across the whole period, uses the same points for base and candidate, and records each
    point; runs at one point count as one sample. Acting at a fixed delay after the event that
    starts the period always lands on the same point: sixty runs closed within 2 ms of each other
    and never tried the slowest case.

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
    *Seen: 2 (last 2026-12-02)*

164. **A pass line re-cut to the code's own worst run minus a margin is fitted.** The verifier
    re-derives it from fresh runs and checks it against the line registered before the build
    (see 142).

165. **A threshold set above what the rule under test can produce never fires.** Count coverage
    over what is reachable, not the full width (see 66).
    *PRS (2026-12-04):* The mirror case: a stop test tighter than the inputs ever agree never fires
    and the loop runs to its cap, which looks like a logic bug; measure the inputs' worst difference
    on the region that should count as equal and set the test above it.

166. **Check a rule over exactly the region its text names.** A wider region passes on the wrong
    part: a one-colour wall front passed on the top face's tones.

167. **A check that skips bands with too few samples hides the regression that empties them.**
    Where samples are expected, too few is a fail, and the plant empties the sample rather than
    weakening it.
    *PRS (2026-12-04):* A summary that averages groups averages the readings present and counts what
    it skipped, never dropping a whole group for one missing reading; dropping them hid the worst
    group, and the prediction built on it failed.
    *PRS (2026-12-04):* A check that cannot measure an input fails it, never skips it, and its
    known-bad set holds the fault in its strongest form: a whole-in-frame check skipped pictures
    whose border was not one plain colour, which is exactly what an item cut off by the frame
    produces, and a mild made-up bad passed.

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
    *PRS (2026-12-04):* Measure the probe's own window before claiming a size: a headless root can
    differ from the shipped default (a self-centring layout then moves every screen-space rect), and
    an off-screen test window can keep a fixed size that the app recomputes on a setting change;
    re-measure through the app's own sizing code before reporting a clip.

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
    *PRS (2026-12-04):* A gate wrapper that refuses dirty trees refuses an uncommitted mutant, and
    its refusal exit looks like a red: run a mutant's check without the committed-tree evidence flag
    and score it by the printed failure lines, never the exit code.
    *PRS (2026-12-04):* For a series of bad inputs, confirm the starting state before each, require
    each refusal to give that input's own reason, and end by showing the good input still works,
    since one accepted bad input changes the state for every later one. A probe that goes through a
    real check first runs its control alone through that check until it passes, and keeps every
    other text that depends on the changed thing valid, or the check refuses the page instead of the
    case.
    *PRS (2026-12-04):* When a stricter rule elsewhere also refuses the case, only the reason
    assertion makes the covered check falsifiable alone; asserting it also exposed a real bug, a
    text-mode read that turned a lone carriage return into a line break and split the row before any
    check ran.
    *Seen: 11 (last 2026-12-02)*
    *Home: skills/falsify/SKILL.md, "A refusal case is refused for its own reason" (2026-11-14)*

174. **A mutant's prediction lists every check that reaches the mutated line.** Plants, other
    fixtures and each clause of a branch included, with the term that binds at the measured state
    named first; re-predict old mutants when a fixture gains checks (see 48).
    *PRS (2026-12-04):* A check against fixed expected text also fails on an earlier check's fault,
    so the prediction misses by one line; compare the state before and after the step, so one fault
    gives one FAIL line.
    *PRS (2026-12-04):* The prediction counts every failure the run reports, a teardown or "no check
    ran" failure after an early stop included (after one such miss, recheck the predictions not yet
    run); each mutant's reason is written from its own diff, never "same as mutant X", and scored
    along with the test names; and it starts from the state the test's own setup leaves after
    running the mutated code, which may already have made the mutant's change.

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
    *PRS (2026-12-04):* A verifier who reads warnings builds the test project in a fresh worktree
    and compares the count with the base; a gate log's "0 Warning(s)" let a new analyzer warning
    reach main.
    *Seen: 2 (last 2026-11-28)*

177. **Acceptance lines that hold on the pre-fix code need their own mutant.** One per kept
    behaviour and per migration path, not only per new behaviour.
    *PRS (2026-12-04):* A table test that pins already-correct code cannot be red first: say so at
    RED and make the falsify record its red proof, one mutant per term the table covers, with the
    failing row named by the test.

178. **A fallback is proven by a plant the primary path cannot handle.** A plant the primary
    handles leaves the fallback unrun.
    *PRS (2026-12-04):* The converse: a test of the primary path plants input longer than any
    fallback or truncation window ("else the last 200 characters"), or a broken extractor passes
    through the fallback.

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
    *PRS (2026-12-04):* A change that starts refusing a value the program used to accept greps the
    whole repo for it at its first step, other rows' tests included, and again after every rebase
    onto a main that gained merges; a sibling's freshly merged test still used the old value and
    broke the final gate.
    *Seen: 2 (last 2026-11-16)*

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
    *Seen: 4 (last 2026-11-16)*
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
    *PRS (2026-12-04):* A before/after comparison counts as checked only when both sides are judged
    in the same run, from trees that still exist at the claimed commits; an output kept from a
    deleted tree cannot be traced to its commit.
    *PRS (2026-12-04):* A before/after picture for the human renders "before" from the base commit
    itself, never from the new build with the old values swapped back in at runtime: everything else
    the row changed (a renamed switch, a newly shown control) leaks into the "before" half, and the
    human compares against a state that never existed.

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
    *PRS (2026-12-04):* The same for a condition that gates a fix: read it from the check's own
    output on the build before, never a hand-made proxy, which switched the fix on at a clean corner
    too.

## Fakes, real machines and native code

203. **Fakes match the real thing's failures and effects.** Throw as the real call throws, perform
    the destructive effect an ordering rule depends on, fill plausible output before failing,
    record every call rather than the last; and a call spy sees only calls through its seam, so
    other sites assert real state (see 148).
    PRS (2026-11-14): Before changing what code reads from an object, update every stub of that
    object in the tests in the same change.
    *PRS (2026-12-04):* To review a command's failure messages, put a proxy between the real command
    and a throwaway server and damage one reply at a time (cut, garbled, 5xx, none), both when the
    request landed and when it did not, then compare every claim in the message with what the server
    holds; a stub that only raises never shows a message that claims the wrong state.
    *PRS (2026-12-04):* After making a guard or check stricter, run the whole suite; an older test
    that breaks gets its stand-in reshaped to the real thing's shape, never a looser guard (a shell
    wrapper faking a server is exactly the lookalike the new rule must ignore).
    *PRS (2026-12-04):* When a change adds a retry or other error handling to the transport layer,
    check how the harness plants its faults: one that throws inside the transport now has every
    planted fault retried, so the fault-injection tests stay green without testing what they say.

204. **A kill that depends on the machine proves nothing elsewhere.** A constructor reading real
    sources before the test switches them off, or a guard whose verdict depends on what is
    installed: set a value, then remove the source, and count the real calls with a positive
    control (see 139).

205. **A safety property the test seam stubs away has no guard.** File share modes, map rights:
    mutate each, and pin the survivor.

206. **A mutant that removes a safety guard is stacked with a stub of the side effect and a safety
    net that stays.** It fails toward a temp place, never the real target, runs only the tests that
    cannot write, and a probe that plants binaries starts the child with loader errors silenced.
    *PRS (2026-12-04):* A stub test for a send guard fakes the network module as well as the heavy
    libraries, and the READ proves zero sockets under the guard-removed mutant with a socket audit
    hook plus a control run; otherwise the mutant really connects and reds only because nothing
    listened.
    *PRS (2026-12-04):* Every in-process test that loads per-machine settings stands in all
    home-derived paths, not only the ones its assertion reaches: a mutant that switches a refusal
    off lets the code run on past it onto whatever real path the test left unpatched.
    *Seen: 2 (last 2026-11-19)*

207. **A guard that makes real defaults throw in tests un-pins what those defaults chose.** Re-pin
    each choice through a seam that takes the refused value, and verify a named stopper with a
    test-owned input, not an environment fact.

208. **SEVERE: a test or probe that can reach a real path injects and pins every one in the module
    initializer.** Every probe class sets them itself whatever the run-wide pins, the real file is
    backed up before the first run, and the real folders are measured before and after (see 14).
    PRS (2026-11-14): Every stubbed run gets the test's own config path explicitly, or it reads the
    machine's real settings.
    *PRS (2026-12-04):* Live machine state (screen lock, display power, foreground window) gets a
    run-wide fake from the module initializer too, and only the real reader's own tests build the
    real one; otherwise a long gate on a machine that locks or sleeps its monitor fails unrelated
    tests at random.
    *PRS (2026-12-04):* A verifier that must read real state asks the seat first, builds from
    scratch copies, and records hash, time and size of every real file the run could touch, before
    and after. A refusal test aimed at a real folder (one a stand-in root cannot hold) calls the
    read-only check, never the writing path: with the check mutated off, only an unrelated safeguard
    stopped the write.

209. **A guard on a place by the spelling of its path is bypassed by another spelling.** Doubled
    separators, device prefixes, short names, streams, aliases; refuse shapes outside an
    allow-list, compare identity (the final path by handle), refuse a root that contains the real
    folder, and cover every file the writer really opens, temp siblings included (see 65).
    *PRS (2026-12-04):* The same for a command guard that must fail closed: a list of dangerous
    names (walk calls, translator programs, expansion spellings) is a speed bump, since every
    language reaches the act through a spelling the list lacks. Build each relaxation as an
    allow-list of forms proven harmless, pin every bypass a reader found as a refuse test that is
    red on the name-list version, and replay real past calls to show the list adds no refusal.
    *PRS (2026-12-04):* A precheck before a write compares the path as written (drop `.` parts and
    repeated slashes, refuse any `..`) as well as resolved: a realpath or normpath compare collapses
    `a/x/../b` with `x` missing, a spelling `mkdir` cannot make, and the step stopped half-done.
    *PRS (2026-12-04):* A text check of protected places matches by path parts after one normalizing
    pass (home variables and `~` expanded, backslashes read as `/`, `//`, `/./` and `x/../`
    collapsed) and lists every protected place explicitly: a substring match covered one place only
    because a parent folder's name was its prefix, and the switch to part matching dropped it
    silently. Test a wildcard before the protected name (`cat base/*/home/x`) and a literal path
    inside inline code (`python3 -c`, `node -e`, `bash -c`), and compare the shell rule with the
    file-search tool's rule for the same pattern.
    *Seen: 2 (last 2026-11-16)*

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
    *PRS (2026-12-04):* Diff a branch three-dot (`origin/main...<branch>`) or against the pinned sha
    it was merged with; a two-dot diff after any session's fetch lists main's newer commits as the
    branch's changes.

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
    *PRS (2026-12-04):* The same for a Windows process query by command line (`CommandLine -like`):
    a "running" server whose pid changes on every call is the query itself; confirm a server by its
    health endpoint.
    *Seen: 2 (last 2026-11-15)*

243. **Never remove the folder your shell stands in.** Every later spawn fails until the next `cd`.

244. **A background job started inside one tool call dies when the call returns, and `&` under the
    tool's own background mode orphans it.** Use the background mode alone, or `setsid`/`nohup`
    for a long gate.
    *PRS (2026-12-04):* A run refused by a throttle that holds one slot per worktree prints its
    refusal only to the detached stderr of a `( cmd & )` launch, so it vanishes (empty log, no
    process); chain heavy steps in one script under one throttle, or use the background mode so the
    refusal is seen.
    *PRS (2026-12-04):* A gate started with a trailing `&` inside a foreground call is no tracked
    task: no completion notice arrives, and the session can wait on it forever.

245. **Never SIGSTOP a run under `timeout`.** The wall clock keeps counting and the run is a
    non-result; pause by starting nothing new.

246. **Write scripts and evidence with a quoted heredoc or the file tool, and syntax-check them
    before use.** An unquoted heredoc runs backtick spans and eats backslashes; a tool parameter
    decodes JSON escapes, so a literal backslash sequence is built in a script, never typed.
    *Seen: 3 (last 2026-11-13)*

247. **A scripted edit asserts every anchor matched exactly once and that each line changed, then
    writes once.** A missed anchor leaves a commit claiming an edit that never happened (see 23).
    *PRS (2026-12-04):* Count each falsify anchor in its file (`grep -cF` = 1) before writing the
    predictions: a block copied from another (a theme built on a base theme) repeats its lines, and
    a swapped anchor costs a re-recorded prediction.

248. **A liveness check by pid also checks the process name.** Pids are reused within minutes.
    PRS (2026-11-14): A pid file is trusted only after the command line proves it is this program
    serving this instance; a pid that fails is reported and removed, never signalled.

249. **Scratch on a shared tmpfs fills from every session at once and stops all of them.** Evidence
    goes on the real disk, and a dead-session sweep checks open handles, not file ages.

250. **Every landing path removes the row's worktree and trims its scratch to text.** Nothing else
    does, and copies pile up by the dozen; a "done" test by ancestry also passes a brand-new
    branch, so a cleanup asks "own commits? fresh? untracked?" and applies only the approved list
    from the same scan; a copy made inside a row's folder refreshes its age (see 4).
    *PRS (2026-12-04):* A trim to text keeps code files too (scripts, probes): one that kept only
    notes deleted a script that then had to be rebuilt from the session's transcript (see 553).

251. **Sessions are identified by name and repo.** A host running two projects shares names, so a
    launcher matching by name alone skips a lane or counts the other team.
    *PRS (2026-12-04):* A seat taking over on a host shared with another project builds its first
    roster from the board's team line and team block and asks only those lanes; an idle session in
    the agent list is not its own until its folder or name says so.
    *Seen: 2 (last 2026-11-15)*

252. **Evidence paths include the project.** Two seats sharing a row prefix write into one folder,
    and a verifier reads the other project's files.

253. **Rules by path load only for files under the session's own folder.** A builder launched in
    the main checkout editing a sibling worktree never sees them; start builders in their worktree.

## Seat, briefs and the human

254. **Every time stamp comes from the clock inside the command that writes it.** Board, brief,
    evidence and message times typed from an estimate were wrong by up to forty-five minutes and
    read as fact; a relayed time gets the same check.
    *Seen: 5 (last 2026-11-16)*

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
    *PRS (2026-12-04):* The same for the seat's own board and brief lines: they are tracked files,
    so run the repo's tracked-file scans (personal paths, keys) on them before the commit; a board
    row with an absolute home path turned the main gate red for hours.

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
    *PRS (2026-12-04):* A drift from a picture or state the human already approved that the builder
    can restore is fixed before the card, never offered on it as an option.

268. **A human ruling given in chat is written to the decisions list the same turn.** Otherwise it
    is re-asked the next day.

269. **A question to the human stands alone.** What it is in plain words, what it settles, the
    options with their effect, a recommendation, and what happens if they say nothing; prefer
    deciding with the default stated.
    *PRS (2026-12-04):* Every question the human must answer gets a number in the same list as the
    others; answers come by number against the last numbered list, so an unnumbered question beside
    it stays unanswered and makes the numbers ambiguous.

270. **Check a third-party file's licence before recommending to ship it.** Say the result in the
    same message.

271. **A hand-over file goes where the human actually looks.** Resolve their folder; three sessions
    copied to one he never opens.

272. **An instruction to the user is traced down the path they will take.** Including the state the
    UI shows there: a box the text named was unticked on that path.
    *PRS (2026-12-04):* A how-to for the human (what to open, where, what to look for) is checked
    line by line against the code before it goes out: every path, menu or button name and quoted log
    text gets a file:line checked this session, or is marked unchecked for the seat to confirm, or
    is rewritten. It is the human's only check of a fix no test reaches; a named log folder, a
    button and a "starts with" text all proved wrong.
    *PRS (2026-12-04):* A hand-over test sheet states each change against the build the reader has
    installed, never one only the team ran, and names colours and numbers exactly, never "the same
    as X".

273. **A doc that states facts is source-checked claim by claim by a session that did not write
    it.** Help text and hints too: a hint naming a rule's effect is a claim, a page's statement
    about the code is grepped before it is filed, and you open the page yourself before telling
    the owner what it says.
    PRS (2026-11-14): A negative claim ("nothing else was touched") cites the command output that
    proves it, from a tool able to show it, or is dropped.
    *PRS (2026-12-04):* Text copied from an earlier doc or card has every claim about what the human
    saw, said or chose re-checked against the record before it ships; copied wording carries the old
    writer's guesses.

274. **A session recycled mid-row gets the handover, not the original brief alone.** What passed
    and where the state is; otherwise it restarts step 1.
    *PRS (2026-12-04):* A resume pointer names a location (the last hand-over section of the status
    file on the branch tip), never a step; a step written into the brief goes stale at the next
    hand-over.
    *PRS (2026-12-04):* A resumed builder re-checks the cause the hand-over names with one direct
    probe before trying the fix it proposes; a wrong named cause aims every listed fix at the wrong
    thing.
    *PRS (2026-12-04):* Before the recycle, the resume point is appended to the brief and pushed
    (what is done and never redone, where to resume, who owns each lane), since a fresh session
    reads the brief, not the status file; a re-assign of a row already built says "built at <sha>,
    in review, do not rebuild", or the session starts a new branch at step 1.
    *Seen: 2 (last 2026-12-02)*

275. **A validator is relaunched with a READ marker, never the builder brief.** The brief reads as a
    build order (see 34).
    PRS (2026-11-14): A brief whose resume point names the builder's status file leaks its narrative
    to a verifier started on that row; launch verifiers with plain orient and send the contract by
    message.
    *Seen: 3 (last 2026-11-24)*

276. **A lane you wait on is watched.** Subscribe to its idle notice and check its verdict file; a
    sibling can die mid-row with no message, and a turn that ends on "next I will" with no tool
    call sits idle until someone asks (see 36).

277. **Before a large review, a lane checks its fill against the handover mark and says so.**
    PRS (2026-11-14): The seat asks for a measured fill before assigning a new row, never planning
    from an earlier figure.
    *PRS (2026-12-04):* Before a fix round goes to a session past half its handover mark, allow for
    the reading (the code, its tests, the earlier rounds' notes), which can cost more than the fix:
    one builder went from 240K to 310K before its first edit. If that could pass the report mark,
    split the round up front or hand it to a fresh session with a short written map (change
    locations, test files, run commands, traps).

278. **The verifier recomputes agreed numbers with its own script.** A builder's check exiting 0
    proves only its own definition; a census that reuses the guard's rules inherits its blind
    spots; a verifier's own findings are traced to the value they change and their citations
    re-grepped before sending (see 7).

279. **A READ of a review row rebuilds one area's population from scratch.** And re-tests every
    item marked real for staleness and mis-matching; checking the claims found less than
    rebuilding (see 42).

280. **A "no behaviour change except X" claim is rebuilt from every product hunk by the verifier.**
    And an approved scope widening is read for side effects on every consumer of what it changes.
    *PRS (2026-12-04):* A feature that replaces an old flow's ending lists every side effect the old
    ending performed (payments, penalties, memory, refreshes) and gets a ruling on each; a probe of
    the same ending on base and tip shows what was silently dropped.

281. **A verification report states per step what actually ran.** Re-checked, rebuilt, parse only,
    not run; every count derives from that table, limits raised by hand are counted, and a bound
    equal to a sample's own max is not a check (see 49).

282. **A merge trial uses main as it is at trial time.** Check whether it moved since the seat's
    message; a train audit compares each READ's trial base with the landed merge's first parent.
    PRS (2026-11-14): A gate on a trial merge is void once main moves: stop it, re-merge, recount by
    hand, gate again, and report the stopped run as void.
    *PRS (2026-12-04):* To gate the branch as it will land before the merge exists, make a throwaway
    merge commit on no branch (`git commit-tree $(git merge-tree --write-tree main <tip>) -p main -p
    <tip>`) and gate it in a detached worktree; a later real merge with the same tree carries the
    verdict.

283. **A screenshot is evidence only after its fixture is checked against what the code reads.** One
    control per view; a hand-built fixture was the "bug".
    *PRS (2026-12-04):* A headless screenshot helper that copies only the page file misses its
    sibling assets and cuts off at the window height; inline the assets and size the window from the
    page's scroll height first.

284. **Before moving or archiving files, grep every open row's scripts and briefs for their
    names.** Another row reads them.
    *PRS (2026-12-04):* Before removing files a row calls dead, hash what the live service serves
    against them and read what the rollback steps still run; a note saying only the tests read them
    can be stale.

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
    *PRS (2026-12-04):* After a team relaunch, also audit every worktree for an unrestored falsify
    mutant and every READ folder for a verdict file written but never reported.
    *Seen: 2 (last 2026-11-12)*

289. **Whatever reaches a session only by message is written to a durable file the moment it
    arrives.** Findings, log-entry text, READ files in a session's own scratch and new facts die
    with a recycle. A verdict file holds the findings themselves, not a pointer, and facts a
    verifier must derive go to the board before the builder uses them (see 15).
    *Seen: 5 (last 2026-11-30)*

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
    *PRS (2026-12-04):* A human's "pause" stops work and nothing more: a machine-wide throttle
    (quiet mode, gate holds) added on the seat's own reading of why parks every gate, and the next
    seat keeps it at resume.

299. **Before calling a row blocked because the planned access is down, try the access the human
    already approved by another route.** A diagnosis can wait on a closed port while the app's own
    read-only API, with the same credential, is open.

300. **A verifier writes its own enumeration to a time-stamped file before it opens the builder's
    document, and says which of the builder's numbers it had already seen.** A count seen first
    anchors the rebuild, and commit subjects or memory index lines often carry the builder's totals
    (see 7 and 279).
    *PRS (2026-12-04):* A spec the builder and the reader share never receives the coordinator's
    later rulings, which name the builder's results: those go in their own file, the reader gets the
    spec plus new requirements without results, and while a review is open commit subjects carry no
    results either, since a new session is shown the latest ones.
    *PRS (2026-12-04):* For a find-every-occurrence change, build the list from the base, then
    compare it with the builder's as sorted sets of file:line (`comm`), never by count: close counts
    hid a missing line on one side and extras on the other.

301. **When two READ rounds on the same guard still find holes, add an attack-only reader given the
    contract alone.** Incremental re-reads test the last fix; a fresh attacker with no earlier
    verdicts tests the structure (see 33).
    *PRS (2026-12-04):* When successive READs each find a new member of the same defect class, stop
    ordering fix rounds per member: ship the candidate if the reader finds no regression against
    base, and brief one root rework (judge the ground truth instead of imitating it, or remove the
    route that keeps failing).
    *PRS (2026-12-04):* Cap a row that hunts the code shapes a source-text scanner misses at a
    stated number of fix rounds up front, and name the rest under "Not covered" by ruling; a reader
    can find new shapes forever.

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
    *PRS (2026-12-04):* A pin on a duration the user feels times it through the screen with the
    speed setting at its default, never on the inner model's clock: a model run of 16 s took twice
    that at the default half speed while the pin stayed green.

309. **A planted fault fires the same on every case.** Set it from a fixed base on each row (rest
    value plus offset), re-arm it on the test's own per-case event, never on idle input, and print
    how often it fired; otherwise it compounds row by row or fires only on the first case (see 69).

310. **Locate a plant in the mutated object itself, on an input where the check is green.** A
    mutation can reorder derived indices, so the clean object's index points elsewhere; on input
    already red, the planted item merges into an existing one and a count stays flat although the
    check saw it.
    *PRS (2026-12-04):* Keep a plant off the rows and pixels the instrument takes its own reference
    from (a centre column, a front/back choice) and away from features it can merge with, and check
    before scoring that it moved only the fields it targets; a plant that moves the reference moves
    every number.

311. **A claim of what a check misses comes from a sweep of plant sizes at the worst spot.** Record
    the smallest fault caught at each place; find the worst spot by ranking every eligible spot with
    a cheap model of the check (sparse sampling, a higher local limit), measure the top few, and
    re-plant just under and over each reported edge.
    *PRS (2026-12-04):* A threshold taken from the reference's own high percentile over the whole
    region is blind to defects smaller than its sharpest feature; take it from the band the rule
    targets, leave the reference's own features out, and keep a planted red per defect size.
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
    *PRS (2026-12-04):* The same inside one test: a RED proves only each test's first failing check,
    so after the first green run list every check after a first failure and give each its own
    mutant, and write each case of a loop as its own subtest before recording RED.
    *PRS (2026-12-04):* Each subtest case keeps all its assertions inside its own `with
    self.subTest()` block; an assertion after the block raises as a plain error once a case fails,
    the later cases never run, and the mutant is scored on one case.
    *PRS (2026-12-04):* The same for a gate of parts joined `a && b && c`: a known, excused red in
    part a hides b and c entirely; run the parts unchained, echo each exit and judge each against
    its own exception list.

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
    *PRS (2026-12-04):* The same for a script other sessions start from its live path, or one a
    batch is still launching (each run loads the current file): change it in a copy and move it in
    once its tests pass.
    *Seen: 3 (last 2026-11-30)*

319. **A test that keeps its own copy of a production rule changes in the same row as the rule.**
    Seed one case that only the new branch counts, so a stale copy goes red at once, not the first
    time real data holds that case.

320. **A decoy for "some other owner" lacks the property under test.** A stand-in that recovers by
    itself (a restart policy, a signal handler) makes the check pass for the wrong reason.

321. **A check comparing a candidate with a reference pins the reference by hash and refuses a
    reference that is the candidate.** Otherwise pointing one at the other compares a file with
    itself and passes (see 156).
    *PRS (2026-12-04):* A scorer that picks its reference by a name pattern or an unquoted path
    scores against the wrong one and still prints PASS or FAIL: print the reference on every score
    line and refuse a name that matches no pattern.

322. **A frozen fixture of a file other rows will change records its source hash and fails, naming
    what to redo, when the live file differs.** Otherwise the row that fixes the file leaves the
    gate green and the pins stale, and nobody is told.
    *PRS (2026-12-04):* The same for a stored copy of outside data: refuse, with the refresh
    command, when the copy is older than what it checks; never skip quietly or report the copy's
    gaps as faults.
    *PRS (2026-12-04):* A pinned copy of another lane's tool checks drift against the producer's
    code on its branch, every pinned file included (helpers hold thresholds too; a missing file is
    loud), never against the method or version fields of the data it produced, which the producer
    can leave unchanged.
    *PRS (2026-12-04):* A gate that runs a drift checker only against frozen copies of today's
    records proves the checker works, not that the data agrees; run it on a live export in a named
    procedure step, or say so in the row.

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
    *PRS (2026-12-04):* A probe script compares every result with its saved prediction and exits
    non-zero on any miss, odd cases included, and prints "all cases ran and the control passed" as a
    separate line; an exit 0 that means only "ran" reads as "matched".
    *PRS (2026-12-04):* A check whose predicate can throw (converting an unset value inside a filter
    or `any()` callback) handles "unset" explicitly: the throw read as "no match", and the check
    passed with dozens of error lines and no FAIL line.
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
    *Seen: 3 (last 2026-12-02)*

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
    *PRS (2026-12-04):* Time an A/B cost claim interleaved (A, B, A, B over several reps, medians),
    never one block per variant: blocks under other sessions' load showed a fake 40 % gap in both
    directions.
    *PRS (2026-12-04):* The same for a flaky check's fail rate on two trees: interleave the runs (A,
    B, B, A) under the same load; run in blocks, the head failed 3 in 40 against 0 in 40, and
    interleaved both passed 40 in 40.

337. **Identity claims start with two runs of the unchanged code.** Builds carry random ids, set
    order and time stamps, and some output lines change every run; mask what moves, prove identity
    by content, and record the unchanged rerun as the noise baseline (see 80).
    *PRS (2026-12-04):* A base-vs-tip render diff renders the base at the branch's merge-base (or
    after a rebase), never main's moving tip, and reruns the base against itself; a random or
    animated layer is compared by its element fingerprint, not its picture. Otherwise a sibling's
    just-merged change reads as yours.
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
    *PRS (2026-12-04):* A bound set on one kind of scene or material fails the others: prove it on a
    known-good and a known-bad of each kind, make it relative (a ratio against the same input scored
    on wrong references, when the score swings with the input's signal), or name the kinds it cannot
    judge.
    *PRS (2026-12-04):* A noise bound measured on one source (a hand-drawn reference's
    re-measurement spread) applies only to that source; an exactly measured input needs its own
    bound, or the report names, with counts, what the borrowed bound hides.
    *PRS (2026-12-04):* Measure the noise on a real produced output, not only on the synthetic
    control, and measure an outline distance as the nearest distance: one taken along a single axis
    explodes where the shape runs parallel to that axis.
    *Seen: 3 (last 2026-11-12)*

343. **A probe hunting a rare state samples every step and logs the full state the first time it
    sees it.** A state that lasts between two events is skipped by sparse sampling, and an unseeded
    source can stop it coming back.

344. **A bound checked at samples holds only at the samples.** A blend sampled per half step, keys
    exact at their anchors and a distance rule checked only at vertices all miss what runs between;
    re-sweep finer, measure in-between states, and measure segment to segment.
    *PRS (2026-12-04):* A noise bound taken as max minus min over a finite set of sub-pixel shifts
    is a sample too, and a re-read with other shifts finds more; carry a per-quantity worst over all
    positions, or a fixed margin.
    *PRS (2026-12-04):* An angle at a named corner is measured on a sample grid that passes through
    the corner: an off-corner grid rounds it off (53 degrees read where the corner held 82, and grid
    shifts of 1-2.5 mm gave anything from 54 to 88). Report the spread over grid shifts with the
    number, and never let a split at the corner hide the jags beside it.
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
    *PRS (2026-12-04):* Re-run a check's known-bad whenever its input changes structure, even with
    the check unchanged: a known-bad proven on one layout passed on a denser one whose new parts
    fell inside the hit radius.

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
    *PRS (2026-12-04):* Match each flagged item to its baseline item by identity (by geometry within
    a measured tolerance): a split item counts twice and a swap leaves the count equal; fail any
    item the baseline lacks and prove it with a net-zero plant (one added, one removed).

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
    *PRS (2026-12-04):* Cross-check a line width read inward from one edge against the same
    picture's other edge: shaded fill just inside a line can sit under the dark threshold and
    inflate the width fourfold, shortening every depth that subtracts it.

362. **A kink test on a sampled curve normalises by the series' median step and flags isolated
    peaks.** Step ratios fire wherever the slope nears zero; measure the worst smooth case and a
    known corner before picking the threshold.
    *PRS (2026-12-04):* Values rounded to a step q give a bend (second-difference) noise floor of
    about 2q per sample; write fitted values finer than the source, or the check measures the
    rounding.
    *PRS (2026-12-04):* A smoothness limit on a fitted growth curve is local (each step against its
    neighbours, each second difference against the mean step), never a global max-step to
    median-step ratio, which measures acceleration and forces a slow-then-fast rise into a
    near-straight line; dry-run a limit on the previous data before the real fit.
    *PRS (2026-12-04):* Falsify such a gate with both a planted jump and a planted flat stretch
    right after a big step: a per-step cap (no step more than twice its larger neighbour) rejects
    jumps but passes flats, so only a second-difference cap stops a staircase.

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
    *PRS (2026-12-04):* A check that compares a second read with the first checks each reply's shape
    first, and its tests plant wrong shapes that raise nothing (an empty object or empty text where
    a list belongs) in the second read alone and in both; looping over them does nothing, matches an
    empty first read and gets past a catch-all.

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
    *PRS (2026-12-04):* A file-removal call inside a heredoc can trip the harness's removal check,
    which refuses the whole command, setup included; write such a probe with the file tool, and make
    fresh file names instead of deleting old ones.
    *Seen: 3 (last 2026-12-03)*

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
    *PRS (2026-12-04):* Match whole identity strings (full model names), not only tokens split from
    them, and falsify the scan with a planted real identity before its zero counts: token splitting
    dropped every piece of a hardware model name as too short or all digits.
    *PRS (2026-12-04):* A privacy scan of a public copy also searches test sample data for the build
    machine's identity (part model strings, hardware ids, monitor geometry, saved window positions,
    tool tuning values), seeded from a list of that machine's parts with a per-part count that must
    be 0; a scan clean on names, paths and keys shipped one machine's full hardware set in test
    fixtures.
    *PRS (2026-12-04):* A list of leaked copies to delete is rebuilt from the data's shape, not one
    file type: the same data also sat as exports (folders of hundreds of JSON files), and a list of
    the database copies left dozens of them.

376. **A test stub for a machine probe uses made-up values.** Values just measured on this machine
    ship with a tracked file, and once pushed only a history rewrite removes them.

377. **A route around a key guard through a tool's own config is a bypass to put to the human.**
    Allow shapes may not cover a key given as an argument; present the config route as a conscious
    exception that needs a yes, never as a config line.
    *PRS (2026-12-04):* A refusal one session hit is never handed to another session to run, nor is
    a peer asked to name a way around it: that is the same refused work, and only the human decides.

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
    *PRS (2026-12-04):* A search cut off by the shell tool's time limit can return empty output,
    which reads as "no hits": trust "nothing found" only from a bounded scan that lists its files,
    prints how many it read, and finds one known hit in the same run.

391. **A claim about a live system is checked against that system's own version and format.** An
    export can be reformatted or miss a sidecar file, and a UI's default views change between
    releases; read the live writer's source at the running version.

392. **A runbook command and its control are tested exactly as the reader will run them.** A wrapper
    (ssh, a variable holding a header) re-parses quotes, and a control escaped by hand keeps what
    the bug strips, so both can pass while the real line fails.
    *PRS (2026-12-04):* A harness that evals a line copied from a doc keeps its own variables under
    names the line never assigns; a line that set `L=` overwrote the harness's copy of the line, and
    every result was the harness's.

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
    *PRS (2026-12-04):* Quote a file:line from `grep -n` output, never by counting rows in a printed
    range; an off-by-one sends the next editor to the neighbouring row.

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
    *PRS (2026-12-04):* The same for code: a reader or check script written in scratch is lost with
    it, and later reports quote numbers nobody can re-run; commit each one to the row's branch the
    day it is written.
    *Seen: 2 (last 2026-11-24)*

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
    *PRS (2026-12-04):* The same for any project's command-line tool: read its options from the
    source, or point it at a throwaway home; a refused call still wrote a record into the live data
    folder.
    *Seen: 2 (last 2026-11-18)*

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

415. **An independent check too big for one session is split before any code is shared.** Each
    checker measures its fill once its required inputs are read, then promises a list; parts are
    named by topic, never by another checker's item numbers, each with its own plan, predictions and
    verdict, and the check passes only when all pass with nothing left undone. A split after the
    code arrives cannot stay blind (see 37).

416. **A relay test proves the client read the reply by the client's next request, exit or own
    line.** Matching bytes and a closed socket do not; close the relay's listener before stopping
    the server and probe that it refuses, or "refused" becomes "dropped", and record whether a
    request held when its client died was released, since the relay may still apply it.

417. **When the owner asks again in plain words for a change gated on "no answer = wait", take those
    words as the go.** A fix waiting for a formal answer stalls for hours while the owner is away;
    any check list grown beyond what was asked is told to the owner with its cost.

418. **A merge script with no checks configured is not a gate, and neither is a READ PASS.** It
    pushes after the format check alone; configure the project's gate as one of its checks, or run
    the full gate on the branch merged with current main before every merge, tools-only and
    test-only branches included. Two rows gated apart can break main together, and a test fixture
    can trip a repo-wide scan.

419. **A guard a wrapper provides also lives in the program, at the act it guards.** A bare call
    skips a wrapper-only guard, and one placed at import time also stops read-only helpers that
    merely import the library; put it at the send, and read each falsify mutant's applied diff,
    since two meant to differ can be one edit (see 21).

420. **A browser page is the fast viewer for a "change a setting, see the mesh" loop.** Vertex
    positions sent to a WebGL page draw a large body in a tenth of a second even in software, where
    per-triangle rasters in a script take ten seconds or more per view; never flip normals by
    `gl_FrontFacing`, which turns a mesh's few flipped triangles into specks.

421. **A test that an exported variable never leaks also calls the function in the caller's own
    shell.** A call inside `$(...)` runs in a subshell that drops every export, so a mutant that
    exports the variable survives every check.

422. **A local web tool that changes state on POST refuses a POST whose Origin is present and not
    its own.** A Host allow-list stops DNS rebinding but not a page on another site, whose browser
    reaches localhost with the right Host header; test it by sending a foreign Origin with a local
    Host.

423. **Match a known name inside free text by equality at a structural anchor, never by substring or
    prefix.** A prefix test passes a longer name that starts the same way; one passed review twice,
    once on real data.

424. **A GPU memory figure from a tool's README is a guess, not a measure.** The node wrapping a
    model can load it without offload and peak well over the cap, and a card guard's interrupt may
    not stop it mid-run; predict from a measured run of the same node, hold the GPU lock until the
    card is back at baseline, and check that the library build supports the card's chip family at
    all.

425. **A written claim that a check guards a property is falsified exactly as written.** A surviving
    mutant disproves the claim, not the branch: report it as a gap in the check tool and file it as
    its own row, or a premise nobody tested becomes a guarantee everyone repeats.

426. **Before rewriting a data file by load-and-dump, assert that dumping the unchanged load gives
    the file back byte for byte.** Sibling files can use different layouts (indent, final newline),
    and a recipe recorded for one reflows another, burying a small change in a whole-file diff.

427. **Swapping a package's build variant under the same version string needs a forced reinstall
    without dependencies, proven by a dry run that lists exactly the intended packages.** The
    installer calls a same-version package "already satisfied" and silently keeps the old build.

428. **A board-data copy handed to a builder goes in the builder's own session scratch, never the
    shared kit scratch.** The key guard treats board data there as no one's and refuses the
    builder's next command on it mid-row; card sources and reports may stay in the shared scratch.
    *PRS (2026-12-04):* The same for live data a verifier copies to probe: it goes in its own
    session scratch and is deleted at the end. The shared evidence folder is read by every project's
    sessions and outlives the row, so a private project's data copied there stays readable from any
    project.

429. **A check whose breaks are only printed cannot stop a merge: pin today's breaks and fail
    anything new or grown.** When fixing the standing breaks is the owner's call, pin each with its
    number and a margin, fail any new one or any pinned one past its margin, and drop a pin when its
    break is fixed; a printed-only check let a planted tenfold fault pass the gate.

## Bars, plants and baselines (harvest 2026-12-04)

430. **A check is run on the approved base before it judges anything.** It must go red on the
    rejected examples (or on a planted flaw when they share the judged part with the base) and green
    on the base; a bar the base fails measures the shape or a bug in the measure (plot what it read)
    and goes to the decider as a ruling, never a tune. A flaw called fixed is counted on the base
    the same way: the same count there means the model, not the renderer (see 91 and 121).
    *PRS (2026-12-04):* A new cell-by-cell checker first reproduces a verdict already on record (the
    same failures on the same inputs), with its tolerance set to the sum of the roundings on both
    sides; otherwise two roundings meeting read as failures.
    *PRS (2026-12-04):* A fault-injection sweep first proves its injected harness inert at zero
    injection (cues at 0 pass, the injected code parses), or one broken harness line turns every
    case red. A bar copied from a reference result takes the recorded value exactly or rounds away
    from failing; a rounded-down bound failed the very result it came from.

431. **A pass bar sits between measured groups, proven by plants just either side of it.** Score the
    planted known-bads and the earlier rejects before round 1, since a bar picked by intuition can
    pass both; place near-bar plants just outside and a known-good just inside, sample well below
    the smallest size it must resolve, and re-derive a bar whose source number proves to be an
    artifact instead of keeping or loosening it (see 342).
    *PRS (2026-12-04):* Check each falsify case against where the plants sit before running it: a
    mutant that moves an edge onto a plant's exact value, or past no plant, cannot fail, and a plant
    for a max-minus-min (spread) check must push the reading that is currently the extreme one past
    it, since a shift of any other reading stays inside the range and the check stays green.

432. **A presence check is proven on a plant with the feature removed, not just undrawn.** A line or
    edge test passes the untouched reference or a removed part when shading or a neighbouring border
    supplies the same dark pixels; pair it with a "not a copy" test and a "differs from its
    surrounding ring" test, and prove each on a removed and a recoloured plant per part.
    *PRS (2026-12-04):* A check's "no input" guard is tested by deleting the region, not only by an
    empty input; a deleted region was relabelled to two stray faces and passed an "== 0" guard.

433. **A check on an edited picture counts only faults that are new against the source, inside the
    edited zone.** An outline-moved measure cannot see what was painted along the outline, and an
    absolute fault count fails on art that already had the fault; prove it with the source (0), the
    source plus pixel noise (0) and planted scraps (fail).

434. **A check that reads one side of a mirrored build is blind to the other side.** Builds are
    rarely exact mirrors; before accepting a green, ask for a table of what each check reads (sides,
    regions, cameras) and give every one-sided check the other side, with its own red proof first.

## Fitting loops and their targets (harvest 2026-12-04)

435. **A fit loop corrects only the rows that measure the fitted part, and lets the correction fall
    to zero outside them.** Rows past the part read a neighbour, and an error held flat past the
    last target keeps growing where nothing checks it, so the loop runs away or pushes into the
    neighbour.

436. **When a change to a step leaves the output or the error where it was, find the later step that
    owns the result first.** A smoothing wider than the matched feature spreads a nearby slope into
    it, a feature narrower than the filter cannot be reached at all, and a relaxation run to its
    fixed point forgets its start; capping or editing the input then chases a spill from elsewhere
    and costs the parts that were right.

437. **A refinement loop stops when its error stops falling and caps its output size.** One stuck at
    a crease kept adding points to several times its input, and the downstream self-crossing check
    then exhausted the machine's memory; measure that checker's peak memory on a normal input before
    feeding it anything bigger (see 103).
    *PRS (2026-12-04):* Before the first full run of a spatial candidate-pair search (a grid or box
    join between points, edges and triangles), measure peak memory on one slice and chunk under a
    cap: pairs grow with density times radius times chunk size, and one unmeasured run took 16 GB in
    under 30 s while the memory reaper killed other sessions' runs.
    *PRS (2026-12-04):* The stop is per element: freeze a spot that has stalled and keep refining
    the rest; a global "worst error stopped falling" stop let one stuck corner halt refinement with
    thousands of splits still owed.

438. **A search that keeps the least-changed candidate drifts toward the defect it should remove.**
    Make "defect gone" a hard pass test and minimise change only among the candidates that pass; a
    least-material curve hugged the dent it was meant to fill.

439. **A number read off a reference picture is a target only where the measured edge is visible.**
    Check what each sampled row hit (an arm, hair, a shadow) and report a bound or band where the
    edge is hidden; a hidden edge turns a value into a floor, and a round aimed at it overshoots
    what the reference allows.

440. **When a fitted shape misses its target, first check the miss lies inside the region the fit's
    cost compares.** Widen that region before adding a free parameter: a fit scored only from a
    fixed height up never saw a part hanging below it, and a new shape term for that miss fitted to
    zero while lowering the compared edge alone fixed it (see 166).

## Seat, channels and the decision record (harvest 2026-12-04)

441. **A seat's OK never covers a change to a project's agent settings file, a hook as much as a
    permission.** It changes every session that opens there, so it goes to the human with the exact
    diff, like a permission request; a builder the seat OKed to add a start hook was right to refuse
    and send the diff instead.

442. **A seat start lists every channel the human writes in and starts a listener on each.** Session
    messages and any board or inbox alike: a seat that listens only to sessions leaves the human's
    board messages unread for hours.
    *PRS (2026-12-04):* The listener runs in the background from the moment the seat is taken and is
    restarted after every message it returns; a seat that read the inbox only when it remembered
    left a board message unseen for a quarter of an hour.

443. **Before sending a list built from a helper's table, diff it against what you already told the
    recipient about the same items.** A helper's sort verdicts ("remove", "all answered") merged
    into the list silently reversed what the seat had told that peer an hour earlier, and owed work
    was dropped (see 13).

444. **A note that says a recorded decision still stands is checked against every later decision on
    its topic, not only those that name its id.** A later decision that changes a whole area (a new
    art route, camera or method) changes every older decision inside it, often without naming them,
    so an id search calls a dead rule standing; several summary notes stated clauses that later
    decisions had undone (see 128).

## Plants and picture measures (harvest 2026-12-04)

445. **Every part of a check gets at least one bad case that only that part refuses.** With parts
    joined by AND, or rules that overlap, a case that also breaks another part is refused there, so
    deleting the target part leaves the suite green; work out each mutant's exact failing tests from
    the code before the run, and prove the case on a copy with only that part removed (see 144).
    *PRS (2026-12-04):* To prove a guard by mutation, the mutant reaches the guard alone: one that
    redirects a path or value trips the program's own refusals first; plant a direct touch that
    swallows its own error, so only the guard can turn the run red.
    *Seen: 5 (last 2026-11-24)*

446. **A rule that leaves out measurements is falsified with a plant inside the left-out zone, not
    only with the case it was written for.** A plant there must still move the result where the
    object really is; a cut-everything-above rule also removed a real contour, and only a plant at
    that height showed the over-cut (see 166).
    *PRS (2026-12-04):* The left-out zone is read against the measured edge drawn onto the input, at
    the measurement's own resolution, never against the input alone: zones read by eye from the
    drawing were off by several centimetres, because which rows are spoiled depends on where the
    measuring rule puts the edge.

447. **To prove a measure of a rendered model ignores a part, plant the change on the model and
    render it, not only on the finished picture.** A dependency can live in how the picture is made:
    a render centred on the mean of all vertices slid with one part and moved unrelated numbers,
    while bumps painted on the pictures showed zero cross-talk.

448. **Before measuring sizes in a generated picture, read how it was generated.** The guide, pose
    or depth files and the script beside them set the scale: a figure drawn over a guide carries the
    guide's pixels per metre, and a separately pasted head or hair makes "full height equals the
    stated height" wrong; a hair-to-sole scale read every length about 5 % small.

449. **To decide whether two pictures share content, test the exact pixels each number is read
    from.** Whole-picture or whole-row overlap misleads both ways: flat fills coincide by chance
    across much of two unrelated pictures, while two truly composited pictures differ in a few
    shading pixels beside an identical outline; only per-number edge windows separated them.

## Replays, guards and kit scripts (harvest 2026-12-04)

450. **A replay or proof that maps real paths into a stand-in root counts only after it reproduces
    the recorded outcomes on the code version that produced them.** Map each prefix through a
    placeholder token first (the stand-in may sit under a mapped prefix), map only where a path
    starts, and recount every `..` climb to the stand-in's own depth; a double-mapped path read a
    recorded refusal as allowed, and one climb too many walks out toward real folders.
    *PRS (2026-12-04):* A guard change judged by replaying real tool calls pins the set (links to
    the exact transcript files plus their names) and runs the old and new guard on it in one
    sitting, deduped by real path; "the newest N" picked at two times compares different calls, and
    a linked second folder once doubled the count.

451. **A replay of a hook against recorded calls counts a call as refused only from the hook's own
    error result.** That is the error flag plus text that starts with the hook's message, never the
    refusal phrase in the output: commands that printed notes quoting earlier refusals looked
    refused and falsely failed the trust check.

452. **A cross-session message never carries a bare hash-like word from outside the project repo.**
    The message guard resolves every such word in the project repo and refuses the send; put it
    inside a path or write "md5 in <file>", or the report bounces before it reaches the seat.

453. **A kit script that fetches or compares with `origin` detects a project with no remote and
    falls back to local main, or the project's overlay names the manual recipe that replaces it.**
    Otherwise the seat's poll fails on its fetch and the merge script finds no remote branch, in a
    project nobody set up wrong.

## Network faults, timing and severity (harvest 2026-12-04)

454. **A version or precondition sent with an operation that does not support it can be ignored
    without an error, so the write only looks protected.** Before relying on it, prove that a stale
    write through that exact operation is refused, and add a mutant that drops the version or
    switches the operation (see 384).

455. **A timed step that ends when nothing new has arrived for N seconds also checks that everything
    it waited for arrived, against a byte total from a second, independent counter.** An event-level
    check cannot see one large message still in transit on an open stream; a step ended early and
    reported one second where the bytes needed about nine.

456. **Before shortening a wait, list every timer that depends on it.** A loop that wakes a little
    early, finds nothing due and starts a full wait again makes its other timer nearly twice as
    late; trimming one stream's wait would have pushed its 20-second heartbeat to about 40 (see
    313).
    *PRS (2026-12-04):* The same when a fixed wait before an "exactly N writes" check becomes a wait
    for the first expected write: the shorter window hides a late duplicate, so count at the call
    (what was sent) or keep the old window.

457. **When a reader finds failures by planting faults, ask for a reachability label on each finding
    before ordering a fix round, kept apart from severity.** Reached (the real system did it, with
    the steps), not reached (the code that rules it out at file:line, plus what was tried) or
    unknown; a planted fault never counts as reached, and which labels block is written down before
    the last round starts.

458. **A finding that looks harmless gets no final severity, and no exception to a "this blocks"
    rule, until its harmful combinations have run with a one-command control.** A late edit, an
    undo, a slow last reply: the harmless half of a race says nothing about the harmful one. Write
    the results that would refuse the exception before the run, limit it to its one finding, and use
    conditions that can be checked ("true as of the last read"); a low-rated overlap then printed a
    false success line.

## Fixtures, fakes and data files (harvest 2026-12-04)

459. **A fixture's times are seeded relative to now, and a view check asserts it holds a seeded
    item, not only that it is non-empty.** Fixed dates fall out of a "last N days" window the code
    loads, and the empty-state text then passed an "every place read" check (see 152).
    *Seen: 2 (last 2026-11-17)*

460. **To test code that loads, frees and reloads a native library at run time, fake only the loader
    (load, get export, free) and hand it real delegates of the production types.** Round-trip them
    through the platform's function-pointer marshalling and make a freed instance throw: the
    production marshalling and free paths then run without hardware, and a stale pointer cannot pass
    (see 203 and 211).

461. **Keys compared as pairs are normalised on both sides, with a planted crossing of each listed
    pair.** A set of pair keys checked against data keyed as sorted pairs silently never matches the
    unsorted members; an independent reader caught it after the same hole had sat in an earlier tool
    for a whole trial.

462. **A script that bulk-applies new entries to a shared data file writes only absent keys, and the
    row diffs the file by key against main before committing.** One "update all" run overwrote an
    entry that was not the row's to change; the by-key diff caught it (see 426).

463. **A check that a failure text is absent takes that text from the code that writes it, compared
    case-insensitively, with a unit fact on the producer's real string.** A negative substring check
    passes every spelling it did not foresee: a status line said "NOT sent:" while four checks
    looked for "Not sent", so a failed send scored as sent (see 173).

464. **When an options object can reach a command by two routes (built from the command line, loaded
    from a file), a READ checks every key any reader takes against both producers.** One route
    dropped a key: the command passed every test, which all used the other route, and was refused on
    every real run.

465. **A RED for "never overwrites the user's file" uses a failure the old code survives by
    overwriting.** An exclusive lock blocks the old replace too, so the test is green on both
    versions; a deny-read permission lets the old replace go through while the new guard stops it. A
    RED the old code passes for the wrong reason proves nothing (see 173).

## Path guards and agent identity (harvest 2026-12-04)

466. **A check that tells an agent session from a person, or ties it to its project, reads the
    process tree and every variable the agent sets, never one marker variable.** Unsetting a marker
    has endless spellings (wrapper flags, shell builtins, inline code): listed spellings left more
    open after each fix round, and an empty value switched the check off. Tie the project to the
    agent process's own folder, count only variables the agent itself sets, strip them in the test
    harness instead of adding a test-only off-switch, and state the limit: a process detached from
    the tree with every variable unset (see 209).
    *PRS (2026-12-04):* The rule that forbids changing the marker covers every command, not only the
    tool it was first written for, or the exemption is an off-switch; launchers that start a process
    outside the session's environment (systemd-run, at, cron) are named as a stated limit.

467. **A path guard on a case-insensitive mount refuses every letter case of the protected name and
    every spelling the platform's other shells accept.** Fold case on both sides but keep the
    case-sensitive check as well: a negated bracket like `[!b]ackups` never matches the folded name,
    yet the shell expands it onto the real folder. Ask whether a glob part can match the name in
    some case, check the matcher against real bash on each case variant, and refuse Windows-form
    spellings of the same folder or record them as a known gap (see 209).
    *PRS (2026-12-04):* A guard refusing a folder that overlaps another compares folder identity
    (device and inode of the folder and its existing parents), not resolved path text: realpath
    keeps two letter cases of one folder apart, so the guard passed the very folder it must refuse.

468. **A test-run guard meant to catch every touch of a protected folder covers every route to it,
    and its reach is measured by an independent instrument.** Guard the listing half and the data
    half alike, each proven by its own mutant; measure with one process per test, the path in the
    guard's own code (a target passed by environment is dropped when a test restores it), a
    throwaway bad file mounted over the folder and an open counter. Each blind spot reads as "0
    touches", and children started in isolated mode load no guard at all.
    *PRS (2026-12-04):* Run the measured suite as the normal user inside a nested user namespace
    (namespace root reads permission-000 files and fakes reds), put the sentinel on a tmpfs with
    strict access times, and include a direct read as the control.
    *Seen: 2 (last 2026-11-20)*

469. **A go-live that writes protected data to a new place (a backup, an export, a cache) first
    proves that every access guard covers that place.** A guard that learns protected folders from a
    fixed list of settings keys misses each new key, and a nightly copy sat readable by other
    projects' sessions for hours. Put "another project's session is refused it" in the row's
    acceptance, proven on a guard stand-in before the deploy.

470. **A scan that picks folders for deletion by their shape never follows symlinks, and lists every
    link target inside each candidate.** A folder whose entries are only links into live data looks
    like a copy, and a delete that follows the links wipes the live data; Python's `os.path.isdir`
    follows them, `is_dir(follow_symlinks=False)` does not (see 379).

## Test processes and services (harvest 2026-12-04)

471. **A test or probe owns every process its commands start, the child of a real `start` or
    `restart` included, and proves each one gone before it reports.** A cleanup that stops a server
    checks the stop (its exit, the port no longer answering), and the suite or probe sweeps for
    leftovers by its own scratch path; an unchecked stop failed silently and every later gate run
    left one more server running (see 104).

472. **A test about a signal checks its target before the act and waits for delivery after it.**
    Assert the decoy is running first: one that exits by itself makes "never signalled" fail, or
    "was it signalled" pass, for the wrong reason. A kill lands asynchronously, so a "still alive"
    check right after the call passes when the code did kill it, and a killed server can answer on
    its port for a moment; wait with a short timeout before judging, and until process and port are
    gone before moving on.

473. **A service that runs code from the main checkout takes every merged change at its next
    restart, and an unplanned reboot is a restart.** A row with manual live steps (register a key,
    pair devices) went live hours early after a reboot and locked users out. Merge such a row just
    before its live steps, and after any reboot compare each running service's code with the live
    steps still pending before assigning anything.

## Pages in a real browser (harvest 2026-12-04)

474. **A colour-contrast test pairs text drawn straight on the page with the page and card
    backgrounds, not only colours set together in one rule.** Reading pairs only from rules that set
    text and background together missed page text, and a mutant theme readable on its own badge but
    not on the page kept the test green.

475. **A browser probe that must prove a page leaves exactly once records every exit, then asserts
    the count.** Keep each navigation event (cancelled, so later ones are still seen) and each
    `window.open`: a probe that keeps only the last navigation passes a page that first sends the
    data elsewhere and then goes where it should.

476. **A page that reloads itself and keeps its #fragment calls `history.replaceState(path + hash)`,
    then `location.reload()`.** `location.replace` to the URL it already has is a fragment
    navigation and never reloads, and a replaceState that rebuilds path and query drops the fragment
    unless it adds `location.hash`; tests that check only the final URL miss both, so count the
    loads.

## Live changes, rollbacks and refreshes (harvest 2026-12-04)

477. **A proxy routing proof rests on the proxy's own first-match evaluation and on evidence tied to
    each upstream, never on the config text or on matching pages.** An earlier wildcard or header
    matcher wins first, and the file on disk may not be what the process loaded: use the proxy's own
    config adapter, or require the live file to equal the render and the process to have started
    after it changed. Upstreams that answer an unauthenticated request alike match every port; count
    connections per upstream port, or find a unique path in exactly one upstream's own log.

478. **A design option's promise ("the old one keeps working", "re-create it in minutes", "roll
    back") is run once on a stand-in before a recommendation rests on it, the way back included.** A
    launcher that always passed one flag made "keep the old address" impossible however it was
    routed, and a recovery command refused while its old key still existed, which flipped the
    recommendation; a rollback resting on a one-way proof is unproven.

479. **A printed rollback names the exact backup file that the step which made it recorded, never
    "the newest backup next to the file".** The newest copy can predate other changes or belong to
    another run, and restoring it undoes them too; when the recorded file is missing, say so plainly
    and send the operator to check by hand.

480. **An unchanged database file hash never proves a reader wrote nothing: check the open mode
    (read-only) and the journal mode.** In write-ahead-log mode new writes sit in the side log until
    a checkpoint, so an equal main-file hash says nothing about anyone's writes.

481. **A refresh that replaces copied scripts brings every file the new versions load, and leaves no
    untracked backup copies in the project.** A new script that imports a helper the project lacks
    fails on its first run, and an untracked copy makes every gate that refuses untracked paths
    refuse.

482. **When rebuilding a branch from many merges, turn off git's recorded-resolution reuse (rerere)
    and check each file against the expected result.** A resolution recorded in another context is
    replayed silently and can carry text from a different change into the merge.

483. **A shared state folder kept beside per-project ones carries a character project names may not
    use (a leading `_`).** Named in the same `<prefix>-<name>` shape, it can be taken by a future
    project's name, and the two would share files silently.

484. **A command handed to the human to paste is one short command, never an `a && b && c` chain,
    and what ran is checked in the system's own log, not by their "done".** A terminal broke a long
    chain mid-line, a bare service command ran and opened a pager, and the install looked done.

## Verdicts, reports and evidence (harvest 2026-12-04)

485. **A verifier runs every mutant against the builder's own tests as well as its probe; a mutant
    the probe kills but the suite survives is a finding.** The probe going red proves the code works
    today, not that the project's gate will catch the line being dropped later: a dropped condition
    left the builder's whole suite green until one added test closed it (see 425).

486. **A verifier reports a finding as a mechanism, not a location: before reporting, it sweeps
    every step with the same shape and names each.** A rollback copy taken before the checks was
    flagged in a fallback step only; the main step held the same two lines and passed a whole extra
    round unseen (see 42).

487. **A verdict is quoted with its scope (which items were derived, which only consistency-checked,
    which never checked), and the seat merges only after reading the verifier's own lines per
    acceptance item.** A re-read that derived one item of four was written up and merged as a bare
    "PASS DERIVED"; the row landed with items nobody had independently checked, and a post-landing
    READ had to be opened.

488. **A cleanup never removes what an open row or another session still needs.** A scratch sweep
    spares the evidence of open rows, above all the spec picture a build is measured against, and a
    verifier's worktree is removed only after it confirms its probes and evidence are copied out,
    never with `--force` on another session's tree; otherwise evidence is rebuilt from memory,
    unchecked (see 250).
    *PRS (2026-12-04):* A verifier copies its probe files out after their last edit, and again after
    every re-read: a copy made after the first run lacked the re-read's new probes, which died with
    the removed worktree and were rebuilt from the transcript, uncompiled.

489. **A report that merges several review files places each finding by its own row (its trace cell,
    its tags), never by a file's summary header, and states the per-file counts both ways when they
    differ.** A header counted items as ruled that its own rows marked only partly ruled; counting
    by the header would have hidden open questions from the human.

490. **A fact a project acts on is kept in that project's own memory or record, with a copy or a
    pointer in each project that acts on it.** Memory indexes load per project, so a decision kept
    only in another project's notes is invisible to its sessions, and a seat argued a decided value
    with the human from a typo.

## Pins, windows and value checks (harvest 2026-12-04)

491. **A condition mutant replaces the whole condition (`if False:`), never prefixes `False and`.**
    With an `or` inside the condition, precedence leaves that half live, so the mutant is weaker
    than intended and its survival reads as a gap in the tests (see 132).

492. **A new pin is falsified one hop downstream of what it reads, not only at the producer it
    calls.** A pin that re-applies the readers' formula to the producer's output stays green when a
    reader's own inputs are swapped: a swap at the one call site that books two time terms passed
    every gate while a per-minute rate fell by a third.

493. **A fix that guards a time window is probed at both edges: the step just before the guard
    starts and the gap after the awaited write answers.** The guard covers only the middle; a form
    that waited for its save in flight still sent the old answer from an upload before the save and
    from a late change notice after it.

494. **A check over a path asserts the extreme along the whole path, not only where it ends; a check
    built per view holds per view.** A run can climb what it must not and fall off the far side,
    ending where it should; and "true at some view" lets another object stand in for the one
    checked.

495. **A "no change, no write" check compares values at any depth, never serialized text.** A text
    dump calls `0` and `0.0` different and writes a false new version; compare values recursively,
    with booleans never equal to numbers.

496. **To learn which call sites of an API that can return null really get null, log them at run
    time.** Rewrite every call in a throwaway copy into a logging wrapper (its own file excluded),
    run the suite and classify from the counts; a static table misses values set in loops and guards
    that test the container, not the value.

497. **A deny-word check matches substrings ignoring case, with a separate allow list of exact whole
    words.** Whole-word regex opens holes: the underscore is a word character, so glued spellings
    escape, and entries that start or end with punctuation never match `\b`. An allow entry glues a
    letter or digit to the deny word; each loosening was found only by planting spellings (see 158).

## Shells, hooks and harnesses (harvest 2026-12-04)

498. **In a `while read` loop, every child that might read stdin gets `< /dev/null`.** A test
    runner, a mutation driver or ssh eats the rest of the list, so the loop silently stops after the
    first item; check the item count in the log before scoring.
    *Seen: 2 (last 2026-11-16)*

499. **A test helper that takes an optional fake tool (a fake clock) as a positional argument
    refuses a slot that holds no such tool.** Otherwise a misplaced argument falls back silently to
    the real tool, and timing cases pass or fail by the wall clock: refusal cases ran on the real
    clock with the expected message in the clock slot.

500. **A commit-time hook is not a commit-time guarantee.** `git rebase --continue` and clean rebase
    or cherry-pick picks run no pre-commit hook, so a guard on staged content is checked again at
    pre-push or named as a limit; try each git flow in a throwaway repo before calling the hook
    complete.

501. **A browser test that opens a test server across the Windows/Linux boundary picks its port
    outside Windows' reserved ranges (`netsh ... excludedportrange`).** A reserved port refuses the
    navigation once and it is never retried, so a longer wait never helps; read the navigation's own
    error reply. A one-in-twenty "page never came up" flake was this.
    *PRS (2026-12-04):* Before anyone widens a wait for a browser test that fails only under load,
    run a probe copy that logs every request (start, end, status): a request that fails at once with
    no HTTP status is the network, a non-result the runner should label, not a page bug.

502. **A comment stripper runs after paths are read, or skips quoted strings.** A `//` rule eats the
    `scheme://` inside a quoted include or URL, the path becomes `"res:`, and the file is never
    followed; the helper then blames the wrong thing ("declaration not found") while its own test
    used only relative paths.

503. **A check green alone but red in the full suite is reproduced alone with the suite's global
    settings forced (speed, locale, saved options) before any guess.** Size every time window from
    the slowest event at the slowest setting, never a fixed step count: a fixed hold missed a
    heartbeat only at the slowest speed, which the suite reached on some runs.

## Mesh measures and outlier fits (harvest 2026-12-04)

504. **A size or fit measure read from a mesh counts only the vertices its triangles use.** Imported
    meshes can keep whole hidden bodies of orphan vertices, and every fit check on the inflated
    number passes for the wrong reason; cross-check one measure against a drawn-vertex reader before
    trusting it.

505. **Mesh checks judge neighbours by welded position, not by vertex id.** Texture-seam copies
    share a position but not an id, so a fold across a seam has no face pair and a crossing between
    seam neighbours reads as a crossing; a plant on a seamless test mesh shows neither.

506. **A volume or flux over an open surface depends on the origin: compare two bodies from one
    fixed origin, and prove the check against origin shifts on every axis.** A 5 % volume gate moved
    about 2 % per 10 cm of vertical shift while its printed leak used only a sideways one, and each
    body used its own centroid.

507. **A "leave the outliers out" fit removes a flagged unit whole, re-chooses its weights over the
    points still in at every step, and is proven by one outlier planted at two sizes giving the
    identical final fit on every output.** Removing only the over-limit points, or weights chosen
    with the outlier in, let the outlier's size decide which other points left; a proof comparing
    only the planted slice passed while other parts moved (see 435).
    *PRS (2026-12-04):* Remove the worst point first, refit, and judge again: one-pass detection
    fails the two-size proof, since one big outlier pulls the fit and its neighbours look out the
    other way; and a peel loop that still judges removed points never ends.

508. **Exclusion rules added after seeing the data are reported with the flag table with and without
    each rule, and what each one hides.** A rule chosen after seeing can quietly move the numbers
    the human picks from: one hid about a third of the flags and another halved the count a
    recommendation rested on, invisible in the report (see 446).

## Claims, diffs and generalised tools (harvest 2026-12-04)

509. **A margin against a threshold is written with both numbers and the passing side ("3.72, needs
    4.01: red"), never only the gap, and its sign is checked before anyone repeats it.** A bare
    "0.29 from red" reads as green; copied into fix rounds, a record and a review card, the inverted
    claim lived until the next re-read (see 13).

510. **"Unchanged" is proven differentially: run base and head (or original and port) the same way
    on identical throwaway backends and seeds, dump the full state, normalise timestamps and random
    ids, and diff.** Pins and a port's own tests encode their author's expectations; the dump diff
    shows exactly what moved, writes built far from the code diff included (see 280).
    *PRS (2026-12-04):* For drawn output, the verifier builds one throwaway probe that compiles on
    both trees (new APIs reached by reflection) and compares raw pixels byte for byte; a runtime
    switch is also compared "switched live" against "started in that state", which proves the switch
    reaches every drawn element. Reading the builder's goldens only checks the builder against
    itself, and a colour-property fingerprint misses what is drawn.
    *PRS (2026-12-04):* A "renders the same" proof by DOM snapshot strips inline script elements
    before comparing, and is first shown able to see a real difference: the page's own script text
    sits in the body snapshot, so a comment-only change reads as a difference while the drawn page
    is identical.

511. **Before picking a performance fix, split the process's CPU by thread and A/B each candidate as
    a throwaway probe.** Label threads by their start module; the obvious fix (upload only changed
    pixels, most bytes saved) gained nothing because the cost was the framework's whole-window
    present each frame, not the app's drawing.

512. **When a one-project tool is generalised to many projects, add the checks one project never
    needed: one project's settings must not name another's data, picture or key folders.** The
    original had nothing to collide with, so its tests cannot catch it; one project's settings named
    another's data folder, and its read key read the other's private record (see 469).

## Shell text, traps and guard records (harvest 2026-12-04)

513. **A driver that starts a Windows program from WSL never pastes a converted path (`wslpath -w`,
    `\\wsl.localhost\…`) into shell text: pass it in an environment variable or a wrapper that
    converts inside, and treat the build tool's "project file not found" as a non-result.** The
    shell halves the leading `\\` inside double quotes, unquoted text and unquoted heredocs, nothing
    builds, and a mutant battery scores empty runs.

514. **A single-quoted `bash -c '…"$VAR"…'`, through a throttle or any wrapper, sees only exported
    variables: export first, and read the run's own success line, never its exit code.** An
    unexported variable arrives empty, and a Windows tool handed an empty path can exit 0 having
    done nothing, a non-result that reads as a pass (see 10).

515. **A cleanup trap set inside a shell function writes the path into the trap text when it is set
    (`q=$(printf %q "$tmp"); trap "rm -rf -- $q" EXIT`, plus INT and TERM traps that also exit), and
    its test counts leftovers on every exit path: normal end, error exit and Ctrl+C.** An EXIT trap
    naming a function-local variable fires after the function returned, errors under `set -u` and
    removes nothing, and a RETURN trap never fires on exit or a signal; every successful run left a
    decrypted copy behind.

516. **A guard that reads typed commands does not see the commands inside a script file the session
    writes and runs: stage by path in scripts too.** A `commit -am` in a mutant-runner script passed
    the git guard that refused the same command typed directly.

517. **A guard that decides who may act finds its trust records (holder file, key folder, where the
    real data lives) only from inputs the caller cannot move.** Probe every input that sets their
    location (an option, a settings file named by a variable, a test-only root) on every gated
    command, those needing no key included: honour a test root only when the acted-on data is inside
    it, refuse one that contains the real data, and find the real data from the code's own path,
    never through `git rev-parse`, which GIT_DIR steers. Each fix closed one route and left a
    same-shaped one open (see 209).

## Seat orders and kit lookups (harvest 2026-12-04)

518. **A kit lookup by row id (a status file, a scratch path) is scoped to the current project and
    month, and prints the path it used.** Two projects that reuse a row id hand each other's status
    to a fresh builder as its resume point; only the date and topic stopped one builder from
    resuming another project's month-old parked work.

519. **A start hook reads the row's brief from main (`git show main:<path>`), never from the
    session's current worktree.** A brief committed on main after the worktree was cut shows as "no
    brief", and the builder starts without it (see 518).

520. **Before the first edit of a fix round, list every numbered part of that round and map each to
    a planned commit; send the map with the claim.** A later ruling that settles one part ("build
    part 3 this way") reads like the whole assignment, and a builder built only the ruled part until
    the seat caught the gap before the gate.

521. **Before ordering a delete, grep the briefs and open rows for the path; never send "delete X"
    and then "keep X".** A sibling acts on the first message before the correction arrives.

522. **Before relaunching a long run, copy its exact command from the last run's record (status
    file, run log, note), never rebuild it from the tool's usage text.** A flag that looks optional
    in the usage can be required for the full run, and the miss shows only after the queue wait and
    the first steps: a 20-minute re-run died at its render step with a bare TypeError.

## Verifier probes and test measures (harvest 2026-12-04)

523. **A verifier probe that reuses the builder's test helpers re-reads those helpers' diff at every
    re-read.** A fix round that changes a helper silently changes what the probe tests: a move probe
    calling the builder's drag helper would have become a drag probe passing for the wrong reason
    (see 7).

524. **A rename that must keep hidden identifiers is proven by diffing the sorted identifier-shaped
    string literals of base and tip (`grep | sort | diff`), never by reading the builder's census.**
    A census lists what the builder saw; a hidden name derived from a renamed constant or a build
    property drifts silently.

525. **A desktop-UI test that places windows "off-screen" runs a watcher listing the test process's
    visible windows that touch any monitor, and fixes the placement before the run.** The toolkit
    clamps popups onto a monitor, a dialog centred on a missing owner centres on the screen, and a
    minimised tool window shows a title stub, all on the human's monitor.

526. **A check that two events happened in order compares event counts taken at each moment (a hook
    on the call itself), never timestamps.** An observer stamps an event when its callback runs, and
    two events in one millisecond tie, so the check went red on correct code only on the faster test
    path.

527. **A "no per-frame work" test pins the cached data itself (its contents or a hash, unchanged
    across the measured frames), not only allocation.** Work done into reused buffers allocates
    nothing: an in-place re-blur mutant, real per-frame work, passed a "builds its masks once" test.

## Geometry checks and their references (harvest 2026-12-04)

528. **A topology check (no open or non-manifold edges) says nothing about geometry: after any step
    that joins two meshes, run the fold and self-crossing check at once, before building on the
    result.** A join strip can be topologically perfect while many of its triangles face backwards,
    and every later stage inherits the hidden fault; the first geometric check, run two stages
    later, found nearly all its red edges in the strip (see 505).

529. **An inside/outside test by crossing parity counts every crossing of its line; a search window
    may only choose which walls are nearest.** A window narrower than the shapes drops a wall, the
    count goes odd and open gaps read as solid: a gap check reported one bad cut where there were
    twelve. Before trusting a gap check's green, reproduce its scan outside the check on a case it
    must catch (see 67).

530. **Before a reference judges a fix (a "no worse than build X" bar, the target a fit copies),
    count the defect being fixed on the reference itself.** An older build's better number can come
    from that very defect (its best points were fold vertices), so the bar protects the artifact;
    and refinement cannot remove a defect the target has, while a rounding pass on a coarse target
    multiplied its sharp creases more than tenfold (see 356).

531. **When a generated output fails a checker with a large count, break the count down by which
    generated parts each failure sits between (a part-pair table, built with the checker's own
    routine) before changing anything.** A large crossing count was two parts folding over
    themselves (offsets taken from raw per-point normals), not the suspected sideways slide, and
    that one table cut the next round's count to a quarter (see 96).

532. **A row of variants made by moving one knob gets the clean check on every variant before any
    picture is shown.** The base variant passing proves nothing for the others: on a first build one
    variant in five was clean, the shifted ones folding where the move met a fixed edge (see 349).

533. **When three fixes in a row each mend one of two mirror-image spots and break the other, stop
    tuning.** Freeze the best build, show both spots side by side to the human, and let the visible
    cost decide; another round only moves the fault from one side to the other (see 434).

## Hand-offs, records and the human's words (harvest 2026-12-04)

534. **A question a builder writes for the seat inside a plan or map file is not asked until
    something tracks it: list every open question in the stop message itself.** And before a card
    tells the human something "waits on your answer", name the card that asks it. A question buried
    in a file is read once and dropped, and the human is told he owes an answer he was never asked
    (see 291).

535. **A row's state is taken from its live sources (the card or ticket, the merge commit, the gate
    log's SHA line, the verifier's report, git), never from a board row, an archived row or an
    earlier seat's banner.** Each of those is a snapshot: rows were assigned whose cards the human
    had closed the day before, archived rows read paused though all were merged, and a "next do X"
    line gave the human a wrong order. Read the live sources before assigning an old row, writing a
    log entry or saying what is next (see 6).

536. **A hand-off note names every evidence folder by its full path, never by a nickname ("kit
    scratch", "the a2 folder").** The next session cannot resolve a nickname from the note: finding
    the folder took a dozen calls, and the broad filesystem search it needed tripped a guard on
    other projects' data.

537. **A builder that reaches its report mark mid-row hands over in one pass: commit the green part
    by explicit paths, move any half-ported test file out of test discovery (into the row's evidence
    folder), write the status file with the exact remaining steps and name mappings, then report its
    fill.** A parked file left with a test file's name breaks the next gate run (see 274).

538. **Load every skill a brief names before the first step, not at the step that uses it.** A
    skill's access rules (which stores a builder may read) bind the earlier gathering steps too: a
    builder gathering the human's past words read a live store directly, which the posting skill,
    loaded later for its own step, forbids builders even read-only.

539. **The work the human asked for is never swapped for a substitute without his yes on that exact
    shape.** When the tool cannot do what he describes, route his exact words to whoever builds it
    and say what works today; a new seat rereads his original words, since his answers to a
    substitute are not a yes to the swap. Substitutes shipped in a row each cost a full round and
    dozens of writes to undo.

540. **Before writing data that a shared page renders, check how the page draws that field.** A
    summary drawn inside a closed chip grew every chip on the page; and a review card about live
    data says "reload the page first" when the page reads the data only once, at load.

541. **Before quoting a list from a tool's output to the human, check its length against the count
    the same output reports, and quote the final state.** A list printed in processing order (an
    item removed twice, one removed and later back within the limit) can disagree with the final
    count, and the human gets numbers the check never judged.

542. **An image the human pastes in chat is already on disk (the session's images folder and the
    transcript's attachment): the seat copies it into the row's evidence folder and names the path
    in the brief.** Builders cannot see the chat, and describing the picture or asking the human to
    save it again loses detail and his time.

## Stores, secrets and code guards (harvest 2026-12-04)

543. **An allow-list that judges program code harmless is fail-closed only when it also covers names
    rebound in another scope or deleted (the builtin stays reachable), output piped or redirected
    into anything that runs it, and files other programs load by a fixed name or run as an argument
    (build files, tool configs, modules on the import path, `-m` runners).** A reader attacks these
    three before trusting it: two fix rounds of allow-lists still let real reaches through, found
    only by running the allowed commands on a scratch copy (see 209).

544. **A program that enforces a secret must not be able to read that secret's file: it stores only
    a hash and compares the value the key broker hands in, refusing a handed path that points into
    the secrets folder.** If the program can read the key, any session that can run the program
    passes the check (see 219).

545. **A SQLite file that may be replaced while other processes have it open never runs in WAL mode:
    use `journal_mode=DELETE` and fail closed when a `-wal` or `-shm` file sits beside it.** SQLite
    finds its side files by name, so the old file's side log, kept by the open connections, is
    replayed onto the new file and readers see old rows: a replaced sign-in list kept an old device
    signed in (see 480).

546. **In SQLite rollback-journal mode a bookkeeping write on a read path (last-seen, counters)
    never waits: `busy_timeout` 0, and skip the write when busy.** A waiting writer holds the
    PENDING lock, which stalls every other process's reads, and a held read signed valid users out.
    SQLite can also answer "locked" at once despite `busy_timeout` (it skips a wait that could
    deadlock): retry busy answers yourself within the wait and report them as busy, never as a
    broken file.

547. **A setting read by both a shell and another language is probed with a NUL byte in the value.**
    Shell command substitution drops NUL bytes silently, so the two readers disagree: a hook read
    `lo\0cal` as `local` while the Python checker refused it.

548. **After a command has sent a write, every error of any type at the write, the re-read, the
    safety check or the undo is handled as a failed step, never through a list of error types; the
    tests raise a made-up error class at each step.** A list misses the next type, and the miss
    skips the undo as well as the result line: a reply cut after its status line raised an unlisted
    error, and a late answer stayed hidden behind a closed record.

## Waits, recorders and live proofs (harvest 2026-12-04)

549. **A background wait for a commit to land tests the thing itself (the changed file's content, or
    only the commits between the tip seen at start and the remote main), never a grep over the last
    N log lines.** Older commits that mention the same word end the wait at once and read as
    "landed": two watchers fired on old board lines while the fix was still unmerged.

550. **A test recorder never files what it captures under an id the system hands out again (a client
    port, a process id): each connection gets its own log object, and its reader takes that object
    only once the connection has proved it is the new one, then keeps it.** A reused port appends to
    an old connection's log, so a reader gets another connection's bytes; a few measurements in ten
    thousand went wrong, too rarely to see in a few runs (see 248).

551. **A bug that shows only after a fixed time limit (a wait that gives up after N seconds) is
    proven live with a probe that holds past N, old and new code run side by side in the background
    in a throwaway temp folder.** Script-shape tests showed the limit was gone; only the live run
    showed that the old code really left the folder behind and the new one removed it.

552. **A "decoration hides before content clips" guard also proves the decoration adds no size to
    the content: measure the clip against the old look rendered in the same test (a test theme with
    the old shape), never "every decoration hidden, so fine".** And a mutant that restores the old
    line verbatim after a new clamp can be equivalent (always 0): mutate to the old effect instead.

553. **A file a session wrote and a cleanup deleted can be rebuilt byte for byte by replaying that
    session's transcript (file writes, edits and file-writing heredocs, in time order, in a sandbox
    that runs nothing else).** Prove the rebuild against any recorded checksum or output before
    trusting it: a replay with an edit missed or out of order looks just as complete (see 488).

## Submitted (not yet cleaned)
- **Before pushing a row branch, `git branch --show-current` must name it; after, `git ls-remote origin <branch>` must equal `git rev-parse HEAD`.** `git checkout <sha> --` with no paths detaches HEAD; every later commit lands on no branch, and `git push origin <branch>` sends the branch's old tip and still reports success. *Provenance:* a kit project's builder detached its worktree early with a path-less checkout; five commits later the push shipped only the first (red) commit, caught by comparing ls-remote with HEAD, fixed by a fast-forward of the branch, 2026-12-20.
- **A layout or drawing engine is looked at, not only measured, before GREEN: render its output once on realistic data.** Numeric checks (inside, no overlap, linked closer) all passed on a picture that was plainly wrong (every dot piled on its bubble's rim, a parent's dots fringing its children). *Provenance:* a kit project's map engine passed its containment tests; a quick PNG of 1,300 dots showed both flaws, fixed before hand-off, 2026-12-20.
- **When a mutant that only moves incidental state (start positions, iteration order) also turns a behaviour test red, that test leans on the incidental state: derive its setup from the data.** Such a test fails on harmless layout changes and passes by luck on real ones. *Provenance:* a kit project's drag tests went red under a shared-random-stream mutant; the drag target had been picked relative to the bubble's centre and could land on the linked dot; picked from the data (far rim from the linked dot, the unlinked dot with most room) they held, 2026-12-20.
- **A check that reads live state is calibrated against that live state, read-only, before hand-off; a check of a copy's own gate runs on a copy of the real tree.** A stand-in built from the template or a small fixture proves only the template: the live object can predate it (an older path, a forwarder), and the real tree holds tests the fixture lacks. Read the live value once (a read-only show of the running service) and run the new gate on a throwaway copy of the real tree. *Provenance:* a kit project's builder added a service check that required the template's program path and proved its copy gate on a fixture tree; the delta read found the live service started an older forwarder path (merging would turn the live check red) and the copy's gate red on the real tree, though both facts were readable in place, 2026-12-20.
- **Every fix round ends in the full gate, whole-tree checks included, before its delta read.** A run of the row's own test files passes code that a tree-wide static check (a word or lint check) refuses, and a delta read that takes that run as gate evidence passes it too. *Provenance:* in a kit project two fix rounds were gated only on the row's own test folder; the delta read passed; the word check went red at the next rebase, on lines those rounds added, 2026-12-18.
- **A test that a tool never rewrites git's index must plant a stat change at least a second older than the index write (move the file's mtime back).** Git treats a change in the same second as racily clean and leaves the index alone even when optional locks are allowed, so a same-second touch passes with or without the fix. *Provenance:* a falsify mutant that let git take optional locks survived; a probe showed the same-second touch never reached git; with the mtime 100 s back the mutant went red, 2026-12-18.
- **A refusal test whose subtests share one store asserts the store is unchanged by each refusal (compare before and after), never that the doc is absent.** Under a mutant, the first wrongly accepted input is stored, and every later subtest then fails the absence check: the falsify run shows extra reds that look like breadth but are a cascade. *Provenance:* a kit project's config-shape refusals, 12 subtests on one throwaway store; three mutants went red in 4, 4 and 3 subtests where 1, 2 and 2 were predicted; with a before/after check the reruns matched the predictions exactly, 2026-12-21.
- **A tool that runs git read-only on other repos unsets every name `git rev-parse --local-env-vars` prints (plus GIT_CEILING_DIRECTORIES) and sets GIT_NO_LAZY_FETCH=1, rather than a hand-written list.** A hand list is a deny list: it missed GIT_COMMON_DIR and the GIT_CONFIG* names, so an inherited variable redirected the tool; without the no-lazy-fetch switch a partial clone is fetched into by a 'read-only' run. Read the list once at start and stop if git cannot give it. *Provenance:* a delta read redirected a kit project's audit tool with GIT_COMMON_DIR after the first fix round's hand list; an earlier read saw it fetch into a tree:0 clone, 2026-12-18.
- **A test that a command REFUSES must clean up as if it had started, when the command can start a background process.** Register the real stop (and a short timeout for a foreground serve) before running it: a mutant that removes the refusal makes the command start, and the test then fails while leaving a server running. *Provenance:* 2026-12-14, hub WEB-150 falsify M10: a key-file mode mutant let `localhub start` succeed and left a stand-in board running until found by pid.
- **A merge script's green check must keep its log (or at least its pass line), as a red one does.** Why: a green run that deletes its log leaves the seat only "check green" to quote, so the merged tree's count can never be shown or compared with the builder's. *Provenance:* 2026-12-14, a seat's three merges in one day, each green with no pass line on record.
- 2026-12-13 (seat, era-37): two sessions recycled with `--model opus[1m]` reported a 200K window in READY, read from the env block; the READY step of orient-read/orient-brief should take the window from `ctx-fill.py`, never the env block (both corrected only after the seat asked).
- Before building a ruling worded "when our code sees X, do Y", walk the reported sequence step by step and check our code actually runs while X holds; if it never does, the ruling misses the reported case itself: say so in the population report, before RED. Why: a "forget the mark when the installer finds the driver missing" ruling missed its own card's sequence (driver removed, then another program installed its own, with no installer run in between), and the seat had to take the gap back to the human after approving the plan. Case: builder session 2026-12-13.
- A screen check that seeds a fixed calendar date goes red on its own once a time window the page applies ("last 7 days") passes, and a branch's recorded "final gate" taken before then cannot be trusted: seed times from the clock, and run the gate yourself when you pick a branch back up. Why: a parked-card check seeded a 12-03 answer; on 12-10 it fell out of the page's 7-day Done list and failed with no code change. Case: builder session 2026-12-13, found while resuming a paused branch.
- A cross-session message that quotes a file hash (sha256) trips the SHA guard when its first 8 characters look like a commit: name the hash file by path instead of quoting the digits. (2026-12-13, a builder's GREEN-FINAL, twice)
- A base-vs-head "nothing changed for the user" probe masks every value the base tree cannot fake, and proves the diff it still shows comes from that unfaked source (log the raw value and the probe's own footprint per tick) before calling it noise. Why: an unexplained diff in a masked area is either a real change or a real-world reading, and only the raw log tells which. Case: 2026-12-13, an engine split's probe differed only in RAM notices; the raw RAM sat on a rounding edge and the probe's own memory was equal on both builds.
- A source-scan test that asks "does this file USE X" must blank comments and strings first: a doc comment naming X satisfied the scan, and only a falsify mutant that left the comment in place showed the scan was blind (2026-12-13, a compiled-code guard meta-test).
- A builder opens the source a brief names for each claim it puts in front of users before writing that claim; a claim the source does not hold goes back to the seat with a sourced fallback, never onto the page on the brief's word. Why: a brief is the seat's summary, and a claim citing a file that does not say it passes every later check that only compares the page with the brief. Case: 2026-12-13, a product-page brief cited a plan doc for a named first target distribution; the doc named none and listed the question as open, the only record was a private machine note, and the seat struck the claim.
- Before a security rule exempts a flag that looks harmless (help, dry-run, verbose), prove for EACH command that the flag alone stops every write: some tools act on their other words first and print help after. Why: an exemption copied across commands opens a hole in the one where it does not hold. Case: 2026-12-13, help printed and wrote nothing for two package-tool commands, while the config tool given a name, a value and the help flag set the value.
- When a new, smarter reading of input is meant to remove false refusals, keep the old reading as a floor wherever the new one relies on a heuristic (pairing quotes or backticks, per-language lexing): judge both and refuse if either refuses, so the heuristic can only add refusals. Why: each fix round of the heuristic found new shapes where its mis-pairing hid the real command, while the old reading had refused them all. Case: 2026-12-13, two verification rounds in a row found new pairing shapes; judging both readings closed the class, kept 60 catches the old reading missed, and cost 13 false refusals.
- A global git hook set through the user's git config is not a guarantee: a repository's own config (its config file, an included file, a worktree config, a work-tree path under a skipped folder, a diff textconv that blanks what the hook reads) overrides or blinds it, written by any tool. Pin the setting at the command level (git's environment config is read after every file) and scan again at push time. Why: one line in a repo's config file switched the hook off with no trace. Case: 2026-12-12, 21 of 21 routes tried committed a made-up key past a machine-wide commit scan.
- Before each fix round of a security check, the seat writes down what the NEXT verification may block on (a regression, or a shape the rulings name) and what it may not (new members of an open class go to the owner as known gaps). Why: written after the verdict, the line moves with each finding and rounds never end. Case: 2026-12-12, a round's verification found 5 new class members and 4 blocking items; only the 4 went to a narrow next round.
- A replay that redirects a hook's log files must count the redirected opens inside its own process, never judge by the real log's size or hash. Why: other live sessions write the real log during a long replay, so its growth proves nothing either way. Case: a 33,000-call replay saw the real refusal log grow 840 bytes while its own redirected opens were 0.
- In a shell line, a `cd` joined by `&&` to a command that ends in `&` runs only inside that background job; later commands on the line still run in the old folder. Why: the `&` applies to the whole `&&` list. Case: `cd OUT && run1 & for t in a b; do run2 > f-$t & done` wrote its outputs into a shared checkout; use absolute paths for every background job.
- When two branches that each passed their checks are merged, re-run the no-regression fuzz and the real-input replay on the MERGED tip against BOTH parents, never only against the older base. Why: one fix can make the code give up earlier and so skip a check the other fix added, and neither branch's own tests can see it. Case: 2026-12-12, a parser that started giving up at a new construct skipped the other branch's extra reading: 22 fuzz lines passed that one parent refused, and the replay then showed the first widened repair refusing 4 real commands.
- When a check that decides 'did the shell run X' runs the shape in a real shell, match an exact output line, never a substring: a program that echoes its input (tee, cat) prints the probe text without running it (2026-12-12).
- When a reader of commands is replaced by a stricter one, keep the old reading as one more view (refused if any view refuses) rather than swapping it out. Why: a new reading has its own failure modes (a stray quote in a comment broke the new tokenizer), and the old view keeps everything it refused. Case: 2026-12-12, judging comment text made a lone apostrophe push the tokenizer into a fallback that let quoted paths through; the old view closed it, at 0 replay flips.
- A test that expects a refusal should also check the refusal's own reason whenever two checks can refuse the same input. Why: a mutant that removes the first check is masked by the second, and the test stays green. Case: 2026-12-12, a duplicate-key check's mutant survived because the hook-presence check refused the same inputs; pinning the reason word killed it on the rerun.
- A test asserting that a log shared with other live processes did not grow is racy (another process writes it mid-run); assert that no line carries the test's own marker instead (2026-12-12).
- A mutant that survives as "equivalent" is a prompt to look for the input class the fixtures never contain, before deleting the code. Why: test fixtures share blind spots (temp folders from mkdtemp never hold a blank), so a check can look redundant only because no fixture exercises it. Case: 2026-12-12, a guard's line-reading check survived its mutant; a stand-in folder with a blank in its path showed a quoted path being split, a real hole the whole suite missed, and the check got its failing case.
- 2026-12-12: A replay of recorded calls through a check with a wall-clock limit flips decisions when the machine is loaded (parallel parts, mutants running): run base and head side by side on the same load, start nothing else meanwhile, and re-judge each flip that names the limit alone before counting it.
- A verifier reading pictures at full size spends ~2-3K context per picture (crops extra): size each sweep to the budget left before the prompt mark, and when it runs short stop mid-sweep with a written NOT READ list so a fresh reader resumes cold; also, when a brief trims a guard list, audit what each lane's painter actually sends (rebuild it from the branch tip), since lanes that follow the brief literally lose the guard (2026-12-10).
- Generated prompts get a banned-word scan over every combination BEFORE the first paint: a builder's own data had a banned colour word written negated ('X-free' still puts X in the prompt) and two more in descriptive fields; the scan caught all three, an eye read of the files did not (2026-12-10).
- 2026-12-05 picture-job lane: a residue check written to a spec (feather-band px far from both inputs) scored the accepted pictures 10-60x WORSE than the rejected ones; run every new image check on a known-bad AND a known-good set before committing a bound, and report a check that cannot separate them instead of tuning it.
- A record of what a tool placed is not proof the reader saw it: a placement list named an item that rendered as a solid black box; count what is visible in the output itself (2026-12-05, a census READ: the used-list said shown, the picture showed black).
- A check that compares an output against a reference must pass the reference through every later stage the output went through (filters, overlays, resampling); otherwise the check measures those stages, not the change (2026-12-05, a picture fit check read a shared haze overlay as "lighting" and "wear" until the reference got the same haze).
- A script on WSL that opens a Windows window with `cmd.exe /c start ...` can hang forever (the call never returns to WSL, so everything after it waits); open it with PowerShell `Start-Process` instead, and ask how a shared server was launched before restarting it (2026-12-05, a GPU lock hold sat idle until the stuck wrapper was killed by hand).
- A check result that sits exactly on its bound is not a pass until a rebuild of the same commit gives the same verdict: a re-render moved a 3-column result (bound <= 3) to 4 and flipped it to FAIL; re-run borderline passes before reporting them
- Prove a known-bad plant on every kind of input the check sees, not on one example: a plant that took its 'same colour' from the layer under an overlay band planted a colour the band still contrasted with, so it passed on every banded input while failing on the one unbanded example it was proven on


Last clean: 2026-12-04

A session that learned a lesson appends one line here the same day:
`- <the rule>. Why: <what goes wrong without it>. Case: <date>, <row or area>.`
No project names, folders or people. Once a week the `lessons-clean` skill turns these lines into
numbered lessons above (or one marked addition to an existing lesson), empties this list and moves
the date.

- A check bar written as "green on the reference" is measured on the reference before the ruling is written, per region. Why: a ruled bar that the reference itself fails comes back as a second ruling round, and the reference's own flaw region gets silently counted as the target's. Case: 2026-12-04, a body-shape line check (the reference had 27 sharp edges in the box the ruling assumed was clean).
- A session finds its own transcript uuid by a string only it wrote (e.g. grep the project's logs for a command it just ran), never by taking the newest log. Why: when many sessions start together the newest log is often another session's, and every fill figure the session then reports (READY included) is that other session's. Case: 2026-12-04, a builder reported ~210K for its whole run while its real fill was 315K; the fill guard caught it at retro.
- When a tool always runs its gate with the committed-tree evidence flag (so it cannot take an uncommitted mutant), make the mutant a never-pushed commit in a temporary detached worktree (stage the one file by name, run, remove the worktree). Why: the in-place mutant is refused and scores as a fake red, and dropping the flag means editing the tool under test. Case: 2026-12-04, a probe wrapper whose render step always logs; the dead-switch mutant then failed for the predicted reason.
- A check that compares an edited picture to the old one only OUTSIDE the edit regions cannot see an edit that went wrong INSIDE them (a panel pasted solid black passed every check for a whole round); give each paste its own "did it land" guard (e.g. the target quad overlaps its own mask, no pasted region all black) and falsify it. Why: the outside-only diff and the brightness limit both passed a black panel; only the per-paste guard went red.
- A job queued on a shared lock reads its scripts from the worktree when it TAKES the lock, not when it was queued: never rebase, check out or half-edit that worktree while such jobs wait (a rebase stopped on a conflict leaves old files for the next job to run); do side work in a separate detached checkout. Why: a builder rebased a worktree with six renders queued behind another job and only an immediate abort kept them from rendering the old code.
- Before telling the human what a merge changed for the player, list its changed paths (`git diff --stat <merge>^1 <merge>`): a title like "income bands" can be a change to a CHECK's rule, not to the product. Why: a pre-ship report said income limits changed when only the check had moved, and the human had to be corrected the same hour. Case: 2026-12-04, pre-ship economy report.
- Fix a check's definition (what counts as a fold, a flip, a pass) before its first run and prove it red on the known-bad case; never change it after seeing the result. When the first real run shows the definition also counts legitimate cases, report the split (real vs legitimate) as a finding and leave the gate as it is for that row. Why: changing a gate after the result is moving the goalposts, and the reviewer cannot tell a fix from a relabel. Case: 2026-12-04, a mesh pre-gate that compared each face with its own old normal also counted faces carried round a bend.
- A check that counts only HOW MUCH a region changed passes a region repainted into the wrong thing (carved figures became vases, a machine became a tray of bottles, every piece still "changed enough"); pair each change-amount check with a shape check against the source (e.g. correlation with the reference render inside the region) and prove it red on the real bad output. Why: two change-only checks passed a whole failed try and only the eye at 3x caught it.
- The message guard that refuses hex-looking words it cannot resolve to a commit also refuses file md5s; write a file hash split (abcd-ef12-3456) or inside a path. Why: two reports bounced and had to be resent.
- Before trusting a watcher's silence, make it fire once on a planted line; a log watch across a filesystem boundary (WSL tail -F on a Windows drive) can deliver nothing. Why: a silent monitor looks the same as a quiet job, and the promised early check never happened. Case: 2026-12-04, GPU video job step-speed watch.
- A side-by-side picture for a verdict must show the TRUE angle at the SAME scale (feet on one floor) before any claim; a three-quarter tile at another scale produced a confident wrong verdict that the human caught; measure first, then describe.
- A comparison table whose column headers are fixed labels for one pairing (e.g. "A | B" for two variants) gets misread when the same tool is reused for another pairing (before | after); a wrong "it went down" reached the coordinator. A comparing tool prints each column under its input's own name, never a fixed label (builder, 2026-12-04).
- A shape or blend check run only at the slider's two ends (first and last stage) can pass while every stage between them fails; check the in-between stages too (the tool's default stepping), and quote end-only numbers only beside them. Why: a build read as "11 crossings, nearly clean" crossed itself ~1,900 times half-way, and the end-only turn count also flagged smooth rotation as damage.
- Re-measure a cause on the CURRENT output before naming it in a report: a builder repeated a cause from an earlier diagnosis, and the coordinator copied it into a ruling and a user-facing caption before it was corrected. Also: a fix that makes a check pass by switching a look automatically (a frame colour picked to beat the check) must be looked at at native size first; it can pass the check and look worse.
- Worktrees share one set of remote refs, so another session's fetch can move origin/main while you merge; a diff against origin/main then shows files your branch never touched. Re-check `git diff origin/main --stat` after the merge commit and merge again if it lists anything not yours; never "fix" those files by hand. A check that ends a measured run early is also no proof of its end: a "front at the end" comparison must search the last frames for the best match, because a turn can overshoot the start. (2026-12-05, a picture builder)
- Before raising a guide's strength to fix a generated picture, open the guide image itself: a guide with the region you are trying to control masked out can never control it, at any strength. Why: two rounds tuned prompt words and one was about to raise a depth guide whose torso region was blank, so the size of that region was never guided. Case: guides re-read from the reference drawing (its outline as a line guide plus a depth estimate of it) held every size within one pixel of the bar on the first try (2026-12-05, a picture builder).
- A background run whose last command is `echo "exit $?"` hands the task notice exit 0 even when the job inside failed; a builder reported a failed picture round as passed from that notice. Read the job's own final line (or end the wrapper with `exit $rc`) before claiming a pass. Why: the wrapper's exit is the echo's, not the job's.
- A check that reads the producer's own record of what it did (a drawn-pixels file, a manifest) instead of the output can pass an output that was changed afterwards; when verifying such a fix, plant the bad case on the OUTPUT while keeping the real record, and say which of the two the check trusts. (verifier, 2026-12-05)
- 2026-12-05 picture-check builder: an exception a check grants from how pixels look ("a dark ring = a frame") is passed by paint that looks the same; key the exception on what the producing tool recorded it drew (a per-item mask or flag saved beside the picture), and falsify it with the bad painted OVER the real thing, not only where nothing was drawn.
- 2026-12-05 picture-route builder: when a model or scene is rebuilt, every artifact derived from the old one (guide pictures, alignment references, masks of what to paint over, the generation prompt) still draws the old shape back; before the run, grep the driver for the old render's name and list each derived input, and score the unpainted input with the same shape check so a fail can be placed on the input or on the generation step.
- 2026-12-05 (picture-measuring builder): an angle or rate read from a cue that goes flat at a point (width near its maximum) and then interpolated anchor-to-anchor looks steady there by construction; before calling the motion steady, or ruling between two disagreeing measures, check frame-to-frame step ratios with a cue that is sharpest at that point, and widen the stated error to the disagreement instead of picking one.
- 2026-12-05 picture-check builder: a check that measures the model (a depth or amplitude in the mesh) is not a check of the look; pair it with a read of the rendered picture before its pass counts. Why: a mesh number can pass while lighting or a dark material hides the feature. Case: three fold tries passed a fold-depth check and all read flat by eye.
- 2026-12-05 picture-check builder: a control set built to prove a check can fail must itself PASS first: a planted-bad FAIL proves nothing when the untouched control fails too (first control's steps sat under the margin); record that run, set the control below the measured values, rerun. And look at a mask-based measure on a busy scene before measuring its noise: a backdrop-distance mask that is right on a plain backdrop counts walls and ceilings as the subject.
- 2026-12-05 picture-check builder: a new picture check is proven only when it FAILS its known-bads AND PASSES a known-good; 4 of 7 new checks in one row failed that on their first form (an edge check read an occluder's outline and the subject's silhouette as the part's edge; a connectivity check passed random speckle; two surface/pixel metrics scored the good build worse than the bad), so keep a known-good in every proof, and after 2-3 forms that cannot separate, move the item to a by-eye before/after read instead of tuning bounds.
- 2026-12-05 story-drafting builder: a file meant to merge goes on a branch cut from the default branch, even when the brief names a trial branch as its base; check `git rev-list --count HEAD..origin/main` before the first commit. Why: the named base was 532 commits behind and carried trial-only tool commits, so merging it would have pulled them in; re-cut before any commit, nothing lost.
- 2026-12-05 picture-compositing builder: a check that the kept pixels equal the base exactly cannot see the feather/blend band where two pictures are mixed; smears and odd-coloured edges there passed it and were caught only by an independent look at 1x. A paste-back route needs its own numeric check on the blend band, proven red on a known smear.
- 2026-12-05 image-generation builder: words inserted in the middle of a long negative prompt cast a global colour shift over the whole repaint, while the same words appended at the end did not (isolated over 4 probes, mask and seed ruled out); add extra negative words at the end, and keep a per-round numeric colour check against the base.
- 2026-12-05 image-generation builder: when every seed paints the same unwanted thing at the same spot, find the one prompt attribute that differs from the sets that came out clean and change it; listing the unwanted thing in the negatives does not remove it. Why: negatives naming face marks left them on 4 of 4 seeds, while switching light hair to black hair removed them on 4 of 4 (light hair had marks on 12 of 12 seeds across three sets, dark hair on 0 of 12); and a shape noun used to describe clothing ("triangle cups") was painted as free-floating triangle symbols on 2 of 2. Case: base portraits for poster sets, three lanes, one evening.
- 2026-12-05 image-generation builder: a new check for a prop that must stay put (built from the base and shifted-copy plants) passed every plant and still failed the run's own same-prompt control repaints, because on real repaints it picked up neighbouring edges; calibrate any new picture check on a same-prompt control pair before the round, not only on synthetic plants, and when the control fails, call the check invalid and judge by eye instead of loosening its bound after seeing the results.
- 2026-12-05 review-page builder: a tile builder that renumbers outputs must delete every file its manifest no longer lists and assert folder == manifest. Why: a renumber left old pictures beside the new ones, so a folder count silently disagreed with the manifest. Case: two stale tiles from a set renumber were caught only by a file count; the builder now removes and asserts.
- A seat's message hook that refuses unresolvable hex words also blocks md5 lists: hand checksums over as a file path, never inline (seat 2026-12-05).
- 2026-12-05 verifier: a hidden level re-read is scripted, not imagined: copy the pictures to random names, seal the key in a file, write your levels down, then open the key; and a completion gate that only checks a named file exists proves nothing about what it says (and fails silently when the config never names the file). Why: three blind re-reads stayed honest only because the key was sealed; the gate said MISSING for a file that was there. Case: two image-set READs, one count gate.
- A cleanup session told only "trim the disk" deleted the whole kit scratch folder as "leftover test runs" while a paused row's only working notes (status, traps, check evidence, accepted-pick lists) lived there; the pictures survived only because they sat on another drive. Rule: a row's durable state goes to git (branch or brief) at every round, and a cleanup lists which open rows own a folder before deleting it. (2026-12-10)
- A prompt "lesson" passed on one axis (a check said the faces read as intended) spread to every lane via a brief and wrecked the look the human liked on every later paint. Rule: a prompt change is judged against the human's liked reference pictures, not only the check that motivated it, before it becomes a template line. (2026-12-10)
- 2026-12-10 GPU builder: wrapping a lock-taking job in `timeout N` also kills it while it only WAITS for the lock; cap the lock wait below N so the job exits with its own "nothing ran" code and retry that code. Also: `${V:+NAME=$V} cmd` does not set NAME in bash (expanded words are not assignments); use `env ${V:+"NAME=$V"} cmd`.
- A mutation test of a deny-list must hold its own frozen copy of the list: a test that loops over the module's constant shrinks with it, so deleting an entry leaves the test green (2026-12-10, a token-removal mutant survived until the test froze its list).
- A resumed builder trusts a 'running in the background / queued after' line in its predecessor's STATUS only after counting the outputs on disk and finding the runner process: a pause or recycle can empty the job queue, so that work was never done (re-queue only what is missing). (2026-12-10)
- 2026-12-10 seat: a shared GPU/flock lock is not FIFO; a runner that re-takes it per job in a tight loop starves every other waiter. Every runner that loops on a shared lock sleeps a few seconds between jobs.
- A `timeout N` around a job that first waits on a shared lock (GPU, deploy) counts the queue wait: with several lanes it kills jobs that never ran (rc 124, nothing produced). Size it for the queue depth, or time only the work after the lock is held. (2026-12-10, seat; a lane found it after 2 batches lost cells)
- A known-bad loop that reads exit 1 as "the check failed" also counts a crash (exit 1 from an uncaught error) as a proven fail: check tools must exit 2 on any error, and the loop must count only the exact fail code. (BBQ seat sibling, 2026-12-10)
- A long queue (dozens of GPU jobs, hours) started with the shell tool's run_in_background dies at the tool's time cap and with its session: start it as a detached script (`setsid nohup bash chain.sh >/dev/null 2>&1 & disown`) that ends with a marker line in its log ("bN runner exit"), keep a copy of the script in a durable folder, and make the next session verify it by counting outputs on disk and finding the process, not by trusting the note. Never edit a shell script that a running process is reading; copy it to a new name and chain the new one.
- A script that a running bash loop is executing must be edited with a rename-style write (`sed -i`, or write a new file and `mv` it over): bash reads the file incrementally by offset, so an in-place rewrite or truncate makes the live loop run garbage. Applies to batch runners edited between cells.
- Rewriting a status file "from the RESUME heading to the end" silently deletes every note appended after that heading: a resume point is replaced in place (or a new dated section is appended), never by slicing the tail off.
- Seat: a fix sent to "the lanes" by message misses every other session using the same tool (a test lane starved on a shared lock for an hour because only the five painting lanes got the poll fix); list the recipients from ListAgents per fix, and trial a prompt-wide change on ONE lane before broadcasting it (an untested framing rule sent to five lanes cost each a batch). (seat, 2026-12-10)
- A builder that changes a script a background job is still running must write a new file and mv it over (bash reads a script as it runs; an in-place edit shifts the bytes under the running copy); and a commit id sent to the seat is copied from the commit command's own output, never typed ahead of it (a placeholder id went out twice in one session).
- A data self-test restates each rule as its own literal, never by calling the code's rule function or constant. Why: a check that asks the code whether the code obeyed itself cannot fail when the rule changes. Case: 2026-12-10, a prompt-mixer row: 2 of 5 mutants survived until the check named the levels and looks itself.
- A ban on a prompt word is checked against the shared template the generator copied as well as your own data. Why: the template's words go into every prompt and nobody owns them. Case: 2026-12-10: two banned words sat in every prompt of five painting lanes through a copied template while each lane cleaned only its own wording.
- A ruling the seat gives only in messages is lost at the next seat recycle: when a seat says "that is already a rule", the builder checks the brief and, if it is not there, asks the seat to write it into the brief before acting (one ruling lived only in messages across three seat recycles; the builder caught it by grepping the brief). (2026-12-10)
- A green gate is evidence for a changed limit only if some test reads that limit: before calling the gate proof, grep the tests for the constant's name. Why: a gate that passes with the old value and the new one proves nothing about the change. Case: 2026-12-10: four guard floors moved, six named tests and the full gate stayed green, and no test named any of the four.
- Run every mutant, replay and test suite under a memory cap as well as a timeout. Why: removing a loop's exit makes a mutant allocate without end, and a time limit alone let one reach 63 of 64 GB and starve other sessions' gates. Case: a parser mutant that dropped a raise looped and appended forever; a cap death counts as no result, not as a kill.
- A replay that must not write a program's own logs redirects the log files only, never the program's home. Why: moving the home also changes what `~` means in every replayed command, so each home-relative path is judged at the wrong place and the replay shows too few differences. Case: a first replay showed 1 changed verdict instead of 7.
- Run a touched test through the same wrapper the gate uses (unittest, pytest), not only its own script. Why: the wrapper can add rules the script does not have, such as one check per width with an exact name, and the gate fails where the script said all ok. Case: a check named with the wrapper's reserved words passed alone and failed 3 tests in the full gate.
- A test that must finish under a time limit has to sit well under it, not near it. Why: on a busy machine a case that takes 1.9 s against a 1 s limit passes or fails by load. Case: a long-command case at 1.93-1.96 s failed 4 of 15 runs; a larger one always refused.
- When a replay shows a changed reason, run the base alone under several PYTHONHASHSEED values before blaming the change. Why: code that picks its reason by set iteration order gives different reasons on the same input. Case: the base alone gave two different reasons across seeds 1-6.
- Record a pass (a read-pass note, a merge OK) only in a command of its own, after reading the gate's literal green line. Why: chained after the gate with `;` the note is written even when the gate is red. Case: a delta read recorded its pass in the same chain as the gate; a later green trial gate happened to back it.
- A shell heredoc or `sed` that holds page JavaScript, `rmtree` or `$$(` can be refused by the harness's removal-safety check although nothing is deleted: write the file with the Write tool and run it with a short plain command. Why: the check cannot parse the quoting and refuses the whole command. Case: seen by three sessions in one day, each lost a round to a refused write.
- A probe that reproduces a race must copy the real test's last step before it rules a hypothesis out. Why: a probe that leaves out what the test does just before the failure shows a clean zero and falsely rules the cause out. Case: a kill-window probe showed 0 of 40 until it made one connection right before the kill, then 6 of 20.
- Before a falsify run, count each mutant anchor in the target file (`grep -c -F`): falsify-one.sh refuses an anchor that matches twice. Why: a twice-matching anchor wastes the run and the prediction. Case: a seat command had the same `if not isinstance(patch, dict):` line twice.
- A falsify prediction that says a check "stays green" must be derived from the planted data, not from the field name. Why: a different check can fail on the planted value. Case: a mutant with no string guard also failed the query "12" because the planted number 12345 contains it.
- When the original builder session is recycled, its READ's reader may build the fix round if a different, never-involved session does the delta READ; the seat states that on the row. Why: the reader already holds the context and the independence rule only needs the second reader to be new. Case: a fix round after a READ PASS with findings.
- A READ that finds a fail-open path in a guard (a crash lets the command through) is reporting a class, not a row finding: file the class once for the human and feed every later fail-open finding into it. Why: row by row each one looks small, and the class stays open. Case: a 3.5 MB timeout and a parser crash were both fail-open and were filed as one class.
- A tool-call hook used as a gate fails open by default: a crash, an exit code other than the blocking one, or a run past its timeout lets the call through, whatever its code meant to decide. So the gate needs both parts: the hook entry set to block on failure, and code that refuses on every internal error. Why: a gate with only one part still has holes. Exception handling inside cannot catch an import error or the timeout kill, and the setting cannot see a crash it does not hear about (a sub-check that dies silently reads as "nothing to refuse"). Case: an audit of a key guard found 11 error paths ending in allow; two of them logged nothing at all (a sub-check killed with no output; a lookup tool missing, so a whole list was dropped).
- A stand-in root made with the default temp folder makes that temp folder an ancestor of every protected stand-in path, so a probe that uses it as its working folder or destination is refused for the wrong reason; make the root in a folder no probe path uses. Why: refusals were inflated until the root moved. Case: a guard READ, 12-12.
- A mutant gate that itself runs the falsify script (a READ of that script, or a probe scoring sub-mutants) must unset the failure pattern it was given, and every mutant gate is run once on the unmutated code first, under the exact same memory cap and environment. Why: an exported FAIL_RE reached the inner runs so every inner red read as "no failure line", and a 4 GB address-space cap broke a threaded suite so every mutant looked killed; both rounds were void and only a baseline run shows it. Case: two void mutant rounds in one READ day, each caught by its green-baseline check.
- 2026-12-12: A check rule that links two parts of one command (names one part makes, another part reads) is replayed against recorded real calls BEFORE its green is reported: attack-shape tests prove only that the attacks are caught, never that unrelated commands stay open (a "lister + any substitution + any reader" link passed every case and refused 16 real calls; a tight link, pipe/substitution/list file, refused none).
- 2026-12-12: A reader started through the kit's reader-start command gets the row's builder STATUS file injected (results, mutant scores, replay flips), so it is anchored before it reads anything; start a reader with a plain prompt naming only its contract until orient-read leaves STATUS out.
- 2026-12-12: A probe or replay that copies a test file's setup by line range can skip the lines that point it at the stand-in root and write into the real protected folders; every harness imports one setup helper that refuses (before any write) unless every protected path resolves under the stand-in root.
- 2026-12-12: A replay of real calls that reports 0 flips is a result only after a sanity feed (a few calls the probes show flipping) goes through the same replay script and the same two trees and does flip. Why: a wrong import path or tree makes both sides identical, and that reads exactly like "no new refusals".
- 2026-12-12: A guard rule that trusts a pipeline stage as harmless "data" by its program name is open through that program's options and redirects (an option that reads the files named in its input, output into a process substitution that runs it); trust by name plus an allowed option set, never by name alone. Why: one READ found a plain key-file read and a body-runs-as-shell case, both passing every check, behind programs on the data list.
- 2026-12-12: A checker that drops text it judges harmless (a comment, a here-document body, a quoted string) is attacked on where that text ENDS and on how the real interpreter re-reads it, each confirmed in that interpreter, not only on what it contains. Why: three fix rounds each narrowed "what is inside" and each left a bypass at the edge. Case: a shell guard's comment cut treated `)#` and `\ #` as word starts; its "a body with no $ runs nothing" shortcut missed that a backslash-newline joins the end marker, so the next line runs; an allow-list of `$(` content missed `${x@P}` and `$[x]`, which run a `$(` built at run time.
- 2026-12-12: When a fix adds two rules that each close the same hole, a mutant of either one survives and looks like a missing test. Before predicting a kill, ask what else in the code already covers that case; if the answer is "the other new rule", keep one and delete the other, rather than writing a contrived case to save both.
- 2026-12-12: `git -C <subfolder> archive <sha>:<path>` archives nothing and exits 0 (a pipe into tar stays green even under pipefail). A test that loads an older version from git must archive from the repo top and then check that a known file came out; otherwise its comparison runs against an empty tree.
- 2026-12-12: "The new reader drops only what the old one dropped" does not prove no regression when the new code also ADDS text for the checks to read: any check over the whole input that an added line can turn off (an exemption word anywhere, a directory change, a global replace) lets a line the old code refused pass. Why: a fix kept every old line, yet two refused commands passed through text it added. Case: a command guard that judged a here-document body as extra words; the body's text `cd /tmp` and `| wc` changed how the real lines were read. Judge added text as a separate view and refuse if either view refuses.
- 2026-12-12: A differential fuzz that reports 0 flips counts only after it finds the known flip on the commit that had it. Why: random line pools rarely assemble a 10-line shape, so their 0 is silence, not proof. Case: two random generators found 0 on the broken commit; seed-and-mutate from the known failing shapes (1-3 random edits each) found 18 in 400, then 0 in 3,000 on the fix.
- 2026-12-12: An "also judge it the old way" safety view must make every checker read the input the old way at the place it reads it, not hand every checker one text read the old way up front. Why: a checker that transforms the input first (pulling code blocks out, then stripping) re-reads text the up-front reading never saw. Case: the old reading over a checker's transformed text dropped a line that the new up-front view kept; the old code refused, the new one passed, until the view switched the strip function itself.
- 2026-12-12: A case-table test runner catches an exception per case and records it as a FAIL line, never lets it abort the run. Why: a mutant that crashes the code under test then stops the whole file, so it is scored red by the crash (a wrong-reason red) and every later case goes unchecked. Case: a guard's "top level must be an object" check, switched off, crashed on a list and hid that a string at the top level now passed; with per-case catching the mutant showed 2 assertion FAILs + 1 crash FAIL.
- 2026-12-12: Before comparing two prototype designs by their replay cost, label each real refusal inherent, by-rule or prototype bug. Why: a first cut's refusals were mostly its own reader bugs (51 of 64), so raw counts ranked the options by bug density, not by design.
- For a "no regression against the installed version" claim, run a generated-input comparison (old vs new decision side by side) and check each flip in the real program, with the reversed pair as its sanity run. Why: hand-written shapes and a replay of real inputs can both show zero while a combination of two harmless-looking parts regresses. Case: 2026-12-12, a guard check had 0 flips over ~4,900 real inputs and passed every own shape; a 4,000-case fuzz against the installed version found 8 flips the real shell confirmed, all one glued-line shape.
- When a checker judges several readings ("views") of one input and refuses if any refuses, a mutant that survives usually means another view also refuses every existing case, not that the code is dead: find an isolating input by running the mutated copy side by side with the unmutated one on generated inputs, then confirm each hit in the real runtime, and confirm the hidden action reached the protected target there (a later state change such as a folder change can make a hit false). Why: guessed inputs kept landing on cases two layers both caught. Case: a guard fix round where 5 mutants survived a reader; side-by-side fuzzing plus a relative-path variant gave each its own killing test (12-12).
- Predict a mutant's failures against the text the mutated code really receives, not the raw input: a check that runs after other steps (a heredoc stripper, a keyword skip) sees input they already changed. Why: three of 24 mutants survived against their written predictions because an earlier step did that code's work on every test case. Case: 2026-12-12, a command allow-list's heredoc, redirection and empty-program handling each mattered only for a shape no test had (a data heredoc, words after a redirection target, a wrapper alone); a case per real shape killed each on the rerun.
- A mutant that switches off a whole extra view and goes red only on instrumentation tests (counters that the view's helpers were called) shows the view runs, not that any decision depends on it; report "no decision changes" plainly, so a by-construction guarantee is not mistaken for a tested one (2026-12-12 delta READ).
- A gate that decides WHETHER a stricter check runs must read its input the way the checks it guards read it (after quote removal, path normalisation, cwd), never as raw text. Why: every spelling the gate misses but the shell still reads turns the stricter check off. Case: 2026-12-12, an allow-list ran only when the raw command held a protected name; a quote pair inside the name, a ./ in a path, or a path relative to the working folder skipped it, while the plain-name form stayed refused.
- When a file of test cases holds shell text, write it with the file tool or a script, never through a shell heredoc. Why: a case line equal to the heredoc's end marker ends the heredoc early, and the shell then runs the remaining case lines for real in the working folder. Case: 2026-12-12, a probe's case file ended at a case that itself contained an EOF line; the rest ran in a shared checkout and left a stray file (placeholder targets, so nothing real was hit).
- A replay of recorded calls that leaves out part of each call's context (which project or session it came from) can turn into false regressions; before reporting a flip, re-judge it with the call's own context, and attribute each remaining flip to one change by re-judging it at each change's own tip. Why: 7 of 12 replay flips on an install check vanished once each call got its own project back.
- When two redundant pieces (checks, views, rules) are each shown safe to remove alone, test removing both together before dropping both. Why: each can cover the other, so 'adds nothing' holds only pairwise. Case: 2026-12-12, two extra readings of a command each lost 0 refusals in 3,000 fuzz lines when removed alone; removing both lost 10.
- Replay real inputs right after the first green, before mutants and before the hand-off: a stricter check's first cut can cost far more than its tests show (308 real calls newly refused, most from treating 'my parser gave up' as 'dangerous'), and every cost fix after mutants means re-running them. Provenance: key-guard fix round, 2026-12-12.
- Assemble the install train BEFORE the human's yes: riders that each passed READ are merged onto one branch, audited by a non-assembler and checked against the installed version (fuzz + real-call replay), so the yes becomes one merge; the train also surfaces design conflicts between riders (two rows each building the same view their own way) that per-row READs never see. (era-38 seat, 2026-12-12)
- To find which test writes a file when no syscall tracer is installed, run the suite under a small launcher that adds a Python audit hook (sys.addaudithook: open in a write mode, remove, rename, mkdir) and rewrites every `python -I X` child it starts into `python -I launcher X`, so the hook follows the whole process tree and records the writing file:line. Why: a static read lists every possible writer, but only a recorded run shows which ones fire on every run and which only on errors. Case: 2026-12-12, one full suite chain (8 files, nested child processes) was audited in about 90 s; exactly one writer was found, and the 3 conditional paths were told apart from it.
- A 'the shared log did not change' proof needs a quiet window and per-run ids: before hashing, wait until no other session's run of the same suites is active, and have the test print the ids it wrote to its moved log so any line that still appears can be attributed. Why: sibling sessions running the OLD test code write the same kind of line about once a minute, so a changed hash proves nothing about the fix. Case: 2026-12-12, two runs showed a changed hash with foreign ids; a waiter for 3 quiet checks 20 s apart gave a byte-identical run.
- A bash oracle ("does the shell really run the hidden action?") must observe through a channel the command under test cannot redirect: have the action append a marker to a file outside the working folder, never read stdout; and when rewriting test commands for the oracle, apply broad rewrites (a directory prefix) before specific ones that insert paths under that same prefix. Why: an action inside a heredoc body written to a file sends its output into that file (stdout oracle says "runs nothing" for lines that run), and a later prefix rewrite mangled an inserted cd target so the action ran from the wrong folder (false "runs"). Case: two oracle faults found mid-READ; every affected line re-run, no verdict changed.
- A mutant runner that reads its anchor through command substitution (`old=$(jq -r .old ...)`) loses the anchor's trailing newline: anchor on text that ends mid-line or takes the next line, and replace a deleted block body with `pass`. Why: the stripped anchor matched twice (nothing applied) and a deleted only-line left an empty block (a syntax error scored NO RESULT). Case: 12-12, two of 31 mutants void until re-anchored.
- A rule that refuses a command word as "cannot be known" because it holds a variable must first read the variables the same command line sets to fixed values (every value each may take), and only then call the rest unknown. Why: real commands set a folder once and use it many times (`D=<path>; tool add $D/x`), so the strict reading refuses ordinary work that the test cases never show. Case: a write-target check refused 14 real "add a work folder under $D" calls in the replay of recorded commands; the fix resolved line variables and kept refusing names with no fixed value.
- A reviewer who sorts a fuzz refuse→pass flip as "harmless" must prove it harmless for the CLASS, not the found line: rebuild the flip with the worst payload in the slot that changed (a substitution used as a script word, option value or redirect target, not the harmless body the fuzz drew), run it in the real shell on a canary, and only then call it a parse fix (a guard reader passed code-from-stdin for two review rounds because the fuzz instances had harmless bodies).
- A session measures its own fill with `ctx-fill.py` and NO session argument (it reads CLAUDE_CODE_SESSION_ID); never pass the id of the newest transcript in the project folder, which with several sessions running is usually another session's. Why: a borrowed transcript gives a believable but wrong fill, so the seat plans recycles on it. Case: a builder reported 63K-111K across three hand-offs from a sibling's transcript while its own was 75K-171K; the fill-guard caught the third send.
- A row that adds a new code folder (a spike, a second platform) must expect the whole-tree guard scans (version source, empty catch, text roles…) to walk into it: run the full gate before calling it green, and narrow any skip to that one folder by path, proved by a planted file just outside it going red. Why: three guards went red on a throwaway folder; a skip of the whole parent would have hidden the real app later. Case: a Linux test-window spike next to a Windows app (2026-12-13).
- A fix that turns an input a check treats as unknown (and refuses) into one it reads as known must first list every other way the input can change before it is used, and add a case for each. Why: narrowing a deny-by-default trades a safe refusal for a reading that is only as complete as that list. Case: a command guard learned to read a shell variable through its NAME= assignments to stop false refusals; loop variables, `printf -v` and similar setters then carried a protected path past it, until the builder enumerated the setters and made any other use of the name unknown again.
- A test that walks a folder tree to scan files names the folders it expects and asserts each gave it at least one file (plus a floor, never an exact count); its root comes from one shared helper. Why: a scan rooted at "the folder holding marker file X" shrinks without a word when X moves, and a count floor like ">50 files" still passes with half the tree gone. Case: moving an app into a subfolder would have dropped the top-level texts, scripts and the shared version file from four scans that kept passing; a before/after table of every scan's inputs, made by emulating each filter before the move, found them.
- A rule that lets a cheaper reading lift a refusal only when a list of text triggers is absent is still a member list: prove the list complete by construction, or keep the strict reading always on. Why: each independent read of a code-text reading found a new quoting form the list lacked (backtick pairing, then heredoc delimiters, then q{}/%q/regex quotes and a misread program name), three rounds in one night. Case: a command guard's code-body reading, stopped after its third broken read.
- A RED run must also show every "must stay refused" case refused on the base; one that the base already lets through tests nothing and is ill-formed. Why: a build round's RED had 3 such cases hidden among 70, caught only because the RED counted both directions.
- When a command a session types is a shell function or wrapper (check with `declare -f`), an option table for it is the union of every program the wrapper can run, with unknown or conflicting options treated as unsure. Why: a session's `grep` ran one of two different greps whose options take different values.
- A path-scoped rules file (`.claude/rules/*.md` with `paths:`) loads from the `.claude/` of the tree the session started in, matched from that tree's top, so a session started in a worktree loads the worktree's own rules; prove a `paths:` change by reading one matching and one non-matching file in such a session and watching which rules text arrives. Why: a folder-move READ saw the branch's new patterns load and main's old ones not, while the project overlay still said worktrees load no rules. Case: a verifier session, 2026-12-13.
- After a train installs, every in-flight row built on the old main trial-merges with the new main and runs its fuzz there before GREEN-FINAL: a merge with no conflict in the code file can still crash when an installed rider removed a name the row calls. Why: a fix merged onto a new install with no code conflict crashed on a third of its fuzz lines (a removed list), caught only by the builder's own fuzz.
- Write a READ's END RULE against what is LIVE (installed main) plus the named shapes, not against an earlier never-installed round: a later round that loses a spelling only that round refused then blocks a candidate that is strictly safer than live. Why: a fourth delta READ failed a candidate on two such spellings that live main also passes; the seat had to override its own rule.
- When code moves into a new compiled library (a shared core split out of an app), list every check that reads COMPILED code (reflection over an assembly, IL or binary readers) and point each at the new library too; source-text scans get extended by habit, but a compiled-code check finds its assembly through one type reference and goes blind without a word. Why: the moved code still ships in the same process, so the guard's promise is broken while it stays green. Case: 2026-12-13, a split extended every source scan to the new folder; three compiled-code guards still read only the app, and a planted driver class passed all of them until the verifier tried it; fix: one list of the program's assemblies feeding every such guard, plus a test that the list covers every own assembly the app loads.
- A reader start command (orient-read) must not inject the row's evidence-folder STATUS.md or any builder handover note: two fresh readers in a row received the builder's design narrative unasked, so swapping readers could not restore independence; inject only the brief and the banner, and a seat that adds a resume note to a brief removes it before the READ. Why: a reader anchored on the builder's reasoning confirms instead of falsifying (seat, 2026-12-13).
- An install check for a guard that runs as a blocking hook times every call against the installed version, side by side in one run, and re-times the slowest calls alone: the hook's timeout plus block-on-failure turns a slower guard into refusals of real work. Why: decision checks (fuzz, replay) were clean while slow calls took about twice as long and one real call crossed the timeout, which no READ had measured. Case: a guard train held before install.
- Build a hand-resolved conflict's expected file from `git merge-file --diff3` (base side shown: an empty base proves pure adjacent additions), not from `git merge-tree`'s conflict text, and prove it by applying the rider's own patch with `patch` to the train's copy. Why: merge-tree aligned the same hunk differently and its union dropped two blank lines. Case: a guard train's union of two added function blocks.
- Count a guard's real impact from session transcripts, not its refusal log: a log line is a real refusal only when a transcript holds the error result of the same tool within seconds carrying that line's id. Why: test runs, fuzzers and replays write to the same real log (over 90% of a week's lines), and a loose id match counts sessions that merely printed the log. Case: a week's 604 lines held 35 blocked calls.
- A fuzz flip from refused to passed is proven false only by an oracle that does not share the changed code (the shell's real word expansion plus the real program run against unreadable canary probes), and a flip that really reaches may be an OLD gap unmasked: judge the reaching call alone on the base before calling it a regression. Why: the base refused some lines only for the false reason the fix removed, while the dangerous call on the same line already passed there. Case: 2026-12-13, 188 flips, 183 proven false, 5 really walked, and each walking call passed on the base alone.
- When a change moves code into a new library, a reader rebuilds by grep the list of every check that reads compiled code (type lists, IL walks, PE reads) and plants one forbidden item in the new library per check; a meta-test that "catches private lists" by text patterns gets a mutant on a route its patterns do not name. Why: guards that reflect over one assembly go silently blind to the moved code, and a fix that adds the library to the guards it was told about misses the one nobody named. Case: 2026-12-13, the first fix covered 3 of 4 blind checks; a planted machine-hive string in the new library passed the fourth; the follow-up meta-test caught an IL walk but not GetExportedTypes().
- A test that pins a cadence (every N seconds) counts enough ticks that the neighbouring paces (N-1, N+1) give a different count; a window where they agree lets a wrong pace pass. Why: "3 reads in 9 one-second ticks" holds at a 3 s and a 4 s pace alike, so a falsify mutant moving the pace survived. Case: 2026-12-13, a refresh-pace test survived a 3 s -> 4 s mutant; 12 ticks (4 reads at 3 s, 3 at 4 s, 6 at 2 s) killed it, and an older test with the same 9-tick window still passes the wrong pace.
- When a security fix teaches a guard to read shell text more cleverly (trust a variable's written value, skip a heredoc body), the reader must also apply the shell's own rules for what it skips: names the shell sets itself (`$_` is empty right after `_=x;`) and quoted delimiters that hold spaces or operators. A regex that stops at a space cuts `<<'E F'` short, and the hole reopens. Prefer a root cut (read nothing after the first `<<`) over a better parser. Case: 2026-12-13, a board-guard fix passed its own suite but let 3 shapes reach a board that the old guard refused, each proven by real bash on a stand-in; the delimiter shape survived one fix round and closed only with the cut.
- A survey for a row that adds a new project or folder greps the test suite for repo walkers (anything that lists every project file or every tracked file) and names each one it will turn red, so the seat approves those test lines before the build. Why: such a guard fails on any new project by design, its fix is a test edit outside the fence, and found at the final gate it costs a second full gate. Case: 2026-12-13, a new library tripped a version-file walker found mid-build and a publisher-name scan found only by the final gate; each needed its own approval and the second one a gate re-run.
- A proof that real bash reaches (or never reaches) a protected place counts a path that is a PARENT of that place as reached, because a recursive copy, find or tar given the parent walks into it; and the proof must go red on a sanity set (lines a known-broken build lets through) before its green counts. Why: a recorder that counted only paths inside the place reported 0 reaches on 184 lines where the broken build really reached one. Case: a command guard's fix round, real-bash flip proof.
- When one row widens a meta-guard (a test that checks how other tests read code) while a sibling row adds new tests in parallel, each passes on its own base and only the combined tree goes red; merge the guard-widening row first, or run the seat gate right after the later merge and route the fix to the adder. Why: a seat merged two individually green rows and main went red on exactly that pair.
- A reader recycled onto a row with the reader start command gets the builder's STATUS file pasted into its first prompt, so every reader is anchored by the builder's claims; recycle readers with the plain orient start and send the contract by message, or have the reader state the exposure in its verdict. Why: two readers in one night started already holding the builder's summary.
- A CPU measurement that needs a quiet machine is stopped by OTHER projects' sessions on the same PC, which a seat's no-gates order does not reach; before opening the window, ask the other seats for a hold time and check the whole-machine load, not only your own team's runs. Why: a 43-minute batch stopped after its first run at 42 % busy from another team's replay jobs.
- When you predict a mutant that reverts one rule of a guard while a plant is in place, count the guard's own self-test rows for that rule: they go red too, so "the plant is unseen again" shows as the real-tree test passing, not as an all-green run. Why: a fix round predicted "all green" for three revert runs and got 1-2 self-test reds in each. Case: a source-scan guard with one synthetic-tree row per switch-off form.
- A landing or READ check of a branch that adds a test file also checks that the suite runner (the chain file or discovery pattern) actually picks the new file up, and runs it by hand if not. Why: a test file the runner never lists stays green in every normal run while proving nothing, so a guard can rot unseen after it lands. Case: 2026-12-13, an old branch's new advice test file sat outside the chained runner list; it passed by hand (33 cases) and went red 8 times on the base without the change, but no normal run would ever have run it.
- A mutant kill case can pass for the wrong reason: an older, unrelated check may already refuse it, so the mutant survives with the kill case in place. Run the mutant again after adding the case, and build the case from a form the older check cannot read (here a `cd -- /` where `cd /` was followed by the old folder tracker). Why: a kill case written by reasoning alone left a survivor in place (2026-12-13).
- 2026-12-13 (seat): kit scratch evidence folders of rows idle ~a week get swept, so a paused row loses its plan and READ verdict; a seat resuming a row rebuilds its state from the git branch, and a brief that points at scratch for the approved plan should copy the plan onto the branch or board.
- A test that stands in for a killed process must use a separate process that really dies, never an in-process object disposed early: disposal cleans up exactly the leftovers under test (a socket file, a lock), and a helper like flock(1) hands its lock to its child unless told not to (-o), so killing the helper leaves the lock held. Why: both made a stale-lock test fail for a reason that was the fake, not the code. Case: a one-running-copy lock + socket test, 2026-12-13.
- A guard that refuses switch-offs of a compiler check by matching text is beaten by constant folding ("CA" + "1416"), MSBuild indirection ($(Prop), XML char refs, a later reset, target-time item removal) and files the build reads by itself (.csproj.user, Directory.Build.rsp): prove such a guard with real builds carrying a canary call, and prefer an effect check (build the project as it stands plus one canary file; it must fail). Reader, 2026-12-13.
- The file-writing tool decodes a typed \uXXXX escape into the character, so a test meant to feed an escaped JSON name got plain letters and proved nothing; build the backslash at run time ((char)92) and check the test list shows the escaped rows as distinct. Reader, 2026-12-13.
- 2026-12-13 (seat): a small row handed to a builder by message alone has no brief file, so the fresh reader started with orient-read finds no contract; write a brief file for EVERY row, even a two-line one, before the assign message.
- 2026-12-13 (seat): two builders sharing a seam got a seat ruling, then a correction, while one had already switched to the first ruling; the messages crossed and could have split the seam two ways. When a seam ruling changes, send ONE final message to both builders that names the shape and says it overrides every earlier one, and save it in the ruling file.
- A generated shell script meant to run as root is tested by running the very same text with a real sh as a normal user, against a synthetic root folder and a fake system tool placed first on PATH, both baked into the script by the generator (the real run bakes / and the safe PATH); assert the whole tree before and after, twice for apply and twice for undo. Why: string checks on a privileged script prove nothing about what it changes, and a real root run is never allowed in tests. Case: 2026-12-13, a modules-load step: the tree snapshot caught that the fake left kernel folders behind, and seven mutants (keep without a chip, undo that removes nothing, rewrite when unchanged, overwrite a foreign file) were each killed by the predicted test.
- A mutant that survives "by design" (the argument: this token can never do X) is a claim, not a result: prove it with the real program before writing it down, or add the kill case. Why: the argument rests on what you believe the program does, and versions change it. Case: a guard's cut listed a shell expansion token as harmless because it "runs nothing by itself"; the installed shell's newer version runs a command inside it in the current shell, a later review showed a real read through it, and the survivor note had to be retracted.
- A guard that scans source files must scan what the build really compiles: ask the build tool for its compile list (e.g. dotnet msbuild -getItem:Compile) before writing the exclusions; a rule like "skip any obj/ or tests/ folder" or a lower-case-only *.cs match left committable code unscanned (nested obj/ and .CS ARE compiled). Why: the reader found such files built clean past every check; a 30-second probe would have shown the real list.
- A mutant run whose only failure line is a compiler error is NO RESULT, even when the falsify driver scores it killed: a failure regex that includes compiler errors (needed to catch a broken build) cannot tell "the test caught it" from "the mutant never built". Grep each killed mutant's output for compiler errors first and redo any such mutant so it compiles. Why: a malformed replacement (it left a name undefined) was scored killed for a tray-list mutant; only reading the output showed no test had run. Case: reader session 2026-12-13, caught before the verdict was sent.
- A resource that several callers share but that keeps its FIRST caller's settings (a status line, a label, a handler) must be tested with each caller going first: a failure probe that always opened on the same screen hid a broken second-caller path (the mutant breaking it survived until the probe started on the other screen). Why: READ of a lazy-load change, 2026-12-13.
- A test that must seed real files at a RELATIVE path (to prove code never acts on one) puts them where the test run started, which is often the build output inside the repo; tests that walk the repo then enumerate those folders mid-delete and fail at random. Use a drive-relative path (Windows "C:Users\…\Temp\x": not fully qualified, so every guard treats it as relative) that resolves into a temp folder instead. Why: a repo-walk test flaked on a folder another test was deleting.
- A guard against DELIBERATE evasion (switching a compiler warning off by any trick) has no last round: each independent read finds a new trick (five rounds in one day). Set a stop rule after the accidental forms are closed: later deliberate-evasion holes become named limits in the guard's docs, not new builds, unless the human reopens it. Case: a shared-library platform-warning guard, 2026-12-13.
- Before writing into a shared toolchain folder (an SDK's import folder, a global package cache), even gated by an env var and removed afterwards, ask the seat: sibling sessions build from it at the same time. Case: a build-guard READ's probe, 2026-12-13.
- A guard that text-matches source files must decode each file the way the real compiler does, and a reader proves an encoding hole with the gate's own toolchain: the same non-UTF-8 file was a compile error under one platform's SDK and a clean build under the other's (code-page fallback), while the guard's UTF-8 reader saw only U+FFFD. Why: a byte 0xAD read as an invisible soft hyphen hid a warning switch-off past every check, and only the second platform showed it. Case: reader session 2026-12-13, a build-warning guard.
- A new status note that reuses an existing sentence can print it twice in one view (the status line above already says it in the same state): a reader checks every new text against what that screen already shows in each state, not only the states the pictures cover. (2026-12-13, a READ)
- A hook's cost to real work cannot be read from session transcripts (no PreToolUse duration is recorded): replay every recorded call through the hook version that was live at its time (its logs redirected), re-time the slow ones alone (best of 3), and match each refusal to its call by an id the hook prints, taken from the FULL message (a truncated field drops an id printed at the end).
- A mutation gate that chains two test runs must fail when EITHER run fails: scoring from the last command's exit code printed the failing test line yet scored three killed mutants as survivors (found at the builder's own scoring, rerun fixed it).
- An audit of what the human originally asked for can only use what was written down: session transcripts expire (about two weeks here), so asks given only in chat leave just the seat's paraphrase. The seat records each new ask word for word in a dated file when it is given, and the auditor names every source it could not read. Case: a feature audit, 2026-12-13, where one named spec was found nowhere.
- A unit pin for a state that production code produces (a window moved by a fit, a value written by a pipeline) must take its inputs from that production function, never from hand arithmetic: a pin computed by hand matched the builder's mistaken model and stayed green while the real state failed; a reader's probe that drove the production function went red at once. Readers: for every "after X happens" pin, check where its coordinates come from. (READ of an overlay-parking fix, 2026-12-13)
- Evidence pictures meant to show different variants (themes, states, sizes) must differ: hash them before judging the look, since byte-identical variants mean the switch never took. Why: a theme applied before the window opened was replaced by the theme in the saved settings, so the "dark theme" pictures were copies of the default ones and showed nothing about it. Case: a reader found two pictures per variant with the same hash and rendered the missing variant itself by writing the theme into the test's settings file first (2026-12-13).
- A picture golden with a pixel-count tolerance absorbs a deliberate visual change that stays inside the tolerance: after any change that shows in that picture, measure the diff and re-take the golden, or it keeps passing on a stale image with almost no margin left for the next change. Why: a label made brighter changed 231 pixels against a tolerance of 238, so the golden still passed without a re-take, and nothing told anyone it was now stale. Case: a reader's pixel diff of the golden against the trial frame (2026-12-13).
- Score a filtered test run by the runner's own per-test marker (xUnit `[FAIL]`, with a name pattern that allows digits) and cross-check the name set against the summary count, never by the console's "Failed <name>" lines. Why: those lines interleave with the runner's and can glue onto another line, so a line-anchored regex misses a red and a lazy one swallows stack-trace text. Case: 2026-12-13, a builder's falsify driver mis-scored 2 of 12 mutants on its first pass (counts right, names wrong); re-scored from the saved logs.
- A reader's orient step that passes `ctx-fill --window` read from the env block can state the wrong window: a session launched with a `[1m]` model shows no 1M marker there, so it reports 200K marks. Run ctx-fill without `--window` (it reads the launch argument) and quote its `window` line. Why: a reader reported 200K/120K marks at READY until the seat corrected it.
- A per-check cost pin measured on an off-screen test window can exit at the first geometry test and never reach the branch a change makes common; measure the new branch itself (fake the geometry, keep the expensive native calls real) before calling the cost unchanged. Why: a reader found a 100x per-check cost the builder's cost test could not see.
- **When code is copied (not moved) into a new program, port its tests onto the copy in the same change.** Why: the original's tests keep passing while any check in the copy can be deleted unseen, and a later step that removes the original takes the only tests with it. *Provenance:* a kit project's security READ, three mutants removing a copied module's fail-closed checks survived with the whole suite green; the fix round ported the tests and killed them, 2026-12-14.
- **A check that something never happens (no reload, no write, no message) must watch for longer than every delay the code under test can wait before doing it.** A wait that ends inside the code's own pause sees nothing either way, so a mutant that removes the guard and acts late passes that check. *Provenance:* a self-reload feature waited 15 s for the user to stop typing before reloading; the probe also looked for 15 s, and a mutant that reloaded over typed text survived that one check until the probe waited 25 s, 2026-12-14.
- **Stopping a command that runs a script-based child (git subtree, a shell wrapper) must kill the child's whole process group and wait for it before any clean-up.** Why: killing a subprocess ends only its direct child; the script's own children keep running and finish their writes after the clean-up, so a command that reported "backed out" had moved the main branch. Test it with the real child running at kill time, not a stand-in that dies at once. *Provenance:* a kit project's copy-install command, 2026-12-18: an independent read reproduced the moved branch with real git at 20-50 ms kill timings.
- **A command stopped by a signal must describe what it left from the state it reads after the stop, never from where the signal landed.** Why: a stop handler that prints "back where it started" is right only for the code path that undid the work; a signal that lands after the work finished, or during the clean-up, gets the same false line while the work stays done and the temporary files stay behind. Keep a record of what the run did (and whether an undo ran and checked itself), read the repo again in the handler, and make the clean-up finish even when the signal interrupts it. *Provenance:* a kit project's copy-install command, 2026-12-18: an independent read landed a signal just after "done" and inside the temp-folder removal; both printed "back where it started" over a finished install and a 4 MB leftover.
- **Before spending a limited live check on another machine, prove with a trivial command that the remote environment can run the tool at all.** Why: a login over ssh can lack what an interactive session has (here the host's interop to its Windows side), so the tool failed at a line the change never touched, and that one allowed call proved nothing about the change; a second, environment-fixed call then matched base byte for byte. *Provenance:* a verifier's single permitted remote run in a kit project ended at an unchanged line, 2026-12-18.
- **Write each mutant's predicted red tests before running any, and treat a mutant you predict to SURVIVE as a missing test: add the test first, then run the set.** Why: naming the exact failing tests forces the question "which test sees this change at all?"; a predicted survivor found on paper costs one test, found after the run it costs a second round and leaves the first record weaker. *Provenance:* in one kit project session two prediction tables each showed a survivor before any run (a check using "is a file" where the guarded loader counted any entry at the path; a folder removal that never met a non-empty folder); both tests were added first and every later mutant was killed exactly as predicted, 2026-12-18.
- **A check that decides which folders a commit touches runs `git diff --no-renames`.** Why: with rename detection (git's default, or `diff.renames` in the repo's own config) `git diff --name-only` lists only the new name of a move, so a commit that moves a file from outside the allowed folder into it passes a "this folder only" refusal. *Provenance:* a kit project's security-fix tool accepted a move into its folder in a READ probe; `--no-renames` lists both paths and the refusal fired, 2026-12-19.
- **Parse `git status --porcelain` line by line from the raw output; never strip the whole output first.** Why: each line starts with a two-letter status whose first letter may be a blank (" M file"); stripping the output removes that blank from the first line only, so slicing `[3:]` drops the first letter of its path ("pp.txt" for app.txt) while every later line reads right. *Provenance:* a busy-checkout message named a file wrongly in a kit project; a reader found it, and a test pinning the exact path now kills the old parsing, 2026-12-19.
- **A reader's start (orient-read) must load only the contract (brief + banner), never the builder's STATUS or narrative files.** Why: orient-read reuses the builder start script, which injects the row's STATUS.md, so every reader begins anchored on the builder's reasoning and the independence the READ exists for is gone before it starts; the seat worked around it by launching readers with plain orient and sending the contract by message. *Provenance:* hub seat, 2026-12-18/19 (brief.sh:46-52).
- **A mutant that goes red with fewer failures than predicted is a weak check, not a plain kill: find the check that passed, strengthen it, and re-run the same mutant against a new written prediction.** A check that samples "nothing shown yet" at one moment can race an earlier async read and pass under the mutant; time when the thing first shows against when its trigger arrives instead. *Provenance:* in a kit project a mutant that drew a page tag before its data loaded was predicted at 8 red and gave 5, because the "no tag yet" reads ran before a second record read landed; with the first showing timed against the data's arrival the same mutant gave 8, 2026-12-20.
- **When one repo holds two copies of a program, prove each copy's tests import that copy: after discovery, list every loaded module's file and fail on any from the other copy.** Why: a shared test helper that puts a fixed folder first on the import path makes the second copy's tests import the first copy's modules; one surfaced as an import error, but every later test in that folder would have passed while testing the wrong code. *Provenance:* a kit project's own board copy beside its main program, found by a reader's real-tree gate and fixed with a per-folder module-origin probe as the regression test, 2026-12-20.
- **A brief quotes the human only from the stored words file; anything taken from a handover or banner summary is labelled as the seat's own.** Why: a seat's summary mixes the human's words with its own replies to him, and a brief that copies it turns the seat's proposal into a requirement the builder then defends. *Provenance:* a fresh seat put two of its predecessor's stated plans into a study brief as the human's model; the builder found neither in his stored answers.
- **A red run where every test fails because the code file is missing proves nothing about any single test: also run the tests once against a stand-in that loads and returns a plausible but wrong result, and record which tests go red and why.** Why: an import error reddens all tests for one reason, so a test that cannot fail on its own promise hides in the crowd until mutation testing, if ever. *Provenance:* a kit project's seat asked a builder for that second red; 21 of 24 tests failed against the wrong stand-in, and the 3 that stayed green were each explained and covered by a named mutant, 2026-12-20.
- **A test that proves "no network call" by comparing files and refs before and after must also trace every command the code runs and fail on any command that is not a read.** Why: a network read that writes nothing (listing a remote, for example) leaves the before/after listing identical, so the promise holds only for calls that happen to write. Run the tool with its own command trace on and network protocols disallowed, and keep a list of allowed reading commands. *Provenance:* a kit project's read-only start check compared files and refs before and after; a reader's mutant that added a remote-listing call survived the whole suite, 2026-12-20.
- **A screen check for "it stops showing once the item is closed" must close the item the way production does, never build the item already closed.** Why: a fixture made closed from the start can pass on a path production never takes; here the real close changed only the stored record while the built page kept its old status, so the page still showed its warning. *Provenance:* a kit project's page warning passed its closed-item check, built closed, while a real close left the warning on screen, 2026-12-20.
- **A gap the builder already knows of is a failing test or a written ruling, never an "info" line in a green suite.** Why: an info line keeps the gate green while the gap breaks the row's acceptance, and a verifier who trusts the pass line never sees it. *Provenance:* a kit project's guard-narrowing suite printed "opened (listed gap)" as info and passed; the independent read found that very gap among five ways back to the protected data, all REFUSE at base and ALLOW at head, 2026-12-20.
- **To read a merge commit's message (a trailer, a mark) from a path-limited log, use `git log --first-parent ... -- <path>`.** Why: without it, git's history simplification drops a --no-ff merge whose path content equals its second parent's and lists the branch commits instead, which do not carry the merge message, so a marked merge reads as unmarked with no error. *Provenance:* a kit project's study specified `git log A..main --grep=^MARK: -- <dir>` to find security-fix merges; a scratch-repo test showed it finds nothing, while `--first-parent` finds the merge; caught before the build, pinned by a test, 2026-12-20.
- **In a fix round on a branch already pushed for review, bring main in with a merge on top of the pushed tip, never a rebase.** Why: a rebased branch can only be pushed by force, which the guard refuses, so a full gate run on the rebased commit gates a sha that can never be pushed; the way out is a merge plus proof that the gated and pushed trees are identical on every path the gate reads. *Provenance:* a kit project's builder rebased before its fix-round gate, the push was refused, and the result held only by comparing the tree hashes of every folder the gate reads, 2026-12-20.
- **While a seat-merge runs its merged-tree gate, the seat pushes nothing to main; write the board first, then start the merge.** Why: seat-merge.sh pushes its checked sha only at the end (40-70 min later) and refuses when main moved, so one board-note push throws away the whole gate run. Provenance: hub era-54 (2026-12-21), one merge start lost to a board push a minute in.
- **A READ of anything that installs or copies a program rehearses it on a scratch clone of the REAL tree, with the real installer and the copy's own gate.** Why: a builder's toy-fixture test passes where the real tree is red (a live check that would have gone red at merge). Provenance: hub WEB-173 READ (v1-Thoth, 2026-12-20), submitted by the era-54 seat.
- **A command the git guard refuses runs nothing at all, so a `cp`, an edit or a log write chained into the same command silently does not happen.** Why: the refusal reads like one step failed while every step was skipped; a builder lost the gate log it had chained after a refused push. Do the side work in its own command, then check its result. *Provenance:* a kit project's builder, a fix-round gate log, 2026-12-21.
- **Prove a fix for a packaged-program fault in the packaged program itself, beside a control run that still fails.** Why: the packaged form can lack what the test run has (here the runtime's own library list was full under the test runner and empty in the one-file build), so the fix passed its unit test and did nothing in the real file; the control run is what shows the check can see the fault. *Provenance:* a kit project's installer row, a program replaced while running, 2026-12-21.
- **A probe for a crash in a UI hand-over runs the tick on a real separate thread, never on the UI thread or through a pool task it waits for.** Waiting on a pool task can run it inline on the waiting thread; the code then takes its same-thread branch, where a catch-all swallows the error, and the probe says "no error" for a crash the app has. A sign to look for: the state stops updating with no error shown. *Provenance:* a kit project's reader got "no error" twice for a duplicate-key exception; with a real thread the same probe showed it unhandled on the UI thread, 2026-12-21.
- **A stand-in for "a running program" in a test must answer a question before and after the step; "it has not exited" is not proof.** The exit is noticed late, so a program that died at once still reads as running for a moment and the test passes by luck. Copying a system command under another name is one way to get this: where one binary serves many commands by name, the renamed copy quits immediately. *Provenance:* a kit project's two install tests used a renamed `sleep`; 20 of 20 runs were green with the program dead, 2026-12-21.
- **A setting that can be both saved and changed live is tested twice: once started with it saved, once switched to; the two must look the same.** Why: the two paths apply the setting at different moments, so a part made before the saved value is applied keeps the default's measurements, while a suite that always opens in the default and then switches never sees it. *Provenance:* a kit project's new theme with a wider font passed every test by switching, but a start with that theme saved cut a name that fitted after a switch; the reader's probe found it and a start-against-switch test now pins it, 2026-12-22.
- **When every test replaces a seam with a fake, one more test must build the real object behind it, faking only the outside world (a pretend server, a private bus) and with the framework's own start-up done first.** The suite is otherwise green on code that never ran: construction, wiring and clashes with the framework's global state are exactly what the fake hides. *Provenance:* a kit project's app crashed at every start in one mode with 302 tests green, because the test run swapped the real desktop reader out for all of them; a small pretend server then reproduced the crash in a test, 2026-12-22.
- **When a test calls the update function itself, add one test per real trigger that does not call it, and falsify by deleting each trigger.** Why: the function can be right while nothing calls it after a start, a move or a setting change, and a suite that calls it by hand stays green on all of them. *Provenance:* a kit project's layout-fit function had 18 passing size cases, all calling it directly; deleting its call at start, after a theme pick, after a move and after a size pick each left 157 tests green, 2026-12-22.
- **A timer that re-arms itself with "the time left" is tested once on the real clock and real timer, counting its wakes.** Timers may drop the fraction of a millisecond and wake early; the handler then re-arms with almost nothing and spins until the moment arrives. A test with a hand-driven clock never sees it. The fix is to round the wait up. *Provenance:* a kit project's blink woke about 200 times at each blink's end while every hand-driven test was green, 2026-12-22.
- **When a refactor puts a field behind an owner that can be null, a test that reads it through that owner after a release proves nothing: hold the inner object itself.** The forwarder answers "off" because the owner is gone, not because the thing stopped, so the unchanged tests stay green over a leak. Falsify the release again after the move, even when no test changed. *Provenance:* a kit project moved a stop rule out of its host; a mutant that left the rule's timer running passed all the host's old tests, 2026-12-22.
- **Before a status doc calls an old finding "not started", compare its id with the item list of every open brief, and quote the brief's line for each match.** Why: a refresh checks the list against what was merged, so findings already taken into a briefed or half-built row stay listed as free work and can be built twice; a match made from the board's summary alone can also name a row whose brief never mentions the item, which then gets lost. *Provenance:* a kit project's status doc listed 13 findings as untouched that five open rows already held, and the reader's own correction placed one in a brief that did not contain it, 2026-12-22.
- **Prove a written step list by doing exactly what it says and running the full gate, never by counting which tests fail when the value changes.** Why: a test stops at its first failed assert, so "these two tests fail" hides every further line in them that also needs the edit, and the list ends up short. *Provenance:* a kit project's release checklist named two test lines for a version change, "checked" by a bump that made exactly two tests fail; a reader who followed it was still red, because one of those tests held two more version numbers, 2026-12-22.
- **A "nothing changed" check reads its baseline before the event it judges, after a neutral one; falsify every form of that event.** Why: a baseline read after the event already holds what the event caused, so the check compares the fault with itself and stays green, while a mutant of a second form of the event still goes red and makes the guard look proven. *Provenance:* a kit project's flaky "never retried" test moved its start count to after the first bad answer to allow for a crash at start; the reader's mutant that retried that answer was red before the fix and green after it, 2026-12-22.
- **Rehearse a multi-step change with an undo by making every step fail twice, once before and once after it acts, and compare a full listing (links, bytes, modes) with the start each time.** Why: the undo is code nobody runs until the bad day, and a success run plus one made-up failure never reaches most of it. *Provenance:* a kit project's folder switch passed its forward run, while the undo of its first step removed the wrong name and left a stray link; the step-by-step rehearsal (28 steps, 56 failures) found it on its first run, 2026-12-22.
- **When a "this word is gone" scan meets one honest use, allow that exact line, once, and add a check that the file cannot do the forbidden thing; never a whole-file pass, never a renamed word.** Why: a file pass or a new name lets the removed feature come back unseen, while the exact line plus the "cannot do it" check still refuses a second use, and an exception that has gone stale turns red. *Provenance:* a kit project's scan for a removed window feature went red on code that only read the same flag on other programs' windows; mutants for a second read, a repeated line and a setter imported under another name were all caught, 2026-12-22.
- **Never rebase or squash a branch that holds a `git subtree add` or `pull`: merge main into it, land it with `--no-ff`, then compare the folder's tree id with the source's.** Why: a rebase drops the merge that put the files under their folder and reports success, so the folder is gone and its files lie loose in the repo's top; a squash loses the trailer every later pull needs. *Provenance:* a kit project's rehearsal tried all three landings on stand-ins, because the standing "refresh with rebase" rule would have led a builder there; only the merge worked, 2026-12-22.
- **A test that watches a single short event for a race is no guard: repeat the event on hundreds of separate objects, with each watcher staying on an object until its event has happened, and assert the events were met.** Why: one event rarely meets a watcher, so a broken version passes most runs. *Provenance:* a kit project's test of one folder swap let a two-call mutant through; 300 swaps with waiting readers caught the same mutant in three runs of three, about 280 failed reads each, 2026-12-22.
- **Run every command a page tells a reader to type, exactly as printed, from the starting state the page names, before the page ships.** A line assembled from lines that each ran elsewhere can fail on the first try. *Provenance:* a kit project's new setup page said "for an empty folder" and then added a file that did not exist yet; the delta read found it stopped a first-time user at step one, 2026-12-22.
- **A check of words on a screen measures how each word is drawn (how many lines its letters lie on), not only its text and whether the box overflows.** A word broken in the middle inside its own box has the right text and overflows nothing, so both checks pass. *Provenance:* in a kit project's review every check passed on a phone table that showed "pictu / re / only"; the reviewer saw it only by opening the picture, 2026-12-22.
- **A reader of a how-to page types each command exactly as printed, from the exact state the page says you are in.** Checking a line against the program's source passes a command that cannot run there. *Provenance:* in a kit project a new-project page's first line, "for an empty folder", added a file that did not exist yet and stopped a first-time user; the rest of the page was right, 2026-12-22.
- **When a fix turns an unrelated check red, find what that check was measuring before changing either.** A green check can be green because of the neighbouring defect: a scripted drag was cancelled out by the pointer being read a few pixels off, so "nothing jumps" never saw the drag at all. *Provenance:* fixing a stale-width pointer bug in a kit project's page reddened its drag check, 2026-12-22.
- **A motion or timing check that failed while others ran beside it is rerun alone before it is called a fault.** Pages sharing one browser starve each other's animation frames, so "never came to rest" and "did not snap back" appear on code that is fine; the final evidence is taken one page at a time. *Provenance:* a kit project ran its page checks in 3 to 10 tabs at once and got motion failures that all passed one at a time; the real faults in the same run were the ones that failed both ways (2026-12-22).
- **A probe that presses things reports the first press on a freshly opened page on its own, and repeats that from a fresh page.** The first press redraws the page and heals a stale measurement, so a run of many presses reads as all green while the one press every user makes is wrong. *Provenance:* in a kit project 34 of 34 scripted presses landed; a larger data set then showed the first press after opening missed on 1,162 of 1,290 targets, because the width was measured before the scrollbar appeared, 2026-12-22.
- **Rehearse each step of a plan as the session that will run it, the test gate included.** A step that passes for the planner's session can be refused for the one the plan hands it to (identity, folder and permission checks), and the plan then stops at its first real run. *Provenance:* in a kit project a reviewer rehearsed every command of a hand-over as the receiving project but only noted its test gate as untried; that gate refused about 300 tests from the receiving session, 2026-12-22.
- **A judge of made-up facts is checked against one real run: every fact name it uses exists there, and every wrong value turns the real facts red too.** Each wrong fact names the one check it must turn red, and the test requires that every check is hit by at least one. Why: invented facts go stale without a word when the probe changes, and a wrong value that turns some unrelated check red looks like proof. *Provenance:* a kit project's browser check grew from 30 to 75 checks while its test still fed it the old shape; the merged-tree gate found it after 35 minutes, 2026-12-22.
- **A gate handed to other projects is run once from a session of such a project before it is called ready.** A check that knows who is calling can pass only for the maintainers' own sessions; every run made by them is green and proves nothing for the people it was made for. *Provenance:* a program copied into a second project had a green gate from its home project's sessions; the first run from the second project was 305 red of 403, because throwaway test objects were open to home sessions only.
- **A copy landed with `git subtree` is pushed in the same breath as its merge, and its branch is never rebased or squashed (adds to 31).** `git rebase` replays the squashed copy at the repo's top folder, drops the copy's own folder, and still prints "Successfully rebased", exit 0; on a live main checkout that takes the program down. Merge in a throwaway worktree, push from there, then fast-forward the main checkout, so a refused push lands nothing. *Provenance:* tried on a stand-in repo with the real install before the first landing: unpushed = folder gone, pushed first = same tree id.
- **A reader of a plan makes each step fail once, then does what the project's standing rules say to do next.** The step can be right and its failure harmless, while the habit that follows does the damage. *Provenance:* in a kit project a switch plan merged in the live checkout and then pushed; the push refused by a sibling's note was harmless, but the standing "fetch and rebase" rule run after it put conflict marks into the command script three live programs shared; the plan warned about rebasing the branch, not about this, 2026-12-22.
- **After a gate that stops at its first red is fixed, run the folders it never reached before queueing it again.** The red says nothing about the later folders, so a second fault there costs another whole run. *Provenance:* a kit project's merge gate went red in its fourth folder; the reader of the fix ran the eight folders after it side by side, before the 40-minute merge was started again, 2026-12-22.
- **A reader of a change that widens access tries each reach on the old code too, by the old code's own easiest way in, before calling it a regression.** The same attempt is refused by the old code for an unrelated reason, so a plain old-against-new comparison reports a gap that was always there as new. *Provenance:* several reaches looked new in a kit project's permission change; with its own name and one extra folder the session had them on the old code too, 2026-12-22.
- **Nothing moves a shared merge worktree before the lock that guards it is held.** A command chain that runs `git checkout` and then the locking merge script changes the tree under a merge already testing it, and the lock refuses the second run only afterwards. *Provenance:* a kit project's switch plan chained the checkout in front of the merge script; a reader found it before it was run, 2026-12-22.
- **Test an engine that takes any graph or tree on lopsided shapes (one node with hundreds of links, two such nodes joined, all linked to all), and once on the real data of the busiest user, read-only, before it ships there.** A stand-in of the right size with evenly spread links proves size, not shape: a force summed over links grows with the count and overshoots past a threshold the stand-in never reaches. Fix the sum (a limit on the total), not the threshold. *Provenance:* a kit project's layout engine passed its checks and a review on 1,300 made-up items; on a real board of the same size, one item with 403 links threw the picture 1e26 wide. A reader found it in the last review before the update, 2026-12-22.
- **A test runner you write proves each test ENDED and the run itself reached its end; a printed `Ran N / OK` and exit 0 prove neither.** A process that leaves from inside a test or a class teardown can print both. Have the child write an end mark after the runner returns, require it, count a test only at its stop, and give every child files of its own (two paths flattened into one name share them). *Provenance:* a kit project's new side-by-side gate could end green on a red test in three ways; a reader found them before it merged, 2026-12-22.
- **"Nothing changed during the run" compares the modification time as well as the content.** Content read at the start and at the end cannot see a file that was changed and put back in between. A rewrite with the same bytes then counts as a change: say so and accept it. *Provenance:* a kit project's gate passed a tree whose test file was swapped and restored mid-run, 2026-12-22.
- **Test a how-to page with every command in its own fresh shell, and with its files saved wherever the page leaves open.** A variable set "once" is gone in an agent's next command, and a file saved in the repo makes a later step that needs a clean tree refuse. *Provenance:* in a kit project a setup page that worked line by line for its author still held both traps; a reader who had never seen the program found them, 2026-12-22.
- **When a guard refuses a command, look for the same act in your own helper files: stop it there too, and report what already ran.** A guard that reads command text cannot see inside a script, so an earlier run may have passed only because it was hidden. *Provenance:* in a kit project a trial's helper file had set variables that a guard later refused in the open, on the advice of a memory note, which was then corrected, 2026-12-22.
- **A block of commands meant to be pasted whole ends before every manual step, and never overwrites what it keeps for the way back.** A line left for the reader to fill fails alone and the lines after it still run; a second paste replaces the saved copy with the changed state. *Provenance:* a kit project's page, pasted with a value unfilled on a throwaway copy, deleted a pushed branch, 2026-12-22.
- **Before a second copy of a folder lands beside the original, merge main into every open branch older than the original's last move, or check where each one's change ends up.** Git's rename detection follows an old path by content; with two identical targets it picks one, merges cleanly, and the fix can land in the copy while the original stays unfixed, with every test green. *Provenance:* a kit project tried its 15 unmerged branch refs on the merged tree before landing a copy; three branches went to the wrong folder, one of them with no conflict, 2026-12-22.
- **When one shared program runs inside copies that update on their own schedule, test the change against the copy as it is today AND a newer copy against the program as it is today.** The merge is live inside every old copy at once, and taking the merge back meets the copies that already updated; same-version tests are green in both cases. Take the other side's real files from version control, not a stub. *Provenance:* a kit project's row passed its own tests while every copy's inbox would have failed at the merge; the fix covered old copies only, and the independent reader found the reverse direction broken, 2026-12-22.
- **A name matched against a list picks its best match over the whole list first, and only then applies the exclusions; an excluded best match is a refusal, never the next best.** Filtering first hands the excluded name's identity to a shorter or weaker match. *Provenance:* links were left out of a folder list before a longest-prefix match, so a session of a linked folder took the rights of the project whose name it started with; found by an independent read, 2026-12-22.
- **Test an undo by stopping the script at every source line inside its steps, once by signal and once by kill, and compare the folder file by file.** (Adds to 214.) Failing whole steps, before or after, cannot see a stop between two calls of one step, and a killed process runs no undo at all: check that a documented command can still go on from there. *Provenance:* a kit project's folder switch passed its "fails at every step" test; stopping it at 262 lines found one that left the names swapped, and most kills on the way back left no command that would continue, 2026-12-22.
- **A recovery command block is code: run it cut off after each of its commands and pasted again, and from every state the folders can be in, including ones the program never leaves; where it cannot help, it changes nothing and says so.** (Adds to 392.) Run whole and from expected states only, it can stop for good when pasted twice, or write files before it is refused. *Provenance:* a kit project's folder-switch page passed its block once per half-done state; cut after its move command the block could not be pasted again, and in 44 of 49 states without the project folder it changed files before being refused, 2026-12-22.
- **A guard that looks for a marker through a name (`[ -f name/marker ]`) follows links; where the thing itself must be there, also require `[ ! -L name ]`, and try the state where each name is a link to the thing moved elsewhere.** (Adds to 470.) A list of wrong states built from missing, dangling and foreign links never contains that one. *Provenance:* in a kit project a recovery block's new guard stopped 49 wrong states and passed the one with a link to the moved folder, which it then overwrote, 2026-12-22.
- **The line a how-to page gives for a failed step also does what the block skipped after it, and is tried to the block's end state, not only to the command's success.** A refused push retried by hand left the main checkout without the landed files and the scratch folder in place. *Provenance:* a kit project's landing page, 2026-12-22.
- **Before a rule infers what a person has seen from stored writes, read the client's write order and where the field is shown; when neither proves it, make the actor state the intent in the command.** A stamp or marker written by one side says nothing about what the other side had on screen. *Provenance:* a kit project's "never drop an unread reply" rule was redesigned twice (a clock comparison, then a stored marker of the answer) before the plain "the change must say what happens to the reply", 2026-12-22.
- **Before a rule infers "the person has seen this" from stored state, check two things in the running page: that the page shows it in that state, and in what order the page writes.** If nothing stored records the reading, refuse and make the caller say what happens; do not add a stamp that guesses. Why: a page can store a person's answer in two writes, so a command between them copies the old state, and the guess then deletes the very text it was built to keep. *Provenance:* a kit project's board command compared a reply's stamp with the last answer; its tests were green, the real page lost a reply on a slow line and never showed replies on open cards; replaced by a plain refusal, no new field, 2026-12-22.
