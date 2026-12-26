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
   *PRS (2026-12-22):* Before a status doc calls a finding "not started", compare its id with the
   item list of every open brief and quote the brief's line for each match: a refresh against merged
   work alone listed 13 findings as free that open rows already held, and a match made from the
   board's summary placed one in a brief that never named it.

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
    *Seen: 3 (last 2026-12-05)*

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
    *PRS (2026-12-22):* Run `ctx-fill` with no session argument; it finds its own session. A session
    that must find its own transcript greps the project's logs for a string only it wrote, never
    takes the newest log: with several sessions running that is usually another's, and two builders
    reported a believable but wrong fill for their whole run.
    *Seen: 18 (last 2026-12-13)*
    *Home: scripts/ctx-fill.py, reads the launch line; tests/ctx-fill.test.sh (2026-11-14)*
    *Home: scripts/ctx-fill.py, says when the transcript is another session's; tests/launched-window.test.sh (2026-12-22)*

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
    *PRS (2026-12-22):* The READ and the landing check of a branch that adds a test file prove that
    the runner (its chain file or discovery pattern) picks the file up: one such file sat outside
    the list, passed by hand, and would never have run.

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
    run; run gates with compiled-file writes off, so cache files never dirty the tree (see 677).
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
    reshape and fail closed when they are missing (see 676).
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
    the pass line and commit in a separate step (see 677).
    PRS (2026-11-07): `&&` only after the test command's own exit status, or a grep that matches
    the pass line alone; a grep that matches both outcomes commits red code, and after a pipe
    `$?` is the last command's (use `PIPESTATUS[0]` or no pipe).
    *PRS (2026-12-04):* Nor `status && launch` on a shared queue: a status command exits 0 when its
    output says to wait, so the chain launches anyway; check in one command, read the result, launch
    in the next.
    *PRS (2026-12-22):* The same for recording a pass (a READ note, a merge OK): it goes in a
    command of its own, after the gate's literal green line has been read.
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
    *Seen: 9 (last 2026-12-10)*
    *Home: skills/falsify/SKILL.md, mutant "Mutate the guarded value itself" (2026-11-14)*

85. Retired, see 80.

86. **"Every item is covered" comes from a script over the list, never from memory.** Memory
    misses items; loop over the list's real source, print each item with where it is covered,
    and quote that output with its count.
    PRS (2026-11-07): The list is extracted from the final text by a pattern, never hand-picked;
    a hand list missed two SHAs the draft cited.

87. **When a repair pass runs before a check, report the check's count before the repair too.**
    A local cleanup can turn a defect into one the metric no longer measures while the gate
    reads green; a large drop is a finding, not a pass (see 676).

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
    *PRS (2026-12-22):* A fix that passes a check by picking the look automatically (a frame colour
    chosen to beat the check) is looked at at native size first; it can pass and look worse.
    *PRS (2026-12-22):* The same for a layout or drawing engine: before GREEN its output is rendered
    once on realistic data and looked at. Checks for inside, no overlap and linked-closer all passed
    on a picture with every dot piled on its bubble's rim.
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
    all bars before and after (see 676 and 94).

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
    *PRS (2026-12-22):* The `cd` in such a line changes only that subshell: later commands on the
    line still run in the old folder, and one wrote its outputs into a shared checkout. Give every
    background job absolute paths.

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
    *PRS (2026-12-22):* The same for the runner: run a touched test through the wrapper the gate
    uses, not only as its own script; the wrapper can add rules (one check per width, an exact
    name), and a check that passed alone failed three tests in the gate.
    *Seen: 3 (last 2026-11-18)*

111. **A stamp that records how something was made counts only if something reads it and stops
    on a mismatch.** A stamp nothing compares with the live settings can never catch a mismatch;
    prove its reader red by changing one setting (see 80).
    *PRS (2026-12-04):* The same for a tolerance or allowance column in a target table: before a
    round builds or widens one, name the line of code that reads it when a result is graded, and a
    reader checks it by grep; two rounds built a per-cell allowance while the only grading
    comparison used a fixed bar and read no column.
    *PRS (2026-12-22):* A completion gate that only checks that a named file exists says nothing
    about what the file says, and is silent when the config never names it: read the verdict line
    inside it, and fail loudly on a missing setting.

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
    *PRS (2026-12-22):* The same for a side-by-side that carries a verdict: the true angle, one
    scale, feet on one floor, and measured before it is described; a three-quarter tile at another
    scale gave a confident wrong verdict that the human had to catch.

118. Retired, see 675.

119. **When the look is the requirement, a headless check of the model is not the check; read
    the drawn pixels and add a mutant only the pixel read can kill.** The model can hold the
    right numbers while the drawn result is wrong, and a pin beside the draw call cannot see the
    effect (see 84 and 100).
    *Seen: 3 (last 2026-12-05)*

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
    *PRS (2026-12-22):* Grep the tests for the constant's name first: a gate that no test connects
    to the limit is green with the old value and the new one, and proves nothing about the change.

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
    *PRS (2026-12-22):* Before calling a survivor equivalent, search for an isolating input: run the
    mutated and the unmutated copy side by side on generated inputs, confirm each hit in the real
    runtime, and ask which input class the fixtures never hold (temp folder names never contain a
    blank; one that did showed a real hole).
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
    *PRS (2026-12-22):* A "nothing changed" check reads its baseline before the event it judges,
    after a neutral one, and is falsified with every form of that event: a start count moved to
    after the first bad answer already held the retry it was meant to catch.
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
    *Seen: 3 (last 2026-12-10)*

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
    *PRS (2026-12-22):* A scan that asks "does this file use X" blanks comments and strings first; a
    comment naming X satisfied one, and only a mutant that left the comment in place showed it.
    *Seen: 2 (last 2026-11-08)*

159. **Measure the shipped shape.** A pin on a setting, a check on an intermediate, a tune on an
    unfinished output or a tile-level check passes while the finished result is wrong; measure what
    the user gets, with the fault planted, and keep one mutant that preserves the pinned structure
    while breaking the effect (see 119).
    PRS (2026-11-14): A skinned attachment is judged posed with the engine's own bone poses; in the
    rest pose a garment following the wrong bones passes.
    *PRS (2026-12-04):* A geometry check is judged on the mesh density that ships; a coarse mesh
    showed about a quarter of the crossings.
    *PRS (2026-12-22):* A fix for a fault in a packaged program is proven in the packaged program,
    beside a control run that still fails: a runtime list that was full under the test runner was
    empty in the one-file build, so a fix that passed its unit test did nothing.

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
    *PRS (2026-12-22):* Pass the reference through every later stage the output went through
    (filters, overlays, resampling) before comparing; otherwise the check measures those stages. A
    shared haze overlay read as "lighting" and "wear" until the reference got the same haze.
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
    *PRS (2026-12-22):* When the tool always runs its gate with the committed-tree flag, make the
    mutant a never-pushed commit in a temporary detached worktree (stage the one file by name, run,
    remove the worktree); dropping the flag would mean editing the tool under test.
    *PRS (2026-12-22):* A loop that proves known-bads counts only the check's exact fail code: an
    uncaught crash also exits 1 and scores as a proven fail, so a check tool exits 2 on any error
    of its own.
    *PRS (2026-12-22):* A refusal test whose cases share one store asserts that each refusal left
    the store unchanged (compared before and after), never that the record is absent: the first
    wrongly accepted input fails every later absence check, and the extra reds look like breadth.
    *Seen: 12 (last 2026-12-12)*
    *Home: skills/falsify/SKILL.md, "A refusal case is refused for its own reason" (2026-11-14)*
    *Home: skills/falsify/run-mutant.sh; tests/run-mutant.test.sh (2026-12-22)*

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
    *PRS (2026-12-22):* Write the whole table before the first run, and treat a mutant you predict
    to survive as a missing test: add the test, then run the set. Naming the exact failing tests
    asks which test sees the change at all, and on paper a survivor costs one test instead of a
    second round.

175. **A battery's first run is BASE through the same driver, and any driver edit re-runs BASE.** A
    filter or scorer is run on a known red before its zero counts; reds outside the prediction are
    scored after measuring the unmutated tree's flake rate under the same build condition (see 122).
    PRS (2026-11-14): A stand-in process in a stale or refuse case lives longer than every wait it
    must outlast, with short wait limits so a wrong judgement fails fast.
    *PRS (2026-12-22):* The same memory cap and environment as the mutants too, with the failure
    pattern unset when the gate itself runs the falsify script: a cap that broke a threaded suite
    made every mutant look killed, and an inherited pattern hid every inner red.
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
    body carried over holds stale proof (see 677).

187. **Mutants that no longer build are invisible.** Build every listed mutant in the gate or a
    census and fail on a dead anchor; a mutant harness stops when its replace did not apply
    (see 21).
    *Seen: 2 (last 2026-11-11)*

188. **A record-only commit may follow the gated commit when the tree hash is unchanged.** The gate
    log at the code tip stays valid; anything that changes the tree restarts the gate (see 677).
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
    *PRS (2026-12-22):* The job caps its own lock wait below the outer timeout and exits with a
    separate "nothing ran" code, and the caller retries only that code.
    *Seen: 5 (last 2026-12-10)*
    *Home: scripts/gate-throttle.sh, KILLED WHILE QUEUED; tests/gate-throttle.test.sh (2026-11-14)*

192. **A widened check can run silent past the gate's stall watchdog.** Time it alone first and
    print its own seconds on its pass line.

193. **Print each case as it runs and count a crash as its own fail.** A summary printed at the
    end vanishes when the run dies.
    *Seen: 2 (last 2026-12-12)*
    *Home: skills/falsify/run-mutant.sh; tests/run-mutant.test.sh (2026-12-22)*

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
    *PRS (2026-12-22):* A fake gives each field its own value: one that answered the same rectangle
    for the whole screen and for the area without the taskbar hid every mix-up of the two, and a
    swap mutant survived 21 rows until they differed.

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
    *PRS (2026-12-22):* A probe that copies a test's setup by line range can skip the lines that
    point it at the stand-in root: every harness imports one setup helper that refuses, before any
    write, unless every protected path resolves under that root.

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
    *PRS (2026-12-22):* The same before telling the human what a merge changed for the user: read
    `git diff --stat <merge>^1 <merge>` first. A title that names a product rule can be a change to
    a check of that rule, and a report that the product had changed was corrected within the hour.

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
    *PRS (2026-12-22):* The background mode also ends at the tool's time cap and with its session:
    a queue of many hours runs as a detached script (`setsid nohup bash chain.sh >/dev/null 2>&1
    &`) that ends with a marker line in its log, with a copy of the script in a durable folder.

245. **Never SIGSTOP a run under `timeout`.** The wall clock keeps counting and the run is a
    non-result; pause by starting nothing new.

246. **Write scripts and evidence with a quoted heredoc or the file tool, and syntax-check them
    before use.** An unquoted heredoc runs backtick spans and eats backslashes; a tool parameter
    decodes JSON escapes, so a literal backslash sequence is built in a script, never typed.
    *PRS (2026-12-22):* Test cases that hold shell text are written with the file tool or a script,
    never a heredoc: a case line equal to the end marker ends it early, and the shell then runs the
    remaining cases for real in the working folder.
    *Seen: 4 (last 2026-12-13)*

247. **A scripted edit asserts every anchor matched exactly once and that each line changed, then
    writes once.** A missed anchor leaves a commit claiming an edit that never happened (see 23).
    *PRS (2026-12-04):* Count each falsify anchor in its file (`grep -cF` = 1) before writing the
    predictions: a block copied from another (a theme built on a base theme) repeats its lines, and
    a swapped anchor costs a re-recorded prediction.
    *PRS (2026-12-22):* An anchor read through `$(…)` loses its trailing newline, so it can match
    twice or leave an empty block: anchor on text that ends mid-line, or include the next line.
    *Seen: 2 (last 2026-12-12)*
    *Home: skills/falsify/run-mutant.sh; tests/run-mutant.test.sh (2026-12-22)*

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
    *PRS (2026-12-22):* A session started in a worktree loads that worktree's own rules, matched
    from its top. Prove a changed `paths:` pattern there: read one matching and one non-matching
    file and watch which rules text arrives.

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
    *PRS (2026-12-22):* The same when a "this word is gone" scan meets one honest use: allow that
    exact line, once, and add a check that the file cannot do the forbidden thing; never a
    whole-file pass, never a renamed word. A second use is still refused, and a stale exception goes
    red.

260. **A mechanism tagged guessed goes into a brief as an option to measure.** What a brief carries
    safely from a verifier or builder is the symptom and the harness, never the prescribed shape.

261. **A ruling or brief that changes a value an invariant pins is checked against the requirements
    list first.** The population table lists, per item, the invariants it touches.

262. **Measure a ruling's literal effect on the real population before building it.** Taken at its
    word it changed thousands of cases where the target was a hundred.
    *PRS (2026-12-22):* Walk the reported sequence through a ruling worded "when our code sees X, do
    Y" and check that our code runs at all while X holds; one such ruling missed its own card's
    case, and the gap went back to the human after the plan was approved.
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
    *PRS (2026-12-22):* A builder opens the source the brief names for each claim it puts in front
    of users; a claim the source does not hold goes back to the seat with a sourced fallback, never
    onto the page on the brief's word, since later checks compare the page only with the brief.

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
    *PRS (2026-12-22):* The reader start command must hold to this itself: `orient-read` pastes the
    builder's status file with the brief. Until it leaves that out, start a reader with plain
    orient; a seat that adds a resume note to a brief removes it before the READ, and an exposed
    reader says so in its verdict.
    *Seen: 6 (last 2026-12-19)*
    *Home: skills/orient-brief/brief.sh, --reader leaves out STATUS.md; tests/orient-read.test.sh (2026-12-22)*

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
    *PRS (2026-12-22):* A picture read at full size costs about 2-3K of context, crops extra: size
    each sweep to the budget left before the report mark, and when it runs short stop mid-sweep
    with a written NOT READ list, so a fresh reader resumes cold.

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
    *PRS (2026-12-22):* Worktrees share one set of remote refs, so a sibling's fetch can move
    origin/main while you merge, and a diff against it then lists files your branch never touched.
    Re-check `git diff origin/main --stat` after the merge commit and merge again if it lists
    anything not yours; never "fix" those files by hand.
    *PRS (2026-12-22):* While a merge script gates the merged tree, the seat pushes nothing to main,
    board notes included: the script pushes its checked commit only at the end and refuses a moved
    main, so one note throws away the whole run. Write the board first, then start the merge.

