import { expect, test } from 'claude-code/testing'

import { repoFromCommonDir } from '../lib/project'

test('the project is the main checkout, also from inside a worktree', async () => {
  expect(repoFromCommonDir('/home/u/projects/Book Shop/.git\n')).toBe('/home/u/projects/Book Shop')
  expect(repoFromCommonDir('/home/u/projects/x/.git/worktrees/w1\n')).toBe('')
  expect(repoFromCommonDir('')).toBe('')
})
