// Activity: what sessions are doing beyond the upstream HUD's busy/shell/idle. Three parts, each off until set:
// the background state (backgroundState: ◔ bg while work a turn started still runs), the programs sessions run
// (trackApps, autoWindowsApps, comfyUrl: one chip each, plus ComfyUI's queue), and the project's live version
// (boardFile: from the board's DEPLOY slot line). README: Activity.
import type { PluginOptions } from 'claude-code'
import type { Heartbeat, Snapshot } from '../types'
import { type App, countApps, liveVersion, parseApps, parsePs } from './apps'
import { C } from './cells'
import type { Config } from './config'
import { oneLine } from './heartbeat'
import type { Io } from './io'
import type { Chip, View } from './layout'
import { repoOf } from './repo'

export type ActivityConfig = {
  /** A turn that ends with background work still running reports ◔ bg (true) or ○ idle (false). */
  backgroundState: boolean
  /** Programs that get a chip while they run (trackApps). */
  apps: App[]
  /** Windows programs a session runs get a chip without being listed (autoWindowsApps); these names never do. */
  autoApps: ReadonlySet<string> | null
  /** Prints Windows' running programs (tasklist CSV); empty skips Windows. Spaced out by commitSeconds. */
  winAppsCmd: string
  /** ComfyUI's address; its queue gets a chip while it has jobs. Empty skips it. */
  comfyUrl: string
  /** The board file, relative to the project: its DEPLOY slot line carries the live version. Empty: no live-version chip. */
  board: string
}

const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d)

/** Options arrive typed by the manifest, but a hand-edited settings file can hold anything: clamp, never throw. */
export function parseActivity(o: PluginOptions): ActivityConfig {
  return {
    backgroundState: o.backgroundState === true,
    apps: parseApps(str(o.trackApps)),
    autoApps: o.autoWindowsApps !== true ? null : new Set(str(o.ignoreApps, 'cmd,powershell,pwsh,conhost,curl,tasklist,explorer,wsl,wslhost,where,whoami,clip,reg,taskkill,code').split(',').map(s => s.trim().toLowerCase()).filter(Boolean)),
    winAppsCmd: str(o.windowsAppsCmd, 'T=/mnt/c/Windows/System32/tasklist.exe; [ -x "$T" ] && "$T" /fo csv /nh').trim(),
    comfyUrl: str(o.comfyUrl).trim().replace(/\/+$/, ''),
    board: str(o.boardFile).trim(),
  }
}

// This session's own readings, refreshed by activityTick and handed to the snapshot.
const A = { bg: [] as string[], claudePid: 0, live: '', liveAt: 0 }

/** The claude process this mod runs in (read at session start): tracked programs below it are this session's. */
export const setClaudePid = (pid: string): void => void (A.claudePid = Number(pid.trim()) || 0)

/** The background work still in flight when the main turn stopped: descriptions only (a command can carry a secret). */
export const setBackground = (tasks: readonly { description?: string; type?: string }[] | undefined): void =>
  void (A.bg = (tasks ?? []).map(t => t.description || t.type || ''))

/** The turn is over: idle, or (backgroundState) `bg` naming the first background job (+N for the rest) while any still runs. */
export function afterTurn(c: Config, me: Heartbeat): void {
  const n = c.activity.backgroundState ? A.bg.length : 0
  me.state = n > 0 ? 'bg' : 'idle'
  me.activity = n > 0 ? bgText(me) : ''
}

/** A ◔ row's activity: the first job (+N), then the tracked programs its background work is running (`· godot ×2`). */
function bgText(me: Heartbeat): string {
  const n = A.bg.length
  const base = oneLine(`bg: ${A.bg[0]}${n > 1 ? ` +${n - 1}` : ''}`, 100)
  if (!me.apps?.length) return base
  const k = new Map<string, number>()
  for (const a of me.apps) k.set(a, (k.get(a) ?? 0) + 1)
  return `${base} · ${[...k].map(([a, m]) => (m > 1 ? `${a} ×${m}` : a)).join(', ')}`
}

/** Each full refresh: this session's programs (every tick) and the live version (once a minute). */
export async function activityTick(c: Config, io: Io, me: Heartbeat, now: number): Promise<void> {
  const a = c.activity
  if ((a.apps.length > 0 || a.autoApps) && A.claudePid !== 0) {
    const r = await io.run(['ps', '-eo', 'pid=,ppid=,args='])
    me.apps = r.exitCode === 0 ? countApps(parsePs(r.stdout), a.apps, A.claudePid, a.autoApps) : []
    if (me.state === 'bg') me.activity = bgText(me)
  }
  if (A.liveAt !== 0 && now - A.liveAt < 60_000) return
  A.liveAt = now
  A.live = await readLive(c, io)
}

/**
 * The live version from the board's DEPLOY line. The last one read is kept in the status dir, so a board rewrite that
 * drops the line (the seat archiving its block) does not blank the chip; a new version replaces it. No board file set
 * (the default): nothing is read or remembered.
 */
async function readLive(c: Config, io: Io): Promise<string> {
  const repo = repoOf()
  if (!c.activity.board || !repo) return ''
  const fromBoard = liveVersion((await io.read(`${repo}/${c.activity.board}`)) ?? '')
  const path = `${c.statusDir}/live-${repo.replace(/[^\w.-]+/g, '_')}`
  if (fromBoard === '') return ((await io.read(path)) ?? '').trim()
  if (fromBoard !== A.live) await io.writeAtomic(path, `${fromBoard}\n`)
  return fromBoard
}

/** Hands this session's live version to the snapshot the drawing reads. */
export const activitySnap = (snap: Snapshot): void => void (snap.live = A.live)

/** The ◔ key entry is drawn only with backgroundState on. */
export const bgShown = (c: Config): boolean => c.activity.backgroundState

/** The activity chips: the live version, one per running program (its sessions, `+N` unclaimed), ComfyUI's queue. */
export function activityChips(v: View): Chip[] {
  const out: Chip[] = []
  const { snap } = v
  if (snap.live) out.push({ label: ` live ${snap.live} `, fg: C.gold, bg: C.goldD })
  // Listed programs first, in their order; then any a session runs that the list lacks (Windows programs found by themselves).
  const listed = v.cfg.activity.apps.map(a => a.label)
  const found = [...new Set(snap.sessions.flatMap(s => s.apps ?? []))].filter(l => !listed.includes(l)).sort()
  for (const label of [...listed, ...found]) {
    const names = snap.sessions.flatMap(s => (s.apps ?? []).filter(a => a === label).map(() => s.name))
    const total = Math.max(names.length, snap.host?.apps?.[label] ?? 0)
    if (total === 0) continue
    const others = total - names.length
    const who = names.length === 0 ? 'running' : `${names.join(' ')}${others > 0 ? ` +${others}` : ''}`
    out.push({ label: ` ${label}${total > 1 ? ` ×${total}` : ''}: ${who} `, fg: C.cyan, bg: C.cyanD })
  }
  const q = snap.host?.queue
  if (q && q.running + q.pending > 0) out.push({ label: ` comfyui ${q.running} running${q.pending > 0 ? ` · ${q.pending} queued` : ''} `, fg: C.cyan, bg: C.cyanD })
  return out
}