283. **A screenshot is evidence only after its fixture is checked against what the code reads.** One
    control per view; a hand-built fixture was the "bug".
    *PRS (2026-12-04):* A headless screenshot helper that copies only the page file misses its
    sibling assets and cuts off at the window height; inline the assets and size the window from the
    page's scroll height first.
    *PRS (2026-12-22):* Pictures meant to show different variants (themes, states, sizes) are hashed
    before the look is judged: identical files mean the switch never took, as when a theme set
    before the window opened was replaced by the saved one.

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
    *PRS (2026-12-22):* A builder told "that is already a rule" greps the brief; when the ruling is
    not there, it asks the seat to write it in before acting. One ruling lived only in messages
    across three seat recycles.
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
    *PRS (2026-12-22):* Prove the plant on every kind of input the check sees, not on one example:
    a plant that took its "same colour" from the layer under an overlay still contrasted with the
    overlay, so it passed on every banded input and failed only on the one unbanded example it was
    proven on.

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
    *PRS (2026-12-22):* A test that pins a pace (every N seconds) runs enough ticks that the paces
    N-1 and N+1 give a different count: 3 reads in 9 one-second ticks hold at a 3 s and a 4 s pace
    alike, and 12 ticks told them apart.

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
    *PRS (2026-12-22):* A job queued on a shared lock reads its scripts when it takes the lock, not
    when it was queued: no rebase, checkout or half-done edit in that worktree while jobs wait (a
    rebase stopped on a conflict leaves old files for the next job to run); do side work in a
    separate checkout.
    *PRS (2026-12-22):* When a script a live bash loop is running must change, write a new file and
    `mv` it over the old name (`sed -i` does the same): bash keeps reading the old file, while an
    in-place rewrite shifts the bytes under it and the loop runs garbage.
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
    *PRS (2026-12-22):* Before opening a quiet window, ask the other projects' seats on the same
    machine for a hold and read the whole machine's load: one seat's no-gates order does not reach
    them, and a 43-minute batch stopped after its first run.

337. **Identity claims start with two runs of the unchanged code.** Builds carry random ids, set
    order and time stamps, and some output lines change every run; mask what moves, prove identity
    by content, and record the unchanged rerun as the noise baseline (see 80).
    *PRS (2026-12-04):* A base-vs-tip render diff renders the base at the branch's merge-base (or
    after a rebase), never main's moving tip, and reruns the base against itself; a random or
    animated layer is compared by its element fingerprint, not its picture. Otherwise a sibling's
    just-merged change reads as yours.
    *PRS (2026-12-22):* The same for the reason a program gives: code that picks it by set order
    gives different reasons on one input, so run the base alone under several `PYTHONHASHSEED`
    values before blaming the change.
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
    *Seen: 4 (last 2026-12-04)*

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
    *Seen: 5 (last 2026-12-21)*
    *Home: hooks/lib/blocklog.py, git-guard.sh, secrets-guard.sh, "nothing in this command ran"; tests/hook-block-log.test.sh (2026-12-22)*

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
    *PRS (2026-12-22):* A watcher is trusted only after it fired once on a planted line: a log
    watch across a filesystem boundary (`tail -F` from WSL on a Windows drive) can deliver nothing,
    and its silence reads as a quiet job.

391. **A claim about a live system is checked against that system's own version and format.** An
    export can be reformatted or miss a sidecar file, and a UI's default views change between
    releases; read the live writer's source at the running version.

392. **A runbook command and its control are tested exactly as the reader will run them.** A wrapper
    (ssh, a variable holding a header) re-parses quotes, and a control escaped by hand keeps what
    the bug strips, so both can pass while the real line fails.
    *PRS (2026-12-04):* A harness that evals a line copied from a doc keeps its own variables under
    names the line never assigns; a line that set `L=` overwrote the harness's copy of the line, and
    every result was the harness's.
    *PRS (2026-12-22):* Type each line of a how-to page exactly as printed, from the starting state
    the page names, before it ships; checking it against the program's source is not enough. A setup
    page "for an empty folder" first added a file that did not exist yet and stopped a first-time
    user at step one.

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
    *PRS (2026-12-22):* A green run keeps its log, or at least its pass line, as a red one does;
    without it the seat can quote only "check green", and the merged tree's count is never compared
    with the builder's.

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
    *PRS (2026-12-22):* For a picture check the known-good is a real same-setup control (a repaint
    with nothing changed on purpose), not only synthetic plants: checks that passed every plant
    failed on the control's own neighbouring edges, or scored the good build worse than the bad. A
    failing control makes the check invalid; after two or three forms that cannot separate good
    from bad, judge by eye and say so, never loosen the bound after seeing results.
    *Seen: 3 (last 2026-12-05)*

431. **A pass bar sits between measured groups, proven by plants just either side of it.** Score the
    planted known-bads and the earlier rejects before round 1, since a bar picked by intuition can
    pass both; place near-bar plants just outside and a known-good just inside, sample well below
    the smallest size it must resolve, and re-derive a bar whose source number proves to be an
    artifact instead of keeping or loosening it (see 342).
    *PRS (2026-12-04):* Check each falsify case against where the plants sit before running it: a
    mutant that moves an edge onto a plant's exact value, or past no plant, cannot fail, and a plant
    for a max-minus-min (spread) check must push the reading that is currently the extreme one past
    it, since a shift of any other reading stays inside the range and the check stays green.
    *PRS (2026-12-22):* A result exactly on its bound is not a pass until a rebuild of the same
    commit gives the same verdict: a re-render moved a 3 (bound 3) to a 4 and flipped it to a fail.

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
    *PRS (2026-12-22):* Run the mutant again once its kill case is added: an older check can refuse
    that case for its own reason, so the mutant survives with the case in place. Build the case from
    a form the older check cannot read.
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
    *PRS (2026-12-22):* To keep a replay out of a program's own logs, redirect the log files only,
    never the program's home: a moved home changes what `~` means in every replayed command, and
    the replay shows too few differences (1 where there were 7).
    *PRS (2026-12-22):* The stand-in root is a folder no probe uses as its working folder or
    destination: made with the default temp folder, that folder becomes a parent of every protected
    stand-in path, and probes are refused for the wrong reason.
    *PRS (2026-12-22):* Replay each call with its own context (the project and session it came
    from), and give each flip that remains to one change by judging it again at each change's own
    tip; 7 of 12 flips vanished once each call got its project back.

451. **A replay of a hook against recorded calls counts a call as refused only from the hook's own
    error result.** That is the error flag plus text that starts with the hook's message, never the
    refusal phrase in the output: commands that printed notes quoting earlier refusals looked
    refused and falsely failed the trust check.
    *PRS (2026-12-22):* Nor from the hook's own log: tests, fuzzers and replays write there too (a
    week's 604 lines held 35 real refusals). Match a log line to the tool error in a transcript by
    the id the hook prints, read from the full message, since a cut-off field drops an id printed at
    the end.

452. **A cross-session message never carries a bare hash-like word from outside the project repo.**
    The message guard resolves every such word in the project repo and refuses the send; put it
    inside a path or write "md5 in <file>", or the report bounces before it reaches the seat.
    *PRS (2026-12-22):* A file hash (md5, sha256) trips it too: send the file's path, or write the
    hash split (`abcd-ef12-3456`).
    *Seen: 3 (last 2026-12-13)*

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
    *PRS (2026-12-22):* A "final gate" recorded on a paused branch is run again when the branch is
    picked up: a seeded date can have left its window meanwhile, and the old green no longer holds.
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
    *PRS (2026-12-22):* A marker test through a name (`[ -f name/marker ]`) follows links too: where
    the thing itself must be there, also require `[ ! -L name ]`, and try the state where each name
    is a link to the thing moved elsewhere. A recovery block stopped 49 wrong states and overwrote
    that one.

## Test processes and services (harvest 2026-12-04)

471. **A test or probe owns every process its commands start, the child of a real `start` or
    `restart` included, and proves each one gone before it reports.** A cleanup that stops a server
    checks the stop (its exit, the port no longer answering), and the suite or probe sweeps for
    leftovers by its own scratch path; an unchecked stop failed silently and every later gate run
    left one more server running (see 104).
    *PRS (2026-12-22):* A test that a command refuses to start registers the real stop, and a short
    time limit, before running it: a mutant that removes the refusal makes the command start, and
    the failed test leaves the server running.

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
    *PRS (2026-12-22):* A row's durable state (status, traps, the approved plan, READ verdicts,
    accepted-pick lists) goes to git, on the branch or in the brief, at every round: a session told
    only "trim the disk" deleted the shared scratch folder that held a paused row's only notes. A
    cleanup lists which open rows own a folder before deleting it.
    *Seen: 2 (last 2026-12-13)*
    *Home: skills/orchestrate/SKILL.md §4 (2026-12-22)*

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
    *PRS (2026-12-22):* A "back where it started" comparison searches the last frames for the best
    match; a turn can overshoot the start, and a check that ends the measured run early proves
    nothing about its end.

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
    *PRS (2026-12-22):* A machine-wide hook set through the user's git config is weaker still: a
    repository's own config (an included file, a worktree config, a diff filter that blanks what the
    hook reads) switches it off or blinds it without a trace. Pin the setting in git's environment
    config, which is read last, and scan again at push.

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
    *PRS (2026-12-22):* The probe masks every value the base cannot fake (memory, clock) and logs
    the raw value beside it, with the probe's own footprint, so a diff that is left over is shown to
    come from that source before anyone calls it noise (see 96).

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
    *PRS (2026-12-22):* When a guard refuses a command, look for the same act in your own helper
    files, stop it there too, and report what already ran: an earlier run may have passed only
    because it was hidden in a script.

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
    *PRS (2026-12-22):* The ruling waits for this too: a bar worded "green on the reference" is
    measured on the reference, region by region, before it is written; a line check was ruled
    against a box where the reference itself had 27 sharp edges, which cost a second ruling and
    counted the reference's flaw as the target's.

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

## Edited pictures, producer records and rebuilt models (harvest 2026-12-22)

554. **A check that the kept pixels equal the base says nothing about the edit: the inside of each
    edit and its blend band each get their own check, proven red on a known-bad.** An outside-only
    comparison stays green when the pasted part is solid black, and when the feathered edge is
    smeared or oddly coloured, since both sit where the check does not look. Give each paste a "did
    it land" guard (see 433).
    *Provenance:* in a kit project a panel pasted solid black passed every check for a whole round,
    and smears in the blend band were caught only by an independent look, 2026-12-05.
    *Seen: 2 (last 2026-12-05)*

555. **A check that counts how much a region changed is paired with a check of what it became.** A
    region repainted into the wrong thing changed enough and passes; compare its shape with the
    source (a correlation inside the region) and prove that check red on the real bad output (see
    357).
    *Provenance:* a kit project's two change-only checks passed a try in which carved figures
    became vases and a machine a tray of bottles; only the eye at 3x caught it, 2026-12-04.

556. **A producer's own record (a drawn-pixels file, a placement list) says what was drawn, never
    what the output shows: take a check's exceptions from the record, and visibility from the
    output.** An exception keyed on how pixels look ("a dark ring is a frame") is passed by paint
    that looks the same; a check that reads only the record passes an output changed afterwards.
    Plant the bad case on the output, over the real thing, with the real record kept.
    *Provenance:* three picture checks in a kit project, one of them a placement list naming an
    item that rendered as a solid black box, 2026-12-05.
    *Seen: 3 (last 2026-12-05)*

557. **When a model or scene is rebuilt, list every artifact derived from the old one (guide
    pictures, alignment references, masks, prompts) before the next run.** Each still draws the old
    shape back. Grep the driver for the old render's name, and score the untouched input with the
    same shape check, so a failure can be placed on the input or on the step (see 201).
    *Provenance:* a kit project's picture route kept returning the old shape after a model rebuild,
    2026-12-05.

558. **Before calling a motion steady, check frame-to-frame step ratios with a cue that is sharpest
    where the first cue goes flat.** An angle read from a width near its maximum, then interpolated
    between anchors, looks steady there by construction. When two measures disagree, widen the
    stated error to the disagreement instead of picking one.
    *Provenance:* a turning motion measured in a kit project, 2026-12-05.

## Generated pictures and their prompts (harvest 2026-12-22)

559. **Before raising a guide's strength to fix a generated picture, open the guide image itself.**
    A guide whose region is masked out or blank cannot control that region at any strength, so
    rounds go into prompt words and strengths that cannot help. Guides re-read from the reference
    drawing held every size at once (see 116).
    *Provenance:* two rounds in a kit project tuned words while the depth guide was blank over the
    region they were tuning, 2026-12-05.

560. **Extra negative words go at the end of a long negative prompt, with a numeric colour check
    against the base each round.** Words inserted in the middle shifted the colour of the whole
    repaint; the same words appended at the end did not.
    *Provenance:* isolated over four probes in a kit project, with mask and seed ruled out,
    2026-12-05.

561. **When every seed paints the same unwanted thing in the same spot, find the one prompt
    attribute that differs from the sets that came out clean and change it.** Naming the unwanted
    thing in the negatives does not remove it, and a shape noun used to describe an object can be
    painted as that loose shape.
    *Provenance:* in a kit project negatives left face marks on 4 of 4 seeds, while changing light
    hair to dark removed them on 4 of 4, 2026-12-05.

562. **Generated prompts get a banned-word scan over every final prompt, in every combination,
    before the first run.** A banned word hides negated ("X-free" still puts X in the prompt), in
    descriptive fields, and in the shared template the generator copied, which nobody owns; reading
    the files by eye misses all three. When a brief trims the list, scan what each lane really
    sends.
    *Provenance:* in a kit project two banned words sat in every prompt of five lanes through a
    copied template while each lane cleaned only its own wording, 2026-12-10.
    *Seen: 3 (last 2026-12-10)*

563. **A prompt change becomes a shared rule only after one lane tried it and it was judged against
    the pictures the human liked, not only the check that motivated it.** A rule that passes on one
    axis can wreck the look on every later picture, and sent to all lanes at once it costs each of
    them a batch.
    *Provenance:* twice in one day in a kit project: a face rule and a framing rule, both spread by
    brief or message, 2026-12-10.
    *Seen: 2 (last 2026-12-10)*

## Shared locks, queues and long runs (harvest 2026-12-22)

564. **Every runner that takes a shared lock in a loop sleeps a few seconds between jobs.** A file
    lock is not first come, first served: a runner that takes it again at once starves every other
    waiter (see 191).
    *Provenance:* a kit project's painting loops held a shared GPU lock against every other lane,
    2026-12-10.

565. **A fix to a shared tool is sent to every session that uses the tool, from a live roster, never
    to "the lanes" from memory.** A session outside the usual group keeps the fault and nobody
    looks for it there.
    *Provenance:* a test lane in a kit project starved on a shared lock for an hour because only
    the five painting lanes got the fix, 2026-12-10.

566. **A resumed session trusts "running in the background" or "queued after" in a status file only
    after counting the outputs on disk and finding the runner process.** A pause or recycle can
    empty the queue, so the work was never done; queue again only what is missing (see 535).
    *Provenance:* a builder resumed in a kit project, 2026-12-10.

567. **Every mutant, replay and test suite runs under a memory cap as well as a timeout.** A mutant
    that removes a loop's exit allocates without end and starves every other session long before
    the time limit; a death at the cap is no result, not a kill (see 103).
    *Provenance:* a parser mutant in a kit project looped and appended until it held 63 of 64 GB,
    2026-12-10.

568. **A WSL script opens a Windows window with PowerShell `Start-Process`, never `cmd.exe /c
    start`, and you ask how a shared server was launched before restarting it.** The `start` call
    may never return to WSL, so everything after it waits, a held lock included.
    *Provenance:* a GPU lock in a kit project sat idle until the stuck wrapper was killed by hand,
    2026-12-05.

569. **An optional environment variable is passed with `env ${V:+"NAME=$V"} cmd`, never
    `${V:+NAME=$V} cmd`.** Bash does not treat an expanded word as an assignment: it tries to run
    `NAME=…` as the command.
    *Provenance:* a job wrapper in a kit project, 2026-12-10.

