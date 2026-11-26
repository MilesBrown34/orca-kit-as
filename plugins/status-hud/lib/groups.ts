// The groups layout (`layout: groups`). Each orchestrator (the session named by its project's `seat:`) heads its
// project's sessions, opened and closed with [+]/[-]; the band is one scrolling list of up to 7 rows in 12, with the
// keys on its top border and a PROJECTS column; information chips sit left, alerts right (a row of their own in the
// pane); the session you are in has its name in blue; the pane adds a KEY section.
// layout.ts hands over to these functions only when the layout is set. Parts other extras add are read when present:
// the item switches (hideItems) and the background state (◔ bg).
import type { Heartbeat, Snapshot } from '../types'
import { C, type Col, Scr, bar, clamp, lpad, pad, spark, trunc } from './cells'
import type { Config } from './config'
import type { Io } from './io'
import { type Chip, chips, kfmt, type Line, meters, modelBadge, type Seg, spin, type View } from './layout'
import { parseProjectNames, seatFromOverlay } from './project'
import { repoOf } from './repo'
import { fillLevel, flashPhase, isFlashing, type Level } from './thresholds'

export const grouped = (cfg: Config): boolean => cfg.layout === 'groups'
const on = (cfg: Config, id: string): boolean => !(cfg as { hide?: ReadonlySet<string> }).hide?.has(id)
const bgOn = (cfg: Config): boolean => (cfg as { activity?: { backgroundState?: boolean } }).activity?.backgroundState === true

const LV: Record<Level, Col> = { ok: C.green, amber: C.amber, red: C.red }
const seg = (s: Scr, y: number, press?: string): Seg => (press ? { runs: s.runs(y), press } : { runs: s.runs(y) })
const one = (text: string, fg: Col, bg: Col | null = null, bold = false, press?: string): Seg => {
  const runs = [{ text, fg, bg, bold }]
  return press ? { runs, press } : { runs }
}
const sep = (W: number, label: string): Line => {
  const s = new Scr(W, 1)
  s.put(0, 0, '─'.repeat(W), C.dim)
  if (label) s.put(1, 0, ` ${label} `, C.gold, null, true)
  return [seg(s, 0)]
}
const acctSummary = (ss: readonly Heartbeat[]): string => {
  const a1 = ss.filter(s => s.account !== 2).length
  return `SESSIONS ${ss.length} · acct 1 ×${a1} · acct 2 ×${ss.length - a1}`
}
function meterRow(s: Scr, x: number, y: number, label: string, f: number, fg: Col, text: string, barW: number, textFg: Col = C.tx, mark = -1): void {
  s.put(x, y, pad(label, 5), C.steel)
  bar(s, x + 5, y, barW, f, fg, mark)
  s.put(x + 6 + barW, y, text, textFg, null, true)
}

// ---- this session's project: its orchestrator and the short names, re-read every minute --------------------------

const G = { at: 0, names: {} as Record<string, string>, err: '', said: '', rows: 12 }

/** Each full refresh: the project and its seat (from the team block) and the short names; returns a refusal to say once. */
export async function groupsTick(c: Config, io: Io, me: Heartbeat, now: number): Promise<string> {
  const repo = repoOf()
  if (repo) me.project = repo.split('/').pop() ?? ''
  if (G.at !== 0 && now - G.at < 60_000) return ''
  G.at = now
  // The overlay may be absent: read as '' (no orchestrator named).
  const overlay = repo ? ((await io.read(`${repo}/docs/orchestration/ORCHESTRATION.md`)) ?? '') : ''
  const seat = seatFromOverlay(overlay)
  if (seat) me.seat = seat
  else delete me.seat
  const r = parseProjectNames((await io.read(c.projectNamesFile)) ?? '')
  G.names = r.names
  G.err = r.error ? `${c.projectNamesFile}: ${r.error}` : ''
  if (G.err === G.said) return ''
  G.said = G.err
  return G.err ? `status-hud: short names not used, ${G.err.slice(0, 160)}` : ''
}

/** Hands the short names to the snapshot the drawing reads. */
export const groupsSnap = (snap: Snapshot): void => void (snap.projectNames = G.names)

