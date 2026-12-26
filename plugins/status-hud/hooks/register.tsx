import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Heartbeat, Snapshot } from '../types'
import { parseConfig, type Config } from '../lib/config'
import { accountFromConfigDir, nameFromArgs, oneLine } from '../lib/heartbeat'
import { activitySnap, activityTick, afterTurn, setBackground, setClaudePid } from '../lib/activity'
import type { Io } from '../lib/io'
import { ensureStatusDirs } from '../lib/ensureDir'
import { bandRows, bandScrollMax, groupsSnap, groupsTick, setBandRows } from '../lib/groups'
import { newTickState, tick } from '../lib/tick'
import { QUIET_EXPLAIN, quietFailure, quietNote, toggleQuietMode } from '../lib/quietmode'
import { findRepo } from '../lib/repo'
import { ENLIST_EXPLAIN, enlistCmd, enlistExplain, enlistFailure, enlistNote, enlistVia, toggleEnlist } from '../lib/enlist'
import { drawBand, drawPane, helpGroups, splitPaneHelp, type Line, type View } from '../lib/layout'

const PANE = 'status-hud'
const snapA = atom({ plugin: 'status-hud', key: 'snap' } as const, null)
const flashA = atom({ plugin: 'status-hud', key: 'flash' } as const, {})
const selA = atom({ plugin: 'status-hud', key: 'sel' } as const, 0)
const openA = atom({ plugin: 'status-hud', key: 'open' } as const, [] as string[])
const scrollA = atom({ plugin: 'status-hud', key: 'scroll' } as const, 0)
const variantA = atom({ plugin: 'status-hud', key: 'variant' } as const, null)

type Dollar = EngineInterface
type Table = { Box: any; Text: any; Button: any }

// Module-level on purpose: the validator only lets `$` flow into top-level functions, and a reload starts these over anyway.
const S: {
  cfg?: Config
  io?: Io
  exists?: (p: string) => Promise<boolean>
  me: Heartbeat
  ts: ReturnType<typeof newTickState>
  running: boolean
  lastFull: number
  hasFlash: boolean
  /** Some session is busy: redraw each tick so its mark turns. */
  anyBusy: boolean
  last: Snapshot | null
  /** The session directory (session.start's cwd): the chip's toggle script is looked up there. */
  cwd: string
  /** Set by `/hud band|pane` (true) or `/hud off` (false) in this process only: it overrides showForNames here and nowhere else. */
  forceShow: boolean | null
} = {
  me: { id: '', name: '', model: '', account: 1, tokens: 0, window: 1_000_000, state: 'idle', activity: '', at: 0 },
  ts: newTickState(),
  running: false,
  lastFull: 0,
  hasFlash: false,
  anyBusy: false,
  last: null,
  cwd: '',
  forceShow: null,
}

/**
 * Drawing is limited to the named sessions (default the orchestrator seat), but every session keeps its timer and heartbeat:
 * the shown HUD lists all sessions only because the hidden ones still write their files.
 */
function shown(): boolean {
  return S.forceShow ?? shownByConfig()
}

function shownByConfig(): boolean {
  const names = S.cfg?.showForNames ?? []
  return names.length === 0 || names.includes(S.me.name)
}

function makeIo($: Dollar, home: string): Io {
  // Every spawn runs from the home directory, never the session's own: a session that removes the worktree it
  // stands in has no current directory until its next `cd`, and a spawn from there fails to start (ENOENT).
  // The quiet chip's commands are the one exception: they name their script by a relative path, so they run in the
  // session's directory; one that cannot start there is a failed press (exit 127), never an error in the chat.
  const at = (timeoutMs?: number, cwd?: string) => (timeoutMs ? { cwd: cwd || home, timeoutMs } : { cwd: cwd || home })
  return {
    read: p => $.fs.read(p).then(String, () => null),
    writeAtomic: async (p, text) => {
      const tmp = `${p}.${S.me.id}.tmp`
      await $.fs.write(tmp, text)
      // One spawn: owner-only permissions, then the atomic rename. A tick that cannot spawn is skipped, not an
      // error in the chat: the next tick writes the same file again.
      await $.process.run(['sh', '-c', 'chmod 600 "$1" && mv -f "$1" "$2"', 'sh', tmp, p], at()).catch(() => undefined)
    },
    list: p => $.fs.list(p).then(es => es.filter(x => x.kind === 'file').map(x => ({ name: x.name, mtimeMs: x.mtimeMs })), () => []),
    remove: async p => void (await $.process.run(['rm', '-f', p], at()).catch(() => undefined)),
    run: (argv, timeoutMs, cwd) => $.process.run(argv, at(timeoutMs, cwd)).then(r => ({ exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr }), () => ({ exitCode: 127, stdout: '' })),
    now: () => $.clock.now(),
  }
}