## Definitions, reports and hand-over files (harvest 2026-12-22)

570. **What a check counts (a fold, a flip, a pass) is fixed before its first run and proven red on
    the known-bad case; it is never changed after seeing the result.** A reviewer cannot tell a
    fixed definition from moved goalposts. When the first real run also counts legitimate cases,
    report the split as a finding and leave the gate as it is for that row (see 164).
    *Provenance:* a kit project's mesh gate compared each face with its own old normal and also
    counted faces carried round a bend, 2026-12-04.

571. **A comparing tool prints each column under its input's own name, never a fixed label.** A
    table headed "A | B" for one pairing is misread when the tool is reused for before and after.
    *Provenance:* a wrong "it went down" reached the coordinator in a kit project, 2026-12-04.

572. **A cause is measured again on the current output before a report names it.** A cause from an
    earlier diagnosis may already be gone, and it is copied from the report into rulings and
    captions (see 157).
    *Provenance:* in a kit project an outdated cause reached a ruling and a caption the human would
    read before it was corrected, 2026-12-04.

573. **A file meant to merge goes on a branch cut from the default branch, even when the brief names
    a trial branch as its base; check `git rev-list --count HEAD..origin/main` before the first
    commit.** A stale trial base brings its own commits into the merge.
    *Provenance:* a kit project's named base was 532 commits behind and carried trial-only tools;
    the branch was cut again before any commit, 2026-12-05.

574. **A builder that renumbers its outputs deletes every file its manifest no longer lists, then
    asserts that the folder equals the manifest.** Old outputs stay beside the new ones and pass
    for current (see 151).
    *Provenance:* two stale tiles from a renumbered set in a kit project were caught only by a file
    count, 2026-12-05.

575. **A blind re-read is scripted, not imagined: copy the pictures to random names, seal the key in
    a file, write your reading down, then open the key.** A reader who knows which picture is which
    cannot decide not to know (see 300).
    *Provenance:* three re-reads of picture sets in a kit project, honest only because the key was
    sealed, 2026-12-05.

576. **A resume point in a status file is replaced in place, or a new dated section is added; never
    rewrite from its heading to the end of the file.** Cutting there silently deletes every note
    added after that heading (see 76).
    *Provenance:* a status file in a kit project, 2026-12-10.

## Replays, fuzz runs and the real program (harvest 2026-12-22)

577. **Replay recorded real calls right after a stricter check's first green, before its mutants and
    before the hand-off.** Attack cases prove that attacks are caught, never that ordinary work
    stays open, and every fix for that cost after the mutants means running them again (see 262).
    *Provenance:* two rounds on a command guard in a kit project: one rule linking two parts of a
    command refused 16 real calls, one first cut refused 308, most by reading "my parser gave up" as
    "dangerous", 2026-12-12.
    *Seen: 2 (last 2026-12-12)*
    *Home: .claude/rules/command-guards.md, loaded with the hook files (2026-12-22)*

578. **Before two prototype designs are compared by their replay cost, each real refusal is labelled
    inherent, by rule, or prototype bug.** Raw counts rank the options by bug density, not by
    design.
    *Provenance:* 51 of a first cut's 64 refusals in a kit project were its own reader's bugs,
    2026-12-12.

579. **A replay or fuzz run that reports zero differences counts only after the same script, on the
    same two trees, finds a difference already known.** A wrong import path makes both sides
    identical, and random lines rarely assemble a long shape, so silence reads as proof. Mutate from
    known failing shapes instead of drawing from nothing (see 9).
    *Provenance:* in a kit project two random generators found 0 on the commit that had the fault;
    editing the known shapes found 18 in 400, then 0 in 3,000 on the fix, 2026-12-12.
    *Seen: 2 (last 2026-12-12)*
    *Home: .claude/rules/command-guards.md, loaded with the hook files (2026-12-22)*

580. **"No regression against the installed version" is shown by a generated-input run of old and new
    side by side, with each flip checked in the real program and the reversed pair as its sanity
    run.** Hand-written shapes and a replay of real inputs can both show zero while two
    harmless-looking parts regress together.
    *Provenance:* a guard change in a kit project had 0 flips over about 4,900 real calls; 4,000
    generated ones found 8 that the real shell confirmed, 2026-12-12.

581. **A test that asks "did the shell really do this?" watches a channel the command under test
    cannot change, matches exactly, and is first shown red on lines a known-broken build lets
    through.** Output can be redirected into a file or echoed by a program that never ran it. Let
    the hidden act append to a marker file outside the working folder, and count a parent of the
    protected place as reaching it, since a recursive copy walks in.
    *Provenance:* three READs of command guards in a kit project, each with a false "runs nothing"
    or "never reaches", 2026-12-13.
    *Seen: 3 (last 2026-12-13)*
    *Home: .claude/rules/command-guards.md, loaded with the hook files (2026-12-22)*

582. **A flip from refused to passed is harmless only when it is proven for the whole class: put the
    worst payload in the slot that changed and run it in the real program on a canary.** A fuzz
    draws harmless bodies, and a judge that shares the changed code repeats its mistake. Judge the
    reaching call alone on the base before calling it a regression: the base may have refused the
    line for an unrelated false reason, with the gap already open.
    *Provenance:* in a kit project a reader passed code read from standard input for two rounds; in
    another READ 5 of 188 flips really reached, and all 5 were old gaps, 2026-12-13.
    *PRS (2026-12-22):* For a change that widens access, try each reach on the old code by the old
    code's own easiest way in: the same attempt can be refused there for an unrelated reason, and an
    old gap then reads as new.
    *Seen: 2 (last 2026-12-13)*
    *Home: .claude/rules/command-guards.md, loaded with the hook files (2026-12-22)*

583. **A guard with a time limit is timed as part of its verdict: every recorded call through old and
    new side by side in one run, on the same load, with the slowest calls and each flip that names
    the limit judged again alone.** A slower guard turns into refusals of real work, and a loaded
    machine flips decisions by itself. Session transcripts record no hook duration, so only a replay
    shows the cost (see 367).
    *Provenance:* a guard train in a kit project was held before install: its decisions were clean
    while slow calls took twice as long and one crossed the limit, 2026-12-13.
    *Seen: 3 (last 2026-12-13)*
    *Home: .claude/rules/command-guards.md, loaded with the hook files (2026-12-22)*

584. **"The shared log did not change" is proven by the run's own marker (no line carries it) or by
    counting the redirected opens inside the process, never by the log's size or hash.** Other live
    sessions write the same file during the run, so its growth or its stillness says nothing about
    the code under test.
    *Provenance:* three proofs in a kit project; one log grew 840 bytes during a clean 33,000-call
    replay, 2026-12-12.
    *Seen: 3 (last 2026-12-12)*
    *Home: .claude/rules/command-guards.md, loaded with the hook files (2026-12-22)*

585. **To find which test writes a file when no system-call tracer is installed, run the suite under
    a launcher that adds a Python audit hook and starts every Python child through itself.** The
    hook records the file and line of each write, rename and delete across the whole process tree;
    reading the code lists every possible writer but not which ones fire.
    *Provenance:* one full chain of nested test processes in a kit project was audited in about 90
    seconds and showed a single writer, 2026-12-12.

## Guards that read shell text (harvest 2026-12-22)

586. **When a guard gets a smarter way to read its input, the old reading stays as a second view, and
    the guard refuses if either view refuses.** The new reading fails in its own ways (a stray
    quote, a mis-paired backtick), and the old view keeps everything it refused. A rule that skips
    the strict view when a list of triggers is absent is only as good as that list: keep the strict
    view always on (see 209).
    *Provenance:* two guards in a kit project; each fix round of the smart reading alone opened new
    shapes, three in one night, and judging both views closed the class for 13 false refusals,
    2026-12-13.
    *Seen: 3 (last 2026-12-13)*
    *Home: .claude/rules/command-guards.md, loaded with the hook files (2026-12-22)*

587. **Text a new reader adds for the checks is judged as a view of its own, and each checker applies
    the old reading at the place where it reads.** Added text can switch off a check that looks at
    the whole input (an exemption word, a directory change), so a line the old code refused passes;
    and a checker that transforms its input first reads text that one up-front view never saw (see
    586).
    *Provenance:* a command guard in a kit project let two refused lines pass through here-document
    text it had added itself, 2026-12-12.
    *Seen: 2 (last 2026-12-12)*
    *Home: .claude/rules/command-guards.md, loaded with the hook files (2026-12-22)*

588. **A checker that drops text it judges harmless (a comment, a here-document body, a quoted
    string) is attacked on where that text ends, in the real interpreter, not only on what it
    holds.** Each round that narrowed the inside left a bypass at the edge: an escaped newline
    joined to the end marker, a delimiter with a space in it, a name the shell sets itself. Prefer a
    root cut (read nothing after the first `<<`) to a better parser.
    *Provenance:* two guards in a kit project; the delimiter shape outlived one fix round and closed
    only with the cut, 2026-12-13.
    *Seen: 2 (last 2026-12-13)*
    *Home: .claude/rules/command-guards.md, loaded with the hook files (2026-12-22)*

589. **"Harmless" is proven for each program together with its options, never for a program name or a
    flag alone.** A program on a harmless list reads a file named in its input or runs its output
    through a redirect, and a help or dry-run flag does not stop a tool that acts on its other words
    first. Trust a name plus an allowed option set (see 543).
    *Provenance:* in a kit project a plain read of a key file passed behind a listed program, and a
    config tool given a help flag still wrote its value, 2026-12-13.
    *Seen: 2 (last 2026-12-13)*
    *Home: .claude/rules/command-guards.md, loaded with the hook files (2026-12-22)*

590. **A test that decides whether a stricter check runs reads its input as the guarded checks do:
    after quote removal, path normalising and the working folder, never as raw text.** Every
    spelling it misses, but the shell still reads, switches the stricter check off.
    *Provenance:* in a kit project a quote pair inside a protected name, a `./` in the path, or a
    relative path skipped the allow-list, 2026-12-12.

591. **A guard that meets a variable in a command reads the values the same line gives it; before
    trusting them it lists every other way the shell can set that name, and refuses the rest as
    unknown.** Refusing every variable stops ordinary work (`D=<path>; tool add $D/x`), while
    reading only `NAME=` lets a loop variable or `printf -v` carry a protected path through.
    *Provenance:* a write guard in a kit project refused 14 real calls, and its first fix then
    opened that second hole, 2026-12-13.
    *Seen: 2 (last 2026-12-13)*
    *Home: .claude/rules/command-guards.md, loaded with the hook files (2026-12-22)*

592. **The option table for a typed command that is really a shell function or wrapper is the union
    of every program it can run, with unknown or conflicting options treated as unsure.** The same
    option takes a value in one program and none in the other, so one table misreads the words after
    it. Check with `declare -f`.
    *Provenance:* a session's `grep` in a kit project ran one of two different programs, 2026-12-13.

593. **A tool-call hook used as a gate needs both parts: its entry set to block on failure, and code
    that refuses on every internal error.** A crash, an odd exit code or a timeout lets the call
    through by default; code cannot catch its own import error or a kill, and the setting cannot see
    a sub-check that died quietly and reads as "nothing to refuse" (see 59 and 367).
    *Provenance:* an audit of a guard in a kit project found 11 error paths that ended in allow, two
    of them logging nothing, 2026-12-12.

594. **A fail-open path found in a guard is filed once as a class for the human, and every later one
    is added to it.** Row by row each looks small, and the class stays open.
    *Provenance:* a timeout on a huge input and a parser crash in a kit project's guard were filed
    as one class, 2026-12-12.

595. **Before each fix round of a security check the seat writes what the next READ may block on (a
    regression against the live version, or a named shape) and what goes to the owner as a known
    limit.** Written after the verdict, the line moves with every finding and the rounds never end;
    measured against a version that was never installed, it blocks a candidate safer than the live
    one. A guard against deliberate evasion has no last round (see 302).
    *Provenance:* three guards in a kit project, one with five rounds in a day, 2026-12-13.
    *Seen: 3 (last 2026-12-13)*
    *Home: skills/orchestrate/SKILL.md §5 (2026-12-22)*

## Predictions, survivors and REDs (harvest 2026-12-22)

596. **A mutant's prediction is worked out from the text or data the mutated line really receives,
    not from the raw input or a field's name, and counts the guard's own self-tests.** Earlier steps
    change the input, another check can fail on the planted value, and a self-test of the reverted
    rule goes red too (see 174).
    *Provenance:* three falsify runs in a kit project missed their predictions this way; three of 24
    mutants in one survived because an earlier step did their work, 2026-12-13.
    *Seen: 3 (last 2026-12-13)*
    *Home: skills/falsify/SKILL.md, Rules (2026-12-22)*

597. **When two pieces each seem removable because the other covers for it, test with both removed;
    then keep one, instead of writing a contrived case to save both.** "Adds nothing" holds only one
    at a time, and a mutant of either survives and reads as a missing test (see 144).
    *Provenance:* two extra readings of a command in a kit project each lost 0 refusals in 3,000
    lines when removed alone, and 10 when removed together, 2026-12-12.
    *Seen: 2 (last 2026-12-12)*
    *Home: skills/falsify/SKILL.md, Rules (2026-12-22)*

598. **A mutant that switches off a whole check and reddens only tests that count calls is reported
    as "no decision changes".** Those tests show that the check runs, not that anything depends on
    it.
    *Provenance:* a delta READ of a guard in a kit project, 2026-12-12.

599. **A RED run also shows every "must stay refused" case refused on the base.** A case the base
    already lets through tests nothing, and it hides among the many that behave (see 177).
    *Provenance:* three such cases among 70 in a kit project, found only because the RED counted
    both directions, 2026-12-13.

600. **A probe that reproduces a race copies the real test's last step before it rules a cause
    out.** Without what the test does just before the failure, the probe shows a clean zero and
    rules out the real cause.
    *Provenance:* a kill-window probe in a kit project showed 0 of 40 until it made one connection
    right before the kill, then 6 of 20, 2026-12-10.

601. **A case that must finish inside a time limit sits well under it, and one that must exceed it
    sits well over.** Near the limit the machine's load decides the result.
    *Provenance:* a case taking about twice its 1 s limit in a kit project failed 4 of 15 runs,
    while a larger one was always refused, 2026-12-10.

602. **A test that loads an older version from git archives from the repo's top and then checks that
    a known file came out.** `git -C <subfolder> archive <sha>:<path>` writes nothing and exits 0,
    so the comparison runs against an empty tree and stays green (see 9).
    *Provenance:* an old-against-new test in a kit project, 2026-12-12.

603. **A test that scans a folder tree names the folders it expects, asserts that each gave at least
    one file, and takes its root from one shared helper.** A scan rooted at "the folder holding file
    X" shrinks silently when X moves, and a floor on the total still passes with half the tree gone
    (see 324).
    *Provenance:* moving an app into a subfolder in a kit project would have dropped files from four
    scans that kept passing; a before/after table of each scan's inputs showed it, 2026-12-13.

## Rows that meet on main (harvest 2026-12-22)

604. **Branches that are each green alone are checked again where they meet: tests, fuzz and replay
    run on the merged tip, against both parents.** One change can stop the code before a check the
    other added, a merge without conflicts can still call a removed name, and a widened meta-check
    refuses a sibling's new test. After an install, every open row merges the new main and runs
    there first (see 184).
    *Provenance:* three merges in a kit project: 22 lines passed that one parent refused, a row
    crashed on a third of its fuzz lines, and main went red on a pair of green rows, 2026-12-13.
    *Seen: 3 (last 2026-12-13)*
    *Home: skills/orchestrate/SKILL.md §6 (2026-12-22)*

