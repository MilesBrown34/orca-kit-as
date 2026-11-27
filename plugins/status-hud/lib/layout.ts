import type { Heartbeat, Host, Snapshot } from '../types'
import type { Config } from './config'
import { C, type Col, type Run, Scr, bar, clamp, graph2, lpad, pad, spark, sprite, trunc } from './cells'
import { commitLevel, fillLevel, flashPhase, isFlashing, loadLevel, type Level } from './thresholds'
import { canToggle, QUIET_EXPLAIN } from './quietmode'

/** `open`: projects whose orchestrator row is open; `scroll`: rows the band's list is scrolled down (clamped when drawn). */
export type View = { snap: Snapshot; cfg: Config; flash: Record<string, number>; sel: number; now: number; open?: readonly string[]; scroll?: number }
/** One drawn piece of a line; `press` makes it a Button (`quiet`, `sel:<index>`, `up`, `down`, or `grp:<project>`). */
export type Seg = { runs: Run[]; press?: string }
export type Line = Seg[]

const LV: Record<Level, Col> = { ok: C.green, amber: C.amber, red: C.red }
const LVD: Record<Level, Col> = { ok: C.gD, amber: C.aD, red: C.rD }
const seg = (s: Scr, y: number, press?: string): Seg => (press ? { runs: s.runs(y), press } : { runs: s.runs(y) })
const one = (text: string, fg: Col, bg: Col | null = null, bold = false, press?: string): Seg => {
  const runs = [{ text, fg, bg, bold }]
  return press ? { runs, press } : { runs }
}
/** Word wrap to `n` columns (a single word longer than that is cut by the line's own truncation). */
function wrap(text: string, n: number): string[] {
  const out: string[] = []
  let cur = ''
  for (const w of text.split(' ')) {
    if (cur !== '' && cur.length + 1 + w.length > n) {
      out.push(cur)
      cur = w
    } else cur = cur === '' ? w : `${cur} ${w}`
  }
  return cur === '' ? out : [...out, cur]
}
export const kfmt = (t: number): string => `${Math.round(t / 1000)}K`
const gb = (v: number, d = 1): string => v.toFixed(d)

/** `alert`: a warning to act on, its urgency (1 = most urgent); alerts are drawn apart, at the right, most urgent first. */
export type Chip = { label: string; fg: Col; bg: Col; press?: string; alert?: number }

/** Whether an item is drawn: every item is on unless its id is in `hideItems` (README: Items). */
const shows = (cfg: Config, id: string): boolean => !cfg.hide.has(id)
/** `layout: groups`: orchestrator groups, one scrolling list, keys on the border, alerts apart. Otherwise the classic look. */
const grouped = (cfg: Config): boolean => cfg.layout === 'groups'

/** Hidden when quiet mode is not configured, or when its script is missing here and it is not already ON (so an ON flag can still be turned off). */
const quietChipShown = (snap: Snapshot): boolean => snap.quietMode !== null && (snap.quietAvail !== false || snap.quietMode === true)

/**
 * The chips in drawing order. Classic: the mode chip, the alerts, then information, the session count last.
 * Groups: the mode chip and information (count first), then the alerts, which the drawing sets apart.
 */
export function chips(v: View): Chip[] {
  const out: Chip[] = []
  const info: Chip[] = []
  const { snap, cfg } = v
  if (quietChipShown(snap) && shows(cfg, 'work-mode')) {
    const on = snap.quietMode === true
    const tog = canToggle(cfg)
    // A failed press stays on the chip (red, still pressable to retry) until it expires or the next press works.
    const err = snap.quietErr && v.now < snap.quietErr.until ? snap.quietErr : null
    const name = err ? (err.wanted ? 'QUIET' : 'WORK') : on ? 'QUIET mode' : 'WORK mode'
    out.push({ label: ` ${name}${err ? ' ✖ failed' : ''}${tog ? ' ⏻' : ''} `, fg: err || on ? C.white : C.bg, bg: err ? C.rD : on ? C.orange : C.green, ...(tog ? { press: 'quiet' } : {}) })
  }
  const host = snap.host
  const count: Chip[] = shows(cfg, 'count') ? [{ label: ` ${snap.sessions.length} sessions `, fg: C.tx, bg: C.gray }] : []
  if (snap.live && shows(cfg, 'live')) info.push({ label: ` live ${snap.live} `, fg: C.gold, bg: C.goldD })
  if (shows(cfg, 'apps')) info.push(...appChips(v))
  if (host?.queue && host.queue.running + host.queue.pending > 0 && shows(cfg, 'apps')) {
    info.push({ label: ` comfyui ${host.queue.running} running${host.queue.pending > 0 ? ` · ${host.queue.pending} queued` : ''} `, fg: C.cyan, bg: C.cyanD })
  }
  if (grouped(cfg)) out.push(...count, ...info)
  if (shows(cfg, 'warnings')) {
    // Most urgent first: Windows memory (all of WSL stops at 100%), a session past the report mark (hand it over
    // soon), then a high load (watch).
    if (host?.commit) {
      const lv = commitLevel(host.commit.usedPct, cfg)
      if (lv !== 'ok') out.push({ label: ` ⚠ Windows commit ${Math.round(host.commit.usedPct)}% `, fg: C.white, bg: lv === 'red' ? C.rD : C.aD, alert: 1 })
    }
    const over = snap.sessions.filter(s => s.tokens >= cfg.reportMark)
    if (over.length > 0) out.push({ label: ` ≥${kfmt(cfg.reportMark)}: ${over.map(s => s.name).join(' ')} `, fg: C.white, bg: C.rD, alert: 2 })
    if (host && loadLevel(host.load[0], host.threads, cfg) === 'red') out.push({ label: ` load ${host.load[0].toFixed(1)} high `, fg: C.white, bg: C.rD, alert: 3 })
  }
  if (!grouped(cfg)) out.push(...info, ...count)
  return out
}