async function doTick($: Dollar): Promise<void> {
  const { cfg: c, io, exists } = S
  if (S.running || !c || !io || !exists) return
  S.running = true
  try {
    const now = await $.clock.now()
    if (S.lastFull === 0 || now - S.lastFull >= c.refreshMs) {
      S.lastFull = now
      const said = await groupsTick(c, io, S.me, now)
      if (said) $.ui.status(said)
      try {
        const u = await $.session.usage()
        S.me.tokens = u.context.tokens ?? S.me.tokens
        S.me.window = u.context.window
      } catch {
        /* no response yet: keep the last reading */
      }
      await activityTick(c, io, S.me, now)
      const snap = await tick(io, c, S.me, S.ts, exists, S.cwd)
      activitySnap(snap)
      S.hasFlash = Object.keys(S.ts.flash).length > 0
      groupsSnap(snap)
      S.anyBusy = snap.sessions.some(x => x.state === 'busy')
      S.last = snap
      await update($, snapA, () => snap)
      await update($, flashA, () => ({ ...S.ts.flash }))
    } else if (S.hasFlash || S.anyBusy) {
      // Between full refreshes only the clock moves, so a flash blinks and a busy mark turns without any disk or process work.
      await update($, snapA, s => (s ? { ...s, now } : s))
    }
  } catch (err) {
    $.ui.status(`status-hud: ${String(err).slice(0, 80)}`)
  } finally {
    S.running = false
  }
}

/** The turn is over: idle, or (backgroundState) ◔ bg while background work it started still runs (lib/activity.ts). */
function settle($: Dollar): void {
  if (S.cfg) afterTurn(S.cfg, S.me)
  S.lastFull = 0
  void doTick($)
}

async function flipQuiet($: Dollar): Promise<string> {
  const { cfg: c, io } = S
  if (!c || !io) return 'Status HUD is starting.'
  const r = await toggleQuietMode(io, c, S.last?.quietMode ?? null, S.cwd)
  // A failure is state, not just a toast: the chip stays red until it expires or a press works.
  S.ts.quietErr = r.ok ? null : quietFailure(r, await $.clock.now())
  S.lastFull = 0
  await doTick($)
  const msg = r.ok ? quietNote(r.wanted) : `Quiet ${r.wanted ? 'on' : 'off'} failed (${S.ts.quietErr?.msg}). Run it by hand to see why: ${r.wanted ? c.quietOnCmd : c.quietOffCmd}`
  $.ui.toast(msg)
  return msg
}

async function flipEnlist($: Dollar): Promise<string> {
  const { cfg: c, io } = S
  if (!c || !io) return 'Status HUD is starting.'
  const r = await toggleEnlist(io, c, S.last?.enlist?.on ?? null, S.cwd)
  // As the quiet chip: a failure stays on the chip (red) until it expires or a press works.
  S.ts.enlistErr = r.ok ? null : enlistFailure(r, await $.clock.now())
  S.lastFull = 0
  await doTick($)
  const msg = r.ok ? enlistNote(r.wanted, enlistVia(c) !== '') : `Enlist ${r.wanted ? 'on' : 'off'} failed (${S.ts.enlistErr?.msg}). Run it by hand to see why: ${enlistCmd(c, r.wanted)}`
  $.ui.toast(msg)
  return msg
}

async function setVariant($: Dollar, v: 'band' | 'pane' | 'off'): Promise<string> {
  S.forceShow = v !== 'off'
  await update($, variantA, () => v)
  // The saved look is shared by every session: a hidden session peeking with /hud (and its /hud off to undo the peek)
  // must not leave the seat starting with no HUD or the other look.
  if (shownByConfig()) await $.store.set('variant', v)
  if (v === 'pane') {
    const r = await $.ui.open({ id: PANE, title: 'Status HUD' })
    return r.isPlaced ? 'Status HUD: pane.' : 'Status HUD: the pane could not be seated (widen the terminal).'
  }
  await $.ui.close({ id: PANE })
  return `Status HUD: ${v}.`
}

async function viewOf($: Dollar): Promise<View | null> {
  const snap = await read($, snapA)
  if (!snap || !S.cfg) return null
  return { snap, cfg: S.cfg, flash: await read($, flashA), sel: await read($, selA), now: snap.now, open: await read($, openA), scroll: await read($, scrollA) }
}

