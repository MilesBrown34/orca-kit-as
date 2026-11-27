import { expect, test } from 'claude-code/testing'

import { parseConfig } from '../lib/config'
import { activityText, bandScrollMax, chips, DOT_W, drawBand, drawPane, lineText, modelBadge, NAME_W, projectKeys, sessionRow, sessionTree, spin, type Line, type View } from '../lib/layout'
import { parseProjectNames, seatFromOverlay } from '../lib/project'
import type { Heartbeat, Snapshot } from '../types'

const S = (name: string, k: number, state: Heartbeat['state'] = 'busy', account = 1): Heartbeat => ({ id: name, name, model: 'opus', account, tokens: k * 1000, window: 1_000_000, state, activity: 'doing a long thing that should truncate rather than wrap', at: 0 })
const sessions = ['Orca', 'Vali', 'Vali2', 'Vali4', 'Sib3', 'Sib5', 'Sib10', 'Sib11', 'Sib12', 'Sib13'].map((n, i) => S(n, 90 + i * 30, 'busy', i % 3 === 0 ? 2 : 1))
const snap: Snapshot = {
  now: 1_000, selfId: 'Orca', sessions, quietMode: false,
  host: {
    at: 0, threads: 28, load: [28.3, 28, 27], ramUsedGb: 15.6, ramTotalGb: 62, gpu: { util: 9, vramUsedGb: 11.8, vramTotalGb: 32.6, tempC: 44 },
    disks: [{ mount: '/', usedGb: 818, totalGb: 1007 }, { mount: '/data', usedGb: 900, totalGb: 2000 }],
    commit: { usedPct: 88, limitGb: 127, usedGb: 112, at: 0 },
    hist: { load: [20, 25, 30], ram: [10, 12], gpu: [1, 5] },
  },
}
/** Most tests draw the groups layout with the program and background settings on (a kit owner's bar); the classic tests at the end use the defaults. */
const MINE = { layout: 'groups', backgroundState: true, paneIcon: 'koi', trackApps: 'blender,godot,gemini', autoWindowsApps: true }
const cfg = parseConfig({ ...MINE, quietModeOnCmd: 'a', quietModeOffCmd: 'b' }, '/h')
const view = (o: Partial<View> = {}): View => ({ snap, cfg, flash: {}, sel: 0, now: 1_000, ...o })
const widthOf = (l: Line): number => Array.from(lineText(l)).length

test('variant A: 12 rows at 180 columns (7 session rows and the scroll line), every line exactly the width', async () => {
  const lines = drawBand(view(), 180, 12)
  expect(lines.length).toBe(12)
  for (const l of lines) expect(widthOf(l)).toBe(180)
  // a short console keeps the band with fewer session rows: 10 rows of console, 5 session rows
  expect(drawBand(view(), 180, 10).length).toBe(10)
  for (const l of drawBand(view(), 180, 30)) expect(widthOf(l)).toBe(180)
  expect(drawBand(view(), 180, 30).length).toBe(12)
})

test('variant A degrades: narrower terminals truncate, short ones fall back to 3 rows, nothing exceeds the width', async () => {
  for (const cols of [150, 120, 100, 89, 60, 30]) {
    const lines = drawBand(view(), cols, 10)
    for (const l of lines) expect(widthOf(l)).toBeLessThanOrEqual(cols)
  }
  expect(drawBand(view(), 100, 10).length).toBe(10)
  expect(drawBand(view(), 80, 10).length).toBe(3)
  expect(drawBand(view(), 180, 6).length).toBe(3)
  expect(lineText(drawBand(view(), 100, 10)[6] as Line)).toContain('[▼ 5 more]')
})

test('variant C: about 60 columns, lines fit, every session drawn (no row limit), every row selects', async () => {
  const lines = drawPane(view(), 60)
  for (const l of lines) expect(widthOf(l)).toBeLessThanOrEqual(60)
  const text = lines.map(lineText).join('\n')
  for (const h of sessions) expect(text).toContain(h.name)
  const targets = new Set(lines.flatMap(l => l.map(s => s.press)).filter((p): p is string => !!p && p.startsWith('sel:')))
  expect(targets.size).toBe(sessions.length)
  // the selected session's detail sits under the list
  const name0 = sessionTree(view())[0]!.h.name
  expect(text).toContain(`▸ ${name0}`)
  const other = drawPane(view({ sel: 1 }), 60).map(lineText).join('\n')
  expect(other).not.toContain(`▸ ${name0}`)
  for (const w of [30, 44, 80]) for (const l of drawPane(view(), w)) expect(widthOf(l)).toBeLessThanOrEqual(w)
})

test('pane icon: the setting picks the koi or the helmet sprite', () => {
  const head = (icon: 'koi' | 'helmet'): string =>
    drawPane(view({ cfg: parseConfig({ ...MINE, quietModeOnCmd: 'a', quietModeOffCmd: 'b', paneIcon: icon }, '/h') }), 60).slice(0, 6).map(lineText).join('\n')
  expect(parseConfig({}, '/h').paneIcon).toBe('helmet')
  expect(parseConfig({ paneIcon: 'nonsense' }, '/h').paneIcon).toBe('helmet')
  expect(parseConfig({ paneIcon: 'koi' }, '/h').paneIcon).toBe('koi')
  expect(head('koi')).not.toBe(head('helmet'))
  expect(head('koi')).toContain('STATUS HUD')
  expect(head('helmet')).toContain('STATUS HUD')
})

