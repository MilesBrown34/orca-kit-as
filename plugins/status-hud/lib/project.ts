// A project's orchestrator name (its team block) and the short-names file. Pure functions; lib/groups.ts reads the files.

/** The orchestrator's name in a project's team block (`seat:`); '' when the overlay names none. */
export function seatFromOverlay(overlay: string): string {
  return /^[ \t]+seat:[ \t]*([A-Za-z0-9_-]+)/m.exec(overlay)?.[1] ?? ''
}

/**
 * The short-names file: one `<project folder> <short name>` per line, `#` comments and blank lines skipped.
 * A project listed twice, or a line that is not exactly two words, refuses the whole file with the line numbers:
 * a guess between two names would be wrong half the time.
 */
export function parseProjectNames(text: string): { names: Record<string, string>; error: string } {
  const names: Record<string, string> = {}
  const at: Record<string, number> = {}
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const t = (lines[i] ?? '').replace(/#.*/, '').trim()
    if (t === '') continue
    const w = t.split(/\s+/)
    if (w.length !== 2) return { names: {}, error: `line ${i + 1} needs two words, "<project folder> <short name>", got "${t}"` }
    const [p, n] = w as [string, string]
    if (p in names) return { names: {}, error: `"${p}" is listed twice (lines ${at[p]} and ${i + 1}); keep one` }
    names[p] = n
    at[p] = i + 1
  }
  return { names, error: '' }
}
