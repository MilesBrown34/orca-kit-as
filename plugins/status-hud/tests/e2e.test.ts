import { expect, test } from 'claude-code/testing'

import { world } from './world'

const START = { cwd: '/x', surface: 'terminal', isInteractive: true } as never
/** A kit owner's settings: the groups layout, background state, program chips and the live-version chip on. The defaults are the classic HUD's. */
const MINE = { layout: 'groups', backgroundState: true, trackApps: 'blender,godot,gemini', autoWindowsApps: true, boardFile: 'docs/orchestration/AGENT_BOARD.md' }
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

test('every host spawn runs from the home directory, never the session\'s own', async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  await w.clock.advance(3000)
  expect(w.ran.length).toBeGreaterThan(3)
  expect(w.cwds.every(c => c === '/home/u')).toBe(true)
})

test('after a heartbeat spawn that cannot start, the next tick writes the file', async ($, on) => {
  const w = world(on)
  w.noStart.add('sh')
  await $.session.start(START)
  await w.clock.advance(500)
  expect(w.files.has('/home/u/.claude-status-hud/sessions/sess-1234567.json')).toBe(false)
  w.noStart.delete('sh')
  await w.clock.advance(3000)
  expect(w.files.has('/home/u/.claude-status-hud/sessions/sess-1234567.json')).toBe(true)
})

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

// A team on disk: this session is the seat of /r/app (its team block says `seat: Orca`), two workers report beside it.
const SD = '/home/u/.claude-status-hud/sessions'
const teamWorld = (on: any, o: Parameters<typeof world>[1] = {}) => {
  const w = world(on, { repo: '/r/app', ...o })
  w.files.set('/r/app/docs/orchestration/ORCHESTRATION.md', 'team:\n  seat: Orca\n  numbered: w\n')
  const hb = (id: string, name: string, k: number) => w.files.set(`${SD}/${id}.json`, JSON.stringify({ id, name, model: 'opus', account: 1, tokens: k * 1000, window: 1_000_000, state: 'idle', activity: '', at: 5_000_000, project: 'app', seat: 'Orca' }))
  hb('a', 'w1-Mars', 88)
  hb('b', 'v1-Ida', 400)
  return w
}
const PANE = { plugin: 'status-hud', surface: 'terminal', component: 'Pane', requestId: 'status-hud', props: { bodyColumns: 60 } as never } as const

test('the heartbeat carries its project\'s seat; the seat\'s [+] is a Button that opens and closes its workers', { options: MINE }, async ($, on) => {
  const w = teamWorld(on)
  await $.session.start(START)
  await w.clock.advance(500)
  expect(JSON.parse(w.files.get(HB) ?? '{}').seat).toBe('Orca')
  const pane = await $.ui.mount(PANE)
  let tree = JSON.stringify(await pane.drawn())
  expect(tree).toContain('[+]')
  expect(tree).not.toContain('w1-Mars')
  // the worker past 350K, hidden under the closed seat, still raises the alert chip
  expect(tree).toContain('≥350K: v1-Ida')
  await pane.press({ key: 'p-grp:app' })
  tree = JSON.stringify(await pane.drawn())
  expect(tree).toContain('[-]')
  expect(tree.indexOf('w1-Mars')).toBeLessThan(tree.indexOf('v1-Ida'))
  await pane.press({ key: 'p-grp:app' })
  tree = JSON.stringify(await pane.drawn())
  expect(tree).not.toContain('w1-Mars')
})

test('the band\'s scroll buttons move three rows; the band has no [-] of its own', { options: MINE }, async ($, on) => {
  const w = world(on)
  for (let i = 1; i <= 12; i++) w.files.set(`${SD}/s${i}.json`, JSON.stringify({ id: `s${i}`, name: `Chat${String(i).padStart(2, '0')}`, model: 'opus', account: 1, tokens: 1000, window: 1_000_000, state: 'idle', activity: '', at: 5_000_000 }))
  await $.session.start(START)
  await w.clock.advance(500)
  const TALL = { hasSurvey: false, isWorking: false, maxRows: 20, bodyColumns: 180 } as never
  const mount = () => $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: TALL })
  let band = await mount()
  // 13 rows (12 chats and this one), 7 shown
  expect(JSON.stringify(await band.drawn())).toContain('[▼ 6 more]')
  await band.press({ key: 'p-down' })
  band = await mount()
  let t = JSON.stringify(await band.drawn())
  expect(t).toContain('[▲ 3 above]')
  expect(t).toContain('[▼ 3 more]')
  await band.press({ key: 'p-down' })   // to the end: the down button goes
  band = await mount()
  t = JSON.stringify(await band.drawn())
  expect(t).toContain('[▲ 6 above]')
  expect(t).not.toContain('more]')
  await band.press({ key: 'p-up' })
  band = await mount()
  expect(JSON.stringify(await band.drawn())).toContain('[▲ 3 above]')
  expect(JSON.stringify(await band.drawn())).not.toContain('p-hide')
})

