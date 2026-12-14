export type Busy = 'busy' | 'idle' | 'shell'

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
  activity: string
  at: number
}

/** The shared host reading, written to <statusDir>/host.json by whichever session finds it stale. */
export type Host = {
  at: number
  threads: number
  load: [number, number, number]
  ramUsedGb: number
  ramTotalGb: number
  disks: { mount: string; usedGb: number; totalGb: number }[]
  gpu: { util: number; vramUsedGb: number; vramTotalGb: number; tempC: number } | null
  commit: { usedPct: number; limitGb: number; usedGb: number; at: number } | null
  hist: { load: number[]; ram: number[]; gpu: number[] }
}

export type Snapshot = {
  now: number
  selfId: string
  sessions: Heartbeat[]
  host: Host | null
  /** null = no quiet mode configured. */
  quietMode: boolean | null
  /** False = the toggle's script is missing where this session runs, so the chip is hidden (undefined counts as available). */
  quietAvail?: boolean
  /** The last failed press, shown as a red chip until `until` (epoch ms). */
  quietErr?: QuietErr | null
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
      /** Runtime variant override from /hud (config is the default). */
      variant: string | null
    }
  }
}
