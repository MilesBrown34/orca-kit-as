import { expect, test } from 'claude-code/testing'

import { parseConfig } from '../lib/config'
import { chips, drawBand, drawPane, lineText, modelBadge, sessionRow, spin, splitPaneHelp, helpGroups, ownHelp, HELP_ALL, HELP_OWN, HELP_REST, type Line, type View } from '../lib/layout'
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
const cfg = parseConfig({ quietModeOnCmd: 'a', quietModeOffCmd: 'b' }, '/h')
const view = (o: Partial<View> = {}): View => ({ snap, cfg, flash: {}, sel: 0, now: 1_000, ...o })
const widthOf = (l: Line): number => Array.from(lineText(l)).length

test('variant A: 10 rows at 180 columns, every line exactly the width, never wider', async () => {
  const lines = drawBand(view(), 180, 10)
  expect(lines.length).toBe(10)
  for (const l of lines) expect(widthOf(l)).toBe(180)
})

test('variant A degrades: narrower terminals truncate, short ones fall back to 3 rows, nothing exceeds the width', async () => {
  for (const cols of [150, 120, 100, 89, 60, 30]) {
    const lines = drawBand(view(), cols, 10)
    for (const l of lines) expect(widthOf(l)).toBeLessThanOrEqual(cols)
  }
  expect(drawBand(view(), 100, 10).length).toBe(10)
  expect(drawBand(view(), 80, 10).length).toBe(3)
  expect(drawBand(view(), 180, 6).length).toBe(3)
  expect(lineText(drawBand(view(), 100, 10)[6] as Line)).toContain('more')
})