/** The band's height as last drawn: the scroll buttons clamp with it. */
export const setBandRows = (n: number): void => void (G.rows = n)
export const bandRows = (): number => G.rows

// ---- the session list ----------------------------------------------------------------------------------------

/** Where a row sits in the session list: on its own, an orchestrator (its `[+]`/`[-]` opens its group), or under one. */
export type Row = { h: Heartbeat; kind: 'top' | 'seat' | 'worker'; project?: string; open?: boolean }

/** The model badge starts here on every row, after the account dot: toggle (4), the name (7), a space. Workers are not indented: the row's width goes to the activity. */
export const NAME_W = 12
/** The account dot and the space after it, at the start of every row; no columns when `dot` is switched off. */
export const DOT_W = 2
const dotW = (cfg: Config): number => (on(cfg, 'dot') ? DOT_W : 0)

const isVerifier = (name: string): boolean => /^v\d+-/.test(name)

/**
 * The session list as rows: chats with no orchestrator first, then each orchestrator with, when its group is open, the
 * project's other sessions beneath it, builders before verifiers.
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
 * One session row: acct dot, the `[+]`/`[-]` toggle (orchestrators only), the name (every row's at the same column), then model,
 * context bar + K, state glyph and activity, starting at the same column on every row; each part can be switched off.
 * The session you are in has its name in blue. Flashes red after crossing the report mark.
 */
