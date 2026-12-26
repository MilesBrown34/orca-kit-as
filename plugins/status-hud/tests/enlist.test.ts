import { expect, test } from 'claude-code/testing'

import { parseConfig } from '../lib/config'
import { canToggleEnlist, ENLIST_EXPLAIN, ENLIST_EXPLAIN_VIA, enlistAvailable, enlistCmd, enlistExplain, enlistFailure, enlistNote, enlistState, enlistVia, envSecondHost, hasSecondHost, leftText, MAIN_FRESH_MS, MAIN_RETRY_MS, mainPath, parseEnlistFlag, toggleEnlist } from '../lib/enlist'
import { fakeIo } from './fakeio'

const withCmds = parseConfig({ enlistOnCmd: 'bash e.sh on', enlistOffCmd: 'bash e.sh off', enlistFlagFile: '/f/enlist' }, '/h')
const TEAM = 'team:\n  seat:             Atlas\n  second_host:      you@192.0.2.20\n'

test('the toggle asks for the opposite state and runs the configured command (mocked)', async () => {
  const f = fakeIo()
  expect(await toggleEnlist(f.io, withCmds, false)).toEqual({ ran: true, wanted: true, ok: true })
  expect(f.calls[0]).toEqual(['sh', '-c', 'bash e.sh on'])
  expect((await toggleEnlist(f.io, withCmds, true)).wanted).toBe(false)
  expect(f.calls[1]).toEqual(['sh', '-c', 'bash e.sh off'])
})

test('a failing command is reported with its first line; an unconfigured toggle runs nothing', async () => {
  const bad = fakeIo({ runs: () => ({ exitCode: 70, stdout: '', stderr: '\nenlist: cannot write /f/enlist; the second machine is NOT enlisted\n' }) })
  expect(await toggleEnlist(bad.io, withCmds, false)).toEqual({ ran: true, wanted: true, ok: false, detail: 'exit 70: enlist: cannot write /f/enlist; the second machine is NOT enlisted' })
  const bare = parseConfig({}, '/h')
  const g = fakeIo()
  expect(canToggleEnlist(bare)).toBe(false)
  expect(await toggleEnlist(g.io, bare, false)).toEqual({ ran: false, wanted: true, ok: false })
  expect(g.calls.length).toBe(0)
  expect(enlistFailure({ ran: false, wanted: true, ok: false }, 0).msg).toContain('enlistOnCmd')
})

test('the flag: no file, a garbled one, or one past its end is off; no limit is on; a limit carries its end', () => {
  const now = 1_800_000_000_000
  expect(parseEnlistFlag(null, now)).toEqual({ on: false, untilMs: null })
  expect(parseEnlistFlag('junk\n', now)).toEqual({ on: false, untilMs: null })
  expect(parseEnlistFlag('since=1\nuntil=none\nuser=atlas\n', now)).toEqual({ on: true, untilMs: null })
  expect(parseEnlistFlag('since=1\nuntil=1800003600\nuser=atlas\n', now)).toEqual({ on: true, untilMs: 1_800_003_600_000 })
  expect(parseEnlistFlag('since=1\nuntil=1800000000\nuser=atlas\n', now)).toEqual({ on: false, untilMs: null })
  expect(parseEnlistFlag('since=x\nuntil=none\n', now)).toEqual({ on: false, untilMs: null })
})

test('state comes from the flag file, else the status command, else it is hidden (null)', async () => {
  const f = fakeIo({ now: 1_000_000 })
  f.files.set('/f/enlist', { text: 'since=1\nuntil=none\nuser=atlas\n', mtimeMs: 0 })
  expect(await enlistState(f.io, withCmds)).toEqual({ on: true, untilMs: null })
  f.files.delete('/f/enlist')
  expect(await enlistState(f.io, withCmds)).toEqual({ on: false, untilMs: null })
  const byCmd = parseConfig({ enlistStatusCmd: 'bash scripts/enlist.sh status --short' }, '/h')
  const g = fakeIo({ runs: () => ({ exitCode: 1, stdout: '' }) })
  expect(await enlistState(g.io, byCmd)).toEqual({ on: false, untilMs: null })
  expect(g.calls[0]).toEqual(['sh', '-c', 'bash scripts/enlist.sh status --short'])
  expect(await enlistState(f.io, parseConfig({}, '/h'))).toBe(null)
})

test('a ~ in the flag file means home; the requires-file defaults to the kit script', () => {
  expect(parseConfig({ enlistFlagFile: '~/.orcastration-kit/runtime/enlist' }, '/h').enlistFlagFile).toBe('/h/.orcastration-kit/runtime/enlist')
  expect(parseConfig({}, '/h').enlistRequiresFile).toBe('scripts/enlist.sh')
  expect(parseConfig({ enlistRequiresFile: '' }, '/h').enlistRequiresFile).toBe('')
})

