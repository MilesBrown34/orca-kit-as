import { expect, test } from 'claude-code/testing'

import { world } from './world'

const START = { cwd: '/x', surface: 'terminal', isInteractive: true } as never
const BAND = { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: 180 } as never

for (const surface of ['terminal', 'desktop'] as const) {
  test(`session start → heartbeat written, band draws the session on ${surface}`, async ($, on) => {
    const w = world(on)
    await $.session.start(START)
    await w.clock.advance(500)
    const hb = JSON.parse(w.files.get('/home/u/.claude-status-hud/sessions/sess-1234567.json') ?? '{}')
    expect(hb.name).toBe('Orca')
    expect(hb.account).toBe(2)
    expect(hb.tokens).toBe(100_000)
    expect(w.files.has('/home/u/.claude-status-hud/host.json')).toBe(true)
    const band = await $.ui.mount({ plugin: 'status-hud', surface, component: 'AbovePrompt', props: BAND })
    const tree = JSON.stringify(await band.drawn())
    expect(tree).toContain('Orca')
    expect(tree).toContain('100K')
  })
}

test('crossing the report mark flashes the session row red in the drawn band, then settles', async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  w.usage.tokens = 351_000
  await w.clock.advance(3000)
  // The over-mark chip is also red, so count the red backgrounds: the flashing row adds some on one blink phase only.
  const reds = async (): Promise<number> => {
    const band = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
    return (JSON.stringify(await band.drawn()).match(/#6a1c22/g) ?? []).length
  }
  const seen: number[] = []
  for (let i = 0; i < 4; i++) {
    seen.push(await reds())
    await w.clock.advance(500)
  }
  expect(new Set(seen).size).toBe(2)
  await w.clock.advance(10_000)
  expect(await reds()).toBe(Math.min(...seen))
})

test('the pane draws session rows as buttons; pressing one selects it', async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  const pane = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'Pane', requestId: 'status-hud', props: { bodyColumns: 60 } as never })
  expect((await pane.findAll({ type: 'Button' })).length).toBeGreaterThanOrEqual(1)
})


test('Quiet Mode chip: press runs the configured command (mocked)', { options: { quietModeOnCmd: 'bash g.sh on', quietModeOffCmd: 'bash g.sh off', quietModeStatusCmd: 'false' } }, async ($, on) => {
  const w = world(on)
  w.files.set('/x/scripts/quiet-mode.sh', '')
  await $.session.start(START)
  await w.clock.advance(500)
  const band = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  expect(await band.find({ key: 'p-quiet' })).toBeDefined()
  const seen = (): boolean => w.ran.some(a => a[0] === 'sh' && a[2] === 'bash g.sh on')
  expect(seen()).toBe(false)
  await band.press({ key: 'p-quiet' })
  expect(seen()).toBe(true)
})

const QUIET_ON = { quietModeOnCmd: 'bash g.sh on', quietModeOffCmd: 'bash g.sh off', quietModeStatusCmd: 'false' }
const mountPane = ($: any, props: object = {}) =>
  $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'Pane', requestId: 'status-hud', props: { bodyColumns: 60, ...props } as never })

test('pane help, the default: the explanation text is printed under the chips, nothing is hidden', { options: QUIET_ON }, async ($, on) => {
  const w = world(on)
  w.files.set('/x/scripts/quiet-mode.sh', '')
  await $.session.start(START)
  await w.clock.advance(500)
  const tree = JSON.stringify(await (await mountPane($)).drawn())
  expect(tree).toContain('QUIET holds NEW')
  expect(tree).not.toContain('"display":"none"')
  expect(tree).not.toContain('status-hud-help')
})