605. **A row that adds a project or code folder first greps the tests for scans that walk the whole
    tree, and names each one it will turn red, so the seat approves those test edits before the
    build.** Found at the final gate, each costs an approval and a second full run. Narrow a skip to
    that one folder by path, and prove it with a planted file just outside.
    *Provenance:* two rows in a kit project; one library tripped two walkers, one of them seen only
    at the final gate, 2026-12-13.
    *Seen: 2 (last 2026-12-13)*

606. **A train that needs the human's yes is assembled, audited and checked against the installed
    version before the yes is asked.** The yes then becomes one merge, and the train shows design
    clashes between riders that no single READ can see.
    *Provenance:* a seat's guard train in a kit project, where two rows had each built the same view
    their own way, 2026-12-12.

607. **When the builder's session is gone, the READ's reader may build the fix round, if a session
    that never touched the row does the delta READ and the seat writes that on the row.** The reader
    already holds the context, and independence needs only the second reader to be new (see 33).
    *Provenance:* a fix round after a READ with findings in a kit project, 2026-12-10.

## Guards over code and builds (harvest 2026-12-22)

608. **When code moves into a new library, list by search every check that reads compiled code (type
    lists, instruction walks, binary readers), and plant one forbidden item in the new library for
    each.** Source scans get extended by habit, but a compiled-code check finds its program through
    one type and goes blind without a word. Feed them all from one list of the program's libraries,
    with a test that the list is complete.
    *Provenance:* one split in a kit project: three guards still read only the app, and after the
    first fix a fourth was found by a plant, 2026-12-13.
    *Seen: 2 (last 2026-12-13)*

609. **A guard over source files takes its file list from the build tool, decodes each file as the
    real compiler does, and is proven by real builds that carry a planted call.** Text rules miss
    files that are compiled all the same (a nested output folder, an upper-case extension, a file
    the build reads by itself), names joined from pieces, and bytes another code page reads
    differently. Prefer a check of the effect: this project plus one bad file must fail to build
    (see 158).
    *Provenance:* three READs of one build-warning guard in a kit project, each finding files that
    built clean past every check, 2026-12-13.
    *Seen: 3 (last 2026-12-13)*

610. **After any deliberate change that shows in a picture golden, measure the difference and take
    the golden again, even when the test still passes.** A pixel tolerance absorbs the change, so
    the test goes on against a stale picture with almost no margin for the next one.
    *Provenance:* a brighter label in a kit project changed 231 pixels against a tolerance of 238,
    2026-12-13.

611. **When code is copied, not moved, into a new program, its tests are ported onto the copy in the
    same change.** The original's tests stay green while any check in the copy can be deleted
    unseen, and removing the original later takes the only tests with it.
    *Provenance:* in a kit project's security READ three mutants that removed a copied module's
    fail-closed checks survived a green suite, 2026-12-14.

612. **When one repo holds two copies of a program, each copy's tests prove which copy they import:
    list every loaded module's file and fail on any from the other copy.** A shared helper that puts
    a fixed folder first on the import path makes the second copy's tests check the first copy's
    code, all green.
    *Provenance:* a program and its copy in a kit project, found by a reader's gate on the real
    tree, 2026-12-20.

## Tests that stand in for processes, states and time (harvest 2026-12-22)

613. **A stand-in for a killed or a running process is a real separate process: it really dies, or it
    answers a question before and after the step.** An object disposed early cleans up the very
    leftovers under test, and "it has not exited" stays true for a moment after a program died. A
    lock helper passes its lock to its child, and a system command copied under another name may
    quit at once.
    *Provenance:* a stale-lock test and two install tests in a kit project; 20 of 20 install runs
    were green with the program dead, 2026-12-21.
    *Seen: 2 (last 2026-12-21)*
    *Home: skills/falsify/SKILL.md, Rules (2026-12-22)*

614. **A test of "after X happens" reaches that state through the production code that makes it,
    never from hand arithmetic or a fixture built in the end state.** The hand-made state matches
    the author's idea of it, so the test stays green while the real one fails. A reader checks, for
    every such test, where its state comes from (see 169).
    *Provenance:* twice in a kit project: a window position computed by hand, and an item built
    already closed while a real close left the page's old status standing, 2026-12-20.
    *Seen: 2 (last 2026-12-20)*
    *Home: skills/falsify/SKILL.md, Rules (2026-12-22)*

615. **A check that something never happens (no reload, no write, no message) watches longer than
    every delay the code can wait before doing it.** A shorter watch sees nothing either way, so a
    mutant that acts late passes (see 313).
    *Provenance:* in a kit project a page waited 15 s before reloading and the probe also looked for
    15 s; the mutant survived until the probe waited 25 s, 2026-12-14.

616. **Something several callers share but that keeps its first caller's settings (a status line, a
    handler) is tested with each caller going first.** A probe that always opens on the same screen
    hides a broken second path.
    *Provenance:* a lazy-loading READ in a kit project; the mutant survived until the probe started
    on the other screen, 2026-12-13.

617. **A test that must put real files at a relative path uses one that resolves into a temp folder,
    such as a Windows drive-relative path.** Placed where the run started, often the build output
    inside the repo, the files are met by tests that walk the repo, which then fail at random in the
    middle of a delete.
    *Provenance:* a repo-walking test in a kit project failed on a folder another test was deleting,
    2026-12-13.

618. **A cost measurement proves that it reached the branch the change makes common.** On an
    off-screen test window the code can leave at its first geometry test and never run the expensive
    part; fake the geometry and keep the costly native calls real (see 527).
    *Provenance:* a reader in a kit project found a cost 100 times higher that the builder's own
    test could not see, 2026-12-13.

619. **A generated script meant to run as root is tested as the very same text, run by a real shell
    as a normal user against a made-up root folder and fake system tools first on the path.** String
    checks prove nothing about what a privileged script changes. The generator bakes in both paths;
    compare the whole tree before and after, twice for apply and twice for undo.
    *Provenance:* a modules-load step in a kit project; the tree listing showed leftovers from the
    fake, and seven mutants died as predicted, 2026-12-13.

## Scoring mutants and stopping commands (harvest 2026-12-22)

620. **A falsify driver scores a mutant from the test runner's own per-test markers, fails when any
    chained run fails, and calls a mutant that did not compile "no result".** The last command's
    exit code, a console line glued to its neighbour, or a compiler error that matches the failure
    pattern each gives a wrong score. Check the failing names against the summary count (see 10 and
    187).
    *Provenance:* three drivers in a kit project mis-scored 1, 2 and 3 mutants, each found by
    reading the saved output, 2026-12-13.
    *Seen: 3 (last 2026-12-13)*
    *Home: skills/falsify/run-mutant.sh; tests/run-mutant.test.sh (2026-12-22)*

621. **A mutant that survives "by design" is a claim: prove it in the real program before writing it
    down, or add the kill case.** The argument rests on what you believe the program does, and a
    newer version can do more (see 144).
    *Provenance:* a guard's note in a kit project called a shell expansion harmless; the installed
    shell runs a command inside it, and the note was withdrawn, 2026-12-13.

622. **Stopping a command kills the whole process group of the script it started, and waits for it,
    before any clean-up.** A killed process ends alone; its own children finish their writes after
    the clean-up, so a command that said it had backed out had still moved the main branch. Test
    with the real child running when the stop lands (see 104).
    *Provenance:* a copy-install command in a kit project, reproduced with real git at 20 to 50 ms
    stop times, 2026-12-18.

623. **A command stopped by a signal describes what it left from the state it reads after the stop,
    never from where the signal landed.** "Back where it started" is true only on the path that
    undid the work; a signal after the last step, or during the clean-up, prints the same line over
    finished work. Record what the run did, read the state again in the handler, and let the
    clean-up finish.
    *Provenance:* a copy-install command in a kit project printed that line over a finished install
    and a 4 MB leftover, 2026-12-18.

624. **Before a limited live check on another machine is spent, a trivial command proves that the
    remote session can run the tool at all.** A remote login can lack what a desktop session has, so
    the tool fails at a line the change never touched and the one allowed run proves nothing.
    *Provenance:* a verifier's single permitted remote run in a kit project, 2026-12-18.

625. **The expected file for a conflict resolved by hand is built from `git merge-file --diff3`, and
    proven by applying the rider's own patch to the train's copy.** An empty base side shows that
    both sides only added lines; the conflict text of `git merge-tree` can align the same part
    differently and drop lines.
    *Provenance:* a union of two added functions on a kit project's train, where two blank lines
    vanished, 2026-12-13.

## Briefs, rulings and the human's own words (harvest 2026-12-22)

626. **Each new ask of the human is stored word for word, with its date, when it is given, and a
    brief quotes the human only from that file; anything from a handover or banner is labelled as
    the seat's own.** Transcripts expire, and a seat's summary mixes the human's words with its own
    replies, so its proposal turns into a requirement the builder defends. An audit of what was
    asked names every source it could not read (see 539).
    *Provenance:* an audit in a kit project found one named spec nowhere, and a study brief gave two
    of a former seat's plans as the human's, 2026-12-20.
    *Seen: 2 (last 2026-12-20)*
    *Home: skills/orchestrate/SKILL.md §11 (2026-12-22)*

627. **Every row gets a brief file before its assign message, even a two-line one.** A row handed
    over by message alone leaves the fresh reader without a contract to check against.
    *Provenance:* a small row in a kit project, whose reader's start command found no brief,
    2026-12-13.

628. **When a ruling on a seam between two builders changes, one final message goes to both: it names
    the shape, says that it overrides every earlier one, and is saved in the ruling file.** Messages
    cross, so each builder can be holding a different ruling.
    *Provenance:* two builders in a kit project, one already switched to the ruling being withdrawn,
    2026-12-13.

629. **Before writing into a shared toolchain folder (an SDK's import folder, a global package
    cache), ask the seat, even for a probe that cleans up after itself.** Sibling sessions build
    from that folder at the same moment.
    *Provenance:* a build-guard READ in a kit project, 2026-12-13.

630. **A reader checks a new status text against everything the same view already shows, in every
    state, not only in the states the pictures cover.** A note that reuses an existing sentence can
    print it twice in one view.
    *Provenance:* a READ in a kit project where the status line above already said it, 2026-12-13.

## Git output, branches and copies (harvest 2026-12-22)

631. **A check that decides which folders a commit touches runs `git diff --no-renames`.** With
    rename detection, git's default, `--name-only` lists only the new name of a move, so a file
    moved in from outside passes a "this folder only" check.
    *Provenance:* a security-fix tool in a kit project accepted such a move until a READ probed it,
    2026-12-19.

632. **`git status --porcelain` is parsed line by line from the raw output, never stripped as a whole
    first.** The status code can begin with a blank; stripping removes it from the first line only,
    so that one path loses its first letter while every later line reads right.
    *Provenance:* a busy-checkout message in a kit project named a file wrongly; a test now pins the
    exact path, 2026-12-19.

633. **A path-limited log that looks for a mark in merge messages needs `git log --first-parent … --
    <path>`.** Without it git leaves out a merge whose folder equals its second parent's and lists
    the branch commits, which do not carry the mark, so a marked merge reads as unmarked with no
    error.
    *Provenance:* a study in a kit project, caught in a scratch repo before the build, 2026-12-20.

634. **A tool that reads other repos with git unsets every name that `git rev-parse --local-env-vars`
    prints, plus `GIT_CEILING_DIRECTORIES`, sets `GIT_NO_LAZY_FETCH=1`, and stops if git cannot give
    the list.** A hand-written list misses names, and an inherited variable then points the tool at
    another repo; without the last switch a "read-only" run fetches into a partial clone.
    *Provenance:* two READs of an audit tool in a kit project, 2026-12-18.

635. **A test that a tool never rewrites git's index moves the changed file's time stamp back by more
    than a second first.** Git treats a change in the same second as uncertain and leaves the index
    alone, so the test passes with or without the fix.
    *Provenance:* a falsify mutant in a kit project survived until the file's time was 100 s old,
    2026-12-18.

636. **Before pushing a row branch, `git branch --show-current` must name it; after, `git ls-remote
    origin <branch>` must equal `git rev-parse HEAD`.** `git checkout <sha> --` detaches HEAD, later
    commits land on no branch, and the push sends the branch's old tip and still reports success
    (see 30).
    *Provenance:* in a kit project a push shipped only the first of six commits, 2026-12-20.

637. **In a fix round on a branch already pushed for review, main comes in by a merge on top of the
    pushed tip, never a rebase.** A rebased branch needs a forced push, which the guard refuses, so
    the gate ran on a commit that can never be pushed.
    *Provenance:* a builder in a kit project saved the run only by proving that the gated and the
    pushed trees were the same in every folder the gate reads, 2026-12-20.

638. **A branch that holds a `git subtree` copy is never rebased or squashed: merge main into it,
    land it with `--no-ff` from a throwaway worktree, push in the same breath, then compare the
    folder's tree id with the source's.** A rebase replays the copy at the repo's top, drops its
    folder and still reports success, which on a live checkout takes the program down; a squash
    loses the trailer every later pull needs (see 31).
    *Provenance:* two rehearsals of one landing on stand-in repos in a kit project, 2026-12-22.

639. **Nothing moves a shared merge worktree before the lock that guards it is held.** A chain of
    `git checkout` and then the locking merge script changes the tree under a merge already testing
    it, and the lock refuses the second run only afterwards (see 318).
    *Provenance:* a switch plan in a kit project, found by a reader before it ran, 2026-12-22.

640. **Before a second copy of a folder lands beside the original, merge main into every open branch
    older than the original's last move, or check where each branch's change ends up.** Git follows
    an old path by its content; with two identical targets it picks one without a conflict, so a fix
    can land in the copy while the original stays broken and every test is green.
    *Provenance:* three of 15 open branches in a kit project went to the wrong folder in a trial,
    one with no conflict, 2026-12-22.

641. **A change to a shared program that runs inside copies with their own update schedule is tested
    both ways: the change against the copy as it is today, and a newer copy against today's
    program.** The merge is live inside every old copy at once, and undoing it meets the copies that
    already updated; same-version tests are green in both cases. Take the other side's real files
    from git, not a stub.
    *Provenance:* in a kit project every copy's inbox would have failed at the merge, and the fix
    for that still broke the reverse direction, 2026-12-22.

## Gates and the sessions they serve (harvest 2026-12-22)

642. **Every fix round ends in the full gate, whole-tree checks included, before its delta READ.**
    The row's own tests pass code that a tree-wide word or lint check refuses, and a delta READ that
    takes that run as gate evidence passes it too (see 183).
    *Provenance:* two fix rounds in a kit project; the word check went red at the next rebase, on
    their lines, 2026-12-18.

643. **After a gate that stops at its first red is fixed, run the folders it never reached before
    queueing it again.** The red says nothing about them, so a second fault there costs another
    whole run (see 315).
    *Provenance:* a kit project's merge gate went red in its fourth folder; the eight after it were
    run side by side before the 40-minute merge started again, 2026-12-22.