test('thresholds color the session row: green, amber, red', async () => {
  const col = (k: number): string => sessionRow(view(), S('X', k), 70).runs(0).find(r => r.text.includes('K'))?.fg ?? ''
  const [g, a, r] = [col(100), col(310), col(360)]
  expect(new Set([g, a, r]).size).toBe(3)
  expect(col(300)).toBe(a)
  expect(col(349)).toBe(a)
  expect(col(350)).toBe(r)
})

test('the flash paints the crossing session red on one blink phase and not the other', async () => {
  const bgs = (now: number): (string | null)[] => sessionRow(view({ now, flash: { X: 5_000 } }), S('X', 360), 70).runs(0).map(r => r.bg)
  expect(bgs(0).includes('#6a1c22')).toBe(true)
  expect(bgs(500).includes('#6a1c22')).toBe(false)
  expect(sessionRow(view({ now: 6_000, flash: { X: 5_000 } }), S('X', 360), 70).runs(0).some(r => r.bg === '#6a1c22')).toBe(false)
})

test('chips: quiet mode (clickable only when both commands are set), commit warning, over-mark sessions', async () => {
  const labels = (v: View) => chips(v).map(c => c.label.trim())
  const c = chips(view())
  expect(c[0]?.press).toBe('quiet')
  expect(labels(view()).some(l => l.includes('Windows commit 88%'))).toBe(true)
  expect(labels(view()).some(l => l.startsWith('≥350K'))).toBe(true)
  expect(chips(view({ cfg: parseConfig({ ...MINE }, '/h') }))[0]?.press).toBe(undefined)
  expect(chips(view({ snap: { ...snap, quietMode: null } })).some(x => x.label.includes('mode'))).toBe(false)
  const calm = { ...snap, host: { ...snap.host!, commit: { ...snap.host!.commit!, usedPct: 40 } } }
  expect(chips(view({ snap: calm })).some(x => x.label.includes('commit'))).toBe(false)
})

// ---- ----------------------------------------------------------------------------------------------------

const labelsOf = (v: View): string[] => chips(v).map(c => c.label.trim())
const hasMode = (v: View): boolean => labelsOf(v).some(l => l.includes('mode'))

test('chip visibility: hidden when the toggle script is missing, unless quiet mode is already ON', () => {
  expect(hasMode(view({ snap: { ...snap, quietAvail: false } }))).toBe(false)
  expect(hasMode(view({ snap: { ...snap, quietAvail: true } }))).toBe(true)
  expect(hasMode(view({ snap: { ...snap, quietAvail: undefined } }))).toBe(true)
  const on = chips(view({ snap: { ...snap, quietMode: true, quietAvail: false } }))
  expect(on[0]?.label).toContain('QUIET mode')
  expect(on[0]?.press).toBe('quiet')
})

test('a failed press paints a red "failed" chip until the error expires, and it stays pressable', () => {
  const err = { wanted: true, msg: 'exit 127', until: 61_000 }
  const c = chips(view({ snap: { ...snap, quietErr: err }, now: 2_000 }))[0]!
  expect(c.label).toContain('✖ failed')
  expect(c.label).toContain('QUIET')
  expect(c.bg).toBe('#6a1c22')
  expect(c.press).toBe('quiet')
  const off = chips(view({ snap: { ...snap, quietErr: { ...err, wanted: false } }, now: 2_000 }))[0]!
  expect(off.label).toContain('WORK')
  expect(off.label).toContain('✖ failed')
  const gone = chips(view({ snap: { ...snap, quietErr: err }, now: 61_000 }))[0]!
  expect(gone.label).not.toContain('failed')
  expect(gone.label).toContain('WORK mode')
})

test('an error on a chip the visibility rule hides does not resurrect it', () => {
  expect(hasMode(view({ snap: { ...snap, quietAvail: false, quietErr: { wanted: true, msg: 'x', until: 99_000 } } }))).toBe(false)
})

test('the pane explains the chip in one caption line; the band does not spend a row on it', () => {
  const pane = drawPane(view(), 60).map(l => lineText(l).trim()).join(' ')
  expect(pane).toContain('QUIET holds NEW test/gate runs while you use the machine; running ones finish')
  expect(drawBand(view(), 180, 10).map(lineText).join('\n')).not.toContain('holds NEW')
  const hidden = drawPane(view({ snap: { ...snap, quietAvail: false } }), 60).map(lineText).join('\n')
  expect(hidden).not.toContain('holds NEW')
})

// ---- account dots, item switches, alerts ------------------------------------------------------------------