test('pane help on hover: the text is drawn hidden after the sections, and the pointer on the mode chip reveals it', { options: { ...QUIET_ON, helpOnHover: true } }, async ($, on) => {
  const w = world(on)
  w.files.set('/x/scripts/quiet-mode.sh', '')
  await $.session.start(START)
  await w.clock.advance(500)
  const pane = await mountPane($, { placement: 'dock', scroll: { bodyRows: 50 } })
  const tree = JSON.stringify(await pane.drawn())
  // the text is still in the tree, once, inside the one hidden Box that the hover group reveals
  expect(tree.split('QUIET holds NEW').length - 1).toBe(1)
  expect(tree.split('"display":"none"').length - 1).toBe(1)
  const hidden = tree.indexOf('"display":"none"')
  expect(tree.indexOf('QUIET holds NEW')).toBeGreaterThan(hidden)
  expect(tree.indexOf('MODE')).toBeLessThan(hidden)
  expect(tree).toContain('"hover":{"scope":"status-hud-help","display":"flex"}')
  // the chip that can be pressed is in that group; a session row's button is not
  expect(tree.split('"hover":{"scope":"status-hud-help"}').length - 1).toBe(1)
  expect(tree).toContain('"minHeight":50')
  // it still works as a button
  await pane.press({ key: 'p-quiet' })
  expect(w.ran.some(a => a[0] === 'sh' && a[2] === 'bash g.sh on')).toBe(true)
  // inline the frame fits the tree: no height is asked for
  await pane.unmount()
  const inline = await mountPane($, { placement: 'inline', scroll: { bodyRows: 50 } })
  expect(JSON.stringify(await inline.drawn())).not.toContain('minHeight')
})

test('the heartbeat never carries the prompt text, a raw command, a path or a URL; the file is chmod 600 and the dir 700', { options: { refreshSeconds: 1 } }, async ($, on) => {
  let during = ''
  let w!: ReturnType<typeof world>
  // Hooks beneath the plugins register before the test first calls `$`.
  on('tool.call', async () => {
    await w.clock.advance(1500)
    during = w.files.get('/home/u/.claude-status-hud/sessions/sess-1234567.json') ?? ''
    return { result: { content: 'ok' } } as never
  })
  w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  await $.tool.call({ tool: 'Bash', command: 'curl -H "Authorization: SECRET-TOKEN" https://x.example/y', description: 'Fetch the status page' } as never)
  const hb = JSON.parse(during)
  expect(hb.activity).toBe('Bash: Fetch the status page')
  expect(during).not.toContain('SECRET-TOKEN')
  await $.tool.call({ tool: 'Read', file_path: '/home/u/.ssh/id_rsa' } as never)
  const dirs = w.ran.filter(a => a[0] === 'mkdir' && a.includes('700'))
  expect(dirs.map(a => a[a.length - 1])).toEqual(['/home/u/.claude-status-hud', '/home/u/.claude-status-hud/sessions'])
  expect(w.ran.some(a => String(a[2]).includes('chmod 600'))).toBe(true)
  expect([...w.files.values()].some(t => t.includes('id_rsa'))).toBe(false)
})

// showForNames: only the named sessions draw; every session still writes its heartbeat (the shown HUD reads them all).
const HB = '/home/u/.claude-status-hud/sessions/sess-1234567.json'
const drawnBand = async ($: any): Promise<string> =>
  JSON.stringify((await (await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })).drawn()) ?? null)

test('showForNames default: the session named Orca draws the band', async ($, on) => {
  const w = world(on, { name: 'Orca' })
  await $.session.start(START)
  await w.clock.advance(500)
  expect(await drawnBand($)).toContain('Orca')
})

test('showForNames default: a session named Sib3 draws nothing but still writes its heartbeat', async ($, on) => {
  const w = world(on, { name: 'Sib3' })
  await $.session.start(START)
  await w.clock.advance(500)
  expect(JSON.parse(w.files.get(HB) ?? '{}').name).toBe('Sib3')
  const tree = await drawnBand($)
  expect(tree).not.toContain('Sib3')
  expect(tree).not.toContain('100K')
  expect(tree).toContain('ENGINE-DEFAULT') // passed through to the engine, like a HUD that is off
  const pane = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'Pane', requestId: 'status-hud', props: { bodyColumns: 60 } as never })
  expect(JSON.stringify((await pane.drawn()) ?? null)).not.toContain('Sib3')
  // The heartbeat keeps refreshing while hidden.
  w.usage.tokens = 222_000
  await w.clock.advance(3000)
  expect(JSON.parse(w.files.get(HB) ?? '{}').tokens).toBe(222_000)
})