/**
 * One chip per tracked program that is running: the sessions running it (one name per instance), then `+N` for
 * instances no session claims (started detached, or by the human). Machine-wide counts come from the host reading.
 */
function appChips(v: View): Chip[] {
  const out: Chip[] = []
  // Listed programs first, in their order; then any a session runs that the list lacks (Windows programs found by themselves).
  const listed = v.cfg.apps.map(a => a.label)
  const found = [...new Set(v.snap.sessions.flatMap(s => s.apps ?? []))].filter(l => !listed.includes(l)).sort()
  for (const label of [...listed, ...found]) {
    const names = v.snap.sessions.flatMap(s => (s.apps ?? []).filter(a => a === label).map(() => s.name))
    const total = Math.max(names.length, v.snap.host?.apps?.[label] ?? 0)
    if (total === 0) continue
    const others = total - names.length
    const who = names.length === 0 ? 'running' : `${names.join(' ')}${others > 0 ? ` +${others}` : ''}`
    out.push({ label: ` ${label}${total > 1 ? ` ×${total}` : ''}: ${who} `, fg: C.cyan, bg: C.cyanD })
  }
  return out
}

/** Classic: every chip from the left, in order, as many as fit. Groups: information from the left, alerts against the right edge, so the two never mix. */
function chipLine(v: View, width: number, left: string, right: string): Line {
  const all = chips(v)
  if (!grouped(v.cfg)) {
    const line: Line = [one(left, C.dim)]
    let used = left.length + right.length
    for (const c of all) {
      const w = c.label.length + 1
      if (used + w > width) break
      line.push(one(c.label, c.fg, c.bg, true, c.press), one(' ', C.tx))
      used += w
    }
    line.push(one(' '.repeat(Math.max(0, width - used)), C.tx), one(right, C.dim))
    return line
  }
  const alerts = all.filter(c => c.alert !== undefined).sort((a, b) => (a.alert ?? 0) - (b.alert ?? 0))
  const info = all.filter(c => c.alert === undefined)
  let used = left.length + right.length
  // Alerts claim their room first (they matter most), then information fills what is left.
  const shownAlerts: Chip[] = []
  for (const c of alerts) {
    if (used + c.label.length + 1 > width) break
    shownAlerts.push(c)
    used += c.label.length + 1
  }
  const line: Line = [one(left, C.dim)]
  for (const c of info) {
    if (used + c.label.length + 1 > width) break
    line.push(one(c.label, c.fg, c.bg, true, c.press), one(' ', C.tx))
    used += c.label.length + 1
  }
  line.push(one(' '.repeat(Math.max(0, width - used)), C.tx))
  for (const c of shownAlerts) line.push(one(' ', C.tx), one(c.label, c.fg, c.bg, true, c.press))
  line.push(one(right, C.dim))
  return line
}

function meterRow(s: Scr, x: number, y: number, label: string, f: number, fg: Col, text: string, barW: number, textFg: Col = C.tx, mark = -1): void {
  s.put(x, y, pad(label, 5), C.steel)
  bar(s, x + 5, y, barW, f, fg, mark)
  s.put(x + 6 + barW, y, text, textFg, null, true)
}

type Meter = { label: string; f: number; fg: Col; text: string; textFg: Col; mark: number; hist?: { d: number[]; lo: number; hi: number } }

export function meters(v: View, max: number): Meter[] {
  const host = v.snap.host
  if (!host) return []
  const lv = loadLevel(host.load[0], host.threads, v.cfg)
  const out: Meter[] = []
  const cpuRed = v.cfg.cpuRedLoad > 0 ? v.cfg.cpuRedLoad : host.threads * 0.9
  out.push({ label: 'CPU', f: host.load[0] / (cpuRed / 0.9 || 1), fg: LV[lv], text: host.cpuTemp ? `${lpad(host.load[0].toFixed(1), 4)} ${Math.round(host.cpuTemp.c)}°C` : `${lpad(host.load[0].toFixed(1), 4)}/${host.threads}t`, textFg: LV[lv], mark: -1, hist: { d: host.hist.load, lo: 0, hi: Math.max(host.threads, 1) } })
  out.push({ label: 'RAM', f: host.ramUsedGb / host.ramTotalGb, fg: C.cyan, text: `${gb(host.ramUsedGb)}/${gb(host.ramTotalGb, 0)}G`, textFg: C.tx, mark: -1, hist: { d: host.hist.ram, lo: 0, hi: host.ramTotalGb } })
  if (host.commit) {
    const cl = commitLevel(host.commit.usedPct, v.cfg)
    out.push({ label: 'WIN', f: host.commit.usedPct / 100, fg: LV[cl], text: `${Math.round(host.commit.usedPct)}% commit`, textFg: LV[cl], mark: Math.round((v.cfg.commitWarnPct / 100) * 14) })
  }
  if (host.gpu) {
    out.push({ label: 'GPU', f: host.gpu.util / 100, fg: C.purple, text: `${lpad(String(Math.round(host.gpu.util)), 3)}% ${Math.round(host.gpu.tempC)}°C`, textFg: C.purple, mark: -1, hist: { d: host.hist.gpu, lo: 0, hi: 100 } })
    out.push({ label: 'VRAM', f: host.gpu.vramUsedGb / host.gpu.vramTotalGb, fg: C.purple, text: `${gb(host.gpu.vramUsedGb)}/${gb(host.gpu.vramTotalGb)}G`, textFg: C.purple, mark: -1 })
  }
  for (const d of host.disks) {
    const f = d.usedGb / d.totalGb
    const hot = f >= 0.9 ? C.red : f >= 0.8 ? C.amber : C.green
    const total = d.totalGb >= 1000 ? `${gb(d.totalGb / 1024)}T` : `${Math.round(d.totalGb)}G`
    const used = d.totalGb >= 1000 ? `${gb(d.usedGb / 1024)}` : `${Math.round(d.usedGb)}`
    out.push({ label: trunc(d.mount === '/' ? 'DISK' : (d.mount.split('/').pop() || d.mount).toUpperCase(), 5), f, fg: hot, text: `${used}/${total} ${Math.round(f * 100)}%`, textFg: hot, mark: -1 })
  }
  // Switched-off meters go first: CPU/RAM/WIN/GPU/VRAM by name, the first disk as "disk", any other as "disk2".
  const STD: Record<string, string> = { CPU: 'cpu', RAM: 'ram', WIN: 'win', GPU: 'gpu', VRAM: 'vram' }
  let firstDisk = true
  const keep = out.filter(m => shows(v.cfg, STD[m.label] ?? (firstDisk ? ((firstDisk = false), 'disk') : 'disk2')))
  out.length = 0
  out.push(...keep)
  // Too many for the rows: drop disks beyond the first, then VRAM, before anything else.
  const drop = (pred: (m: Meter, i: number) => boolean): void => {
    const i = out.findIndex(pred)
    if (i >= 0) out.splice(i, 1)
  }
  const isDisk = (m: Meter): boolean => !['CPU', 'RAM', 'WIN', 'GPU', 'VRAM'].includes(m.label)
  while (out.length > max) {
    const firstDisk = out.findIndex(isDisk)
    const before = out.length
    drop((m, i) => isDisk(m) && i > firstDisk)
    if (out.length === before) drop(m => m.label === 'VRAM')
    if (out.length === before) out.pop()
  }
  return out
}