const projSnap = { ...snap, sessions: sessions.map((h, i) => ({ ...h, project: i % 2 ? 'book-shop' : 'lunch-diary' })) }
const bandText = (v: View): string => drawBand(v, 190, 12).map(l => lineText(l)).join('\n')

test('account dot on every row (blue account 1, purple account 2); hideItems dot removes it; the title counts per account', async () => {
  const dots = (lines: Line[]): number => lines.map(lineText).join('\n').split('●').length - 1
  const rowDot = (account: number): string => sessionRow(view(), { ...S('Mars', 100), account }, 70).runs(0).find(r => r.text.includes('●'))!.fg
  expect(rowDot(1)).not.toBe(rowDot(2))
  expect(dots(drawPane(view(), 60))).toBe(sessions.length)
  expect(dots(drawBand(view(), 190, 12))).toBe(7)
  expect(dots(drawBand(view(), 80, 10))).toBeGreaterThan(0)
  const off = parseConfig({ ...MINE, hideItems: 'dot' }, '/h')
  expect(dots(drawPane(view({ cfg: off }), 60))).toBe(0)
  expect(dots(drawBand(view({ cfg: off }), 190, 12))).toBe(0)
  expect(dots(drawBand(view({ cfg: off }), 80, 10))).toBe(0)
  expect(bandText(view({ snap: projSnap }))).toContain('acct 1 ×')
  expect(bandText(view({ snap: projSnap }))).not.toContain('projects')
})
const C_DIM = sessionRow(view(), S('Mars', 10, 'idle'), 70).runs(0).find(r => r.text.includes('Mars'))!.fg

test('hideItems switches items off by id; unknown ids change nothing', async () => {
  const hide = (ids: string): string => bandText(view({ cfg: parseConfig({ ...MINE, quietModeOnCmd: 'a', quietModeOffCmd: 'b', hideItems: ids }, '/h') }))
  const full = hide('')
  expect(hide('nonsense')).toBe(full)
  for (const want of ['HOST · 28 threads', 'SESSIONS 10', 'CONTEXT', 'STATUS ▘', 'CPU', 'RAM', 'WIN', 'GPU', 'VRAM', 'DISK', '10 sessions', 'WORK mode', 'Windows commit']) expect(full).toContain(want)
  expect(hide('host-title')).not.toContain('HOST · 28')
  expect(hide('sessions-title')).not.toContain('SESSIONS 10')
  expect(hide('context-key')).not.toContain('CONTEXT')
  expect(full).toContain('○ idle')
  expect(hide('state-key')).not.toContain('○ idle')
  expect(hide('state-key')).not.toContain('STATUS ▘')
  expect(hide('cpu')).not.toContain('CPU')
  expect(hide('ram,win,gpu,vram')).not.toMatch(/RAM|WIN |GPU|VRAM/)
  expect(hide('count')).not.toContain('10 sessions')
  expect(hide('work-mode')).not.toContain('WORK mode')
  expect(hide('warnings')).not.toContain('Windows commit')
  expect(full).toMatch(/[▁▂▃▄▅▆▇]/)
  expect(hide('history')).not.toMatch(/[▁▂▃▄▅▆▇]/)
  // the projects column (and the pane's PROJECTS key line)
  expect(full).toContain('PROJECTS')
  expect(hide('projects-key')).not.toContain('PROJECTS')
  // row parts
  const row = (ids: string): string => sessionRow(view({ cfg: parseConfig({ ...MINE, hideItems: ids }, '/h') }), S('Mars', 100), 70).runs(0).map(x => x.text).join('')
  expect(row('').startsWith('●     Mars')).toBe(true)
  expect(row('dot').startsWith('    Mars')).toBe(true)
  expect(row('tokens')).not.toContain('100K')
  expect(row('activity')).not.toContain('doing a long')
  expect(row('')).toContain('OPS')
  expect(row('model')).not.toContain('OPS')
  expect(row('dot,model,bar,tokens,state,activity').trim()).toBe('Mars')
})

test('alerts sit at the right of the chip line, most urgent first; information stays left', async () => {
  // snap: commit 88% (amber warning), load 28.3 of 28 threads (high), and sessions past the report mark
  const cs = chips(view())
  const alerts = cs.filter(c => c.alert !== undefined).map(c => c.label.trim().split(' ')[0])
  expect(alerts).toEqual(['⚠', '≥350K:', 'load'])
  expect(cs.find(c => c.label.includes('sessions'))?.alert).toBe(undefined)
  const line = lineText(drawBand(view(), 200, 12)[10]!)
  expect(line.indexOf('10 sessions')).toBeLessThan(line.indexOf('⚠ Windows commit'))
  expect(line.indexOf('⚠ Windows commit')).toBeLessThan(line.indexOf('≥350K'))
  expect(line.indexOf('≥350K')).toBeLessThan(line.indexOf('load 28.3 high'))
  expect(line.trimEnd().endsWith('high │')).toBe(true)
  expect(Array.from(line).length).toBe(200)
  // the pane: information on its rows, then the alerts on a row of their own
  const pane = drawPane(view(), 80).map(lineText)
  const infoRow = pane.findIndex(l => l.includes('10 sessions'))
  const alertRow = pane.findIndex(l => l.includes('Windows commit'))
  expect(alertRow).toBeGreaterThan(infoRow)
  expect(pane[alertRow]).not.toContain('sessions ')
})