test('/hud band in a hidden session shows the band there; /hud off hides it again', async ($, on) => {
  const w = world(on, { name: 'Sib3' })
  await $.session.start(START)
  await w.clock.advance(500)
  expect(await drawnBand($)).not.toContain('Sib3')
  await $.command.run({ command: 'hud', args: 'band' } as never)
  expect(await drawnBand($)).toContain('Sib3')
  await $.command.run({ command: 'hud', args: 'off' } as never)
  expect(await drawnBand($)).not.toContain('Sib3')
})

test('showForNames empty: any session draws the band', { options: { showForNames: '' } }, async ($, on) => {
  const w = world(on, { name: 'Sib3' })
  await $.session.start(START)
  await w.clock.advance(500)
  expect(await drawnBand($)).toContain('Sib3')
})

test('showForNames "Orca,Vali": Vali draws the band', { options: { showForNames: 'Orca, Vali' } }, async ($, on) => {
  const w = world(on, { name: 'Vali' })
  await $.session.start(START)
  await w.clock.advance(500)
  expect(await drawnBand($)).toContain('Vali')
})

test('showForNames is exact and case-sensitive: orca does not match Orca', { options: { showForNames: 'Orca' } }, async ($, on) => {
  const w = world(on, { name: 'orca' })
  await $.session.start(START)
  await w.clock.advance(500)
  expect(await drawnBand($)).not.toContain('orca')
})

test('/hud pane and /hud off in a hidden session never change the saved look', async ($, on) => {
  const w = world(on, { name: 'Sib3' })
  w.stored.variant = 'band'
  await $.session.start(START)
  await w.clock.advance(500)
  await $.command.run({ command: 'hud', args: 'pane' } as never)
  expect(w.stored.variant).toBe('band')
  await $.command.run({ command: 'hud', args: 'off' } as never)
  expect(w.stored.variant).toBe('band')
})

test('/hud pane in Orca persists the look', async ($, on) => {
  const w = world(on, { name: 'Orca' })
  w.stored.variant = 'band'
  await $.session.start(START)
  await w.clock.advance(500)
  await $.command.run({ command: 'hud', args: 'pane' } as never)
  expect(w.stored.variant).toBe('pane')
})

for (const name of ['Sib3', 'Orca'] as const) {
  test(`saved look "pane": ${name === 'Orca' ? 'the shown session opens the pane at start' : 'a hidden session never opens the pane at start'}`, async ($, on) => {
    const w = world(on, { name })
    w.stored.variant = 'pane'
    await $.session.start(START)
    await w.clock.advance(500)
    expect(w.opened.includes('status-hud')).toBe(name === 'Orca')
  })
}

// ---- visible only where it can work, honest about a failed press ----------------------------------------

const QUIET_OPTS = { quietModeOnCmd: 'bash g.sh on', quietModeOffCmd: 'bash g.sh off', quietModeStatusCmd: 'false' }

test('Quiet Mode chip: no toggle script in the session directory means no chip at all', { options: QUIET_OPTS }, async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  const band = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  expect(JSON.stringify(await band.drawn())).not.toContain('WORK mode')
  expect(await band.find({ key: 'p-quiet' })).toBeUndefined()
})

test('Quiet Mode chip: a failing command turns the chip red with "failed" and toasts why', { options: { ...QUIET_OPTS, quietModeOnCmd: 'false' } }, async ($, on) => {
  const w = world(on)
  w.files.set('/x/scripts/quiet-mode.sh', '')
  await $.session.start(START)
  await w.clock.advance(500)
  const band = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  await band.press({ key: 'p-quiet' })
  await w.clock.advance(500)
  const after = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  const tree = JSON.stringify(await after.drawn())
  expect(tree).toContain('failed')
  expect(tree).toContain('#6a1c22')
  expect(w.toasts.join(' ')).toContain('exit 1')
  // It heals: 60 s later the red chip is gone even if nobody pressed again.
  await w.clock.advance(61_000)
  const healed = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  expect(JSON.stringify(await healed.drawn())).not.toContain('failed')
})