644. **A gap the builder already knows of is a failing test or a written ruling, never an "info" line
    in a green suite.** The line keeps the gate green while the gap breaks the row's acceptance, and
    a verifier who trusts the pass line never sees it.
    *Provenance:* a guard suite in a kit project printed "opened (listed gap)" and passed; the READ
    found that gap among five ways to the protected data, 2026-12-20.

645. **A gate, plan or tool handed to another project is run once from a session of that project
    before it is called ready.** Identity, folder and permission checks can pass only for the
    makers' own sessions, so every run they make is green and proves nothing for the receiver.
    Rehearse each step as the session that will run it, the test gate included (see 266).
    *Provenance:* a copied program in a kit project: green at home, about 300 tests red on the first
    run from the receiving project, 2026-12-22.
    *Seen: 2 (last 2026-12-22)*
    *Home: skills/orient-read/SKILL.md, step 8 (2026-12-22)*

646. **A check or installer that meets live state is tried on that state before hand-off: read the
    live value once, read-only, and run the copy's own gate on a scratch clone of the real tree.** A
    stand-in built from the template proves only the template; the live service can start from an
    older path, and the real tree holds tests the fixture lacks (see 287).
    *Provenance:* two rows in a kit project whose toy fixtures passed while the real tree or the
    live check would have gone red at the merge, 2026-12-20.
    *Seen: 2 (last 2026-12-20)*
    *Home: skills/orient-read/SKILL.md, step 8 (2026-12-22)*

647. **A test runner you write proves that each test ended and that the run reached its own end; a
    printed `Ran N … OK` and exit 0 prove neither.** A process that leaves from inside a test or a
    teardown can print both. The child writes an end mark after the runner returns, a test counts
    only at its stop, and each child writes files of its own.
    *Provenance:* a side-by-side gate in a kit project could end green on a red test in three ways,
    2026-12-22.

648. **"Nothing changed during the run" compares the modification time as well as the content.**
    Content read at the start and at the end cannot see a file that was changed and put back in
    between. A rewrite with the same bytes then counts as a change: say so and accept it.
    *Provenance:* a gate in a kit project passed a tree whose test file was swapped and restored in
    the middle of the run, 2026-12-22.

## Tests that see the real path (harvest 2026-12-22)

649. **A RED in which every test fails because the code file is missing is followed by a second run
    against a stand-in that loads and returns a plausible wrong result.** An import error reddens
    all tests for one reason, so a test that cannot fail on its own promise hides in the crowd (see
    173).
    *Provenance:* in a kit project 21 of 24 tests failed against the stand-in; the three that stayed
    green were each explained and given a mutant, 2026-12-20.

650. **A mutant that goes red with fewer failures than predicted shows a weak check: find the check
    that passed, strengthen it, and run the same mutant against a new written prediction.** A check
    that samples "nothing shown yet" at one moment can run before an earlier read lands and pass;
    time the first showing against the arrival of its trigger instead.
    *Provenance:* a page tag drawn too early in a kit project gave 5 reds where 8 were predicted,
    and 8 once the timing was measured, 2026-12-20.

651. **A test that proves "no network call" also traces every command the code runs and fails on any
    that is not on a list of allowed reads.** A network read that writes nothing leaves files and
    refs the same before and after. Run with network protocols switched off as well.
    *Provenance:* a mutant that listed a remote survived a whole suite in a kit project, 2026-12-20.

652. **A probe for a crash in a hand-over to the UI runs the work on a real separate thread, never
    through a pool task it waits for.** Waiting can run the task on the same thread, where a
    catch-all swallows the error, and the probe says "no error" for a crash the app has. A state
    that stops updating with no error shown is the sign.
    *Provenance:* a reader in a kit project got "no error" twice for an exception a real thread
    showed at once, 2026-12-21.

653. **When a mutant that moves only incidental state (start positions, iteration order) reddens a
    behaviour test, that test takes its setup from the data instead.** It leans on the incidental
    state, so it fails on harmless changes and passes on real ones by luck.
    *Provenance:* drag tests in a kit project had picked their target relative to a bubble's centre,
    2026-12-20.

654. **A setting that is both saved and changed live is tested twice, started with it saved and
    switched to it, and the two must look the same.** A part built before the saved value applies
    keeps the default's measurements, which a suite that always starts in the default never sees
    (see 510).
    *Provenance:* a theme with a wider font in a kit project cut a name only when the app started
    with it, 2026-12-22.

655. **When every test replaces a seam with a fake, one more test builds the real object behind it
    and fakes only the outside world, after the framework's own start-up.** Construction, wiring and
    clashes with the framework's global state are exactly what the fake hides (see 205).
    *Provenance:* an app in a kit project crashed at every start in one mode with 302 tests green,
    2026-12-22.

656. **When a test calls the update function itself, each real trigger (start, move, setting change)
    gets a test that does not, falsified by deleting that trigger.** The function can be right while
    nothing calls it (see 100).
    *Provenance:* in a kit project deleting any of four calls to a layout function left 157 tests
    green, 2026-12-22.

657. **A timer that re-arms itself with the time left is tested once on the real clock, counting its
    wakes, and rounds its wait up.** Timers may drop a fraction of a millisecond and wake early; the
    handler then re-arms with almost nothing and spins, which a hand-driven clock never shows.
    *Provenance:* a blink in a kit project woke about 200 times at each end while every test was
    green, 2026-12-22.

658. **After a refactor puts a field behind an owner that can be null, a release test holds the inner
    object itself, and its mutant is run again even when no test changed.** Read through the owner,
    the field says "off" because the owner is gone, not because the thing stopped (see 154).
    *Provenance:* a mutant that left a moved rule's timer running passed all of the host's old tests
    in a kit project, 2026-12-22.

659. **A test for a race repeats the short event on hundreds of separate objects, keeps each watcher
    on its object until the event has happened, and asserts that the events were met.** One event
    rarely meets a watcher, so a broken version passes most runs.
    *Provenance:* a folder-swap test in a kit project let a two-call mutant through; 300 swaps
    caught it in three runs of three, 2026-12-22.

660. **An engine that takes any graph or tree is tested on lopsided shapes (one node with hundreds of
    links, two such nodes joined, all linked to all) and once, read-only, on the busiest real
    data.** Evenly spread links prove size, not shape: a force summed over links overshoots past a
    count the stand-in never reaches. Limit the sum, not the count.
    *Provenance:* a layout engine in a kit project passed on 1,300 made-up items; one real item with
    403 links threw the picture 1e26 wide, 2026-12-22.

661. **A judge tested on made-up facts is also checked against one real run: every fact name exists
    there, every wrong value reddens the real facts too, and each names the one check it must hit.**
    Made-up facts go stale without a word when the probe changes, and a wrong value that reddens an
    unrelated check looks like proof.
    *Provenance:* a browser check in a kit project grew from 30 to 75 checks while its test still
    fed it the old shape, 2026-12-22.

662. **A name matched against a list finds its best match over the whole list first, and only then
    are exclusions applied; an excluded best match is a refusal, never the next best.** Filtering
    first hands the excluded name's identity to a shorter or weaker match.
    *Provenance:* in a kit project a session of a linked folder took the rights of the project whose
    name it began with, 2026-12-22.

## Pages, presses and what a person saw (harvest 2026-12-22)

663. **A check of words on a screen measures how each word is drawn (how many lines its letters lie
    on), not only its text and whether the box overflows.** A word broken in the middle inside its
    own box has the right text and overflows nothing.
    *Provenance:* a phone table in a kit project showed "pictu / re / only" with every check green,
    2026-12-22.

664. **When a fix turns an unrelated check red, find what that check was measuring before changing
    either.** A check can be green because of the neighbouring defect.
    *Provenance:* a scripted drag in a kit project was cancelled out by a pointer read a few pixels
    off, so "nothing jumps" had never seen the drag, 2026-12-22.

665. **A motion or timing check that failed while others ran beside it is run again alone before it
    is called a fault.** Pages that share one browser starve each other's animation frames; take the
    final evidence one page at a time (see 199).
    *Provenance:* page checks in 3 to 10 tabs at once in a kit project gave motion failures that all
    passed alone, while the real faults failed both ways, 2026-12-22.

666. **A probe that presses things reports the first press on a freshly opened page on its own, and
    repeats it from a fresh page.** The first press redraws the page and heals a stale measurement,
    so a run of many presses is green while the press every user makes is wrong.
    *Provenance:* 34 of 34 presses landed in a kit project; the first press after opening missed
    1,162 of 1,290 targets on a larger data set, 2026-12-22.

667. **Before a rule infers "the person has seen this" from stored state, check in the running page
    that the page shows it in that state, and in what order the page writes.** A command between two
    writes copies the old state, and the guess deletes the very text it was built to keep. When
    nothing stored records the reading, refuse and make the caller say what happens; never add a
    stamp that guesses.
    *Provenance:* a board command in a kit project lost a reply on a slow line with its tests green,
    2026-12-22.

## Plans, undo steps and how-to pages (harvest 2026-12-22)

668. **A written step list is proven by doing exactly what it says and running the full gate, never
    by counting which tests fail when the value changes.** A test stops at its first failed assert,
    so the further lines in it that also need the edit stay hidden and the list ends up short.
    *Provenance:* a release checklist in a kit project named two test lines; one of those tests held
    two more version numbers, 2026-12-22.

669. **An undo is rehearsed by making every step fail before and after it acts, then by stopping the
    script at every source line inside its steps, once by signal and once by kill, with a full
    listing (links, bytes, modes) compared each time.** The undo is code nobody runs until the bad
    day, whole-step failures cannot see a stop between two calls, and a killed process runs no undo:
    a documented command must still go on from there (see 214).
    *Provenance:* one folder switch in a kit project: 56 staged failures found a stray link, and
    stopping at 262 lines then found one that left the names swapped, 2026-12-22.

670. **A reader of a plan makes each step fail once, then does what the project's standing rules say
    to do next.** The failure can be harmless while the habit that follows does the damage.
    *Provenance:* in a kit project's switch plan a refused push was harmless, but the usual fetch
    and rebase after it put conflict marks into a script three live programs shared, 2026-12-22.

671. **A how-to page is tested with every command in its own fresh shell, and with its files saved
    wherever the page leaves open.** A variable set "once" is gone in an agent's next command, and a
    file saved in the repo makes a later step that needs a clean tree refuse (see 392).
    *Provenance:* a reader new to the program found both traps in a kit project's setup page that
    worked for its author, 2026-12-22.

672. **A block of commands meant to be pasted whole ends before every manual step, and never
    overwrites what it keeps for the way back.** A line left for the reader to fill fails alone and
    the lines after it still run; a second paste replaces the saved copy with the changed state (see
    484).
    *Provenance:* a page in a kit project, pasted with a value unfilled on a throwaway copy, deleted
    a pushed branch, 2026-12-22.

673. **A recovery command block is run cut off after each of its commands and pasted again, from
    every state the folders can be in, including ones the program never leaves; where it cannot
    help, it changes nothing and says so.** Run whole from expected states only, it can stop for
    good on a second paste or write files before it is refused (see 392).
    *Provenance:* a folder-switch page in a kit project could not be pasted again after its move,
    and in 44 of 49 states it changed files before being refused, 2026-12-22.

674. **The line a how-to page gives for a failed step also does what the block skipped after it, and
    is tried to the block's end state.** A command that succeeds alone can leave the rest of the
    block undone.
    *Provenance:* after a refused push was retried by hand on a kit project's landing page, the main
    checkout lacked the landed files and the scratch folder stayed, 2026-12-22.

675. **A guard that scans state must run before any step that erases what it scans, or read that
    step's record of what it erased.** A guard placed after the erasing step can never fire and
    prints green on every input; prove it red by mutating the writer of its input, not only the
    guard.
    PRS (2026-10-26): A guard's count holds only for the stage it ran at, so run it again after
    the last step that moves its input (see 87).
    PRS (2026-11-14): Mutate a pipeline step by feeding the step's own input (the artifact before
    the step) to every check.
    *PRS (2026-12-25):* Was lesson 61 until the kit numbered a lesson of its own 61; older notes that cite 61 for this rule mean this one.

676. **A measuring guard draws its measured landmarks on the output it judges.** A sample too
    sparse to land on the feature can still give a plausible number and a clean log; a
    measurement nobody can see is a measurement nobody can check.
    *PRS (2026-12-04):* Draw the marks shown to a human with the reader's own code (import it, never
    re-implement it), assert the drawn numbers equal the saved run (non-zero exit on a mismatch or
    on zero checks), then look at every picture; two reader slips (a tracker jumping onto hair, a
    tip landing on the root end) showed only there.
    *PRS (2026-12-22):* Look at a mask-based measure on a busy scene before measuring its noise: a
    "differs from the backdrop" mask that is right on a plain backdrop counts walls and ceilings as
    the subject.
    *PRS (2026-12-25):* Was lesson 62 until the kit numbered a lesson of its own 62; older notes that cite 62 for this rule mean this one.
    *Seen: 3 (last 2026-11-30)*

677. **Write the gate log's SHA line after the gate slot is acquired; commit first, and never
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
    *PRS (2026-12-25):* Was lesson 63 until the kit numbered a lesson of its own 63; older notes that cite 63 for this rule mean this one.
    *Seen: 3 (last 2026-11-18)*

## Submitted (not yet cleaned)

Last clean: 2026-12-22

A session that learned a lesson appends one line here the same day:
`- <the rule>. Why: <what goes wrong without it>. Case: <date>, <row or area>.`
No project names, folders or people. Once a week the `lessons-clean` skill turns these lines into
numbered lessons above (or one marked addition to an existing lesson), empties this list and moves
the date.

- A plugin's own commands are allowed by one small permission hook that matches the whole command, never by a wide `allowed-tools` rule in a skill. Why: the skill's rule ends with the turn that called it, so the user is asked again while they are elsewhere, and with a `*` it also allows the commands that delete or overwrite. Case: 2026-12-22, a board plugin.
- A test of a repair lets the code make the repaired state, and the sequence (break, run, mend, run) is run once with the real tool before its stand-in is written. Why: a test that writes the healed file by hand passes while the real tool never heals it. Case: 2026-12-22, a launcher's import check; its independent read caught it.