export function groupsRow(v: View, h: Heartbeat, w: number, row: Omit<Row, 'h'> = { kind: 'top' }, selected = false): Scr {
  const s = new Scr(w, 1)
  const has = (id: string): boolean => on(v.cfg, id)
  const lv = fillLevel(h.tokens, v.cfg)
  const flashing = isFlashing(v.flash[h.id], v.now) && flashPhase(v.now)
  const bg = flashing ? C.rD : selected ? C.gray : null
  const fg = flashing ? C.white : LV[lv]
  for (let x = 0; x < w; x++) s.put(x, 0, ' ', C.tx, bg)
  const state = h.state as string
  const st = state === 'busy' ? [spin(v.now), C.green] : state === 'shell' ? ['$', C.orange] : state === 'bg' ? ['◔', C.cyan] : ['○', C.dim]
  const d = dotW(v.cfg)
  if (d) s.put(0, 0, '●', h.account === 2 ? C.purple : C.blue, bg)
  if (row.kind === 'seat') s.put(d, 0, row.open ? '[-]' : '[+]', flashing ? C.white : C.gold, bg, true)
  const me = h.id === v.snap.selfId
  const nameFg = flashing ? C.white : me ? C.blue : h.state === 'idle' ? C.dim : C.tx
  s.put(d + 4, 0, trunc(h.name, 7), nameFg, bg, true)
  let x = d + NAME_W
  if (has('model') && w >= 30) {
    const [b, c] = modelBadge(h.model)
    s.put(x, 0, b, flashing ? C.white : c, bg, true)
    x += 4
  }
  if (has('bar') && w >= 24) {
    const mark = Math.round((v.cfg.reportMark / h.window) * 8)
    bar(s, x, 0, 8, h.tokens / h.window, fg, mark)
    if (flashing) for (let i = 0; i < 8; i++) s.cells[0]![x + i]!.bg = bg
    x += 9
  }
  if (has('tokens')) {
    s.put(x, 0, `${lpad(kfmt(h.tokens), 5)}${lv === 'red' ? '!' : lv === 'amber' ? '~' : ' '}`, fg, bg, true)
    x += 7
  }
  if (has('state')) {
    s.put(x, 0, st[0] as string, flashing ? C.white : (st[1] as Col), bg, true)
    x += 2
  }
  if (has('activity') && w - x > 6) s.put(x, 0, trunc(h.activity, w - x), flashing ? C.white : C.dim, bg)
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

// ---- the keys ------------------------------------------------------------------------------------------------

export type KeyItem = { mark: string; col: Col; text: string; kind: 'context' | 'state'; group?: true }

/** The keys, for the band (on its top border) and the pane (its KEY section): the context colors, then the busy/idle marks. An item with no mark is a heading; `group` starts a new kind of key. */
export function keyItems(v: View): KeyItem[] {
  const out: KeyItem[] = []
  let group = false
  let kind: KeyItem['kind'] = 'context'
  const key = (mark: string, col: Col, text: string): void => {
    out.push(group ? { mark, col, text, kind, group } : { mark, col, text, kind })
    group = false
  }
  if (on(v.cfg, 'context-key')) {
    group = true
    key('', C.dim, 'CONTEXT')
    key('■', C.green, `<${kfmt(v.cfg.amberMark)}`)
    key('■', C.amber, `${kfmt(v.cfg.amberMark)}-${kfmt(v.cfg.reportMark)}`)
    key('■', C.red, `≥${kfmt(v.cfg.reportMark)}`)
  }
  if (on(v.cfg, 'state-key')) {
    group = true
    kind = 'state'
    key('', C.dim, 'STATUS')
    key('▘', C.green, 'busy')
    key('$', C.orange, 'shell')
    if (bgOn(v.cfg)) key('◔', C.cyan, 'bg')
    key('○', C.dim, 'idle')
  }
  return out
}

/** The band's top border after the sessions title, as pieces; `level` drops parts for a narrow console (see drawBandGroups). */
type Piece = { text: string; fg: Col; bold?: boolean }
function legend(v: View, level: number): Piece[] {
  const ss = v.snap.sessions
  const out: Piece[] = []
  if (on(v.cfg, 'sessions-title')) out.push({ text: ` ${level >= 1 ? `SESSIONS ${ss.length}` : acctSummary(ss)} `, fg: C.gold, bold: true })
  for (const k of keyItems(v)) {
    if (k.kind === 'state' ? level >= 2 : level >= 3) continue
    if (k.group) out.push({ text: out.length ? '─ ' : ' ', fg: C.dim })
    if (!k.mark) out.push({ text: `${k.text} `, fg: C.dim })
    else out.push({ text: k.mark, fg: k.col }, { text: ` ${k.text} `, fg: C.dim })
  }
  return out
}

// ---- the chips -----------------------------------------------------------------------------------------------

/** A button: a chip that can be pressed (the mode chip, and any other switch), or the mode chip shown read-only. */
const isButton = (c: Chip): boolean => c.press !== undefined || /^ (WORK|QUIET)\b/.test(c.label)
const isCount = (c: Chip): boolean => /^ \d+ sessions $/.test(c.label)
/** An alert: a red or amber chip that is not a button (Windows commit, sessions over the mark, load high). */
const isAlert = (c: Chip): boolean => (c.bg === C.rD || c.bg === C.aD) && !isButton(c)

/** The groups order: the buttons together at the left (the mode chip first), the session count, the other information, then the alerts (most urgent first). */
export const orderChips = (all: readonly Chip[]): Chip[] =>
  [...all.filter(isButton), ...all.filter(isCount), ...all.filter(c => !isButton(c) && !isCount(c) && !isAlert(c)), ...all.filter(isAlert)]

export function groupsChips(v: View): Chip[] {
  return orderChips(chips(v))
}

/** In the pane the buttons have a row of their own: the first chip that is no button starts a new row, and so does the first alert. */
export const alertBreak = (v: View, cl: readonly Chip[], c: Chip): boolean =>
  grouped(v.cfg) && ((isAlert(c) && cl.find(isAlert) === c) || (!isButton(c) && cl.find(x => !isButton(x)) === c))

/** ...and the chips below them a section of their own: true for the chip that starts the row after the buttons' row (the pane draws its divider there). */
export const buttonGap = (v: View, cl: readonly Chip[], c: Chip): boolean => grouped(v.cfg) && cl.some(isButton) && !isButton(c) && cl.find(x => !isButton(x)) === c

/** Chips in two groups: information from the left, alerts against the right edge, so the two never mix. */
export function chipLineGroups(v: View, width: number, left: string, right: string): Line {
  const all = groupsChips(v)
  const alerts = all.filter(isAlert)
  const info = all.filter(c => !isAlert(c))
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

// ---- the band ------------------------------------------------------------------------------------------------

/**
 * The groups band: HOST on the left, one column of session rows (7 shown, fewer on a short console) with
 * `[▲ N above]` / `[▼ N more]` buttons under it, a PROJECTS column on the right (its title on the border above it); the
 * keys ride the top border over the sessions.
 */
export function drawBandGroups(v: View, W: number, maxRows: number): Line[] {
  const has = (id: string): boolean => on(v.cfg, id)
  const vis = clamp(maxRows - 5, 5, 7)
  const SY = vis + 1   // the scroll line
  const LX = 47
  const DX = has('projects-key') ? W - 18 : W - 1
  const s = new Scr(W, vis + 5)
  const dim = C.dim
  const presses: { y: number; from: number; to: number; press: string }[] = []
  s.put(0, 0, `┌${'─'.repeat(W - 2)}┐`, dim)
  s.put(LX, 0, '┬', dim)
  if (DX < W - 1) s.put(DX, 0, '┬', dim)
  if (has('host-title')) s.put(2, 0, ` HOST · ${v.snap.host?.threads ?? '?'} threads `, C.gold, null, true)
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
    if (m.hist && has('history') && LX - 2 - 32 >= 8) spark(s, 34, 1 + i, m.hist.d, Math.min(12, LX - 36), m.hist.lo, m.hist.hi, m.fg)
  })
  if (!v.snap.host) s.put(2, 2, 'waiting for host reading…', dim)

  const rx = LX + 2
  const colW = Math.max(0, DX - 1 - rx)
  const tree = sessionTree(v)
  const off = clamp(v.scroll ?? 0, 0, Math.max(0, tree.length - vis))
  tree.slice(off, off + vis).forEach((r, i) => {
    const row = groupsRow(v, r.h, colW, r)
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
  lines.push(chipLineGroups(v, W, '│ ', '│'))
  lines.push([seg(s, vis + 4)])
  return lines
}

/** How many rows the band's list can scroll down at this console height (the press handler clamps with it). */
export function bandScrollMax(v: View, maxRows: number): number {
  if (!grouped(v.cfg)) return 0
  return Math.max(0, sessionTree(v).length - clamp(maxRows - 5, 5, 7))
}

// ---- the pane's parts ----------------------------------------------------------------------------------------

/** The pane's KEY section: one kind of key per line under a label; an item that does not fit is left out, never wrapped. */
export function groupsKey(v: View, W: number): Line[] {
  if (!grouped(v.cfg)) return []
  const lines: Line[] = []
  const keyLines: [string, KeyItem[]][] = []
  const items = keyItems(v).filter(k => k.mark)
  const ctx = items.filter(k => k.kind === 'context')
  const sta = items.filter(k => k.kind === 'state')
  if (ctx.length) keyLines.push(['CONTEXT', ctx])
  if (sta.length) keyLines.push(['STATUS', sta])
  const pk = on(v.cfg, 'projects-key') ? projectKeys(v) : []
  if (!keyLines.length && !pk.length) return lines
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
  return lines
}

/**
 * The pane's session rows: every row, as tall as the pane allows, is a Button that selects it; an orchestrator's [+]/[-]
 * is a Button of its own that opens or closes its group, and the row on either side of it still selects.
 */
export function groupsRows(v: View, W: number): Line[] {
  const lines: Line[] = []
  sessionTree(v).forEach((r, i) => {
    const row = groupsRow(v, r.h, W - 2, r, i === v.sel)
    const tx = dotW(v.cfg)
    const parts = r.kind === 'seat' && r.project
      ? [{ from: 0, to: tx, press: `sel:${i}` }, { from: tx, to: tx + 3, press: `grp:${r.project}` }, { from: tx + 3, to: row.w, press: `sel:${i}` }]
      : [{ from: 0, to: row.w, press: `sel:${i}` }]
    lines.push([one(' ', C.tx), ...cut(row, 0, parts.filter(p => p.to > p.from))])
  })
  if (v.snap.sessions.length === 0) lines.push([one(' no sessions reporting yet', C.dim)])
  return lines
}

/** The selected row's session (the pane's detail lines describe it). */
export function groupsCur(v: View): Heartbeat | undefined {
  const rows = sessionTree(v)
  return rows[clamp(v.sel, 0, Math.max(0, rows.length - 1))]?.h
}