test('a busy session\'s mark turns clockwise, one step per half second; shell and idle stay still', async () => {
  expect([0, 500, 1_000, 1_500, 2_000].map(spin)).toEqual(['▘', '▝', '▗', '▖', '▘'])
  const mark = (state: Heartbeat['state'], now: number): string => sessionRow(view({ now }), S('X', 100, state), 70).runs(0).map(r => r.text).join('')
  expect(mark('busy', 0)).toContain('▘')
  expect(mark('busy', 500)).toContain('▝')
  expect(mark('busy', 500)).not.toContain('▘')
  expect(mark('shell', 0)).toBe(mark('shell', 500))
  expect(mark('idle', 0)).toBe(mark('idle', 500))
})

test('the band\'s key says what the state marks mean, on its top border', async () => {
  const key = lineText(drawBand(view(), 190, 12)[0] as Line)
  expect(key).toContain('▘ busy')
  expect(key).toContain('$ shell')
  expect(key).toContain('○ idle')
  for (const cols of [120, 100]) for (const l of drawBand(view(), cols, 10)) expect(widthOf(l)).toBeLessThanOrEqual(cols)
})

test('model badge after the name: OPS yellow, SNT blue, HKU green, GEM purple, else three letters in gray', async () => {
  expect(modelBadge('claude-opus-5-5[1m]')).toEqual(['OPS', '#e8b030'])
  expect(modelBadge('claude-sonnet-5-5')).toEqual(['SNT', '#4cd0e0'])
  expect(modelBadge('claude-haiku-5-5')).toEqual(['HKU', '#4fd160'])
  expect(modelBadge('gemini-3.8-flash')).toEqual(['GEM', '#b98cf0'])
  expect(modelBadge('claude-fable-5-1')).toEqual(['FAB', '#8a9bb0'])
  expect(modelBadge('')).toEqual(['   ', '#8a9bb0'])
  const row = (model: string, w: number): string => sessionRow(view(), { ...S('Orca', 100), model }, w).runs(0).map(r => r.text).join('')
  expect(row('claude-sonnet-5-5', 70)).toMatch(/Orca +SNT/)
  expect(row('opus', 70)).toMatch(/Orca +OPS/)
  const badge = sessionRow(view(), { ...S('Orca', 100), model: 'opus' }, 70).runs(0).find(r => r.text.includes('OPS'))
  expect(badge?.fg).toBe('#e8b030')
  expect(row('opus', 28)).not.toContain('OPS')   // too narrow: the badge gives way first
  for (const cols of [180, 120, 100]) for (const l of drawBand(view(), cols, 10)) expect(widthOf(l)).toBeLessThanOrEqual(cols)
})

test('a ◔ row names the tracked programs its background work runs; other states and no programs leave the activity alone', () => {
  const bg = { ...S('Pan', 100, 'bg'), activity: 'bg: Run the checks', apps: ['godot', 'blender', 'godot'] }
  expect(activityText(bg)).toBe('bg: Run the checks · godot ×2, blender')
  expect(sessionRow(view(), bg, 120).runs(0).map(r => r.text).join('')).toContain('bg: Run the checks · godot ×2, blender')
  expect(activityText({ ...bg, apps: [] })).toBe('bg: Run the checks')
  expect(activityText({ ...bg, apps: undefined })).toBe('bg: Run the checks')
  expect(activityText({ ...bg, state: 'shell', activity: 'Bash: Run the checks' })).toBe('Bash: Run the checks')
})

test('the CPU line shows load and temperature when there is a reading, else load/threads; both fit before the graph', () => {
  const cpu = (h: Snapshot['host']): string => lineText(drawBand(view({ snap: { ...snap, host: h } }), 180, 12)[1] as Line)
  const withT = cpu({ ...snap.host!, cpuTemp: { c: 71.6, at: 0 } })
  expect(withT).toContain('28.3 72°C')
  expect(withT).not.toContain('/28t')
  expect(cpu(snap.host)).toContain('28.3/28t')
  expect(cpu({ ...snap.host!, cpuTemp: null })).toContain('28.3/28t')
})

// ---- orchestrator groups ---------------------------------------------------------------------------------

// Two teams (Hub-MA heads my-app, Hub-WS heads website, a third and fourth project with seats too) and two plain chats.
const T = (name: string, k: number, project?: string, seat?: string, state: Heartbeat['state'] = 'busy'): Heartbeat =>
  ({ ...S(name, k, state), activity: `${name} at work`, ...(project ? { project } : {}), ...(seat ? { seat } : {}) })
