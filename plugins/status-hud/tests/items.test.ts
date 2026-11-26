import { expect, test } from 'claude-code/testing'

import { C } from '../lib/cells'
import { parseConfig } from '../lib/config'
import { chipItem } from '../lib/items'
import { drawBand, drawPane, lineText, sessionRow, type Line, type View } from '../lib/layout'
import type { Heartbeat, Snapshot } from '../types'
import { world } from './world'

const S = (name: string, k: number, account = 1): Heartbeat => ({ id: name, name, model: 'opus', account, tokens: k * 1000, window: 1_000_000, state: 'busy', activity: 'doing a long thing that should truncate rather than wrap', at: 0 })
const sessions = ['Orca', 'Vali', 'Vali2', 'Vali4', 'Sib3', 'Sib5'].map((n, i) => S(n, 90 + i * 60, i % 3 === 0 ? 2 : 1))
const snap: Snapshot = {
  now: 1_000, selfId: 'Orca', sessions, quietMode: false,
  host: {
    at: 0, threads: 28, load: [28.3, 28, 27], ramUsedGb: 15.6, ramTotalGb: 62, gpu: { util: 9, vramUsedGb: 11.8, vramTotalGb: 32.6, tempC: 44 },
    disks: [{ mount: '/', usedGb: 818, totalGb: 1007 }, { mount: '/data', usedGb: 900, totalGb: 2000 }],
    commit: { usedPct: 88, limitGb: 127, usedGb: 112, at: 0 },
    hist: { load: [20, 25, 30], ram: [10, 12], gpu: [1, 5] },
  },
}
const cfgOf = (hideItems = '', o: Record<string, string> = {}) => parseConfig({ quietModeOnCmd: 'a', quietModeOffCmd: 'b', hideItems, ...o }, '/h')
const view = (hideItems = '', o: Record<string, string> = {}): View => ({ snap, cfg: cfgOf(hideItems, o), flash: {}, sel: 0, now: 1_000 })
const text = (ls: Line[]): string => ls.map(lineText).join('\n')
const band = (hide = ''): string => text(drawBand(view(hide), 180, 10))

test('config: nothing hidden and the helmet by default; ids are case-insensitive', () => {
  const d = parseConfig({}, '/h')
  expect(d.hide.size).toBe(0)
  expect(d.paneIcon).toBe('helmet')
  expect([...parseConfig({ hideItems: ' Dot, history ,' }, '/h').hide]).toEqual(['dot', 'history'])
  expect(parseConfig({ paneIcon: 'koi' }, '/h').paneIcon).toBe('koi')
  expect(parseConfig({ paneIcon: 'nonsense' }, '/h').paneIcon).toBe('helmet')
})

test('nothing hidden draws exactly the band an empty hideItems draws; unknown ids change nothing', () => {
  expect(band('nonsense,other')).toBe(band(''))
})

test('band items switch off by id', () => {
  const full = band()
  for (const want of ['HOST · 28 threads', 'SESSIONS 6', 'CONTEXT of 1M', '○ idle', 'CPU', 'RAM', 'WIN', 'GPU', 'VRAM', 'DISK', '6 sessions', 'WORK mode', 'Windows commit', '●']) expect(full).toContain(want)
  expect(band('host-title')).not.toContain('HOST · 28')
  expect(band('sessions-title')).not.toContain('SESSIONS 6')
  expect(band('context-key')).not.toContain('CONTEXT of')
  expect(band('context-key')).toContain('○ idle')
  expect(band('state-key')).not.toContain('○ idle')
  expect(band('state-key')).toContain('CONTEXT of')
  expect(band('cpu')).not.toContain('CPU ')
  expect(band('ram,win,gpu,vram')).not.toMatch(/RAM|WIN |GPU|VRAM/)
  expect(band('count')).not.toContain('6 sessions')
  expect(band('work-mode')).not.toContain('WORK mode')
  expect(band('warnings')).not.toContain('Windows commit')
  expect(full).toMatch(/[▁▂▃▄▅▆▇]/)
  expect(band('history')).not.toMatch(/[▁▂▃▄▅▆▇]/)
  expect(band('dot')).not.toContain('●')
})

test('row parts switch off by id; without the dot the row starts two columns earlier', () => {
  const row = (ids: string): string => sessionRow(view(ids), S('Mars', 100), 70).runs(0).map(x => x.text).join('')
  expect(row('').startsWith('● Mars    OPS')).toBe(true)
  expect(row('dot').startsWith('Mars    OPS')).toBe(true)
  expect(row('dot').length).toBe(70)
  expect(row('tokens')).not.toContain('100K')
  expect(row('activity')).not.toContain('doing a long')
  expect(row('model')).not.toContain('OPS')
  expect(row('dot,model,bar,tokens,state,activity').trim()).toBe('Mars')
})

test('the compact band and the pane follow the switches too', () => {
  expect(text(drawBand(view(), 80, 10))).toContain('●')
  expect(text(drawBand(view('dot'), 80, 10))).not.toContain('●')
  expect(text(drawPane(view(), 60))).toContain('LOAD HISTORY')
  expect(text(drawPane(view('history'), 60))).not.toContain('LOAD HISTORY')
  expect(text(drawPane(view('dot'), 60))).not.toContain('●')
})

test('chips map to their items: mode, count, live, alerts, programs', () => {
  expect(chipItem({ label: ' WORK mode ⏻ ', fg: C.bg, bg: C.green, press: 'quiet' })).toBe('work-mode')
  expect(chipItem({ label: ' QUIET ✖ failed ', fg: C.white, bg: C.rD })).toBe('work-mode')
  expect(chipItem({ label: ' 6 sessions ', fg: C.tx, bg: C.gray })).toBe('count')
  expect(chipItem({ label: ' live v1.2 ', fg: C.gold, bg: C.goldD })).toBe('live')
  expect(chipItem({ label: ' load 28.3 high ', fg: C.white, bg: C.rD })).toBe('warnings')
  expect(chipItem({ label: ' ⚠ Windows commit 88% ', fg: C.white, bg: C.aD })).toBe('warnings')
  expect(chipItem({ label: ' blender ×2: Mars ', fg: C.cyan, bg: C.cyanD })).toBe('apps')
})

test('paneIcon: the helmet by default, the koi when set', () => {
  const head = (o: Record<string, string>): string => JSON.stringify(drawPane(view('', o), 60).slice(0, 6))
  expect(head({})).toContain('#e8dcc0') // the helmet's horns
  expect(head({})).not.toContain('#e85430')
  expect(head({ paneIcon: 'koi' })).toContain('#e85430') // the koi's red patches
  expect(head({ paneIcon: 'koi' })).not.toContain('#e8dcc0')
})

// ---- in a running session (the manifest's defaults reach the plugin) -------------------------------------------

const START = { cwd: '/x', surface: 'terminal', isInteractive: true } as never
const PANE = { plugin: 'status-hud', surface: 'terminal', component: 'Pane', requestId: 'status-hud', props: { bodyColumns: 60 } as never } as const

test('defaults: the pane shows the helmet (its horns), not the koi', async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  const tree = JSON.stringify(await (await $.ui.mount(PANE)).drawn())
  expect(tree).toContain('#e8dcc0')
  expect(tree).not.toContain('#e85430')
})

test('paneIcon koi: the pane shows the koi', { options: { paneIcon: 'koi' } }, async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  const tree = JSON.stringify(await (await $.ui.mount(PANE)).drawn())
  expect(tree).toContain('#e85430')
  expect(tree).not.toContain('#e8dcc0')
})