test('the short-names file names the projects key; a project listed twice refuses the file, said once on the status line', { options: MINE }, async ($, on) => {
  const w = teamWorld(on)
  w.files.set('/home/u/.orcastration-kit/hud-projects.conf', 'app my-app-short\n')
  await $.session.start(START)
  await w.clock.advance(500)
  const pane = await $.ui.mount(PANE)
  expect(JSON.stringify(await pane.drawn())).toContain('my-app-short')
  w.files.set('/home/u/.orcastration-kit/hud-projects.conf', 'app one\napp two\n')
  await w.clock.advance(61_000)
  await w.clock.advance(61_000)
  const tree = JSON.stringify(await pane.drawn())
  expect(tree).not.toContain(' one')
  expect(tree).toContain('Orca')
  const said = w.statuses.filter(x => x.includes('listed twice'))
  expect(said.length).toBe(1)
  expect(said[0]).toContain('lines 1 and 2')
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
  // no kit installed: the command runs from the session's directory, where its script is
  expect(w.cwds[w.ran.findIndex(a => a[2] === 'bash g.sh on')]).toBe('/x')
})

test('Quiet Mode chip: an installed kit elsewhere does not bring the chip to a project without the script (kit projects only)', { options: { quietModeOnCmd: 'bash g.sh on', quietModeOffCmd: 'bash g.sh off', quietModeStatusCmd: 'false' } }, async ($, on) => {
  const w = world(on)
  w.files.set('/home/u/.claude-acct2/plugins/installed_plugins.json', JSON.stringify({ version: 2, plugins: { 'orcastration-kit@m': [{ installPath: '/k' }] } }))
  w.files.set('/k/scripts/quiet-mode.sh', '')
  await $.session.start(START)
  await w.clock.advance(500)
  const band = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  expect(await band.find({ key: 'p-quiet' })).toBeUndefined()
  expect(JSON.stringify(await band.drawn())).not.toContain('WORK mode')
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

test('the heartbeat carries its project and no dot color', async ($, on) => {
  const w = world(on, { repo: '/home/u/work/book-shop', env: { CLAUDE_TAB_COLOR: '#8e44ad' } })
  await $.session.start(START)
  await w.clock.advance(500)
  const hb = JSON.parse(w.files.get('/home/u/.claude-status-hud/sessions/sess-1234567.json') ?? '{}')
  expect(hb.project).toBe('book-shop')
  expect(hb.color).toBe(undefined)
})

test('the pane draws session rows as buttons; pressing one selects it', async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  const pane = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'Pane', requestId: 'status-hud', props: { bodyColumns: 60 } as never })
  expect((await pane.findAll({ type: 'Button' })).length).toBeGreaterThanOrEqual(1)
  expect(JSON.stringify(await pane.drawn())).toContain('▸ ')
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

test('tracked programs a session started ride its heartbeat and draw as a chip; the board gives the live version', { options: MINE }, async ($, on) => {
  const w = world(on, { repo: '/r/app', ps: '4242 1 claude --name Orca\n4300 4242 bash -c x\n4301 4300 godot --headless\n5000 1 godot --editor' })
  w.files.set('/r/app/docs/orchestration/AGENT_BOARD.md', '**Slots:** DEPLOY FREE (live v0.2) · LOG FREE (next 1)\n')
  await $.session.start(START)
  await w.clock.advance(500)
  const hb = JSON.parse(w.files.get('/home/u/.claude-status-hud/sessions/sess-1234567.json') ?? '{}')
  expect(hb.apps).toEqual(['godot'])
  const band = await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })
  const tree = JSON.stringify(await band.drawn())
  expect(tree).toContain('live v0.2')
  expect(tree).toContain('godot: Orca')
})

test('the live version stays when a board rewrite drops the DEPLOY line (kept in the status dir for the next session); a new version replaces it', { options: MINE }, async ($, on) => {
  const w = world(on, { repo: '/r/app' })
  const BOARD = '/r/app/docs/orchestration/AGENT_BOARD.md'
  w.files.set(BOARD, '**Slots:** DEPLOY FREE (live v0.2) · LOG FREE (next 1)\n')
  await $.session.start(START)
  await w.clock.advance(500)
  const drawn = async () => JSON.stringify(await (await $.ui.mount({ plugin: 'status-hud', surface: 'terminal', component: 'AbovePrompt', props: BAND })).drawn())
  expect(await drawn()).toContain('live v0.2')
  // the seat archives the board and its new block has no slots line
  w.files.set(BOARD, '## ORCHESTRATOR ACTIVE\n')
  await w.clock.advance(61_000)
  expect(await drawn()).toContain('live v0.2')
  // the next ship names a new version
  w.files.set(BOARD, '**Slots:** DEPLOY FREE (live v0.3) · LOG FREE (next 2)\n')
  await w.clock.advance(61_000)
  expect(await drawn()).toContain('live v0.3')
  w.files.set(BOARD, '## ORCHESTRATOR ACTIVE\n')
  await w.clock.advance(61_000)
  const tree = await drawn()
  expect(tree).toContain('live v0.3')
  expect(tree).not.toContain('live v0.2')
  expect(w.files.get('/home/u/.claude-status-hud/live-_r_app')).toBe('v0.3\n')
})