/** The band's scroll buttons move three rows, never past either end (groups layout). */
async function scrollBy($: Dollar, d: number): Promise<void> {
  const v = await viewOf($)
  if (!v) return
  const max = bandScrollMax(v, bandRows())
  await update($, scrollA, n => Math.max(0, Math.min(max, Math.min(n, max) + d)))
}

function press($: Dollar, id: string): void {
  if (id === 'quiet') void flipQuiet($)
  else if (id === 'enlist') void flipEnlist($)
  else if (id.startsWith('sel:')) void update($, selA, () => Number(id.slice(4)))
  else if (id === 'up') void scrollBy($, -3)
  else if (id === 'down') void scrollBy($, 3)
  else if (id.startsWith('grp:')) {
    const p = id.slice(4)
    void update($, openA, o => (o.includes(p) ? o.filter(x => x !== p) : [...o, p]))
  }
}

/** The pane's help: the pointer on a chip that can be pressed reveals that chip's text at the pane's bottom (a hover group each). */
type PaneHelp = { groups: readonly { scope: string; rows: readonly Line[] }[]; scopeOf: (press: string) => string; chipRows: readonly number[]; minRows: number | undefined }

function paint($: Dollar, t: Table, lines: readonly Line[], help?: PaneHelp) {
  const { Box, Text, Button } = t
  const row = (l: Line, i: number, key: string, scopeOf?: (press: string) => string) => (
    <Box key={key}>
      {l.map((sg, j) => {
        const texts = sg.runs.map((r, k) => (
          <Text key={`r${k}`} color={r.fg} {...(r.bg ? { backgroundColor: r.bg } : {})} bold={r.bold}>
            {r.text}
          </Text>
        ))
        return sg.press ? (
          <Button key={`p-${sg.press}`} plain {...(scopeOf ? { hover: { scope: scopeOf(sg.press) } } : {})} onPress={() => press($, sg.press as string)}>
            {texts}
          </Button>
        ) : (
          <Text key={`s${i}-${j}`} wrap="truncate">
            {texts}
          </Text>
        )
      })}
    </Box>
  )
  const rows = lines.map((l, i) => row(l, i, `l${i}`, help?.chipRows.includes(i) ? help.scopeOf : undefined))
  if (!help) return <Box flexDirection="column">{rows}</Box>
  // The text is out of the flow of the sections: a gap takes the room between, so showing it moves nothing above it.
  return (
    <Box flexDirection="column" {...(help.minRows ? { minHeight: help.minRows } : {})}>
      {rows}
      <Box flexGrow={1} />
      {help.groups.map((g, n) => (
        <Box key={`help${n}`} flexDirection="column" display="none" hover={{ scope: g.scope, display: 'flex' }}>
          {g.rows.map((l, i) => row(l, lines.length + n * 100 + i, `h${n}-${i}`))}
        </Box>
      ))}
    </Box>
  )
}