/** Model badge: OPS opus (yellow), SNT sonnet (blue), HKU haiku (green), GEM gemini (purple), else the id's first three letters (gray). */
export function modelBadge(model: string): [string, Col] {
  const m = model.toLowerCase()
  const map: Record<string, [string, Col]> = { opus: ['OPS', C.amber], sonnet: ['SNT', C.cyan], haiku: ['HKU', C.green], gemini: ['GEM', C.purple] }
  for (const f of Object.keys(map)) if (m.includes(f)) return map[f] as [string, Col]
  const first = m.replace(/^claude-/, '').split(/[-[ ]/)[0] ?? ''
  return [first.slice(0, 3).toUpperCase().padEnd(3), C.steel]
}

/** A busy session's mark turns clockwise through the four corners (▘ ▝ ▗ ▖), one step per half second. */
export const spin = (now: number): string => '▘▝▗▖'.charAt(Math.floor(now / 500) % 4)

/** The activity line; a ◔ row adds the tracked programs its background work is running (`bg: <job> · godot ×2`). */
export function activityText(h: Heartbeat): string {
  if (h.state !== 'bg' || !h.apps?.length) return h.activity
  const n = new Map<string, number>()
  for (const a of h.apps) n.set(a, (n.get(a) ?? 0) + 1)
  return `${h.activity} · ${[...n].map(([a, k]) => (k > 1 ? `${a} ×${k}` : a)).join(', ')}`
}

/** Where a row sits in the session list: on its own, an orchestrator (its `[+]`/`[-]` opens its group), or under one. */
export type Row = { h: Heartbeat; kind: 'top' | 'seat' | 'worker'; project?: string; open?: boolean }

/** The model badge starts here on every row, after the account dot: toggle (4), a worker's indent (2), the name (7), a space. */
export const NAME_W = 14
/** The account dot and the space after it, at the start of every row; no columns when `dot` is switched off. */
export const DOT_W = 2
const dotW = (cfg: Config): number => (shows(cfg, 'dot') ? DOT_W : 0)

const isVerifier = (name: string): boolean => /^v\d+-/.test(name)

/**
 * The session list as rows: chats with no orchestrator first, then each orchestrator (the session whose name is its
 * project's `seat:`) with, when its group is open, the project's other sessions beneath it, builders before verifiers.
 */
export function sessionTree(v: View): Row[] {
  const ss = v.snap.sessions
  const seats = new Map<string, Heartbeat>()
  for (const h of ss) if (h.project && h.seat && h.name === h.seat && !seats.has(h.project)) seats.set(h.project, h)
  const open = new Set(v.open ?? [])
  const out: Row[] = ss.filter(h => !h.project || !seats.has(h.project)).map(h => ({ h, kind: 'top' as const }))
  for (const [project, seat] of seats) {
    const isOpen = open.has(project)
    out.push({ h: seat, kind: 'seat', project, open: isOpen })
    if (!isOpen) continue
    const team = ss.filter(h => h.project === project && h !== seat)
    for (const h of [...team.filter(x => !isVerifier(x.name)), ...team.filter(x => isVerifier(x.name))]) out.push({ h, kind: 'worker', project })
  }
  return out
}

/** The projects key: each running orchestrator's project, at most three, as its name's suffix (`Atlas-MA` gives MA) and a short name. */
export function projectKeys(v: View): { abbr: string; name: string }[] {
  const out: { abbr: string; name: string }[] = []
  for (const r of sessionTree({ ...v, open: [] })) {
    if (r.kind !== 'seat' || !r.project || out.length >= 3) continue
    const n = r.h.name
    out.push({ abbr: n.includes('-') ? n.slice(n.lastIndexOf('-') + 1) : n, name: v.snap.projectNames?.[r.project] ?? r.project })
  }
  return out
}

/**
 * One session row: acct dot, the `[+]`/`[-]` toggle (orchestrators only), the name (a worker's indented two), then model,
 * context bar + K, state glyph and activity, starting at the same column on every row; each part can be switched off. The
 * session you are in has its name in blue. Flashes red after crossing the report mark.
 */
export function sessionRow(v: View, h: Heartbeat, w: number, row: Omit<Row, 'h'> = { kind: 'top' }, selected = false): Scr {
  if (!grouped(v.cfg)) return classicRow(v, h, w, selected)
  const s = new Scr(w, 1)
  const on = (id: string): boolean => shows(v.cfg, id)
  const lv = fillLevel(h.tokens, v.cfg)
  const flashing = isFlashing(v.flash[h.id], v.now) && flashPhase(v.now)
  const bg = flashing ? C.rD : selected ? C.gray : null
  const fg = flashing ? C.white : LV[lv]
  for (let x = 0; x < w; x++) s.put(x, 0, ' ', C.tx, bg)
  const st = h.state === 'busy' ? [spin(v.now), C.green] : h.state === 'shell' ? ['$', C.orange] : h.state === 'bg' ? ['◔', C.cyan] : ['○', C.dim]
  const d = dotW(v.cfg)
  if (d) s.put(0, 0, '●', h.account === 2 ? C.purple : C.blue, bg)
  if (row.kind === 'seat') s.put(d, 0, row.open ? '[-]' : '[+]', flashing ? C.white : C.gold, bg, true)
  const me = h.id === v.snap.selfId
  const nameFg = flashing ? C.white : me ? C.blue : h.state === 'idle' ? C.dim : C.tx
  s.put(d + (row.kind === 'worker' ? 6 : 4), 0, trunc(h.name, 7), nameFg, bg, true)
  let x = d + NAME_W
  if (on('model') && w >= 30) {
    const [b, c] = modelBadge(h.model)
    s.put(x, 0, b, flashing ? C.white : c, bg, true)
    x += 4
  }
  if (on('bar') && w >= 24) {
    const mark = Math.round((v.cfg.reportMark / h.window) * 8)
    bar(s, x, 0, 8, h.tokens / h.window, fg, mark)
    if (flashing) for (let i = 0; i < 8; i++) s.cells[0]![x + i]!.bg = bg
    x += 9
  }
  if (on('tokens')) {
    s.put(x, 0, `${lpad(kfmt(h.tokens), 5)}${lv === 'red' ? '!' : lv === 'amber' ? '~' : ' '}`, fg, bg, true)
    x += 7
  }
  if (on('state')) {
    s.put(x, 0, st[0] as string, flashing ? C.white : (st[1] as Col), bg, true)
    x += 2
  }
  if (on('activity') && w - x > 6) s.put(x, 0, trunc(activityText(h), w - x), flashing ? C.white : C.dim, bg)
  return s
}

/** The classic row: acct dot, name (7 wide), model, context bar + K, state glyph, activity; each part can be switched off. */
function classicRow(v: View, h: Heartbeat, w: number, selected: boolean): Scr {
  const s = new Scr(w, 1)
  const on = (id: string): boolean => shows(v.cfg, id)
  const lv = fillLevel(h.tokens, v.cfg)
  const flashing = isFlashing(v.flash[h.id], v.now) && flashPhase(v.now)
  const bg = flashing ? C.rD : selected ? C.gray : null
  const fg = flashing ? C.white : LV[lv]
  for (let x = 0; x < w; x++) s.put(x, 0, ' ', C.tx, bg)
  const st = h.state === 'busy' ? [spin(v.now), C.green] : h.state === 'shell' ? ['$', C.orange] : h.state === 'bg' ? ['◔', C.cyan] : ['○', C.dim]
  const d = dotW(v.cfg)
  if (d) s.put(0, 0, '●', h.account === 2 ? C.purple : C.blue, bg)
  s.put(d, 0, pad(trunc(h.name, 7), 7), flashing ? C.white : h.state === 'idle' ? C.dim : C.tx, bg, true)
  let x = d + 8
  if (on('model') && w >= 30) {
    const [b, c] = modelBadge(h.model)
    s.put(x, 0, b, flashing ? C.white : c, bg, true)
    x += 4
  }
  if (on('bar') && w >= 24) {
    const mark = Math.round((v.cfg.reportMark / h.window) * 8)
    bar(s, x, 0, 8, h.tokens / h.window, fg, mark)
    if (flashing) for (let i = 0; i < 8; i++) s.cells[0]![x + i]!.bg = bg
    x += 9
  }
  if (on('tokens')) {
    s.put(x, 0, `${lpad(kfmt(h.tokens), 5)}${lv === 'red' ? '!' : lv === 'amber' ? '~' : ' '}`, fg, bg, true)
    x += 7
  }
  if (on('state')) {
    s.put(x, 0, st[0] as string, flashing ? C.white : (st[1] as Col), bg, true)
    x += 2
  }
  if (on('activity') && w - x > 6) s.put(x, 0, trunc(activityText(h), w - x), flashing ? C.white : C.dim, bg)
  return s
}

/** A row of a canvas as a line, with Buttons cut out of it: `[from, to)` columns pressing `press`. */
function cut(s: Scr, y: number, presses: readonly { from: number; to: number; press: string }[] = []): Line {
  const out: Line = []
  let x = 0
  for (const p of [...presses].sort((a, b) => a.from - b.from)) {
    if (p.from > x) out.push({ runs: s.runs(y, x, p.from) })
    out.push({ runs: s.runs(y, p.from, p.to), press: p.press })
    x = p.to
  }
  if (x < s.w) out.push({ runs: s.runs(y, x) })
  return out
}

const acctSummary = (ss: readonly Heartbeat[]): string => {
  const a1 = ss.filter(s => s.account !== 2).length
  return `SESSIONS ${ss.length} · acct 1 ×${a1} · acct 2 ×${ss.length - a1}`
}

export type KeyItem = { mark: string; col: Col; text: string; kind: 'context' | 'state'; group?: true }

/** The keys, for the band (on its top border) and the pane (its KEY section): the context colors, then the busy/idle marks. An item with no mark is a heading; `group` starts a new kind of key. */
export function keyItems(v: View): KeyItem[] {
  const on = (id: string): boolean => shows(v.cfg, id)
  const ss = v.snap.sessions
  const out: KeyItem[] = []
  let group = false
  let kind: KeyItem['kind'] = 'context'
  const key = (mark: string, col: Col, text: string): void => {
    out.push(group ? { mark, col, text, kind, group } : { mark, col, text, kind })
    group = false
  }
  if (on('context-key')) {
    group = true
    key('', C.dim, 'CONTEXT')
    key('■', C.green, `<${kfmt(v.cfg.amberMark)}`)
    key('■', C.amber, `${kfmt(v.cfg.amberMark)}-${kfmt(v.cfg.reportMark)}`)
    key('■', C.red, `≥${kfmt(v.cfg.reportMark)}`)
  }
  if (on('state-key')) {
    group = true
    kind = 'state'
    key('', C.dim, 'STATUS')
    key('▘', C.green, 'busy')
    key('$', C.orange, 'shell')
    if (v.cfg.backgroundState) key('◔', C.cyan, 'bg')
    key('○', C.dim, 'idle')
  }
  return out
}

/** The band's top border after the sessions title, as pieces; `level` drops parts for a narrow console (see drawBand). */
type Piece = { text: string; fg: Col; bold?: boolean }
function legend(v: View, level: number): Piece[] {
  const ss = v.snap.sessions
  const out: Piece[] = []
  if (shows(v.cfg, 'sessions-title')) out.push({ text: ` ${level >= 1 ? `SESSIONS ${ss.length}` : acctSummary(ss)} `, fg: C.gold, bold: true })
  for (const k of keyItems(v)) {
    if (k.kind === 'state' ? level >= 2 : level >= 3) continue
    if (k.group) out.push({ text: out.length ? '─ ' : ' ', fg: C.dim })
    if (!k.mark) out.push({ text: `${k.text} `, fg: C.dim })
    else out.push({ text: k.mark, fg: k.col }, { text: ` ${k.text} `, fg: C.dim })
  }
  return out
}

/**
 * Variant A: the framed band. HOST on the left, one column of session rows (7 shown, fewer on a short console) with
 * `[▲ N above]` / `[▼ N more]` buttons under it, a PROJECTS column on the right (its title on the border above it); the
 * keys ride the top border over the sessions.
 * Falls back to the 3-row compact form when narrow or short.
 */
export function drawBand(v: View, cols: number, maxRows: number): Line[] {
  const W = clamp(cols, 20, 200)
  if (W < 90 || maxRows < 10) return drawCompact(v, W)
  if (!grouped(v.cfg)) return drawBandClassic(v, W)
  const on = (id: string): boolean => shows(v.cfg, id)
  const vis = clamp(maxRows - 5, 5, 7)
  const SY = vis + 1   // the scroll line
  const LX = 47
  const DX = on('projects-key') ? W - 18 : W - 1
  const s = new Scr(W, vis + 5)
  const dim = C.dim
  const presses: { y: number; from: number; to: number; press: string }[] = []
  s.put(0, 0, `┌${'─'.repeat(W - 2)}┐`, dim)
  s.put(LX, 0, '┬', dim)
  if (DX < W - 1) s.put(DX, 0, '┬', dim)
  if (on('host-title')) s.put(2, 0, ` HOST · ${v.snap.host?.threads ?? '?'} threads `, C.gold, null, true)
  // The keys ride the top border over the sessions column, ending before the PROJECTS column. Too narrow for all of
  // it: first the account counts go, then the busy/idle key, then the context key.
  let level = 0
  const len = (ps: Piece[]): number => ps.reduce((n, p) => n + Array.from(p.text).length, 0)
  // room: the legend, then at least one dash before the PROJECTS column's ┬ (or the corner)
  while (level < 3 && LX + 2 + len(legend(v, level)) + 1 > DX) level++
  let x = LX + 2
  for (const p of legend(v, level)) x = s.put(x, 0, p.text, p.fg, null, p.bold ?? false)
  // The PROJECTS column's title sits on the border above it, placed like HOST's.
  if (DX < W - 1) s.put(DX + 2, 0, trunc(' PROJECTS ', W - 3 - DX), C.gold, null, true)
  for (let y = 1; y <= SY; y++) {
    s.put(0, y, '│', dim)
    s.put(LX, y, '│', dim)
    if (DX < W - 1) s.put(DX, y, '│', dim)
    s.put(W - 1, y, '│', dim)
  }
  s.put(0, SY + 1, `├${'─'.repeat(W - 2)}┤`, dim)
  s.put(LX, SY + 1, '┴', dim)
  if (DX < W - 1) s.put(DX, SY + 1, '┴', dim)
  s.put(0, vis + 4, `└${'─'.repeat(W - 2)}┘`, dim)

  const ms = meters(v, Math.min(6, SY))
  ms.forEach((m, i) => {
    meterRow(s, 2, 1 + i, m.label, m.f, m.fg, m.text, 14, m.textFg, m.mark)
    if (m.hist && on('history') && LX - 2 - 32 >= 8) spark(s, 34, 1 + i, m.hist.d, Math.min(12, LX - 36), m.hist.lo, m.hist.hi, m.fg)
  })
  if (!v.snap.host) s.put(2, 2, 'waiting for host reading…', dim)

  const rx = LX + 2
  const colW = Math.max(0, DX - 1 - rx)
  const tree = sessionTree(v)
  const off = clamp(v.scroll ?? 0, 0, Math.max(0, tree.length - vis))
  tree.slice(off, off + vis).forEach((r, i) => {
    const row = sessionRow(v, r.h, colW, r)
    row.cells[0]!.forEach((c, k) => {
      if (rx + k < DX) s.cells[1 + i]![rx + k] = c
    })
    if (r.kind === 'seat' && r.project) presses.push({ y: 1 + i, from: rx + dotW(v.cfg), to: rx + dotW(v.cfg) + 3, press: `grp:${r.project}` })
  })
  let sx = rx
  if (off > 0) {
    const t = `[▲ ${off} above]`
    sx = s.put(sx, SY, t, C.gold, null, true)
    presses.push({ y: SY, from: rx, to: sx, press: 'up' })
    sx += 2
  }
  const below = tree.length - off - vis
  if (below > 0) {
    const from = sx
    sx = s.put(sx, SY, `[▼ ${below} more]`, C.gold, null, true)
    presses.push({ y: SY, from, to: sx, press: 'down' })
  }
  if (tree.length === 0) s.put(rx, 3, 'no sessions reporting yet', dim)

  if (DX < W - 1) {
    const px = DX + 2
    const pw = W - 2 - px
    projectKeys(v).forEach((p, i) => {
      const ax = s.put(px, 1 + i, trunc(p.abbr, pw), C.tx, null, true)
      if (ax + 1 < W - 2) s.put(ax + 1, 1 + i, trunc(p.name, W - 2 - ax - 1), C.tx)
    })
  }

  const lines: Line[] = []
  for (let y = 0; y <= SY + 1; y++) lines.push(cut(s, y, presses.filter(p => p.y === y)))
  lines.push(chipLine(v, W, '│ ', '│'))
  lines.push([seg(s, vis + 4)])
  return lines
}

/**
 * The classic band: 10 rows, HOST on the left, the keys on the first row of the sessions box, then up to two columns
 * of five sessions ("+N more (/hud pane)" when they do not fit), STATUS HUD on the top border.
 */
function drawBandClassic(v: View, W: number): Line[] {
  const on = (id: string): boolean => shows(v.cfg, id)
  const ss = v.snap.sessions
  const LX = 47
  const s = new Scr(W, 10)
  const dim = C.dim
  s.put(0, 0, `┌${'─'.repeat(W - 2)}┐`, dim)
  s.put(LX, 0, '┬', dim)
  if (on('host-title')) s.put(2, 0, ` HOST · ${v.snap.host?.threads ?? '?'} threads `, C.gold, null, true)
  if (on('sessions-title')) s.put(LX + 2, 0, ` ${acctSummary(ss)} `, C.gold, null, true)
  const tag = ' STATUS HUD '
  s.put(W - 2 - tag.length, 0, tag, dim)
  for (let y = 1; y <= 6; y++) {
    s.put(0, y, '│', dim)
    s.put(LX, y, '│', dim)
    s.put(W - 1, y, '│', dim)
  }
  s.put(0, 7, `├${'─'.repeat(W - 2)}┤`, dim)
  s.put(LX, 7, '┴', dim)
  s.put(0, 9, `└${'─'.repeat(W - 2)}┘`, dim)

  const ms = meters(v, 6)
  ms.forEach((m, i) => {
    meterRow(s, 2, 1 + i, m.label, m.f, m.fg, m.text, 14, m.textFg, m.mark)
    if (m.hist && on('history') && LX - 2 - 32 >= 8) spark(s, 34, 1 + i, m.hist.d, Math.min(12, LX - 36), m.hist.lo, m.hist.hi, m.fg)
  })
  if (!v.snap.host) s.put(2, 2, 'waiting for host reading…', dim)

  const rx = LX + 2
  const area = W - rx - 2
  let kx = rx
  if (on('context-key')) {
    const win = ss[0]?.window ?? 1_000_000
    s.put(rx, 1, `CONTEXT of ${win >= 1_000_000 ? `${win / 1_000_000}M` : kfmt(win)}`, dim)
    s.put(rx + 15, 1, '■', C.green)
    s.put(rx + 17, 1, `<${kfmt(v.cfg.amberMark)}`, dim)
    s.put(rx + 24, 1, '■', C.amber)
    s.put(rx + 26, 1, `${kfmt(v.cfg.amberMark)}-${kfmt(v.cfg.reportMark)}`, dim)
    s.put(rx + 37, 1, '■', C.red)
    s.put(rx + 39, 1, `≥${kfmt(v.cfg.reportMark)}`, dim)
    kx = rx + 39 + `≥${kfmt(v.cfg.reportMark)}`.length + 3
  }
  // The state key: what the mark after each session's tokens means (busy turns, see spin); ◔ only with backgroundState.
  if (on('state-key')) {
    const marks: [string, Col, string][] = [['▘', C.green, 'busy'], ['$', C.orange, 'shell'], ...(v.cfg.backgroundState ? [['◔', C.cyan, 'bg'] as [string, Col, string]] : []), ['○', C.dim, 'idle']]
    for (const [mark, col, text] of marks) {
      if (kx + mark.length + 1 + text.length > rx + area) break
      s.put(kx, 1, mark, col)
      kx = s.put(kx + mark.length + 1, 1, text, dim) + 2
    }
  }
  const cap = Math.max(0, area)
  const colW = cap >= 126 ? Math.floor((cap - 2) / 2) : cap
  const nCols = cap >= 126 ? 2 : 1
  const slots = 5 * nCols
  const shown = ss.length > slots ? slots - 1 : ss.length
  for (let i = 0; i < shown; i++) {
    const r = classicRow(v, ss[i] as Heartbeat, colW, false)
    const cx = rx + Math.floor(i / 5) * (colW + 2)
    const cy = 2 + (i % 5)
    r.cells[0]!.forEach((c, k) => {
      const row = s.cells[cy]
      if (row && cx + k < W - 1) row[cx + k] = c
    })
  }
  if (ss.length > slots) s.put(rx + (nCols - 1) * (colW + 2), 6, `+${ss.length - shown} more (/hud pane)`, dim)
  if (ss.length === 0) s.put(rx, 3, 'no sessions reporting yet', dim)

  const lines: Line[] = []
  for (let y = 0; y < 8; y++) lines.push([seg(s, y)])
  lines.push(chipLine(v, W, '│ ', '│'))
  lines.push([seg(s, 9)])
  return lines
}

/** How many rows the band's list can scroll down at this console height (the press handler clamps with it). */
export function bandScrollMax(v: View, maxRows: number): number {
  if (!grouped(v.cfg)) return 0
  return Math.max(0, sessionTree(v).length - clamp(maxRows - 5, 5, 7))
}

/** Variant B form, used as the band's narrow/short fallback: meters, session pills, chips. */
export function drawCompact(v: View, W: number): Line[] {
  const s = new Scr(W, 2)
  let x = 1
  const host = v.snap.host
  for (const m of meters(v, 6)) {
    const need = m.label.length + 1 + 8 + 1 + m.text.length + 2
    if (x + need > W) break
    s.put(x, 0, m.label, C.steel)
    x += m.label.length + 1
    bar(s, x, 0, 8, m.f, m.fg, m.mark)
    x += 9
    x = s.put(x, 0, m.text, m.textFg, null, true) + 2
  }
  if (!host) s.put(1, 0, 'waiting for host reading…', C.dim)
  x = 1
  for (const h of v.snap.sessions) {
    const lv = fillLevel(h.tokens, v.cfg)
    const flashing = isFlashing(v.flash[h.id], v.now) && flashPhase(v.now)
    const bg = flashing ? C.rD : h.state === 'idle' ? C.gray : LVD[lv]
    const txt = ` ${trunc(h.name, 8)} ${kfmt(h.tokens)}${lv === 'red' ? '!' : ''} `
    const g = h.state === 'busy' ? spin(v.now) : h.state === 'shell' ? '$' : h.state === 'bg' ? '◔' : '○'
    if (x + txt.length + 4 > W) break
    s.put(x, 1, ' ', C.tx, bg)
    if (dotW(v.cfg)) s.put(x + 1, 1, '●', h.account === 2 ? C.purple : C.blue, bg)
    else s.put(x + 1, 1, ' ', C.tx, bg)
    s.put(x + 2, 1, txt, flashing ? C.white : h.state === 'idle' ? C.dim : LV[lv], bg, true)
    s.put(x + 2 + txt.length, 1, g, C.tx, bg, true)
    s.put(x + 3 + txt.length, 1, ' ', C.tx, bg)
    x += txt.length + 5
  }
  return [[seg(s, 0)], [seg(s, 1)], chipLine(v, W, ' ', '')]
}

const KOI = [
  '................', '......KKK.......', '....KKRRRKK...KK', '..KKWWRRWWWK.KWK',
  '.KWWRRWWWRRWKWWK', 'KWEWRRWWWRRRWWK.', 'KWWWWWWWWWWWWWK.', '.KWWWWRRWWWWKWWK',
  '..KKWWRRWWKK.KWK', '....KKOKKK....KK', '.....KOK........', '................',
]
const KOI_PX: Record<string, Col> = { K: C.ol, W: C.white, R: '#e85430', O: C.orange, E: C.bg }
const HELM = [
  '..H..........H..', '.HH..........HH.', '.HH..KKKKKK..HH.', '..HHKSSSSSSKHH..',
  '...KSLLSSSSSK...', '...KSLSSSSSSK...', '...KGGGGGGGGK...', '...KSSSKKSSSK...',
  '...KSSSKKSSDK...', '....KSSKKSSK....', '....KDS..SDK....', '.....KK..KK.....',
]
const HELM_PX: Record<string, Col> = { K: C.ol, S: C.steel, L: C.steelL, D: C.steelD, G: C.gold, H: C.bone }
/** The sprite the pane shows on top: the setting picks the helmet (default) or the koi. */
const paneSprite = (cfg: Config): [string[], Record<string, Col>] => (cfg.paneIcon === 'helmet' ? [HELM, HELM_PX] : [KOI, KOI_PX])

const sep = (W: number, label: string): Line => {
  const s = new Scr(W, 1)
  s.put(0, 0, '─'.repeat(W), C.dim)
  if (label) s.put(1, 0, ` ${label} `, C.gold, null, true)
  return [seg(s, 0)]
}

/**
 * Variant C: the taller pane (about 60 columns), a sprite on top (helmet or koi, by setting), then every session a clickable
 * row and the selected one's detail. Groups adds the KEY section, orchestrator groups and your own context line, and puts
 * the alerts on a row of their own.
 */
export function drawPane(v: View, cols: number): Line[] {
  const W = clamp(cols, 30, 80)
  const host = v.snap.host
  const ss = v.snap.sessions
  const lines: Line[] = []
  const head = new Scr(W, 6)
  const showIcon = W >= 44
  if (showIcon) sprite(head, 1, 0, ...paneSprite(v.cfg))
  const hx = showIcon ? 19 : 1
  head.put(hx, 0, 'STATUS HUD', C.gold, null, true)
  head.put(hx, 1, 'terminal status hud', C.steel)
  const d = new Date(v.now)
  const z = (n: number): string => String(n).padStart(2, '0')
  head.put(hx, 2, `${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`, C.dim)
  head.put(hx, 3, `${ss.length} sessions`, C.tx)
  for (let y = 0; y < 6; y++) lines.push([seg(head, y)])
  lines.push(sep(W, `HOST · ${host?.threads ?? '?'} threads`))
  const barW = clamp(W - 30, 8, 26)
  const ms = meters(v, 8)
  const m = new Scr(W, Math.max(1, ms.length))
  ms.forEach((x, i) => meterRow(m, 1, i, x.label, x.f, x.fg, x.text, barW, x.textFg, x.mark))
  if (!host) m.put(1, 0, 'waiting for host reading…', C.dim)
  for (let y = 0; y < m.h; y++) lines.push([seg(m, y)])
  if (host && shows(v.cfg, 'history')) {
    const g = new Scr(W, 3)
    g.put(1, 0, `LOAD HISTORY   avg ${host.load.map(x => x.toFixed(1)).join(' / ')}`, C.dim)
    graph2(g, 1, 1, host.hist.load, W - 2, 0, Math.max(host.threads, 1), LV[loadLevel(host.load[0], host.threads, v.cfg)])
    for (let y = 0; y < 3; y++) lines.push([seg(g, y)])
  }
  // KEY: one kind of key per line under a label; an item that does not fit is left out, never wrapped.
  const keyLines: [string, KeyItem[]][] = []
  const items = keyItems(v).filter(k => k.mark)
  const ctx = items.filter(k => k.kind === 'context')
  const sta = items.filter(k => k.kind === 'state')
  if (ctx.length) keyLines.push(['CONTEXT', ctx])
  if (sta.length) keyLines.push(['STATUS', sta])
  const pk = shows(v.cfg, 'projects-key') ? projectKeys(v) : []
  if (grouped(v.cfg) && (keyLines.length || pk.length)) {
    lines.push(sep(W, 'KEY'))
    const label = (t: string): Scr => {
      const k = new Scr(W, 1)
      k.put(1, 0, t, C.dim)
      return k
    }
    for (const [name, ks] of keyLines) {
      const k = label(name)
      let kx = 11
      for (const it of ks) {
        if (kx + it.mark.length + 1 + it.text.length > W - 1) break
        k.put(kx, 0, it.mark, it.col)
        kx = k.put(kx + it.mark.length + 1, 0, it.text, C.dim) + 2
      }
      lines.push([seg(k, 0)])
    }
    if (pk.length) {
      const k = label('PROJECTS')
      let kx = 11
      for (const p of pk) {
        if (kx + p.abbr.length + 1 + p.name.length > W - 1) break
        kx = k.put(kx, 0, p.abbr, C.tx, null, true)
        kx = k.put(kx + 1, 0, p.name, C.tx) + 2
      }
      lines.push([seg(k, 0)])
    }
  }
  lines.push(sep(W, acctSummary(ss)))
  // Every row, as tall as the pane allows, is a Button that selects it; an orchestrator's [+]/[-] is a Button of its own
  // that opens or closes its group, and the row on either side of it still selects.
  // Classic: the sessions as they report, flat; groups: orchestrators with their open groups beneath them.
  const rows: Row[] = grouped(v.cfg) ? sessionTree(v) : ss.map(h => ({ h, kind: 'top' as const }))
  rows.forEach((r, i) => {
    const row = sessionRow(v, r.h, W - 2, r, i === v.sel)
    if (!grouped(v.cfg)) return void lines.push([seg(row, 0, `sel:${i}`)])
    const tx = dotW(v.cfg)
    const parts = r.kind === 'seat' && r.project
      ? [{ from: 0, to: tx, press: `sel:${i}` }, { from: tx, to: tx + 3, press: `grp:${r.project}` }, { from: tx + 3, to: row.w, press: `sel:${i}` }]
      : [{ from: 0, to: row.w, press: `sel:${i}` }]
    lines.push([one(' ', C.tx), ...cut(row, 0, parts.filter(p => p.to > p.from))])
  })
  if (ss.length === 0 && grouped(v.cfg)) lines.push([one(' no sessions reporting yet', C.dim)])
  const cur = rows[clamp(v.sel, 0, Math.max(0, rows.length - 1))]?.h
  if (cur) {
    const lv = fillLevel(cur.tokens, v.cfg)
    const t = new Scr(W, 3)
    t.put(1, 0, `▸ ${cur.name}`, C.gold, null, true)
    t.put(4 + cur.name.length, 0, `${cur.state} · ${kfmt(cur.tokens)} of ${kfmt(cur.window)} · acct ${cur.account} · ${cur.model}`, C.dim)
    t.put(1, 1, trunc(cur.activity, W - 2), C.tx)
    t.put(1, 2, `context ${Math.round((cur.tokens / cur.window) * 100)}% ${lv === 'red' ? '(report now)' : lv === 'amber' ? '(hand over soon)' : '(ok)'}`, LV[lv])
    for (let y = 0; y < 3; y++) lines.push([seg(t, y)])
  }
  // The session you are in: how full its context is, and what to do about it.
  const me = grouped(v.cfg) ? ss.find(h => h.id === v.snap.selfId) : undefined
  if (me) {
    const lv = fillLevel(me.tokens, v.cfg)
    lines.push([one('', C.tx)])
    lines.push([one(trunc(` context ${Math.round((me.tokens / me.window) * 100)}% ${lv === 'red' ? '(report now)' : lv === 'amber' ? '(hand over soon)' : '(ok)'}`, W), LV[lv])])
  }
  lines.push(sep(W, 'MODE'))
  const all = chips(v)
  // Information first, then the alerts on a row of their own, most urgent first: the two never mix.
  const cl = grouped(v.cfg) ? [...all.filter(c => c.alert === undefined), ...all.filter(c => c.alert !== undefined).sort((a, b) => (a.alert ?? 0) - (b.alert ?? 0))] : all
  let row: Line = [one(' ', C.tx)]
  let used = 1
  let inAlerts = false
  for (const c of cl) {
    const w = c.label.length + 1
    const breakToAlerts = grouped(v.cfg) && c.alert !== undefined && !inAlerts
    if (c.alert !== undefined) inAlerts = true
    if ((used + w > W || breakToAlerts) && row.length > 1) {
      lines.push(row)
      row = [one(' ', C.tx)]
      used = 1
    }
    row.push(one(c.label, c.fg, c.bg, true, c.press), one(' ', C.tx))
    used += w
  }
  lines.push(row)
  if (quietChipShown(v.snap)) for (const t of wrap(QUIET_EXPLAIN, W - 2)) lines.push([one(` ${t}`, C.dim)])
  return lines
}

export const lineText = (l: Line): string => l.map(sg => sg.runs.map(r => r.text).join('')).join('')
export type { Host }
