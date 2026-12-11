// The session's project: the main checkout of its directory, so a sibling in its own worktree counts too. Read once at
// session start; the parts that need it ask repoOf().
import type { Io } from './io'

let repo = ''

/** The main checkout from `git rev-parse --path-format=absolute --git-common-dir` output; '' outside a repo. */
export function repoFromCommonDir(out: string): string {
  const d = out.trim()
  return d.endsWith('/.git') ? d.slice(0, -5) : ''
}

/** Reads and keeps the main checkout of `cwd` ('' outside a repo, or with no directory). */
export async function findRepo(io: Io, cwd: string): Promise<string> {
  const r = cwd ? await io.run(['git', '-C', cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir']) : { exitCode: 1, stdout: '' }
  repo = r.exitCode === 0 ? repoFromCommonDir(r.stdout) : ''
  return repo
}

/** The main checkout found at session start ('' outside a repo). */
export const repoOf = (): string => repo