export const register: Register = (on, options) => {
  on('session.start', async ($, e, next) => {
    const home = (await $.env.get('HOME')) ?? ''
    const c = { ...parseConfig(options, home), secondHostEnv: (await $.env.get('KIT_SECOND_HOST')) ?? '', enlistViaEnv: (await $.env.get('KIT_ENLIST_VIA')) ?? '' }
    S.cfg = c
    S.io = makeIo($, home || '/')
    S.exists = p => $.fs.exists(p)
    S.cwd = e.cwd ?? ''
    // The project: the main checkout of the session's directory (lib/repo.ts).
    await findRepo(S.io, S.cwd)
    const saved = await $.store.get('variant')
    if (saved === 'band' || saved === 'pane' || saved === 'off') await update($, variantA, () => saved)
    // Owner-only status dir, but only a directory we create ourselves (a configured shared dir keeps its mode).
    await ensureStatusDirs(S.io, c.statusDir)
    const me = S.me
    me.id = await $.session.id()
    me.model = (await $.session.model()).replace(/^claude-/, '').replace(/-\d.*$/, '')
    // The engine gives a mod no session name: read it off the parent claude process (`sh`'s parent is claude).
    const ps = await S.io.run(['sh', '-c', 'ps -o args= -p $PPID; echo ::; tr "\\0" "\\n" < /proc/$PPID/environ 2>/dev/null | grep "^CLAUDE_CONFIG_DIR="; echo ::; echo $PPID'])
    const [args = '', env = '', pid = ''] = ps.stdout.split('::')
    setClaudePid(pid)
    me.name = c.sessionName || (await $.env.get('CLAUDE_HUD_NAME')) || nameFromArgs(args) || `s-${me.id.slice(0, 6)}`
    me.account = accountFromConfigDir(env.trim().replace(/^CLAUDE_CONFIG_DIR=/, '') || (await $.env.get('CLAUDE_CONFIG_DIR')))
    await $.command.register({ name: 'hud', description: 'Status HUD: /hud band | pane | off | quiet | enlist | help' })
    $.clock.every(500, () => void doTick($))
    void doTick($)
    if ((saved ?? c.variant) === 'pane' && shown()) void $.ui.open({ id: PANE, title: 'Status HUD' })
    return next(e)
  })

  on('session.end', async ($, e, next) => {
    // No ghost row for the next two minutes: remove our heartbeat at a clean exit.
    if (S.cfg && S.io && S.me.id) await S.io.remove(`${S.cfg.statusDir}/sessions/${S.me.id.replace(/[^A-Za-z0-9_-]/g, '_')}.json`)
    return next(e)
  })

  on('prompt.submit', ($, e, next) => {
    S.me.state = 'busy'
    // Heartbeats are plaintext files: never the prompt text.
    S.me.activity = 'working'
    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', async ($, e, next) => {
    const r = e as unknown as Record<string, unknown>
    // The tool's own description or just its name: a raw command, path or URL can carry a secret and the file is plaintext.
    const detail = typeof r.description === 'string' && r.description !== '' ? r.description : undefined
    S.me.activity = oneLine(detail ? `${e.tool}: ${detail}` : String(e.tool), 100)
    S.me.state = e.tool === 'Bash' ? 'shell' : 'busy'
    const ran = await next(e)
    S.me.state = 'busy'
    return ran
  }).catch(($, e, next) => next(e))

  on('turn.complete', ($, e, next) => {
    // A subagent's turn ending says nothing about this session's own turn.
    if (e.agentId !== undefined) return next(e)
    settle($)
    return next(e)
  })

  // The engine lists the background work still in flight when the main turn stops: idle with some is `bg`, not done.
  on('classic.Stop', ($, e, next) => {
    setBackground(e.background_tasks)
    if (S.me.state === 'idle' || S.me.state === 'bg') settle($)
    return next(e)
  }).catch(($, e, next) => next(e))

  on('command.run', { command: 'hud' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (arg === 'band' || arg === 'pane' || arg === 'off') return { text: await setVariant($, arg) }
    if (arg === 'quiet') return { text: await flipQuiet($) }
    if (arg === 'enlist') return { text: await flipEnlist($) }
    if (arg === 'help') return { text: `${QUIET_EXPLAIN} The chip shows only where the toggle script (quietModeRequiresFile, default scripts/quiet-mode.sh) exists in the session directory, or while quiet mode is already on; set that option to an empty value to always show it. ${S.cfg && enlistVia(S.cfg) !== '' ? `${enlistExplain(S.cfg)} The chip shows in every session on this machine because KIT_ENLIST_VIA is set` : `${ENLIST_EXPLAIN} The ENLIST/HOME chip shows only where scripts/enlist.sh (enlistRequiresFile) exists and the team block names a second_host, or while it is already on`}; /hud enlist presses it.` }
    const snap = await read($, snapA)
    if (!snap) return { text: 'Status HUD: no reading yet.' }
    const over = snap.sessions.filter(x => S.cfg && x.tokens >= S.cfg.reportMark).map(x => x.name)
    return { text: `Status HUD: ${snap.sessions.length} sessions${over.length ? `, over the report mark: ${over.join(', ')}` : ''}. Commands: /hud band | pane | off | quiet | enlist | help.` }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const variant = (await read($, variantA)) ?? S.cfg?.variant ?? 'band'
    const v = await viewOf($)
    if (variant !== 'band' || e.props.hasSurvey || !v || !shown()) return next(e)
    setBandRows(e.props.maxRows)
    return paint($, $.ui.resolve(e) as unknown as Table, drawBand(v, e.props.bodyColumns, e.props.maxRows))
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e, next) => {
    const v = await viewOf($)
    if (!v || !shown()) return next(e)
    const t = $.ui.resolve(e) as unknown as Table
    const lines = drawPane(v, e.props.bodyColumns)
    const sp = v.cfg.helpOnHover ? splitPaneHelp(lines) : null
    if (!sp || sp.help.length === 0) return paint($, t, lines)
    // Docked, the pane has the room's whole height, so the text rests on its last rows; inline the frame fits the tree and it follows the chips.
    const p = e.props as { placement?: string; scroll?: { bodyRows?: number } }
    const docked = p.placement === 'dock' || p.placement === 'full'
    return paint($, t, sp.body, { ...helpGroups(sp, QUIET_EXPLAIN, 'quiet'), chipRows: sp.chipRows, minRows: docked ? p.scroll?.bodyRows : undefined })
  })
}