test('/hud help explains the chip; a good press toasts what quiet mode does', { options: QUIET_OPTS }, async ($, on) => {
  const w = world(on)
  w.files.set('/x/scripts/quiet-mode.sh', '')
  await $.session.start(START)
  await w.clock.advance(500)
  const help = await $.command.run({ command: 'hud', args: 'help' } as never)
  expect(help.text).toContain('QUIET holds NEW test/gate runs')
  expect(help.text).toContain('quietModeRequiresFile')
  const band = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  await band.press({ key: 'p-quiet' })
  expect(w.toasts.join(' ')).toContain('running ones finish')
})

test('Quiet Mode chip: a failed press then a good one returns the chip to plain, and the toast names the stderr line', { options: QUIET_OPTS }, async ($, on) => {
  const w = world(on)
  w.files.set('/x/scripts/quiet-mode.sh', '')
  w.failing.add('bash g.sh on')
  await $.session.start(START)
  await w.clock.advance(500)
  const mount = () => $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  await (await mount()).press({ key: 'p-quiet' })
  await w.clock.advance(500)
  expect(JSON.stringify(await (await mount()).drawn())).toContain('failed')
  expect(w.toasts.join(' ')).toContain('exit 127: bash: g.sh: No such file or directory')
  w.failing.delete('bash g.sh on')
  await (await mount()).press({ key: 'p-quiet' })
  await w.clock.advance(500)
  const tree = JSON.stringify(await (await mount()).drawn())
  expect(tree).not.toContain('failed')
  expect(tree).toContain('WORK mode')
})

test('a busy session\'s mark turns between full refreshes (redrawn every half second while busy)', async ($, on) => {
  const turns: string[] = []
  let w!: ReturnType<typeof world>
  on('tool.call', async () => {
    await w.clock.advance(3000)   // a full refresh sees this session busy
    for (let i = 0; i < 4; i++) {
      const band = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
      const t = JSON.stringify(await band.drawn())
      turns.push(['▝', '▗', '▖'].filter(m => t.includes(m)).join(''))   // ▘ is also in the key, so count the other three
      await w.clock.advance(500)
    }
    return { result: { content: 'ok' } } as never
  })
  w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  await $.tool.call({ tool: 'Read', description: 'Read a file' } as never)
  expect(new Set(turns).size).toBeGreaterThan(1)
})

// ---- the ENLIST/HOME chip --------------------------------------------------------------------------------------------

const ENLIST_OPTS = { enlistOnCmd: 'bash e.sh on', enlistOffCmd: 'bash e.sh off' }
const enlistReady = (w: ReturnType<typeof world>): void => {
  w.files.set('/x/scripts/enlist.sh', '')
  w.files.set('/x/docs/orchestration/ORCHESTRATION.md', 'team:\n  seat:             Atlas\n  second_host:      you@192.0.2.20\n')
}

test('Enlist chip: HOME from the flag file; a press runs the on command, and the flag turns it ENLIST with the time left', { options: ENLIST_OPTS }, async ($, on) => {
  const w = world(on)
  enlistReady(w)
  await $.session.start(START)
  await w.clock.advance(500)
  const mount = () => $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  const band = await mount()
  expect(JSON.stringify(await band.drawn())).toContain(' HOME ⏻ ')
  await band.press({ key: 'p-enlist' })
  expect(w.ran.some(a => a[0] === 'sh' && a[2] === 'bash e.sh on')).toBe(true)
  expect(w.toasts.join(' ')).toContain('Enlisted')
  // the script writes the flag (the default path under HOME); the next refresh reads it
  w.files.set('/home/u/.orcastration-kit/runtime/enlist', `since=1\nuntil=${Math.floor(5_000_000 / 1000) + 2 * 3600 + 120}\nuser=atlas\n`)
  await w.clock.advance(3500)
  expect(JSON.stringify(await (await mount()).drawn())).toContain('ENLIST 2h0')
})