// Background work: the main turn's Stop lists what is still running; idle with some is `bg` (◔), and the heartbeat names it.
const END = { answer: '', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as never
const TASKS = [
  { id: 'b1', type: 'shell', status: 'running', description: 'Run the long check', command: 'curl -H "Authorization: SECRET-TOKEN" https://x.example/y' },
  { id: 'a1', type: 'subagent', status: 'running', description: 'Review the change', agent_type: 'Explore' },
]
// ◔ drawn in the band (a key row may hold one too, so tests compare against an idle drawing).
const bgMarks = async ($: any): Promise<number> => ((await drawnBand($)).match(/◔/g) ?? []).length
// The engine's own end of a turn and of a prompt, beneath the plugin.
const turns = (on: any): void => {
  on('turn.complete', async () => ({ text: '' }))
  on('prompt.submit', async (_$: unknown, e: { text: string }) => ({ text: e.text }))
  on('classic.Stop', async () => ({}))
}

test('a turn that ends with background work still running is ◔ bg, naming the first job and +N, never the command', { options: MINE }, async ($, on) => {
  turns(on)
  const w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  await $.turn.complete(END)
  await w.clock.advance(3000)
  const idle = await bgMarks($)
  await $.classic.Stop({ stop_hook_active: false, background_tasks: TASKS } as never)
  await w.clock.advance(3000)
  const hb = JSON.parse(w.files.get(HB) ?? '{}')
  expect(hb.state).toBe('bg')
  expect(hb.activity).toBe('bg: Run the long check +1')
  expect(w.files.get(HB)).not.toContain('SECRET-TOKEN')
  expect(await bgMarks($)).toBe(idle + 1)
})

test('the next turn that stops with nothing in flight goes back to ○ idle', { options: MINE }, async ($, on) => {
  turns(on)
  const w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  await $.turn.complete(END)
  await w.clock.advance(3000)
  const idle = await bgMarks($)
  await $.classic.Stop({ stop_hook_active: false, background_tasks: TASKS } as never)
  await $.prompt.submit({ text: 'the job finished' } as never)
  await $.turn.complete(END)
  await $.classic.Stop({ stop_hook_active: false, background_tasks: [] } as never)
  await w.clock.advance(3000)
  const hb = JSON.parse(w.files.get(HB) ?? '{}')
  expect(hb.state).toBe('idle')
  expect(hb.activity).toBe('')
  expect(await bgMarks($)).toBe(idle)
})

test('a subagent\'s turn ending leaves the main session busy', async ($, on) => {
  turns(on)
  const w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  await $.prompt.submit({ text: 'go' } as never)
  await $.turn.complete({ ...(END as object), agentId: 'a1' } as never)
  await w.clock.advance(3000)
  expect(JSON.parse(w.files.get(HB) ?? '{}').state).toBe('busy')
})

test('backgroundState off (the default): a turn that ends with background work still running stays ○ idle', async ($, on) => {
  turns(on)
  const w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  await $.turn.complete(END)
  await $.classic.Stop({ stop_hook_active: false, background_tasks: TASKS } as never)
  await w.clock.advance(3000)
  const hb = JSON.parse(w.files.get(HB) ?? '{}')
  expect(hb.state).toBe('idle')
  expect(hb.activity).toBe('')
  expect(await drawnBand($)).not.toContain('◔')
})

test('defaults: no program chips (no process list taken), no live-version chip, the classic band', async ($, on) => {
  const w = world(on, { repo: '/r/app', ps: '4242 1 claude --name Orca\n4300 4242 bash -c x\n4301 4300 godot --headless\n5000 1 godot --editor' })
  w.files.set('/r/app/docs/orchestration/AGENT_BOARD.md', '**Slots:** DEPLOY FREE (live v0.2) · LOG FREE (next 1)\n')
  await $.session.start(START)
  await w.clock.advance(500)
  const hb = JSON.parse(w.files.get('/home/u/.claude-status-hud/sessions/sess-1234567.json') ?? '{}')
  expect(hb.apps).toBe(undefined)
  expect(w.ran.some(a => a[0] === 'ps' && a[1] === '-eo')).toBe(false)
  expect(w.ran.some(a => a.join(' ').includes('/queue'))).toBe(false) // no ComfyUI address: no curl
  const tree = await drawnBand($)
  expect(tree).not.toContain('live v0.2')
  expect(tree).not.toContain('godot')
  expect(tree).toContain('STATUS HUD')
  expect(tree).not.toContain('PROJECTS')
})

test('defaults: the pane shows the helmet (its horns), not the koi', async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  const tree = JSON.stringify(await (await $.ui.mount(PANE)).drawn())
  expect(tree).toContain('#e8dcc0') // the helmet's horns
  expect(tree).not.toContain('#e85430') // the koi's red patches
})

test('paneIcon koi: the pane shows the koi', { options: { paneIcon: 'koi' } }, async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  await w.clock.advance(500)
  const tree = JSON.stringify(await (await $.ui.mount(PANE)).drawn())
  expect(tree).toContain('#e85430')
  expect(tree).not.toContain('#e8dcc0')
})
