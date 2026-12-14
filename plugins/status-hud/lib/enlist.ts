import type { EnlistState, QuietErr } from '../types'
import type { Config } from './config'
import { type Io, sh } from './io'
import { QUIET_ERR_MS, type ToggleResult } from './quietmode'

/**
 * The kit's enlist flag (scripts/enlist.sh): `since=<epoch s>`, `until=<epoch s|none>`, `user=<name>`. No file, a garbled
 * one, or one past its end time = not enlisted (the same rule as scripts/where_to_run.py).
 */
export function parseEnlistFlag(text: string | null, nowMs: number): EnlistState {
  const off = { on: false, untilMs: null }
  if (text === null) return off
  const since = /^since=(\d+)\s*$/m.exec(text)
  const until = /^until=(none|\d+)\s*$/m.exec(text)
  if (!since || !until) return off
  if (until[1] === 'none') return { on: true, untilMs: null }
  const ms = Number(until[1]) * 1000
  return ms > nowMs ? { on: true, untilMs: ms } : off
}

/**
 * KIT_ENLIST_VIA, the switch for showing the chip on a SECOND machine: unset (the default) changes nothing. Set on a
 * machine that another machine enlists, it holds a command that runs the main machine's `scripts/enlist.sh` with the
 * words it is given (`on`, `off`, `flag`) and passes back its output and exit code. The chip there is then the main
 * machine's switch: its state is asked through the command, and a press changes it there. A machine that names a
 * second machine of its own (KIT_SECOND_HOST) keeps its own switch: the variable is ignored. '' = off.
 */
export function enlistVia(c: Config): string {
  const via = c.enlistViaEnv.trim()
  return via !== '' && !envSecondHost(c.secondHostEnv) ? via : ''
}

/** The main machine's answer is asked again after this long; after a failed try, only after MAIN_RETRY_MS (each try can wait out a timeout). */
export const MAIN_FRESH_MS = 60_000
export const MAIN_RETRY_MS = 300_000
export const MAIN_TIMEOUT_MS = 15_000
/** The last answer, shared by every session on this machine so that one of them asks, not each. */
export const mainPath = (c: Config): string => `${c.statusDir}/enlist-main.json`
type MainCopy = { at: number; ok: boolean; flag: string }

function parseMain(text: string | null): MainCopy | null {
  if (text === null) return null
  try {
    const o = JSON.parse(text) as Partial<MainCopy>
    return typeof o.at === 'number' && typeof o.ok === 'boolean' && typeof o.flag === 'string' ? { at: o.at, ok: o.ok, flag: o.flag } : null
  } catch {
    return null
  }
}

/**
 * The main machine's switch, as `<via> flag` answers: exit 0 with the flag's lines = enlisted, exit 1 = off, anything
 * else = no answer (the last one is kept and marked unsure). The copy is stamped BEFORE asking, so the sessions that
 * refresh meanwhile read it instead of asking too.
 */
async function mainState(io: Io, c: Config, via: string, cwd: string): Promise<EnlistState> {
  const now = await io.now()
  let cur = parseMain(await io.read(mainPath(c)))
  if (cur === null || now - cur.at >= (cur.ok ? MAIN_FRESH_MS : MAIN_RETRY_MS)) {
    const last = cur ?? { at: now, ok: false, flag: '' }
    await io.writeAtomic(mainPath(c), JSON.stringify({ ...last, at: now }))
    const r = await io.run(sh(`${via} flag`), MAIN_TIMEOUT_MS, cwd || undefined)
    const isFlag = /^since=\d+\s*$/m.test(r.stdout) && /^until=(none|\d+)\s*$/m.test(r.stdout)
    const ok = r.exitCode === 1 || (r.exitCode === 0 && isFlag)
    cur = { at: now, ok, flag: !ok ? last.flag : r.exitCode === 0 ? r.stdout : '' }
    await io.writeAtomic(mainPath(c), JSON.stringify(cur))
  }
  return { ...parseEnlistFlag(cur.flag === '' ? null : cur.flag, now), ...(cur.ok ? {} : { unsure: true }) }
}

/** null = not configured (the chip is hidden). The flag file is the cheap check; the status command is the alternative. */
export async function enlistState(io: Io, c: Config, cwd = ''): Promise<EnlistState | null> {
  const via = enlistVia(c)
  if (via !== '') return mainState(io, c, via, cwd)
  if (c.enlistFlagFile !== '') return parseEnlistFlag(await io.read(c.enlistFlagFile), await io.now())
  if (c.enlistStatusCmd !== '') return { on: (await io.run(sh(c.enlistStatusCmd), 10_000, cwd || undefined)).exitCode === 0, untilMs: null }
  return null
}

export function canToggleEnlist(c: Config): boolean {
  return enlistVia(c) !== '' || (c.enlistOnCmd !== '' && c.enlistOffCmd !== '')
}