- **A test of a direction checks the place after each step, never only after a there-and-back pair.** Next then previous ends where it started whichever way each key goes, so a swapped pair stays green. *Provenance:* a reviewer swapped the two arrow keys of a picture viewer and the 78-check browser suite stayed green, 2026-12-22.
- **A page that saves while someone works writes only over the copy it last saw; refused means read, join, try again.** A blind field update looks safe and passes every one-device test, but a page whose live list went quiet wipes what the other device wrote, and says "saved". *Provenance:* in a kit project five of 17 save proofs with two devices and a cut connection were red on a page whose own checks were green; a random run then found one more loss the named cases missed, 2026-12-22.
- **A control that acts when the finger lifts throws away the click that follows, wherever it lands, and the check looks at the screen half a second after the tap.** The late click hits whatever is under the finger by then: a closed view opened again from the picture below it. *Provenance:* a kit project's full-size view, seen only because a later step of the browser check found its button covered, 2026-12-22.
- **A server that gets a second way in (a proxy, a tunnel, a private network) drops every rule that says who is "local".** The visitor chooses the Host header and the proxy passes it on, so "asked at 127.0.0.1" proves nothing; prove it with a secret over a random value. *Provenance:* a local page got a private https address; its health line, open to "this computer", gave the project's name to the whole network, and the first repair judged by Host again, 2026-12-22.
- **A checker stands in for the service, never for the program that talks to it: the real client runs against a fake service, with the real service's socket hidden.** A stand-in program answers the way its author expects, so the builder's tests and the code share one belief; the real client adds warnings, headers and waits nobody thought of. *Provenance:* in a kit project the builder's stand-in program passed every refusal case; the real client over a stand-in service printed a version warning first, and the command showed that warning to the user as the reason, 2026-12-22.
- **A saved judgment carries what the person was looking at, and the save compares it with what is there now.** A mark stored under a name alone moves to whatever the name points at later: made offline or on a page that missed the change, it lands on something the person never saw, and the page says "saved". *Provenance:* a kit project's picture review passed its 78 browser checks and a random two-device run; the reader swapped one picture behind an open page and the Like landed on the new one, 2026-12-22.
- **When two texts are joined, "already there" means a whole part, never "contains", and only a text that was really stored counts as seen.** A short text inside a longer one ("red" in "reduced"), or equal to what was typed on the way, is dropped without a word; doubled words are the cheaper mistake. *Provenance:* a kit project's two-device comments: a reader found the first loss, the builder's own key-by-key case the second, 2026-12-22.
- A guard that protects a user's mark by asking the server "is it marked?" is tested with a mark the server has not received yet: a page left open on the old state, and a device that is offline. Why: both pass the guard, and the mark then lands on something the user never saw while the page says "saved"; close it at the action that changes the item (an id never shows something else), not only in the page. Case: 2026-12-23, a review page read by a verifier.
- **A new refusal placed earlier in a program sends the tests of every later check back for a look, and each later check's mutant runs again.** The old test's input now stops at the new refusal; changing only its expected text turns it green while the later check is no longer tested. Give it an input that passes the new rule and still reaches the later check. *Provenance:* in a kit project a new rule refused a publish before the slow step, so one case of the "a mark arrived meanwhile" test no longer reached the second look; with a new input, removing that look turned the case red again, 2026-12-22.
- The thing the human named gets its own row on the day they name it, and every status report says first whether THAT exists; its groundwork is reported as groundwork. Why: groundwork finished for days reads as the thing itself, and the human finds out late that the part they asked for was put off. Case: 2026-12-22, a plugin asked for on day one, its foundations built for two days.
- A builder searches for the functions it needs before it reads big files whole. Why: whole reads spend the context the fix round needs, so a second session must take the fix round. Case: 2026-12-22, about 200K tokens spent before the first line was written.
- **A guide that works out the next step by looking is read in every state a user can come back in, the one just after each step included, and what it prints there is done as printed.** A failed check that reprints its whole step tells someone who already did it to do it twice: "add this block" a second time makes the file invalid. *Provenance:* a set-up walk-through passed 45 mutants and a full gate while its normal path, looking again before the certificate was ready, told the user to add a web-server block that was already there; the independent read ran it with the real server, which refused the file and stayed down after the printed restart, 2026-12-23.
- **A new check that joins a shared run compares the state before and after its own act, and is run once with its whole group before the gate.** Alone it starts from a clean state, so "nothing is marked" is true by luck; an earlier check in the group has already marked something. *Provenance:* in a kit project a new browser check passed alone and with two neighbours, then turned the 10-minute gate red on a mark an older check had made, 2026-12-23.
- **When a second check of the same guarantee finds another timing hole, remove the event that starts the race; don't patch the next window.** Each patched window leaves a smaller one, and every round costs a build, a gate and a read. Ask what has to happen first in every remaining case, and make that impossible or refused. *Provenance:* a review page could save a mark on a picture that had been swapped under its name; one round of guards in the page closed two holes and left two; one rule in the publish command (a posted name never shows another picture) made both unreachable in one small round.
- **Printed steps are tried with two of everything: a second name, a second project, another provider, then the undo of one of them.** A fixed file name in a how-to is a resource every later run shares; one user with one name never shows that the second run writes over what the first still needs. *Provenance:* a setup guide kept every provider's key in one file; three rounds of single-name walks were green, and the first two-name walk left the user's own web server unable to start after a reboot, 2026-12-23.
- **A check in front of a restart sees what the restarted program will see: the same program, the same file, the same values.** A running service judges a new file with the values it started with, and a check typed by hand lacks the values the service is given; the first lets a bad key through to the restart, the second refuses a good file. Best is a change that needs no restart: the service reads the value itself at every reload. *Provenance:* in a kit project a set-up guide's "check, then restart" line stopped users whose file was good, and the reload put in its place would have passed a mistyped key on to the restart, 2026-12-23.
- **An id kept so that a second press can't send twice ends when its write is seen in the store, not when the call returns.** A press that times out can still land; the kept id then belongs to an answer that was read, and the next press writes over it: the page says "sent" and nobody is told. Test it with a write that lands after the time-out, is processed, and is followed by a new question on the same item. *Provenance:* in a kit project an online question board had green tests for "pressing again sends once"; the reader let the late write land first, and the user's answer to the next question was lost, 2026-12-23.
- **A stand-in for a remote store plays the states between "asked" and "stored": seen locally but unconfirmed, accepted but unconfirmed, landing after the time-out, refused after the time-out.** One that answers at once keeps every test green while the page claims a save the service has not confirmed, and no test can show it. *Provenance:* in a kit project the reader found the false "Sent" by reading; the stand-in never set the pending mark, so no test could turn red, 2026-12-23.
- **A fix order names the state that must hold and how it is checked, never the words or the command to use.** A line the seat prescribes is built as written and judged by nobody: the builder follows it, the reader finds it. *Provenance:* 2026-12-23, a how-to with printed steps: two of the next check's three findings were the seat's own prescribed sentence and one-line command; once the order gave the condition and asked for a better way, the builder found the hole in the seat's design before building it.
- **A re-read reruns every earlier probe, not only the ones for the findings being fixed.** The fix is new code, and what it breaks is often something an earlier round had already shown to work; the contract names the fixed findings, so nothing points there. *Provenance:* in a kit project a fix round closed its finding, passed the gate and every command the contract named, and made the whole page blank for one legal id; only the first reader's hostile-input probe, green a round before and not on the list, went red, 2026-12-23.
- **A trial session gets throwaway memory: every place it can save a note is read-only or a stand-in.** It treats the answers a tester makes up as the owner's decisions and writes them down for later sessions, and an automatic commit can publish them before the tester cleans up; hiding the project's own folders does not cover the memory folder. *Provenance:* in a kit project a walled-off trial of a plugin wrote two notes with invented decisions under the owner's name, and another session's auto-commit had them in the memory repo within a minute; the second trial, with every other memory folder read-only and its own a throwaway, left nothing, 2026-12-23.
- **A table that is looked up by a name from outside (an id, an error code, a file name) is made without built-in names.** In a plain object the name "constructor" finds a function nobody put there: one legal id then stops every draw, or shows code where a reason belongs. List every such lookup and fix them as one, with one mutant per table that puts the plain object back. *Provenance:* in a kit project one card id accepted by the checker left a whole question board blank; six tables had the fault, and three of them only gave small wrong signs, 2026-12-23.
- **Unsent work kept by a browser is written per item, only by the window whose user acted, and a finished item leaves a mark instead of vanishing.** Two windows share that storage: one that writes back its whole picture wipes what the other kept, and one that finds nothing can't tell "sent" from "never written". What a window merely works out by looking is shown, not saved. *Provenance:* in a kit project an idle second tab wiped a pressed but unconfirmed answer; tests with "two devices" had used one shared storage without noticing, 2026-12-23.
- **A check that a quote is really in its source must also check that it is a whole sentence.** Any run of words passes a plain "is it in there" test, so a quote cut after "Do not" passes and says the opposite. Compare from a sentence or line start to a sentence or line end, and let the refusal print the whole sentence. *Provenance:* a kit project stored the owner's sentences as the basis of later decisions; the plan's first check took any substring, and one of the owner's own sentences without its first two words would have passed, 2026-12-23.
- **A program that waits for work under way before it acts does that wait last, after every other wait, and a check slows each kind of work in turn.** A wait only covers what had started by then: a later wait (an upload) can end by starting a new save, which nobody waits for and which then undoes the final mark. *Provenance:* in a kit project a page waited for saves, then for picture uploads, then marked the answers sent; the slow-save test used a note and passed, while the picture's own save landed after the mark, 2026-12-23.
- **Slots, fields or guards that share one rule each get their own failing test.** A mutant that loosens the untested one stays green, and "no mutant survived" only speaks for the ones that were run. *Provenance:* in a kit project three text slots of an allow list refused a lone backslash and only one had a test for it; loosening either of the others left 58,000 checks green, 2026-12-23.
- **A list of quotes taken from live documents is checked against the documents as they are now, and once more just before it is stored.** Someone edits a document between the list and its use; the quote still stands in the list maker's copy, so their own check stays green while the proof is gone. *Provenance:* in a kit project one of 42 links lost its proof five minutes after the list was made; the maker's check passed, the second reader's program read the live board and failed it, 2026-12-23.
- **A number told to the owner is counted from what their screen loads, not from the raw store.** Drafts, hidden and finished records sit in the same tables, so a direct query counts things the owner can never find, and the number is believed because it came from the real data. Run the count through the page's own filter, and give the raw figure only with what it includes. *Provenance:* in a kit project the owner was told that 86 cards rested on a withdrawn decision; 48 were drafts the board never shows, and the figure was corrected to 38 the same morning, 2026-12-23.
- **A fault planted in a test is shown to have happened, at the moment meant, by removing the handling and seeing red.** The program under test may hide it: it retries the refused save by itself, or it leaves the page and takes the delayed write along. Slow a late write where it is stored, and refuse by content, never "the first one". *Provenance:* in a kit project three of 16 mutants survived a green browser check of a Send button; all three faults had never taken place, and all three died once the slowness moved to the server and the refusal matched the content, 2026-12-23.
- **A yes is stored with what it was given for, and checked against the world at the moment it is used.** Explaining and doing are two commands with a pause between them; the thing explained (a network, an account, a target) can change in the pause, and the second command then acts on whatever is there now while the words the owner read describe something else. The explaining step records what it named; the acting step refuses anything else and explains again. *Provenance:* in a kit project a command told the owner it would open a page in this network only; the computer moved to another network before the yes, and the yes opened it there with output that looked the same, 2026-12-23.
- **An "off" command asks the running program what is on, not only the file that says so.** It removes the record and then the effect; cut short between the two, the record is gone, the effect stays, and the next "off" answers that nothing was on. Test it by killing the command at every moment and reading what the next command says. *Provenance:* in a kit project an "off" killed after 90 ms left an address open while both the repeated "off" and the status command denied it, 2026-12-23.
- **A check that words are really the owner's compares with the message they sent, never with the record that was filled from it.** The record sits where the tool's own commands can edit it: an option reworded after the choice, or an answer typed in for the owner, then passes as their words, letter for letter. Look for every command that can write the compared text before trusting the match. *Provenance:* in a kit project a strict "word for word" check passed every wrong quote in its tests, yet two everyday edit commands could store invented words as the owner's; a dozen older records already held a note no message contained, 2026-12-23.
- **A matcher reused on a new kind of text is tested there with every kind of thing it finds, and the function that hides a match in the message is tested by itself.** How it cuts text into words was chosen for the old kind (lines of code); in names, paths and addresses the separators differ, so one kind of match is still found and the other passes in silence. The message built from the same matcher then prints what it was meant to hide. *Provenance:* in a kit project a key search carried over from lines to branch and file names caught keys by shape but not by fingerprint, and its refusal showed one in a path, 2026-12-23.
- **A list that switches a check on is broken, not empty, when it names nothing to check.** A file that is empty, only comments or saved in another text format reads as "nothing to do", so the check stops without a word while every test with a missing file stays green. Refuse, say how to put the file back, and test each way a file can be there and useless. *Provenance:* in a kit project a missing list refused as it should, and an empty one or one saved as UTF-16 let everything pass, 2026-12-23.
- **"Nobody else is affected" is tried with the real names of everybody else, and with the new part broken.** One or two made-up outsiders pass by luck; a loose first filter matches a real one, and then a fault in the new part stops work it was never meant to touch. *Provenance:* in a kit project a check meant for two repositories looked for a name anywhere in its list file; a third repository's short name stood in the file's comments, so its pushes started the check and would have been refused with a broken interpreter; the builder's report had said "never started" after two tries, 2026-12-23.
- **A check that must recognise an address takes its test cases from the program that will use the address.** A list of forms written from memory misses the odd ones, and each missed form is a way past the check. Ask the program how it reads each form (many have a diagnostic switch), then test that one. *Provenance:* a kit project's list of 27 address forms was green; the independent read found a 28th family, a port in brackets, that the version control program accepts, 2026-12-23.
- **One check that goes red alone in two unrelated full runs is read in the code before it is called load.** A slow machine only changes the order in which things arrive; when the same check falls each time, the order it can't stand is a fault the user can meet too, and every repeat of the run costs more than reading the ten lines it judges. Prove it by holding back the late part on purpose. *Provenance:* in a kit project a page-title check was red in two gates on branches that never touched it; the first time it was put down to load and rerun, the second time the code showed that a late name overwrote the count, 6 of 6 with the name delayed.
- **A user's yes counts only for what they were shown: the command that explains writes down what it described and when, the command that acts compares that with now, and a refusal never writes the note.** Otherwise the situation changes between the text and the yes, and a refused yes that prints the text again is accepted when it is simply repeated. *Provenance:* a kit project's command opened a network address in another network than the one described; the first fix let the second try through, both found by an independent reader, 2026-12-23.
- **An "off" command asks the running program what is still open, not only the settings file, and its test kills it before and after every step.** Cut short between deleting the file and restarting the program, it leaves the thing open and the next "off" answers that nothing was open. *Provenance:* a kit project, 60 kills over six steps; the address stood open at four of the twelve cut points, 2026-12-23.
- **To prove that a message holds a stored text, rebuild the whole message part the sending program would have written and compare it whole; never "begins with" plus a list of what may follow.** Each exception in such a list is also a way to cut a text short or to pass the program's own words as the user's, and every review finds one more. Run the copy of the program's wording and the program itself side by side in a test, and refuse what can't be told for sure. *Provenance:* in a kit project the "begins with" form let five kinds of cut or borrowed text through in one review; one whole comparison closed them and still accepted every older stored quote, 2026-12-23.
- **A sweep of bad inputs starts with a control: the same run with nothing bad in it must reach the end, and its line is read before the table.** When the stand-in data breaks another rule, every row stops there, and "no crash in any row" is true of a table that tested nothing. *Provenance:* a kit project ran 2,264 command runs with odd stored values; every run of one command was refused for a missing field in the stand-in card, seen only because the refusal texts were listed, 2026-12-23.
- **A text that says "done" is tested by drawing events in random order and asking, after each one, what a real client gets; the record that something once worked is no proof that it works now.** Fixed cases follow the order the builder had in mind, so the state between two commands is never looked at. Hold every place that shows the state against the same outside answer, and call a mismatch lasting only after the program's own refresh time. *Provenance:* a kit project's setup said "finished" while the device it named was locked out, in three states the builder's tests passed by; after the fix 881 random states showed no lasting mismatch, 2026-12-23.
- **A test of "what does it say now" looks before any command that repairs the state.** The usual next command quietly mends what changed, so a check made only after it sees a healthy system; the user asks in between, and is told that all is done. Change the world, ask at once, then repair and ask again. *Provenance:* in a kit project a setup command said "finished" while the device could no longer connect; the builder's test for exactly that change ran the repairing command first and was green, the reader's probe did not, 2026-12-23.
- **The first release of a file format decides what it says to a file from a later release.** Old sessions stay open across an update, and their text can't be changed any more: advice like "unreadable, delete it" then destroys what the newer version stored, and a missing companion file makes the old one start over. Tell well formed but unknown apart from broken; for the unknown one say "newer version", write nothing and create nothing beside it. *Provenance:* in a kit project found while writing the hand-over note for the next release; the red test showed that the old start command also wrote over the newer file and made an empty second board, 2026-12-23.
- **A reader's contract names the test files of every program that uses the changed file, not only the row's own; and a train runs all of them on the merged tree before its full gate.** A reader proves what the contract asks, so a crash in a second program that calls the same command stays unseen through any number of careful reads, and the full gate then finds it at the highest price. *Provenance:* a kit project's row passed three independent reads and its builder's own tests; the first run of the second program's tests on the combined branch crashed at once on data stored in another shape, 2026-12-23.
- **A request that may arrive late names the version it was made on; don't let it land and repair the damage afterwards.** A time limit ends the waiting, not the request: it is still carried out, over whatever came after it. Repairs written after the fact need the page to stay open and grow one rule per order of events. With a version (or "only where none is" for something new) the store refuses the late one; the writer then reads what is there and decides once, by the time the user gave the words. The same id for the next try turns "did it arrive?" into an answer. *Provenance:* in a kit project a send with a time limit and after-the-fact repair passed its builder's 61 checks and 13 mutants, and an independent read found five cases of doubled, undone or overwritten answers; versions closed all five and removed the repair code, 2026-12-23.
- **"The later one wins" is never decided by times that two devices wrote with their own clocks.** The device that runs behind loses its newer words to older ones, and nothing has to race: two edits closer together than the clocks are apart, and one failed save, are enough. Order by the store's version; where a user's time must decide, write it as at least one step past the newest time already seen, before the first comparison and not only at the write. Test it by setting the stored time ahead by hand. *Provenance:* in a kit project a page replaced the answer just sent with the older one and offered to send that; 16 random-order runs and 38 pairs of failing requests were clean, because no test moved a clock, 2026-12-23.
- **A random-order test is run on the version known to be broken before its green on the fixed one counts.** Evenly spread faults rarely hit the one request that matters, so the run is long, busy and proves nothing. Aim most of them at the critical step, put a change between the repeats, and keep the red count of the broken version beside the green one. *Provenance:* in a kit project the first 10 random runs were all green on code with five proven faults; aimed at the message itself, 6 of 8 went red, 2026-12-23.
- **A check judges a value with the same code that later uses it, and covers every kind of record the same screen shows.** A second, looser test of "is this usable" calls a value good that the user of it silently skips, and a rule added for one kind of record leaves the same false claim open on its neighbour. *Provenance:* a reader found both in one repair of a kit project: a picture address counted as fine but never fetched, and a status rule for cards that the documents in the same list did not have, 2026-12-23.
- **What starts a program without a person there (a start entry, a timer, a hook) is tested in the state an update leaves behind: the old version still on the disk, the new one installed, nobody has opened anything yet.** Package managers often keep the replaced version for days, so "use the folder that worked last" goes on working and quietly runs old code; a test that deletes the old folder only sees the good case. Ask the installer's own record which version is in use, and try once more after an old session has used the program. *Provenance:* in a kit project a board that starts after a restart came back on the replaced version every time, and the builder's own test had pinned that as right, 2026-12-23.
- **A probe's cage takes the network and the real services away before the first run, not after the first slip.** A sweep over "every command" also runs the one that opens a real address, and care about each case does not cover the case nobody thought of. Give the cage only a loopback, mask the programs that reach the machine's services, and log every call that hits a mask. *Provenance:* a reader's comparison run in a kit project opened a throwaway page on the machine's real home address four times, 2026-12-23.
- **A test that text is not cut off compares it with the room its container gives, never with the element's own size.** Text that does not wrap is laid out at its full width and then clipped, so the element reports a size that fits itself and the test skips the very line it should catch. *Provenance:* a kit project's wrap guard let a no-wrap mutant survive its whole test filter, 2026-12-23.
- **A rule about "what the person can see" is judged by what the screen leaves out, never by a list of the states somebody thought of.** A screen that hides a few known states shows every other one, so a value the program does not know slips past a check that lists the waiting states, and lands in front of the person unjudged. Refuse unknown values where they are written, and judge a stored one as visible. *Provenance:* a reader searched every order of states of a kit project's card breadth first; the brief named one way to a false claim on screen, the search found a second, one write long, 2026-12-23.
- **When a test times out, look at the machine's log for that minute before looking for the cause in the code.** Why: a full connection table in the kernel drops new connections, also inside the machine, so any test that starts a server hangs, in every session at once; each session then hunts a bug that is not there. *Provenance:* one time-out in one session and four in another within the same minute; the kernel log had "table full, dropping packet" for just that minute, and both runs were green afterwards, 2026-12-23.
- **A report goes out in the turn after its last check, never in the same one.** Why: calls sent together can't see each other's result, so the report states what was true before the check. *Provenance:* a builder told the seat that a train was not merged yet while the check beside that message printed that it was, 2026-12-23.
- **When a gate also tests the old installed copy, bring that copy up to date inside the same merge.** Why: the old copy still has the fault the merge repairs, so the repair is kept out by the fault itself, and running it again only rolls the dice. With both folders the same the gate tests the bytes that go live once, and the second merge and its gate fall away. *Provenance:* a kit project's merge gate went red on its live copy by exactly the fault the train fixed; carrying the update in the train made the next run green and saved a second gate, 2026-12-23.
- **A sentence that tells the user what an action does is checked by running the action in every branch it has, reading the sentence from the real screen, and comparing the two; the same check is then run on the version before the fix and must fail there.** Tests that compare the sentence with a copy of itself stay green while it is untrue. *Provenance:* in a kit project a settings text promised two things its script did not always do (a part kept without condition, "off at once" while in use); the text's own tests and full gate were green, a run of the real script on a stand-in tree found both, 2026-12-23.
- **A session does not load the code of a row whose first line of code still waits on another row's read; it gets a small job, or it starts when the wait is over.** What it read is gone when it is recycled, so the next session pays for the same reading again; only tests and a written resume note survive the wait. *Provenance:* in a kit project two sessions in a row read the same program for a blocked slice (the second one: about 100K tokens), wrote its failing tests and were recycled before the first line of code, 2026-12-23.
- **A reason that is stored and shown later is shown only while every value it names is still the current one.** A program notes why it switched something off, the user follows the advice and changes that very value, and the status line still repeats the old reason with the old value, so they are sent round the same step again. Comparing one of the values (the name) is not enough when the text also speaks of another (the address). Test it by doing what the text says and then asking for the status. *Provenance:* 2026-12-23, a reader followed the advice in a status line and got the same advice back.
- **A test of a repaired state goes on to the next thing the user does there, not only to what the screen shows.** The screen and the next action often read different copies of the same data, so the view can be right while the action still works on the old copy. After the check of the view, press the button the screen offers and check what it did, on the version before the repair too. *Provenance:* in a kit project a record made again after a delete was shown rightly and its test was green; the next press sent the deleted words as a second message, which the version before the repair did not do, 2026-12-23.
- **Which of two copies of a record is newer is told by the version the writer had on screen, never by the time stamps of two devices.** Clocks differ, are set back, and one stamp can sit on two contents; a stamp may decide only when neither side saw the other's write. The same rule serves every place that compares copies (save, mark, live refresh), or the one left out brings the old words back. *Provenance:* in a kit project a page compared two devices' times in two places; one put the user's old text back, the other sent a choice they had not made, 2026-12-23.
- A number that makes a retry harmless is used again only while the first try's outcome has not been shown to the caller; once shown, the same command is a new one. Why: a number kept by content or for a time drops what somebody meant twice (set A, set B, set A again). Case: 2026-12-23, plan of a command line over a remote login.
- A message counts as delivered only after the receiver has it, or the receiver names what it has when it asks again. Why: marked first and handed over second, a cut in between hides the message for good, and both ends look healthy; on one machine the gap is too small to notice. Case: 2026-12-23, moving a local waiting command to a remote login.