const team = [
  T('Hub-MA', 212, 'my-app', 'Hub-MA'), T('w1-Mars', 88, 'my-app', 'Hub-MA'), T('w2-Vega', 12, 'my-app', 'Hub-MA', 'idle'),
  T('v1-Ida', 400, 'my-app', 'Hub-MA'), T('Hub-WS', 64, 'website', 'Hub-WS', 'idle'), T('w1-Juno', 50, 'website', 'Hub-WS'),
  T('Hub-NB', 10, 'notebook', 'Hub-NB'), T('Hub-ZZ', 10, 'zoo', 'Hub-ZZ'),
  T('Pluto', 0, undefined, undefined, 'idle'), T('Lyra', 432, 'scratch'),
]
const teamSnap: Snapshot = { ...snap, selfId: 'Lyra', sessions: team, projectNames: { 'my-app': 'app', website: 'web' } }
const tv = (o: Partial<View> = {}): View => view({ snap: teamSnap, ...o })
const names = (v: View): string[] => sessionTree(v).map(r => r.h.name)

test('grouping: chats with no orchestrator on top, then each orchestrator; everything starts collapsed', () => {
  expect(names(tv())).toEqual(['Pluto', 'Lyra', 'Hub-MA', 'Hub-WS', 'Hub-NB', 'Hub-ZZ'])
  expect(sessionTree(tv()).map(r => r.kind)).toEqual(['top', 'top', 'seat', 'seat', 'seat', 'seat'])
  // a project whose seat is not running: its sessions sit at the top level, with no toggle
  const noSeat = { ...teamSnap, sessions: team.filter(h => h.name !== 'Hub-WS') }
  expect(sessionTree(view({ snap: noSeat })).find(r => r.h.name === 'w1-Juno')?.kind).toBe('top')
  const text = drawPane(tv(), 60).map(lineText).join('\n')
  expect(text).toContain('[+] Hub-MA')
  expect(text).not.toContain('w1-Mars')
  expect(text).not.toMatch(/\[[+-]\] +(Pluto|Lyra)/)
})

test('collapse: [+] opens a group beneath its orchestrator as [-], builders before verifiers; more than one can be open', () => {
  expect(names(tv({ open: ['my-app'] }))).toEqual(['Pluto', 'Lyra', 'Hub-MA', 'w1-Mars', 'w2-Vega', 'v1-Ida', 'Hub-WS', 'Hub-NB', 'Hub-ZZ'])
  expect(names(tv({ open: ['my-app', 'website'] }))).toContain('w1-Juno')
  const pane = drawPane(tv({ open: ['my-app'] }), 60)
  const text = pane.map(lineText).join('\n')
  expect(text).toContain('[-] Hub-MA')
  expect(text).toContain('[+] Hub-WS')
  // the toggle is the row's Button: pressing it names the project; workers and plain chats have none
  const presses = pane.flatMap(l => l.map(s => s.press)).filter((p): p is string => !!p && p.startsWith('grp:'))
  expect(presses).toEqual(['grp:my-app', 'grp:website', 'grp:notebook', 'grp:zoo'])
  const btn = pane.flatMap(l => l).find(s => s.press === 'grp:my-app')!
  expect(btn.runs.map(r => r.text).join('')).toBe('[-]')
})

test('column alignment: only a worker\'s name is indented; the model column and everything after line up on every row', () => {
  const rows = drawPane(tv({ open: ['my-app'] }), 70).map(lineText).filter(t => /OPS/.test(t))
  expect(rows.length).toBe(9)
  const at = new Set(rows.map(t => t.indexOf('OPS')))
  expect(at.size).toBe(1)
  expect([...at][0]).toBe(1 + DOT_W + NAME_W)
  const tok = new Set(rows.map(t => t.search(/\d+K/) + (t.match(/\d+K/)![0].length)))
  expect(tok.size).toBe(1)
  const row = (n: string): string => rows.find(t => t.includes(n))!
  expect(row('Hub-MA').indexOf('Hub-MA')).toBe(5 + DOT_W)
  expect(row('Pluto').indexOf('Pluto')).toBe(5 + DOT_W)
  expect(row('w1-Mars').indexOf('w1-Mars')).toBe(7 + DOT_W)
  // the band's rows too
  const band = drawBand(tv({ open: ['my-app'] }), 190, 12).map(lineText).filter(t => /OPS/.test(t))
  expect(new Set(band.map(t => t.indexOf('OPS'))).size).toBe(1)
  // the gold column is the model only, never a project code
  expect(rows.every(t => !/ (MA|WS) +OPS/.test(t))).toBe(true)
})

test('the session you are in has its name in blue; no other name is', () => {
  const runs = drawPane(tv(), 60).flatMap(l => l.flatMap(s => s.runs))
  const fgOf = (n: string): string | undefined => runs.find(r => r.text.includes(n))?.fg
  expect(fgOf('Lyra')).toBe('#58a6ff')
  expect(fgOf('Pluto')).not.toBe('#58a6ff')
  expect(fgOf('Hub-MA')).not.toBe('#58a6ff')
  const band = drawBand(tv(), 190, 12).flatMap(l => l.flatMap(s => s.runs))
  expect(band.find(r => r.text.includes('Lyra'))?.fg).toBe('#58a6ff')
  // no highlight behind any row
  expect(runs.some(r => r.bg === '#262c33' && r.text.includes('Lyra'))).toBe(false)
})

