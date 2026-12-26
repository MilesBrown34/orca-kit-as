/** `bg` (backgroundState): the turn ended but background work it started (a shell, a subagent, a workflow) is still running and will wake it. */
export type Busy = 'busy' | 'idle' | 'shell' | 'bg'

/** One session's self-report, written to <statusDir>/sessions/<id>.json. */
export type Heartbeat = {
  id: string
  name: string
  model: string
  /** 1 or 2: from CLAUDE_CONFIG_DIR (none = 1). */
  account: number
  tokens: number
  window: number
  state: Busy
  /** Tracked programs (trackApps) running under this session, one label per instance. */
  apps?: string[]
  activity: string
  at: number
  /** The kit project the session works in (its main checkout's folder name); absent outside a repo. */
  project?: string
  /** The orchestrator (seat) name in its project's team block: the session of that name heads the project's group. */
  seat?: string
}

/** The shared host reading, written to <statusDir>/host.json by whichever session finds it stale. */
export type Host = {
  at: number
  threads: number
  load: [number, number, number]
  ramUsedGb: number
  ramTotalGb: number
  disks: { mount: string; usedGb: number; totalGb: number }[]
  /** Tracked programs running anywhere on the machine (Linux and, on WSL, Windows), by label. */
  apps?: Record<string, number>
  /** Windows' tracked-program counts and when they were read (the Windows call is slow, so it is spaced out). */
  winApps?: { n: Record<string, number>; at: number } | null
  /** ComfyUI's queue (comfyUrl); null when it does not answer. */
  queue?: { running: number; pending: number } | null
  gpu: { util: number; vramUsedGb: number; vramTotalGb: number; tempC: number } | null
  commit: { usedPct: number; limitGb: number; usedGb: number; at: number } | null
  /** CPU temperature from cpuTempCmd and when it was read; absent or null when there is none. */
  cpuTemp?: { c: number; at: number } | null
  hist: { load: number[]; ram: number[]; gpu: number[] }
}

export type Snapshot = {
  now: number
  selfId: string
  sessions: Heartbeat[]
  host: Host | null
  /** The live version of this session's project, from its board ('' = none recorded). */
  live?: string
  /** null = no quiet mode configured. */
  quietMode: boolean | null
  /** False = the toggle's script is missing where this session runs, so the chip is hidden (undefined counts as available). */
  quietAvail?: boolean
  /** The last failed press, shown as a red chip until `until` (epoch ms). */
  quietErr?: QuietErr | null
  /** Short project names for the projects key (projectNamesFile), by project folder name. */
  projectNames?: Record<string, string>
  /** The second machine's switch (scripts/enlist.sh); null or absent = not configured (no chip). */
  enlist?: EnlistState | null
  /** False = its script is missing here or the project names no second machine, so the chip is hidden. */
  enlistAvail?: boolean
  /** The last failed enlist press, shown as a red chip until `until` (epoch ms). */
  enlistErr?: QuietErr | null
}

/** Enlisted or not; `untilMs` = the end of a limited enlistment (epoch ms), null = no limit (or off). */
export type EnlistState = { on: boolean; untilMs: number | null; /** The main machine did not answer: this is what it last said (KIT_ENLIST_VIA). */ unsure?: boolean }

export type QuietErr = { wanted: boolean; msg: string; until: number }

declare module 'claude-code' {
  interface PluginState {
    'status-hud': {
      snap: Snapshot | null
      /** session id -> epoch ms until which it flashes red. */
      flash: Record<string, number>
      /** Highlighted session index in the pane. */
      sel: number
      /** Projects whose orchestrator row is open ([-]): its workers show beneath it. Everything starts closed. */
      open: string[]
      /** How many rows the band's session list is scrolled down. */
      scroll: number
      /** Runtime variant override from /hud (config is the default). */
      variant: string | null
    }
  }
}