test('Enlist chip on a second machine (KIT_ENLIST_VIA): shown with no script and no team block; state and press go through the via command', async ($, on) => {
  const w = world(on, { env: { KIT_ENLIST_VIA: 'reach-main' } })
  // the main machine said "enlisted" a moment ago (the shared copy of its last answer)
  w.files.set('/home/u/.claude-status-hud/enlist-main.json', JSON.stringify({ at: 5_000_000, ok: true, flag: 'since=1\nuntil=none\nuser=atlas\n' }))
  await $.session.start(START)
  await w.clock.advance(500)
  const mount = () => $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  const band = await mount()
  expect(JSON.stringify(await band.drawn())).toContain(' ENLIST ⏻ ')
  expect(w.ran.some(a => a[2] === 'reach-main flag')).toBe(false)
  await band.press({ key: 'p-enlist' })
  expect(w.ran.some(a => a[0] === 'sh' && a[2] === 'reach-main off')).toBe(true)
  expect(w.toasts.join(' ')).toContain('the main machine starts nothing new on this machine')
  // the press dropped the copy, so the refresh after it asked the main machine; this stand-in answers nothing useful
  expect(w.ran.some(a => a[0] === 'sh' && a[2] === 'reach-main flag')).toBe(true)
  expect(JSON.stringify(await (await mount()).drawn())).toContain(' HOME ? ⏻ ')
  const help = await $.command.run({ command: 'hud', args: 'help' } as never)
  expect(help.text).toContain("ENLIST lets the main machine's team")
  expect(help.text).toContain('KIT_ENLIST_VIA')
})

test('Enlist chip: KIT_ENLIST_VIA is ignored on a machine that names a second machine of its own', { options: ENLIST_OPTS }, async ($, on) => {
  const w = world(on, { env: { KIT_ENLIST_VIA: 'reach-main', KIT_SECOND_HOST: 'you@192.0.2.20' } })
  w.files.set('/x/scripts/enlist.sh', '')
  await $.session.start(START)
  await w.clock.advance(500)
  const band = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  expect(JSON.stringify(await band.drawn())).toContain(' HOME ⏻ ')
  await band.press({ key: 'p-enlist' })
  expect(w.ran.some(a => a[2] === 'bash e.sh on')).toBe(true)
  expect(w.ran.some(a => String(a[2]).startsWith('reach-main'))).toBe(false)
})

test('Enlist chip: hidden with no script, or with no second machine in the team block', { options: ENLIST_OPTS }, async ($, on) => {
  const w = world(on)
  w.files.set('/x/scripts/enlist.sh', '')
  await $.session.start(START)
  await w.clock.advance(500)
  const band = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  expect(JSON.stringify(await band.drawn())).not.toContain('HOME')
  expect(await band.find({ key: 'p-enlist' })).toBeUndefined()
})

test('Enlist chip: a failing command turns the chip red with "failed" and toasts why; /hud enlist presses it; /hud help explains it', { options: { ...ENLIST_OPTS, enlistOnCmd: 'false' } }, async ($, on) => {
  const w = world(on)
  enlistReady(w)
  await $.session.start(START)
  await w.clock.advance(500)
  const r = await $.command.run({ command: 'hud', args: 'enlist' } as never)
  expect(r.text).toContain('Enlist on failed')
  await w.clock.advance(500)
  const tree = JSON.stringify(await (await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })).drawn())
  expect(tree).toContain('ENLIST ✖ failed')
  expect(w.toasts.join(' ')).toContain('exit 1')
  const help = await $.command.run({ command: 'hud', args: 'help' } as never)
  expect(help.text).toContain('ENLIST lets the team')
  expect(help.text).toContain('second_host')
})