test('the band shows 7 session rows; [▼ N more] below, [▲ N above] once scrolled, each a Button', () => {
  const open = ['my-app', 'website']   // 10 rows
  const rowsOf = (v: View): string[] => drawBand(v, 190, 12).slice(1, 8).map(lineText)
  const first = rowsOf(tv({ open }))
  expect(first.filter(t => t.includes('OPS')).length).toBe(7)
  const scrollLine = (v: View): Line => drawBand(v, 190, 12)[8]!
  expect(lineText(scrollLine(tv({ open })))).toContain('[▼ 3 more]')
  expect(lineText(scrollLine(tv({ open })))).not.toContain('above')
  expect(scrollLine(tv({ open })).find(s => s.press === 'down')?.runs.map(r => r.text).join('')).toBe('[▼ 3 more]')
  // part way down: both buttons, each its own Button
  const midL = scrollLine(tv({ open, scroll: 2 }))
  expect(lineText(midL)).toContain('[▲ 2 above]  [▼ 1 more]')
  expect(midL.filter(s => s.press).map(s => s.press)).toEqual(['up', 'down'])
  expect(rowsOf(tv({ open, scroll: 2 }))[0]).toContain('Hub-MA')
  // the end: no "more"; a scroll past the end is clamped
  expect(bandScrollMax(tv({ open }), 12)).toBe(3)
  const end = lineText(scrollLine(tv({ open, scroll: 99 })))
  expect(end).toContain('[▲ 3 above]')
  expect(end).not.toContain('more')
  expect(rowsOf(tv({ open, scroll: 99 }))[6]).toContain('Hub-ZZ')
  // everything fits: no buttons
  expect(lineText(scrollLine(view({ snap: { ...teamSnap, sessions: team.slice(0, 3) } }))).trim()).not.toContain('[')
  // a short console shows fewer rows, the buttons still say what is hidden
  expect(lineText(drawBand(tv({ open }), 190, 10)[6]!)).toContain('[▼ 5 more]')
})

test('a worker under a closed orchestrator that passes 350K still raises the red ≥350K chip', () => {
  const labels = chips(tv()).map(c => c.label)
  expect(labels.some(l => l.includes('≥350K') && l.includes('v1-Ida'))).toBe(true)
  expect(names(tv())).not.toContain('v1-Ida')
  expect(lineText(drawBand(tv(), 190, 12)[10]!)).toContain('v1-Ida')
})

test('band top line (points 1-3): CONTEXT without "of 1M", STATUS before busy, PROJECTS on the border above its column, no STATUS HUD', () => {
  const lines = drawBand(tv(), 190, 12)
  const t = lineText(lines[0]!)
  expect(t).toMatch(/SESSIONS 10 · acct 1 ×10 · acct 2 ×0 ─ CONTEXT ■ <300K ■ 300K-350K ■ ≥350K ─ STATUS ▘ busy \$ shell ◔ bg ○ idle ─+┬─ PROJECTS ─+┐$/)
  expect(t).not.toContain('of 1M')
  expect(t).not.toContain('STATUS HUD')
  // the title starts where the column's text does, one past the ┬, as HOST does on the left
  const col = Array.from(t).lastIndexOf('┬')
  expect(Array.from(t).indexOf('P', col)).toBe(col + 3)
  expect(Array.from(lineText(lines[1]!)).slice(col + 2).join('')).toMatch(/^MA app/)
  expect(lines.slice(1, 9).map(lineText).join('\n')).not.toContain('CONTEXT')
  // projects-key off: no column and no title, the keys run to the corner
  const off = lineText(drawBand(tv({ cfg: parseConfig({ ...MINE, hideItems: 'projects-key' }, '/h') }), 190, 12)[0]!)
  expect(off).not.toContain('PROJECTS')
  expect(off).toMatch(/○ idle ─+┐$/)
})

test('band (points 4-5): no PROJECTS line inside the panel; the border draws no [-] and no hide button', () => {
  const lines = drawBand(tv(), 190, 12)
  expect(lines.slice(1).map(lineText).join('\n')).not.toContain('PROJECTS')
  expect(lineText(lines[0]!)).not.toContain('[-]')
  for (const w of [200, 150, 100]) expect(drawBand(tv(), w, 12).flat().some(s => s.press === 'hide')).toBe(false)
})

test('a narrow band drops in order: the account counts, the STATUS key, the CONTEXT key; the keys never cross the PROJECTS title', () => {
  const top = (w: number): string => lineText(drawBand(tv(), w, 12)[0]!)
  const widths = Array.from({ length: 111 }, (_, i) => 200 - i)
  const seen = widths.map(top)
  for (const [i, w] of widths.entries()) expect(Array.from(seen[i]!).length).toBe(w)
  const firstWithout = (pred: (t: string) => boolean): number => widths.find((_, i) => pred(seen[i]!)) ?? 0
  const noAcct = firstWithout(t => !t.includes('acct'))
  const noState = firstWithout(t => !t.includes('busy'))
  const noCtx = firstWithout(t => !t.includes('<300K'))
  expect(noAcct).toBeGreaterThan(noState)
  expect(noState).toBeGreaterThan(noCtx)
  for (const t of seen) {
    expect(t).toMatch(/─┬─ PROJECTS ─+┐$/)
    expect(t).not.toContain('STATUS HUD')
  }
})