- **A review card for the human is walked again when a merge changes what its steps open.** A card's steps are true only for the build they were written on: a later merge that changes a launcher, a default or a start state makes the card impossible to pass, and the human finds out by failing it. Before such a merge lands, search the open review cards for the launchers and scenes it touches; run those steps again or take the card off until they are corrected. *Provenance:* a review card named a launcher; a merge one day later made that launcher open a different model; the human ran the steps about 20 days later, saw nothing and answered "needs a fix"; a measured run then showed the steps could not pass as written (2026-12-23).
- Before writing that a tool runs on a given machine, open the install page of every tool it is set up on top of, and take the highest hardware need found; a low-memory option with no figure counts as unproven. Why: the tool's own page can name no need at all while the page it sends you to states one the machine may not meet. Case: 2026-12-23, a tool survey for a kit project; the independent read found it.
- **A long sweep is timed on its first cases, split over separate processes and writes each part's result as it finishes, before the full run starts.** Why: cases that open and close a window or start a program slow the process down as they add up, so the first minute's speed says too little about the end; a result written only at the end is lost whole when the time limit stops the run. *Provenance:* in a kit project a sweep of 2,544 screens was stopped after 22 minutes at about half, with nothing written; split into six processes it finished in 6 minutes, 2026-12-23.
- **To compare two versions of a program over everything it prints and writes, run each in its own sealed world mounted at the same path, so that names, numbers and ports made from the path are equal and only true randomness is masked; and first compare two runs of the same version, to learn what differs by timing alone.** Why: masking whatever looks different hides the difference that was looked for, and a background helper that answers a moment later reads like a fault of the new version. Case: 2026-12-23, a comparison of 854 commands on each side: no difference in what they said, and the few in files were a helper coming back one command later.
- **A change that leaves something lasting on a machine owns its removal in the same row: list every leftover, and have the uninstaller remove it or say it.** A removal path written for the app's own files never learns of what a later feature added elsewhere, and "undo it first" is a chore the user will not know about. *Provenance:* a kit project's optional administrator step wrote a system file; its uninstaller, built later, removed only the app's own files, and the gap shipped as a sentence on screen until the user asked, 2026-12-23.
- **A time limit on a queued command goes inside the queue wrapper, round the command itself, never round the wrapper.** Outside, it also counts the wait for a slot, so on a busy machine the test is killed soon after it starts and the exit code reads like a failed or hung test. *Provenance:* a kit project, a 400 s limit round the gate throttle ended a green 85 s test with no result, 2026-12-23.
- **A check file rewritten for a redesign comes with a list of every old check: kept, replaced by which, or dropped and why.** The new file is green on its own terms, so rules that still hold vanish without a red line anywhere. *Provenance:* a kit project's map got a new look; the rewritten browser check had lost 14 rules that still held, and the hand-over did not say so, 2026-12-23.
- **Every check of something held, dragged or typed runs once more with the live data changing in the middle.** A redraw replaces what the hand is holding, and the page and the pointer then disagree about whether anything is held. *Provenance:* a kit project's map passed 183 browser checks; its independent read added a card while a ball was held, and more than half the balls never went home, 2026-12-23.
- **A test of Ctrl+C sets the signal back to its default in the child before it starts the program, and prints what it inherited.** A shell starts its background jobs with Ctrl+C ignored and every child inherits that, so a harness run in the background presses the key and nothing stops: a working program looks broken, or a test passes without ever testing the signal. *Provenance:* a reader's first batch of runs on a real terminal showed the prompt surviving Ctrl+C; the harness was a background job, and with the default restored the same program behaved as specified, 2026-12-23.
- **A test that sends itself a signal is run the way the gate runs it, in the background.** A background job starts with Ctrl+C's signal ignored, and a runtime that leaves ignored signals alone never delivers it: green by hand, red or empty in the gate. Hand the handler to the test through a seam, make the test say when nothing arrived, and prove the real signal outside the gate. *Provenance:* a kit project's interrupt test passed alone and got no signal under the gate throttle, 2026-12-23.
- **A reader checks a recorded answer against the person's own words, even when the change under review did not touch it.** An unchanged field passes every diff and every lint, so an answer filed wrong once is shown back as theirs in each later round. *Provenance:* a page listed a person's first answer as B for three rounds while their own message said A; a picture-only review found it, 2026-12-23.
- **A reader reads the contract again from the shared branch just before sending the verdict.** The copy loaded at the start is a snapshot; the person or the seat can amend it while the read runs, and a finding judged against the old text is wrong even when every fact in it is right. *Provenance:* a kit project's reader reported suggestions as out of scope after an amendment had allowed them, 2026-12-23.
- **In a log entry, check each claim word ("all", "fits", "unproven", who did it) against its own evidence, not only the numbers.** Numbers are copied from a source and come out right; the sentences around them get written from a one-line status summary that has already dropped the exceptions. Read the measurement table, ruling or history behind each such word, and compare the short status doc's limits with the log's, item by item. *Provenance:* a kit project's milestone entry had every sha, count and date right and six wording facts wrong at the fact check, 2026-12-23.
- **A speed check on a shared machine is judged against a fixed piece of work timed right beside it, and its limit is set by running the known slow version through it.** Load slows both alike, slow code only the first; a plain time or frame limit goes red on a busy machine and lets slow code pass on a quiet one, and "best of three" cures only the first. *Provenance:* a kit project's map had to run at 30 frames a second; the slow version reached 45 to 51 on a quiet machine and the repaired one 25 to 29 on a busy one, while the cost beside a fixed picture kept them apart (2.6 to 3.5 against 1.1 to 1.7), 2026-12-23.
- **A measured zero counts only where the same instrument has been seen to go red, in that same place.** A known-bad case that is red elsewhere proves nothing here: the counter may be looking at the wrong thing, or the place may have no bad case. Plant a fault of known size on the spot, plus one that stops just short, and check that the cell measures the object it names. *Provenance:* in a kit project a shape test gave zeros at one cut because it compared the skin with a strip 13-19 cm away; the zeros reached the human's card, and the known-bad control for the new cuts was itself clean there, so only a planted 1 mm fault settled it, 2026-12-23.
- **When a hook refuses a command, every part of it is undone work: redo the edits it carried before running what depends on them.** The refusal names one part, so the rest is easily taken as done, and a known-bad run without its planted fault passes and looks like proof. *Provenance:* a script edit and its test runs shared one refused command; only the runs were repeated, and two known-bad runs came back green because the fault was never in the script, 2026-12-23.
- **Before a recorded pass counts in a report, run the committed tool again and check the file it makes is the file that passed (same md5).** A pass is kept with the file it judged; if the tool changed after that run, nothing re-checks the old pass, so it reads as current while the tool now makes a file that fails. *Provenance:* a kit project's clean-up step showed a closed-shape PASS for one model from an earlier run; the committed script, re-run, made a different file with a pinched edge that failed the same check, 2026-12-24.
- A second machine that is a Windows desktop running WSL gets Windows programs (browsers, link openers) only on purpose, one such job at a time across every project, never by default from a helper. Why: Linux load and memory readings cannot see the Windows desktop heap; two projects' headless browser checks and test-opened tabs filled it and the machine needed hard restarts while WSL showed most memory free and low load. Case: 2026-12-24, two-machine runs.
- **An extra that passes alone is merged onto the live branch in a throwaway copy, and tested there, before its proofs are run.** Another extra's lines around the same spot change what the code does: an environment word put before a far command reached only the `cd` another extra had added in front of it. *Provenance:* a kit change between two machines, caught by a trial merge after its first mutant runs were queued, 2026-12-24.
- **After killing a program, wait until no process names its run folder before deleting the folder.** A killed browser still writes its profile while it dies, so an `rm -rf` at once leaves whole folders behind that every later run adds to. *Provenance:* 11 headless-browser run folders left by a toolbox helper on a kit machine, 2026-12-24.
- **A record that stops a request from being done twice outlives every copy of that request.** Dropping it once the caller has seen the outcome looks tidy, but an earlier try can still be on its way or waiting there, finds no record and does the work again: compare how long the caller waits with how long the other side lives. *Provenance:* a command line client gave up after 45 s, the server's process lived 60 s, and one post became two cards in an independent read; 79 cut tests were green, 2026-12-24.
- **A test that takes a stand-in away puts it back before its clean-up, and a whole run has a tripwire where the real program would be found.** The clean-up runs commands too, and without the stand-in it reaches the real program with the user's own settings; the test stays green. *Provenance:* a test for "the program is missing" called the machine's real `ssh` in every run, after that very accident had been declared closed, 2026-12-24.
- **Jobs that must not run side by side take a named lock before they join a first-come queue; they never ask the queue itself for fewer slots.** A job that accepts only slot 1 and stands at the head holds back everybody behind it while the other slots are empty. *Provenance:* two kit projects raised a shared gate queue from 1 to 4 slots; three jobs still queued with the old limit kept three slots idle until they were queued again, 2026-12-24.
- **An order to stop is finished only when what the jobs opened is gone too: windows, tabs, servers, on every machine they ran on.** Ending the jobs leaves these standing, and they can go on using up the machine. *Provenance:* a kit project's test jobs were ended within a minute of the order; the browser tabs they had opened stayed, and the desktop froze a few minutes later, 2026-12-23.
- **A guard in front of a tool judges each call the way the tool will read it, and refuses what it cannot read.** Apply the tool's own key renaming (taken from its code, not retyped), refuse two keys that become one name, and refuse a message the guard's parser cannot parse instead of forwarding it. Why: the tool renamed `project_path` to `projectPath` after the guard had checked only `projectPath`, and the guard's Python parser gave up at deep nesting that Node parsed, so both slipped through to a write. Case: 2026-12-24, BBQ ODN-787 (READ v2-Agni).
- **A script that fast-forwards a checkout for someone checks the index as well as the files, and turns autostash off.** `git diff --quiet HEAD` misses a change that is only staged; with `merge.autostash=true` git then stashes, fast-forwards and drops that staged change. Use `git diff --cached --quiet` too and `git merge --ff-only --no-autostash`; a git-ignored local file at a path the incoming commit adds is overwritten silently. Why: a "never loses his work" updater lost staged work in a throwaway-repo probe. Case: 2026-12-24, BBQ ODN-795 (READ w4-Idun).
- **A stand-in program on PATH has a tripwire right behind it: a second one of the same name that writes the call down and turns the test red.** A test that takes the stand-in away, or a clean-up that runs after it, falls through to the machine's real program with the user's own settings, and every test stays green. *Provenance:* in a kit project the real `ssh` was called in every run by one test's clean-up, found by a reader's tripwire, 2026-12-24.
- **"Done exactly once" over a line that breaks is repaired from a table of states, not from the last finding.** Rows: what the other side's note says (none, at work, died, done, over); columns: what this side knows (first try, asked again, typed again, killed before it spoke, its notes lost or one behind). Each cell gets what is done, what is said and a test, before any code. *Provenance:* in a kit project three fix rounds each moved the moment a new number is taken, and each opened the next double or the next command that could never be done, 2026-12-24.
- **The check of a repaired retry breaks the retry as well, not only the first try.** Why: a repair that lets an unknown command be done again is tested with one failure and passes, while a failure inside the second try is taken for the old one and the work is done twice in silence. *Provenance:* a kit project, the third round on one command line to a server: two tests that ended the second try before it noted its result were red on the repair and green on the version before it, 2026-12-24.
- **A guard that checks a path reads it exactly as the tool will, and refuses a form the tool reads differently; it never resolves the path more kindly than the tool does.** Why: the guard expanded a leading `~` to the home folder and saw an approved copy, while the tool took `~/...` as a folder named `~` under its working folder; one planted folder of that name, linked to the real project, let a write through that both checks called safe. *Provenance:* a kit project's copy-only guard for a game-engine tool, second read after a fix round, 2026-12-24.
- **A guard that reads its finding from `x=$(check)` also checks that command's exit and refuses when it failed.** A check that crashes prints nothing, which reads as "nothing in the way", so the guarded step runs unchecked: the guard fails open. *Provenance:* a kit project's update script fast-forwarded past its ignored-file guard when the guard's awk failed; seen in a mutant run that broke the awk text, 2026-12-24.
- **Before a test suite runs on another kind of computer, search it for what leaves the test there, and stand in for that first.** The tests' own stand-ins fit the machine they were written on; elsewhere the program takes its other branch and reaches the real desktop, browser or service. Sort the reds by the reason each prints, too: a refusal by design judges nothing. *Provenance:* a kit project's suite moved to a second computer asked its real desktop to open links in every test that started the program, 2026-12-23.
- **A value a repository scan refuses (a private address, a network name, a home path) is written by its kind in every message, never literally.** A builder who quotes it word for word in a message gets it pasted into a tracked brief, and the scan turns the main branch red. *Provenance:* two red main branches in a kit project from one quoted value, 2026-12-24.
- **To falsify a second-line guard, remove the first guard in the same mutant (see 65).** The first guard stops the bad state before the second ever sees it, so the second guard's own mutant survives every time; record that survival as predicted and prove the second guard red with both removed. *Provenance:* a kit project's guard pair: the single mutant survived as predicted, the double one went red, 2026-12-24.
- **A check whose known-bad case is skipped wherever it reports "too few samples" cannot fail there.** Run the known-bad case at every view the check judges, or report those views as not judged. *Provenance:* a picture check in a kit project skipped its bad case at small views and was green at all of them, 2026-12-24.
- **A rule that drops "thin" parts of a reference reports the share it removes, per input.** A rule that removes 2.5 % of one input and 48.8 % of another is not neutral; without the share, its result looks like a property of the inputs. *Provenance:* a reference-cleaning rule in a kit project, 2026-12-24.
- **A helper never falls back on its own to a resource the machine's limits cannot see; it refuses and names the declared way.** A quiet fallback ("no local tool, so use the other side's") moves the load exactly where nothing counts it, and the run stays green. *Provenance:* a browser helper on a second machine had the local browser but not its driver on PATH, and quietly ran the other operating system's browser during a full test run; a watcher caught it in one second, 2026-12-24.
- **A test job that stands in for a session gets the session's PATH (version managers included) before its result counts.** A tool the session would have but the job lacks turns tests into "not found" failures, and the parts behind that tool go unexercised, so neither the red nor the green proves the thing under test. *Provenance:* a full gate over ssh failed three tests on a missing interpreter that the machine's sessions load from their interactive profile; the rerun with it passed, 2026-12-24.
- **A guard that reads its inputs through `<(cmd)` or a pipe into `$(...)` must check each input command itself: their failure reaches it as an empty list, which passes.** Bash keeps only the last command's exit; pipefail does not reach a process substitution, so a failed `git ls-files` or `sort` makes "nothing in the way" and the guarded step runs unchecked. Read each list into a file or variable with its own `|| refuse`, and plant a failing stand-in command (first on PATH) as the test. *Provenance:* a kit project's update guard went silent three ways (a failing ls-files, diff and sort each let the update overwrite a user's ignored file), found by a reader with PATH stand-ins, 2026-12-24.
- A measure whose cut-offs were set on the cases that also test it is run on a fresh case whose verdict was written down by eye before the run; when they disagree and the tool is fixed, that case becomes a test and the next fresh case decides. Why: cut-offs tuned on the known-good and known-bad pass both by construction, and a fix made on the first independent case quietly turns it into another tuned case. Case: 2026-12-24, a heels-on-the-floor check for turntable clips (the first blind clip failed on a hidden far foot).
- **A project's paths settings are checked for case on a case-sensitive machine: a configured folder that is missing but exists with other letter case is a loud error at load time.** BBQ's paths file was copied from Windows and said `.../AI/Tools`, the folder on Linux is `.../AI/tools`; every tool reading that key stopped with "not on this machine" and the cause was found only by a builder testing a new tool (BBQ ODN-805, 2026-12-24). The human: "yes fix it kit wide". Wanted: the kit's paths loader (or a session-start check) flags case-only mismatches in every project that has a paths file; a plain missing path stays a note (other machines' folders are legitimately absent).
- **The seat's own board and brief commits run the project's repo-wide scans before they are pushed.** They skip READ and gate by design, but a whole-tree scan (PC details, secrets) reads them like any file: one brief line naming a home-path folder turned BBQ's main smoke red for every builder for ~40 min, found by a log subagent (BBQ seat [2c93c4], 2026-12-24; the sixth such break there). Wanted: a seat-side pre-push check, or the board-write recipe calling the project's scan.
- **A stand-in used to prove a pipeline step (a fake paint, a fake response) has the exact shape the real producer returns, measured from one real output, not the shape the step asked for.** A put-back step proven at 0 px outside its mask with a stand-in of the requested 576 x 660 broke on the first real run: the generator returns sizes rounded to multiples of 8 (656). Read one real output's size first, and make the step refuse a wrong size. *Provenance:* a picture-job worker, 12-24.
- **A test that a folder is never walked does not lock the folder: plant a file inside it that would change the verdict if seen.** Python's `os.walk` (and many walkers) skips an unreadable folder in silence, so a "locked folder, plain move still passes" test passes whether the tool prunes the folder or not; a planted link or file that would make the tool refuse turns it into a check that can fail. *Provenance:* a move-plan checker's "never walk the secrets folder" test, 12-24: seen on reading the test before any mutant ran; with a planted link instead, the prune-dropped mutant died.
- **A pass mark set on a percentile (p1 >= 15 deg, p99 <= x) cannot see one bad item; prove it with a single planted outlier, and add a min/max bar when one item matters.** One flattened face moved the minimum from 11 to 1.8 deg and left p1 unchanged, so the check stayed green. *Provenance:* a mesh-quality check in a kit project, found in its stage-0 known-bad run, 2026-12-24.
- **Before a build re-places an existing mesh's vertices onto a new shape by a law proven on continuous curves, count the source vertices that feed each target region.** A curve test samples as densely as it likes; the mesh may hold 2 vertices where the law needs a 40 cm stretch of surface, which gives one huge face. *Provenance:* a 3D build plan in a kit project fed 2 of 320 vertices into its new region; counted before building, the route was changed, 2026-12-24.
- **A merge script that finds no checks configured must refuse (or need a flag), never print a note and push.** BBQ's seat-merge.sh had no `seat_merge:` block, printed "no checks configured; only the format check ran" and pushed 6 of 16 merges with no gate on the merged tree, while board lines said "smoke on the merged tree" (BBQ ODN-811, seat [f04b3a] 2026-12-24).
- **A long unattended run a builder starts must be detached (`setsid nohup <cmd> > <log> 2>&1 < /dev/null &`, pid + log in the branch STATUS), and nothing is committed in that worktree while it runs.** A plain background child dies or blocks the recycle at hand-over; a commit after gate-throttle takes the slot marks the run VOID even when it touched no file the run used. (BBQ ODN-808, w8-Saga 2026-12-24: two chains read VOID that way; one was stopped and re-run detached on the seat's word.)
- **A check script counts a failure with `not bool(ok)`, never `ok is False`.** A comparison on numpy values returns numpy's own boolean, which is never the `False` object, so every numpy-based fail is printed as FAIL but not counted and the total says fewer fails than the lines show. *Provenance:* a picture-check script in a kit project printed 3 FAIL lines and "checks failed: 1", caught by reading its own output before the report, 2026-12-24.
- **A set filtered by review verdicts reads the verdict source for every item; a blank from a list that only carried verdicts for a subset means "not looked up", never "no fail".** A builder took each picture's verdict from a shortlist-derived list, so 25 pictures that had FAILED review (off the shortlist) read as blank and went into a page for the human; only the independent re-read caught it. Fix: parse every verdict row from the review files, match each row to exactly one item, include only items with a PASS and no FAIL, and gate it with a test that fails on any FAIL or unreviewed item. *Provenance:* a picture-review page builder, 2026-12-24.
- **A check that skips itself must print its own result line where the merge output shows it; never let a skip read as "green".** The merge script reports any check that exits 0 as "green" and throws away a green check's log, so a check that decided it was not needed (a board-only merge skipping the game smoke) looks exactly like one that ran and passed. *Provenance:* a kit project's new seat_merge: block, proven on throwaway branches against a scratch bare remote, 2026-12-24.
- **Evidence for one row lives in ONE scratch folder, the dated `scratch/<YYYY>/<Month>/<row>/` the overlay names; a seat or reader that writes to an undated `scratch/<row>/` splits it.** BBQ 12-24 (ODN-806, ODN-808): READ evidence landed in both roots, so the next reader hunted two places; the seat's own contract named the undated path once. (BBQ seat [582922], from w5-Pan's retro)
- A pixel count from an on/off pair (the same render with one object hidden) keeps only the pixels that object itself draws: changed AND on its own side of what is behind it (brighter or darker, by its colour), and a grown or banded mask is grown with a max filter, never with a polygon outline width. Why: the hidden object's own shadow and its outline's thickness enter the diff and fail a correct shape, and a filled polygon ignores its outline width, so a "3 px band" measured 0 px. Case: 2026-12-24, a street sign's shape check.
- A data job (hashing, detection, sheet building) runs outside `gate-throttle.sh --log`: --log is gate evidence, refuses a dirty tree, holds the worktree's one slot and VOIDs the run when you commit meanwhile; use `nice -n 19`, and `setsid nohup ... < /dev/null &` for a job that must outlive a recycle. (BBQ ODN-813, w8-Saga, 12-24)
- **Resolve a merge conflict under the kit's guards by writing the chosen side's blob (`git show :3:<path> > <path>` for theirs, `:2:` for ours), then `git add <path>` and the commit as separate commands.** The discard guard refuses `git checkout --theirs <path>` (it sees uncommitted edits that would be lost: the conflict markers), and the conflict-marker guard checks the tree before a command runs, so a resolve-and-commit in one command is refused whole. *Provenance:* a builder merging main into its row branch hit both refusals on one counters file, 2026-12-24.
- A check that proves files are gone takes its targets (names, sizes, hashes) from the manifest written before the delete, never from the files themselves. Why: after the delete there is nothing left to read the targets from, so the rescan hashes nothing and reports "0 left" whatever remains. Case: 2026-12-24, a delete of flagged pictures; the first rescan was empty for that reason and was rerun from the manifest.