test('available = the script exists in the session directory AND the team block names a second machine', async () => {
  const f = fakeIo()
  const has = (want: string) => async (p: string): Promise<boolean> => p === want
  f.files.set('/proj/docs/orchestration/ORCHESTRATION.md', { text: TEAM, mtimeMs: 0 })
  expect(await enlistAvailable(f.io, withCmds, '/proj', has('/proj/scripts/enlist.sh'))).toBe(true)
  expect(await enlistAvailable(f.io, withCmds, '/proj', has('/elsewhere'))).toBe(false)
  f.files.set('/proj/docs/orchestration/ORCHESTRATION.md', { text: 'team:\n  second_host:      <ssh-target>\n', mtimeMs: 0 })
  expect(await enlistAvailable(f.io, withCmds, '/proj', has('/proj/scripts/enlist.sh'))).toBe(false)
  f.files.delete('/proj/docs/orchestration/ORCHESTRATION.md')
  expect(await enlistAvailable(f.io, withCmds, '/proj', has('/proj/scripts/enlist.sh'))).toBe(false)
  const noCheck = parseConfig({ enlistOnCmd: 'a', enlistOffCmd: 'b', enlistRequiresFile: '' }, '/h')
  expect(await enlistAvailable(f.io, noCheck, '/proj', async () => false)).toBe(true)
})

test('KIT_SECOND_HOST names a second machine for every project: no team block needed, the script still is', async () => {
  const f = fakeIo()
  const has = (want: string) => async (p: string): Promise<boolean> => p === want
  const env = (v: string) => ({ ...withCmds, secondHostEnv: v })
  expect(await enlistAvailable(f.io, env('you@192.0.2.20'), '/proj', has('/proj/scripts/enlist.sh'))).toBe(true)
  expect(await enlistAvailable(f.io, env('you@192.0.2.20'), '/proj', has('/elsewhere'))).toBe(false)
  expect(await enlistAvailable(f.io, env(''), '/proj', has('/proj/scripts/enlist.sh'))).toBe(false)
  expect(await enlistAvailable(f.io, env('<ssh-target>'), '/proj', has('/proj/scripts/enlist.sh'))).toBe(false)
  expect(parseConfig({}, '/h').secondHostEnv).toBe('')
  expect(envSecondHost('venus')).toBe(true)
  expect(envSecondHost('  ')).toBe(false)
  expect(envSecondHost(undefined)).toBe(false)
})

test('second_host: a real value counts, a placeholder or no line does not', () => {
  expect(hasSecondHost(TEAM)).toBe(true)
  expect(hasSecondHost('team:\n  second_host:      <ssh-target>\n')).toBe(false)
  expect(hasSecondHost('team:\n  seat: Atlas\n')).toBe(false)
  expect(hasSecondHost(null)).toBe(false)
})

test('time left reads 2h10 or 45m; the notes say what enlisting does and how to undo it', () => {
  expect(leftText(130 * 60_000)).toBe('2h10')
  expect(leftText(45 * 60_000 + 59_000)).toBe('45m')
  expect(leftText(-5)).toBe('0m')
  expect(enlistNote(true)).toContain('second machine')
  expect(enlistNote(true)).toContain('Press again')
  expect(enlistNote(false)).toContain('stay on this machine')
})

// ---- KIT_ENLIST_VIA: a second machine shows the MAIN machine's switch -------------------------------------------------

const via = { ...parseConfig({}, '/h'), enlistViaEnv: 'reach-main' }
const FLAG_ON = 'since=1\nuntil=none\nuser=atlas\n'
/** A main machine that answers `reach-main flag` from `answer` (switchable), and records every call. */
const mainMachine = (first: { exitCode: number; stdout: string }) => {
  const m = { answer: first }
  const f = fakeIo({ now: 1_000_000, runs: argv => (argv[2] === 'reach-main flag' ? m.answer : undefined) })
  const asked = (): number => f.calls.filter(a => a[2] === 'reach-main flag').length
  return { ...f, m, asked }
}

test('KIT_ENLIST_VIA is off unless set, and a machine with a second machine of its own ignores it', () => {
  expect(enlistVia(parseConfig({}, '/h'))).toBe('')
  expect(enlistVia(via)).toBe('reach-main')
  expect(enlistVia({ ...via, enlistViaEnv: '   ' })).toBe('')
  expect(enlistVia({ ...via, secondHostEnv: 'you@192.0.2.20' })).toBe('')
  expect(enlistExplain(parseConfig({}, '/h'))).toBe(ENLIST_EXPLAIN)
  expect(enlistExplain(via)).toBe(ENLIST_EXPLAIN_VIA)
})

test('via: the chip needs no script, no second machine and no configured commands; a press runs the via command', async () => {
  const f = fakeIo()
  expect(await enlistAvailable(f.io, via, '/anywhere', async () => false)).toBe(true)
  expect(canToggleEnlist(via)).toBe(true)
  expect(enlistCmd(via, true)).toBe('reach-main on')
  expect(enlistCmd(via, false)).toBe('reach-main off')
  expect(await toggleEnlist(f.io, via, false, '/proj')).toEqual({ ran: true, wanted: true, ok: true })
  expect(f.calls[0]).toEqual(['sh', '-c', 'reach-main on'])
  expect((await toggleEnlist(f.io, via, true)).wanted).toBe(false)
  expect(f.calls.some(a => a[2] === 'reach-main off')).toBe(true)
})