test('PROJECTS: abbreviation from the orchestrator\'s name and a short name, three at most, only projects with one running', () => {
  expect(projectKeys(tv())).toEqual([{ abbr: 'MA', name: 'app' }, { abbr: 'WS', name: 'web' }, { abbr: 'NB', name: 'notebook' }])
  const band = drawBand(tv(), 190, 12).map(lineText)
  expect(band[1]).toMatch(/│ MA app +│$/)
  expect(band[3]).toMatch(/│ NB notebook +│$/)
  expect(band.join('\n')).not.toContain('ZZ zoo')
  expect(band.join('\n')).not.toContain('scratch')
  const pane = drawPane(tv(), 60).map(lineText)
  const key = pane.findIndex(t => t.includes(' KEY '))
  expect(pane[key + 1]).toMatch(/^ CONTEXT   ■ <300K  ■ 300K-350K  ■ ≥350K/)
  expect(pane[key + 2]).toMatch(/^ STATUS    ▘ busy  \$ shell  ◔ bg  ○ idle/)
  expect(pane[key + 3]!.trimEnd()).toBe(' PROJECTS  MA app  WS web  NB notebook')
  // point 6: SESSIONS keeps its own full-width divider right under the KEY, drawn like HOST, KEY and MODE
  const div = (name: string): string => pane.find(t => t.startsWith(`─ ${name}`))!
  expect(pane[key + 4]).toBe(div('SESSIONS'))
  for (const name of ['HOST', 'KEY', 'SESSIONS 10 · acct 1 ×10 · acct 2 ×0', 'MODE']) expect(div(name)).toMatch(new RegExp(`^─ ${name}.* ─+$`))
  for (const name of ['HOST', 'KEY', 'SESSIONS', 'MODE']) expect(Array.from(div(name)).length).toBe(60)
  // KEY sits between HOST and SESSIONS; the context line under the rows is the session you are in
  expect(key).toBeGreaterThan(pane.findIndex(t => t.includes('HOST')))
  expect(pane.join('\n')).toContain('context 43% (report now)')
  // a narrow pane leaves a project out rather than wrapping onto a second line
  const narrow = drawPane(tv(), 34).map(lineText)
  expect(narrow.filter(t => t.startsWith(' PROJECTS')).length).toBe(1)
  for (const l of drawPane(tv(), 34)) expect(widthOf(l)).toBeLessThanOrEqual(34)
})

test('the short-names file: two words a line; a project listed twice or a bad line refuses the file; seat from the team block', () => {
  expect(parseProjectNames('# names\nmy-app app\n\nwebsite   web\n')).toEqual({ names: { 'my-app': 'app', website: 'web' }, error: '' })
  const dup = parseProjectNames('my-app app\nwebsite web\nmy-app other\n')
  expect(dup.names).toEqual({})
  expect(dup.error).toContain('"my-app" is listed twice (lines 1 and 3)')
  expect(parseProjectNames('my-app\n').error).toContain('line 1 needs two words')
  expect(parseProjectNames('')).toEqual({ names: {}, error: '' })
  expect(seatFromOverlay('team:\n  seat:   Hub-MA\n  numbered: w\n')).toBe('Hub-MA')
  expect(seatFromOverlay('no team block')).toBe('')
  // no short name: the full project name
  expect(projectKeys(view({ snap: { ...teamSnap, projectNames: {} } }))[0]).toEqual({ abbr: 'MA', name: 'my-app' })
})

// ---- classic layout: the defaults draw the upstream HUD's band and pane ------------------------------------

const classic = parseConfig({ quietModeOnCmd: 'a', quietModeOffCmd: 'b' }, '/h')
const cv = (o: Partial<View> = {}): View => view({ cfg: classic, ...o })
const eleven = { ...snap, sessions: [...sessions, S('Pluto', 50)] }

test('settings default to the classic HUD: layout classic, helmet, no background state', () => {
  expect(classic.layout).toBe('classic')
  expect(classic.paneIcon).toBe('helmet')
  expect(classic.backgroundState).toBe(false)
  expect(parseConfig({ layout: 'groups' }, '/h').layout).toBe('groups')
  expect(parseConfig({ layout: 'nonsense' }, '/h').layout).toBe('classic')
  expect(parseConfig({ backgroundState: true }, '/h').backgroundState).toBe(true)
  expect(parseConfig({ backgroundState: 'yes' as never }, '/h').backgroundState).toBe(false)
})

