import type { PluginOptions } from 'claude-code'
import { type ActivityConfig, parseActivity } from './activity'

export type Config = {
  variant: 'band' | 'pane' | 'off'
  /** Items switched off, by id (hideItems; README: Items). */
  hide: Set<string>
  /** The sprite at the top of the pane. */
  paneIcon: 'koi' | 'helmet'
  amberMark: number
  reportMark: number
  flashMs: number
  commitWarnPct: number
  commitCritPct: number
  commitCmd: string
  commitMs: number
  /** Prints the CPU temperature in °C; empty disables it. */
  cpuTempCmd: string
  cpuTempMs: number
  mounts: string[]
  /** Session names that draw the HUD; empty means every session. Hidden sessions still write heartbeats. */
  showForNames: string[]
  statusDir: string
  sessionName: string
  /** Background state, program chips, live version (lib/activity.ts). */
  activity: ActivityConfig
  refreshMs: number
  staleMs: number
  cpuRedLoad: number
  quietFlagFile: string
  quietStatusCmd: string
  quietOnCmd: string
  quietOffCmd: string
  /** The file (relative to the session directory, or absolute) the on/off commands need; the chip is hidden without it. Empty skips the check. */
  quietRequiresFile: string
  /** classic: the upstream band and pane; groups: orchestrator groups, one scrolling list, keys on the border, a PROJECTS column (lib/groups.ts). */
  layout: 'classic' | 'groups'
  /** Short names for the projects key: lines `<project folder> <short name>`; a missing file means full names. */
  projectNamesFile: string
  enlistFlagFile: string
  enlistStatusCmd: string
  enlistOnCmd: string
  enlistOffCmd: string
  /** As quietRequiresFile, for the enlist chip; empty also skips its check for a second machine (KIT_SECOND_HOST or the team block's second_host). */
  enlistRequiresFile: string
  /** KIT_SECOND_HOST from the session's environment (set at session start, never an option): a second machine for every project. */
  secondHostEnv: string
  /** KIT_ENLIST_VIA as the session started with it: this machine IS a second machine, and the command reaches the switch on the main one. */
  enlistViaEnv: string
  /** The pane's explanation lines (the text under the MODE chips) leave the flow: drawn at the pane's bottom, only while the pointer is on a chip that can be pressed. */
  helpOnHover: boolean
}

const num = (v: unknown, d: number, min = 0): number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min ? v : d
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d)

/** Options arrive typed by the manifest, but a hand-edited settings file can hold anything: clamp, never throw. */
export function parseConfig(o: PluginOptions, home: string): Config {
  const variant = str(o.variant, 'band')
  const dir = str(o.statusDir).trim()
  return {
    variant: variant === 'pane' || variant === 'off' ? variant : 'band',
    hide: new Set(str(o.hideItems).split(',').map(s => s.trim().toLowerCase()).filter(Boolean)),
    paneIcon: str(o.paneIcon, 'helmet') === 'koi' ? 'koi' : 'helmet',
    amberMark: num(o.contextAmberMark, 300_000),
    reportMark: num(o.contextReportMark, 350_000),
    flashMs: num(o.flashSeconds, 6) * 1000,
    commitWarnPct: num(o.commitWarnPct, 85),
    commitCritPct: num(o.commitCritPct, 95),
    commitCmd: str(o.commitCmd),
    commitMs: Math.max(5, num(o.commitSeconds, 30)) * 1000,
    cpuTempCmd: str(o.cpuTempCmd),
    cpuTempMs: Math.max(5, num(o.cpuTempSeconds, 15)) * 1000,
    mounts: str(o.mounts, '/').split(',').map(s => s.trim()).filter(Boolean),
    showForNames: str(o.showForNames, 'Orca').split(',').map(s => s.trim()).filter(Boolean),
    statusDir: dir === '' ? `${home}/.claude-status-hud` : dir.replace(/^~(?=\/|$)/, home),
    sessionName: str(o.sessionName).trim(),
    activity: parseActivity(o),
    refreshMs: Math.max(1, num(o.refreshSeconds, 3)) * 1000,
    staleMs: Math.max(10, num(o.staleSeconds, 120)) * 1000,
    cpuRedLoad: num(o.cpuRedLoad, 0),
    quietFlagFile: str(o.quietModeFlagFile).trim().replace(/^~(?=\/|$)/, home),
    quietStatusCmd: str(o.quietModeStatusCmd).trim(),
    quietOnCmd: str(o.quietModeOnCmd).trim(),
    quietOffCmd: str(o.quietModeOffCmd).trim(),
    quietRequiresFile: str(o.quietModeRequiresFile, 'scripts/quiet-mode.sh').trim(),
    layout: str(o.layout, 'classic') === 'groups' ? 'groups' : 'classic',
    projectNamesFile: (str(o.projectNamesFile).trim() || '~/.orcastration-kit/hud-projects.conf').replace(/^~(?=\/|$)/, home),
    enlistFlagFile: str(o.enlistFlagFile).trim().replace(/^~(?=\/|$)/, home),
    enlistStatusCmd: str(o.enlistStatusCmd).trim(),
    enlistOnCmd: str(o.enlistOnCmd).trim(),
    enlistOffCmd: str(o.enlistOffCmd).trim(),
    enlistRequiresFile: str(o.enlistRequiresFile, 'scripts/enlist.sh').trim(),
    secondHostEnv: '',
    enlistViaEnv: '',
    helpOnHover: o.helpOnHover === true,
  }
}