test('via: the state is the main machine\'s answer, asked once a minute and shared through one copy', async () => {
  const w = mainMachine({ exitCode: 0, stdout: FLAG_ON })
  expect(await enlistState(w.io, via, '/proj')).toEqual({ on: true, untilMs: null })
  expect(w.asked()).toBe(1)
  w.m.answer = { exitCode: 1, stdout: '' }
  w.setNow(1_000_000 + MAIN_FRESH_MS - 1)
  expect(await enlistState(w.io, via)).toEqual({ on: true, untilMs: null })
  expect(w.asked()).toBe(1)
  w.setNow(1_000_000 + MAIN_FRESH_MS)
  expect(await enlistState(w.io, via)).toEqual({ on: false, untilMs: null })
  expect(w.asked()).toBe(2)
  w.m.answer = { exitCode: 0, stdout: 'since=1\nuntil=1300\nuser=atlas\n' }
  w.setNow(1_000_000 + 2 * MAIN_FRESH_MS)
  expect(await enlistState(w.io, via)).toEqual({ on: true, untilMs: 1_300_000 })
})

test('via: the copy is stamped before the main machine is asked, so a session refreshing meanwhile does not ask too', async () => {
  const seen: (string | undefined)[] = []
  const f = fakeIo({ now: 2_000_000, runs: argv => (argv[2] === 'reach-main flag' ? (seen.push(f.files.get(mainPath(via))?.text), { exitCode: 1, stdout: '' }) : undefined) })
  f.files.set(mainPath(via), { text: JSON.stringify({ at: 1_000_000, ok: true, flag: FLAG_ON }), mtimeMs: 0 })
  await enlistState(f.io, via)
  expect(seen).toEqual([JSON.stringify({ at: 2_000_000, ok: true, flag: FLAG_ON })])
  expect(f.files.get(mainPath(via))?.text).toBe(JSON.stringify({ at: 2_000_000, ok: true, flag: '' }))
})

test('via: no answer keeps what the main machine last said, marked unsure, and asks again only after the retry wait', async () => {
  const w = mainMachine({ exitCode: 0, stdout: FLAG_ON })
  await enlistState(w.io, via)
  w.m.answer = { exitCode: 255, stdout: '' }
  w.setNow(1_000_000 + MAIN_FRESH_MS)
  expect(await enlistState(w.io, via)).toEqual({ on: true, untilMs: null, unsure: true })
  expect(w.asked()).toBe(2)
  w.setNow(1_000_000 + MAIN_FRESH_MS + MAIN_RETRY_MS - 1)
  expect(await enlistState(w.io, via)).toEqual({ on: true, untilMs: null, unsure: true })
  expect(w.asked()).toBe(2)
  w.m.answer = { exitCode: 1, stdout: '' }
  w.setNow(1_000_000 + MAIN_FRESH_MS + MAIN_RETRY_MS)
  expect(await enlistState(w.io, via)).toEqual({ on: false, untilMs: null })
  expect(w.asked()).toBe(3)
})

test('via: a main machine that never answered, or answered 0 without a flag, reads off and unsure', async () => {
  const never = mainMachine({ exitCode: 124, stdout: '' })
  expect(await enlistState(never.io, via)).toEqual({ on: false, untilMs: null, unsure: true })
  const junk = mainMachine({ exitCode: 0, stdout: 'Welcome to the machine\n' })
  expect(await enlistState(junk.io, via)).toEqual({ on: false, untilMs: null, unsure: true })
  const garbled = mainMachine({ exitCode: 1, stdout: '' })
  garbled.files.set(mainPath(via), { text: 'not json', mtimeMs: 0 })
  expect(await enlistState(garbled.io, via)).toEqual({ on: false, untilMs: null })
})

test('via: a good press drops the copy so the next refresh asks the main machine; a failed press keeps it', async () => {
  const w = mainMachine({ exitCode: 1, stdout: '' })
  expect((await enlistState(w.io, via))?.on).toBe(false)
  w.m.answer = { exitCode: 0, stdout: FLAG_ON }
  await toggleEnlist(w.io, via, false)
  expect(w.files.has(mainPath(via))).toBe(false)
  expect(await enlistState(w.io, via)).toEqual({ on: true, untilMs: null })
  expect(w.asked()).toBe(2)
  const bad = fakeIo({ runs: argv => (argv[2] === 'reach-main off' ? { exitCode: 255, stdout: '', stderr: 'no route\n' } : { exitCode: 0, stdout: FLAG_ON }) })
  await enlistState(bad.io, via)
  expect(await toggleEnlist(bad.io, via, true)).toEqual({ ran: true, wanted: false, ok: false, detail: 'exit 255: no route' })
  expect(bad.files.has(mainPath(via))).toBe(true)
})

test('via: the notes speak of this machine and the main machine', () => {
  expect(enlistNote(true, true)).toContain('the main machine may start new sessions and jobs on this machine')
  expect(enlistNote(false, true)).toContain('starts nothing new on this machine')
  expect(ENLIST_EXPLAIN_VIA).toContain('A ? means the main machine did not answer')
})