test('classic band: 10 rows, two columns of five, keys on the first row, STATUS HUD on the border, "+N more (/hud pane)"', () => {
  const lines = drawBand(cv({ snap: eleven }), 180, 12)
  expect(lines.length).toBe(10)
  for (const l of lines) expect(widthOf(l)).toBe(180)
  const text = lines.map(lineText)
  expect(text[0]).toContain('STATUS HUD')
  expect(text[0]).toContain('SESSIONS 11 · acct 1 ×')
  expect(text[1]).toContain('CONTEXT of 1M')
  expect(text[1]).toContain('○ idle')
  expect(text[1]).not.toContain('◔')
  // Orca and Sib5 head the two columns on the second row
  expect(text[2]).toContain('Orca')
  expect(text[2]).toContain('Sib5')
  expect(text.join('\n')).toContain('+2 more (/hud pane)')
  for (const gone of ['PROJECTS', '[+]', '[-]', '[▼', 'STATUS ▘']) expect(text.join('\n')).not.toContain(gone)
  expect(lines.flatMap(l => l.map(s => s.press)).filter(Boolean)).toEqual(['quiet'])
  expect(bandScrollMax(cv({ snap: eleven }), 12)).toBe(0)
})

test('groups band: 12 rows, the keys on the border, PROJECTS, scroll buttons (the same data)', () => {
  const text = drawBand(view({ snap: eleven }), 180, 12).map(lineText).join('\n')
  expect(text).not.toContain('STATUS HUD')
  expect(text).toContain('STATUS ▘')
  expect(text).toContain('PROJECTS')
  expect(text).toContain('[▼')
})

test('classic chips: everything from the left in order, the count last; groups puts the alerts at the right', () => {
  const line = (v: View): string => lineText(drawBand(v, 180, 12).at(-2)!)
  const c = line(cv())
  expect(c.indexOf('Windows commit')).toBeLessThan(c.indexOf('10 sessions'))
  expect(c.trimEnd().endsWith('10 sessions │') || /10 sessions\s+│$/.test(c)).toBe(true)
  const g = line(view())
  expect(g.indexOf('10 sessions')).toBeLessThan(g.indexOf('Windows commit'))
  expect(/high │$/.test(g)).toBe(true)
})

test('classic pane: helmet on top, no KEY section, every session a flat row that selects, no own-context line', () => {
  const lines = drawPane(cv(), 60)
  const text = lines.map(lineText).join('\n')
  expect(text).not.toContain('─ KEY ')
  expect(text).not.toContain('[+]')
  const sel = lines.flatMap(l => l.map(s => s.press)).filter((p): p is string => !!p && p.startsWith('sel:'))
  expect(sel).toEqual(sessions.map((_, i) => `sel:${i}`))
  expect(text).toContain('▸ Orca')
  expect(text.split('context ').length - 1).toBe(1)
  const head = (o: Record<string, string>): string => drawPane(view({ cfg: parseConfig(o, '/h') }), 60).slice(0, 6).map(lineText).join('\n')
  expect(head({})).toBe(head({ paneIcon: 'helmet' }))
  expect(head({})).not.toBe(head({ paneIcon: 'koi' }))
})

test('classic row: dot, name in seven columns, then model; your own name is not blue', () => {
  const runs = sessionRow(cv(), S('Orca', 100), 70).runs(0)
  const text = runs.map(r => r.text).join('')
  expect(text.startsWith('● Orca    OPS')).toBe(true)
  expect(runs.find(r => r.text.includes('Orca'))!.fg).not.toBe(sessionRow(view(), S('Orca', 100), 70).runs(0).find(r => r.text.includes('Orca'))!.fg)
  expect(sessionRow(cv({ cfg: parseConfig({ hideItems: 'dot' }, '/h') }), S('Orca', 100), 70).runs(0).map(r => r.text).join('').startsWith('Orca    OPS')).toBe(true)
})

test('the ◔ bg key shows only with backgroundState, in both layouts; a bg row draws ◔ either way', () => {
  const key = (o: Record<string, unknown>): string => lineText(drawBand(view({ cfg: parseConfig(o as never, '/h') }), 190, 12)[o.layout === 'groups' ? 0 : 1]!)
  expect(key({})).not.toContain('◔')
  expect(key({ backgroundState: true })).toContain('◔ bg')
  expect(key({ layout: 'groups' })).not.toContain('◔')
  expect(key({ layout: 'groups', backgroundState: true })).toContain('◔ bg')
  expect(sessionRow(cv(), S('Mars', 100, 'bg'), 70).runs(0).map(r => r.text).join('')).toContain('◔')
})

test('classic: hideItems still switches items off', () => {
  const hide = (ids: string): string => drawBand(cv({ cfg: parseConfig({ quietModeOnCmd: 'a', quietModeOffCmd: 'b', hideItems: ids }, '/h') }), 180, 12).map(lineText).join('\n')
  expect(hide('context-key')).not.toContain('CONTEXT of')
  expect(hide('state-key')).not.toContain('○ idle')
  expect(hide('host-title')).not.toContain('HOST ·')
  expect(hide('sessions-title')).not.toContain('SESSIONS 10')
  expect(hide('dot')).not.toContain('●')
  expect(hide('count')).not.toContain('10 sessions')
  expect(hide('history')).not.toMatch(/[▁▂▃▄▅▆▇]/)
})