test('variant C: about 60 columns, lines fit, every session row is a press target', async () => {
  const lines = drawPane(view(), 60)
  for (const l of lines) expect(widthOf(l)).toBeLessThanOrEqual(60)
  const targets = lines.flatMap(l => l.map(s => s.press)).filter((p): p is string => p !== undefined && p.startsWith('sel:'))
  expect(targets.length).toBe(10)
  for (const w of [30, 44, 80]) for (const l of drawPane(view(), w)) expect(widthOf(l)).toBeLessThanOrEqual(w)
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
  expect(chips(view({ cfg: parseConfig({}, '/h') }))[0]?.press).toBe(undefined)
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

test('a busy session\'s mark turns clockwise, one step per half second; shell and idle stay still', async () => {
  expect([0, 500, 1_000, 1_500, 2_000].map(spin)).toEqual(['▘', '▝', '▗', '▖', '▘'])
  const mark = (state: Heartbeat['state'], now: number): string => sessionRow(view({ now }), S('X', 100, state), 70).runs(0).map(r => r.text).join('')
  expect(mark('busy', 0)).toContain('▘')
  expect(mark('busy', 500)).toContain('▝')
  expect(mark('busy', 500)).not.toContain('▘')
  expect(mark('shell', 0)).toBe(mark('shell', 500))
  expect(mark('idle', 0)).toBe(mark('idle', 500))
})

test('the band\'s key says what the state marks mean', async () => {
  const key = lineText(drawBand(view(), 180, 10)[1] as Line)
  expect(key).toContain('▘ busy')
  expect(key).toContain('$ shell')
  expect(key).toContain('○ idle')
  for (const cols of [120, 100]) for (const l of drawBand(view(), cols, 10)) expect(widthOf(l)).toBeLessThanOrEqual(cols)
})

test('the CPU line shows load and temperature when there is a reading, else load/threads; both fit before the graph', () => {
  const cpu = (h: Snapshot['host']): string => lineText(drawBand(view({ snap: { ...snap, host: h } }), 180, 10)[1] as Line)
  const withT = cpu({ ...snap.host!, cpuTemp: { c: 71.6, at: 0 } })
  expect(withT).toContain('28.3 72°C')
  expect(withT).not.toContain('/28t')
  expect(cpu(snap.host)).toContain('28.3/28t')
  expect(cpu({ ...snap.host!, cpuTemp: null })).toContain('28.3/28t')
})

test('the Windows commit warning line sits at the warn level on every bar width (band, pane, compact)', async () => {
  const calm = { ...snap, host: { ...snap.host!, commit: { ...snap.host!.commit!, usedPct: 40 } } }
  const winBar = (text: string, w: number): string => {
    const at = text.indexOf('WIN')
    return Array.from(text).slice(at + 5, at + 5 + w).join('')
  }
  for (const cols of [44, 60, 80]) {
    const barW = Math.min(26, Math.max(8, Math.min(cols, 80) - 30))
    const row = drawPane(view({ snap: calm }), cols).map(lineText).find(t => t.includes('% commit')) ?? ''
    expect(winBar(row, barW).indexOf('┊')).toBe(Math.round(0.85 * barW))
  }
  const compact = drawBand(view({ snap: calm }), 80, 10).map(lineText).find(t => t.includes('% commit')) ?? ''
  const at = compact.indexOf('WIN')
  expect(Array.from(compact).slice(at + 4, at + 12).join('').indexOf('┊')).toBe(7)
  const band = drawBand(view({ snap: calm }), 180, 10).map(lineText).find(t => t.includes('% commit')) ?? ''
  expect(winBar(band, 14).indexOf('┊')).toBe(12)
})

test('the pane\'s sections do not touch: an empty line above every divider and above the selected session\'s lines', async () => {
  for (const w of [30, 60, 80]) {
    const text = drawPane(view(), w).map(lineText)
    const dividers = text.map((t, i) => (t.startsWith('─') ? i : -1)).filter(i => i > 0)
    expect(dividers.length).toBeGreaterThanOrEqual(3)
    for (const i of dividers) expect((text[i - 1] as string).trim()).toBe('')
    const detail = text.findIndex(t => t.includes('▸ '))
    expect(detail).toBeGreaterThan(0)
    expect((text[detail - 1] as string).trim()).toBe('')
  }
})

// ---- the ENLIST/HOME chip (the second machine's switch, scripts/enlist.sh) -----------------------------------

const ecfg = parseConfig({ quietModeOnCmd: 'a', quietModeOffCmd: 'b', enlistOnCmd: 'c', enlistOffCmd: 'd' }, '/h')
const enlistChip = (v: View) => chips(v).find(c => /^ (ENLIST|HOME)\b/.test(c.label))

test('enlist chip: HOME while off, ENLIST while on, the time left on a limited enlistment, pressable with both commands', () => {
  expect(enlistChip(view({ cfg: ecfg }))).toBe(undefined)
  const home = enlistChip(view({ cfg: ecfg, snap: { ...snap, enlist: { on: false, untilMs: null } } }))!
  expect(home.label).toBe(' HOME ⏻ ')
  expect(home.press).toBe('enlist')
  const on = enlistChip(view({ cfg: ecfg, snap: { ...snap, enlist: { on: true, untilMs: null } } }))!
  expect(on.label).toBe(' ENLIST ⏻ ')
  expect(on.bg).not.toBe(home.bg)
  const limited = enlistChip(view({ cfg: ecfg, now: 1_000, snap: { ...snap, enlist: { on: true, untilMs: 1_000 + 130 * 60_000 } } }))!
  expect(limited.label).toBe(' ENLIST 2h10 ⏻ ')
  const ranOut = enlistChip(view({ cfg: ecfg, now: 9_000_000, snap: { ...snap, enlist: { on: true, untilMs: 5_000 } } }))!
  expect(ranOut.label).toBe(' HOME ⏻ ')
  expect(enlistChip(view({ cfg, snap: { ...snap, enlist: { on: false, untilMs: null } } }))?.press).toBe(undefined)
})

test('enlist chip: hidden where it cannot work (no script, no second machine) unless already ON; a failed press is red', () => {
  expect(enlistChip(view({ cfg: ecfg, snap: { ...snap, enlist: { on: false, untilMs: null }, enlistAvail: false } }))).toBe(undefined)
  expect(enlistChip(view({ cfg: ecfg, snap: { ...snap, enlist: { on: true, untilMs: null }, enlistAvail: false } }))?.label).toContain('ENLIST')
  const err = { wanted: true, msg: 'exit 70', until: 61_000 }
  const c = enlistChip(view({ cfg: ecfg, now: 2_000, snap: { ...snap, enlist: { on: false, untilMs: null }, enlistErr: err } }))!
  expect(c.label).toContain('ENLIST ✖ failed')
  expect(c.bg).toBe('#6a1c22')
  expect(c.press).toBe('enlist')
  const gone = enlistChip(view({ cfg: ecfg, now: 61_000, snap: { ...snap, enlist: { on: false, untilMs: null }, enlistErr: err } }))!
  expect(gone.label).toBe(' HOME ⏻ ')
  expect(enlistChip(view({ cfg: ecfg, snap: { ...snap, enlist: { on: false, untilMs: null }, enlistAvail: false, enlistErr: err } }))).toBe(undefined)
})

test('enlist chip on a second machine (KIT_ENLIST_VIA): pressable with no commands set, a ? while the main machine did not answer, its own explanation', () => {
  const vcfg = { ...parseConfig({}, '/h'), enlistViaEnv: 'reach-main' }
  const home = enlistChip(view({ cfg: vcfg, snap: { ...snap, enlist: { on: false, untilMs: null } } }))!
  expect(home.label).toBe(' HOME ⏻ ')
  expect(home.press).toBe('enlist')
  expect(enlistChip(view({ cfg: vcfg, snap: { ...snap, enlist: { on: false, untilMs: null, unsure: true } } }))!.label).toBe(' HOME ? ⏻ ')
  expect(enlistChip(view({ cfg: vcfg, now: 1_000, snap: { ...snap, enlist: { on: true, untilMs: 1_000 + 130 * 60_000, unsure: true } } }))!.label).toBe(' ENLIST 2h10 ? ⏻ ')
  const text = drawPane(view({ cfg: vcfg, snap: { ...snap, enlist: { on: false, untilMs: null } } }), 60).map(l => lineText(l).trim()).join(' ')
  expect(text).toContain("ENLIST lets the main machine's team start new sessions and jobs on this machine")
  expect(text).not.toContain('ENLIST lets the team')
})

test('the pane explains the enlist chip only while it shows; the quiet chip stays first', () => {
  const v = view({ cfg: ecfg, snap: { ...snap, enlist: { on: false, untilMs: null } } })
  expect(chips(v)[0]?.press).toBe('quiet')
  expect(drawPane(v, 60).map(l => lineText(l).trim()).join(' ')).toContain('ENLIST lets the team start new sessions and jobs on the second machine')
  expect(drawPane(view({ cfg: ecfg }), 60).map(lineText).join('\n')).not.toContain('ENLIST lets')
})

test('help on hover: the pane splits into its sections, the explanation text that ended it, and the chip rows above that text', () => {
  const lines = drawPane(view(), 60)
  const sp = splitPaneHelp(lines)
  expect(sp.help.map(l => lineText(l).trim()).join(' ')).toContain('QUIET holds NEW test/gate runs while you use the machine; running ones finish')
  expect(sp.body.map(lineText).join('\n')).not.toContain('QUIET holds')
  expect(sp.body.length + sp.help.length).toBe(lines.length)
  // the chip rows are the last lines left, and the pressable mode chip is on one of them
  expect(sp.chipRows[sp.chipRows.length - 1]).toBe(sp.body.length - 1)
  expect(sp.chipRows.some(i => sp.body[i]!.some(sg => sg.press === 'quiet'))).toBe(true)
  for (const i of sp.chipRows) expect(lineText(sp.body[i]!)).not.toContain('MODE')
})

test('help on hover: buttons set apart from the chips below them (an empty line, a divider, or both) are still the chip rows of the text', () => {
  const sp = splitPaneHelp(drawPane(view(), 60))
  const buttons = sp.body[sp.chipRows[0]!]!
  const run = buttons.find(sg => sg.press === 'quiet')!.runs[0]!
  const blank: Line = [{ runs: [{ ...run, text: ' ', bg: null }] }]
  const rule: Line = [{ runs: [{ ...run, text: '─ ACTIVITY ─────', bg: null }] }]
  const info: Line = [{ runs: [{ ...run, text: ' 3 sessions ' }] }] // a chip nobody can press
  for (const gap of [[blank], [rule], [blank, rule]]) {
    const apart = splitPaneHelp([...sp.body, ...gap, info, info, ...sp.help])
    expect(apart.help.length).toBe(sp.help.length)
    expect(apart.body.length).toBe(sp.body.length + gap.length + 2)
    expect(apart.chipRows[apart.chipRows.length - 1]).toBe(apart.body.length - 1)
    expect(apart.chipRows.some(i => apart.body[i]!.some(sg => sg.press === 'quiet'))).toBe(true)
    // the block starts at the buttons' row: the MODE divider above it and the rows over that are not chip rows
    expect(apart.chipRows[0]).toBe(sp.chipRows[0]!)
  }
  // a wider gap, or a second one, ends the block: the text then belongs to chips nobody can press, and nothing is split
  expect(splitPaneHelp([...sp.body, blank, rule, blank, info, ...sp.help]).help.length).toBe(0)
  expect(splitPaneHelp([...sp.body, rule, info, rule, info, ...sp.help]).help.length).toBe(0)
})

test('help on hover splits nothing when no chip can be pressed, or when the pane ends on no text', () => {
  const readOnly = view({ cfg: parseConfig({ quietModeStatusCmd: 'true' }, '/h') })
  const ro = drawPane(readOnly, 60)
  expect(ro.map(lineText).join('\n')).toContain('QUIET holds')
  expect(splitPaneHelp(ro)).toEqual({ body: ro, help: [], chipRows: [] })
  const none = drawPane(view({ snap: { ...snap, quietMode: null } }), 60)
  expect(splitPaneHelp(none)).toEqual({ body: none, help: [], chipRows: [] })
  expect(splitPaneHelp([])).toEqual({ body: [], help: [], chipRows: [] })
})

test('help on hover, a text for each button: the mode chip shows its own explanation, every other button the rest', () => {
  const text = (t: string): Line => [{ runs: [{ text: ` ${t}`, fg: '#666', bg: null, bold: false }] }]
  const chipRow = (...press: (string | undefined)[]): Line => press.map(p => ({ runs: [{ text: ' chip ', fg: '#000', bg: '#0f0', bold: true }], ...(p ? { press: p } : {}) }))
  const own = 'ALPHA holds new runs. BETA lets them start. Click the chip to switch.'
  const help = [text('ALPHA holds new runs. BETA'), text('lets them start. Click the chip'), text('to switch.'), text('GAMMA does another thing, in'), text('two lines.')]
  expect(ownHelp(help, own)).toEqual({ own: help.slice(0, 3), rest: help.slice(3) })
  expect(ownHelp(help.slice(3), own)).toEqual({ own: [], rest: help.slice(3) })
  // two buttons: each has its group
  const two = helpGroups({ body: [chipRow('mode', 'other', undefined)], help, chipRows: [0] }, own, 'mode')
  expect(two.groups).toEqual([{ scope: HELP_OWN, rows: help.slice(0, 3) }, { scope: HELP_REST, rows: help.slice(3) }])
  expect([two.scopeOf('mode'), two.scopeOf('other')]).toEqual([HELP_OWN, HELP_REST])
  // one side without a button, or nothing to tell apart: one group, so no text is left unreadable
  for (const sp of [
    { body: [chipRow('mode')], help, chipRows: [0] },
    { body: [chipRow('other')], help, chipRows: [0] },
    { body: [chipRow('mode', 'other')], help: help.slice(0, 3), chipRows: [0] },
    { body: [chipRow('mode', 'other')], help: help.slice(3), chipRows: [0] },
  ]) {
    const one = helpGroups(sp, own, 'mode')
    expect(one.groups).toEqual([{ scope: HELP_ALL, rows: sp.help }])
    expect(one.scopeOf('mode')).toBe(HELP_ALL)
  }
  // the real pane: the quiet text is found whole in what the pane wrapped
  const sp = splitPaneHelp(drawPane(view(), 44))
  expect(ownHelp(sp.help, 'QUIET holds NEW test/gate runs while you use the machine; running ones finish. WORK lets them start normally. Click the chip to switch.').rest).toEqual([])
})
