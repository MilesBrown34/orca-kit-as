// Items: every drawn part of the HUD has an id, and `hideItems` switches any of them off (README: Items).
// The drawing asks `shows(cfg, id)` where each item is drawn; this file holds the helpers that work on whole pieces.
import type { Config } from './config'
import { C, Scr } from './cells'
import type { Chip } from './layout'

/** Whether an item is drawn: every item is on unless its id is in `hideItems`. */
export const shows = (cfg: Config, id: string): boolean => !cfg.hide.has(id)

/** The item a chip belongs to: the mode chip, the session count, the live version, an alert, else a program chip. */
export function chipItem(c: Chip): string {
  if (c.press === 'quiet' || /^ (WORK|QUIET)\b/.test(c.label)) return 'work-mode'
  if (/^ \d+ sessions $/.test(c.label)) return 'count'
  if (/^ live /.test(c.label)) return 'live'
  if (c.bg === C.rD || c.bg === C.aD) return 'warnings'
  return 'apps'
}

/** Drops switched-off meters: CPU/RAM/WIN/GPU/VRAM by name, the first disk as `disk`, any other as `disk2`. */
export function keepMeters<M extends { label: string }>(cfg: Config, out: M[]): void {
  const STD: Record<string, string> = { CPU: 'cpu', RAM: 'ram', WIN: 'win', GPU: 'gpu', VRAM: 'vram' }
  let firstDisk = true
  const keep = out.filter(m => shows(cfg, STD[m.label] ?? (firstDisk ? ((firstDisk = false), 'disk') : 'disk2')))
  out.length = 0
  out.push(...keep)
}

/** The account dot takes the row's first two columns; switched off, the row is drawn two wider and those columns are cut. */
export const dotCut = (cfg: Config): number => (shows(cfg, 'dot') ? 0 : 2)

/** The row without its first `dotCut` columns. */
export function dotOff(s: Scr, cfg: Config): Scr {
  const n = dotCut(cfg)
  if (n === 0) return s
  const out = new Scr(s.w - n, s.h)
  for (let y = 0; y < s.h; y++) out.cells[y] = s.cells[y]!.slice(n)
  return out
}