/** The command a press runs: the configured one here, `<via> on|off` where the switch is the main machine's. */
export function enlistCmd(c: Config, wanted: boolean): string {
  const via = enlistVia(c)
  return via !== '' ? `${via} ${wanted ? 'on' : 'off'}` : wanted ? c.enlistOnCmd : c.enlistOffCmd
}

/** The team block names a second machine: a `second_host:` line with a value that is not a `<placeholder>`. */
export function hasSecondHost(team: string | null): boolean {
  return team !== null && /^[ \t]+second_host:[ \t]*[^\s<#]/m.test(team)
}

/** KIT_SECOND_HOST names a second machine for every project (scripts/where-to-run.sh reads it too, and it wins there). */
export function envSecondHost(v: string | undefined): boolean {
  return v !== undefined && /^[^\s<#]/.test(v.trim())
}

/**
 * Whether the chip can do anything in this session: its script is in the session's directory (the commands run there)
 * and a second machine is named, by KIT_SECOND_HOST or the project's team block (with one machine there is nothing to
 * enlist). An empty requires-file (your own commands) or a status-only chip skips both checks, and so does a second
 * machine that shows the main machine's switch (KIT_ENLIST_VIA): the command it names is all the chip needs.
 */
export async function enlistAvailable(io: Io, c: Config, cwd: string, exists: (p: string) => Promise<boolean>): Promise<boolean> {
  if (enlistVia(c) !== '') return true
  if (!canToggleEnlist(c) || c.enlistRequiresFile === '') return true
  const base = cwd.replace(/\/$/, '')
  if (!(await exists(c.enlistRequiresFile.startsWith('/') ? c.enlistRequiresFile : `${base}/${c.enlistRequiresFile}`))) return false
  return envSecondHost(c.secondHostEnv) || hasSecondHost(await io.read(`${base}/docs/orchestration/ORCHESTRATION.md`))
}

/** Runs the on/off command for the OPPOSITE of the current state, in the session's directory; a failure carries its first line. */
export async function toggleEnlist(io: Io, c: Config, current: boolean | null, cwd = ''): Promise<ToggleResult> {
  const wanted = current !== true
  if (!canToggleEnlist(c)) return { ran: false, wanted, ok: false }
  const r = await io.run(sh(enlistCmd(c, wanted)), 30_000, cwd || undefined)
  if (r.exitCode === 0) {
    // The main machine's switch changed: drop the copy of its last answer, so the next refresh asks it.
    if (enlistVia(c) !== '') await io.remove(mainPath(c))
    return { ran: true, wanted, ok: true }
  }
  const firstLine = (t: string): string | undefined => t.split('\n').map(l => l.trim()).find(l => l !== '')
  const first = firstLine(r.stdout) ?? firstLine(r.stderr ?? '')
  return { ran: true, wanted, ok: false, detail: `exit ${r.exitCode}${first ? `: ${first}` : ''}` }
}

/** Time left on a limited enlistment: `2h10`, `45m` (at least `0m`). */
export function leftText(ms: number): string {
  const m = Math.max(0, Math.floor(ms / 60_000))
  return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m}m`
}

/** What the chip does, in plain words (the pane caption prints it, wrapped; /hud help includes it). */
export const ENLIST_EXPLAIN = 'ENLIST lets the team start new sessions and jobs on the second machine, by load (with a time left when it was enlisted for some hours). HOME keeps every new one on this machine. Click the chip to switch.'

/** The same, on a second machine that shows the main machine's switch (KIT_ENLIST_VIA). */
export const ENLIST_EXPLAIN_VIA = 'ENLIST lets the main machine\'s team start new sessions and jobs on this machine, by load (with a time left when it was enlisted for some hours). HOME: it starts none here. The switch is the main machine\'s; click the chip to change it there. A ? means the main machine did not answer: the chip shows what it last said.'

export const enlistExplain = (c: Config): string => (enlistVia(c) !== '' ? ENLIST_EXPLAIN_VIA : ENLIST_EXPLAIN)

/** The toast after a good press; `via` = this is a second machine and the switch pressed is the main machine's. */
export const enlistNote = (on: boolean, via = false): string =>
  via
    ? on
      ? 'Enlisted: the main machine may start new sessions and jobs on this machine, by load. Press again to stop that.'
      : 'Not enlisted: the main machine starts nothing new on this machine; sessions it already started here keep running.'
    : on
      ? 'Enlisted: new sessions and jobs may start on the second machine, by load. Press again to keep them here.'
      : 'Not enlisted: new sessions and jobs stay on this machine; sessions already on the second machine keep running.'

/** A failed press as the chip state (the toast shows the same message). */
export const enlistFailure = (r: ToggleResult, now: number): QuietErr => ({
  wanted: r.wanted,
  msg: r.ran ? (r.detail ?? 'failed') : 'enlistOnCmd/enlistOffCmd are not set',
  until: now + QUIET_ERR_MS,
})
