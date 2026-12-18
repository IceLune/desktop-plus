import assert from 'node:assert/strict'
import { it } from 'node:test'
import { readFile, writeFile } from 'fs/promises'
import { join } from 'path'
import { seed, request, rawGit, indexPath } from '../../helpers/assisted-commit'
import {
  getFilesDiffText,
  getWorkingDirectoryDiff,
} from '../../../src/lib/git/diff'
import { buildCommitContext } from '../../../src/lib/git/commit-message-context'
import {
  DiffSelection,
  DiffSelectionType,
  DiffType,
} from '../../../src/models/diff'

it('limits patch reads and groups overflow paths', async () => {
  const files = Array.from({ length: 2000 }, (_, i) => ({
    path: 'Assets/Shop' + i + '.cs',
    status: 'M',
    added: '12',
    removed: '4',
  }))
  let reads = 0
  const text = await buildCommitContext(files, async () => {
    reads++
    return 'a'.repeat(12000)
  })
  assert.ok(text.length <= 40000)
  assert.ok(reads > 0 && reads <= 20)
  assert.match(text, /Additional paths omitted/)
  assert.match(text, /excerpt truncated/)
})

it('reads selected text, skips bulk assets and keeps the real index in both modes', async t => {
  const repo = await seed(t, {
    'Other.cs': 'before\n',
    'Old.cs': 'move only\n',
    'Player.cs': 'old\n',
  })
  await writeFile(join(repo.path, 'Other.cs'), 'unselected secret\n')
  await rawGit(repo, ['add', 'Other.cs'])
  await rawGit(repo, ['mv', 'Old.cs', 'New.cs'])
  await writeFile(join(repo.path, 'Player.cs'), 'selected change\n')
  await writeFile(
    join(repo.path, 'Town.unity'),
    'bulk scene data\n'.repeat(3000)
  )
  await writeFile(join(repo.path, 'Town.unity.meta'), 'generated metadata\n')
  await writeFile(join(repo.path, 'binary'), Buffer.from([0, 1, 2]))
  const { files } = await request(repo, [
    'New.cs',
    'Player.cs',
    'Town.unity',
    'Town.unity.meta',
    'binary',
  ])
  const index = await indexPath(repo)
  const before = await readFile(index)
  const filtered = await getFilesDiffText(repo, files, undefined, true)
  assert.match(filtered, /selected change/)
  assert.match(filtered, /Old\.cs.*New\.cs/)
  assert.match(filtered, /3000\s+0\s+"Town.unity"/)
  assert.match(filtered, /-\s+-\s+"binary"/)
  assert.doesNotMatch(
    filtered,
    /bulk scene data|generated metadata|unselected secret|move only/
  )
  assert.deepEqual(await readFile(index), before)
  const full = await getFilesDiffText(repo, files)
  assert.match(full, /bulk scene data/)
  assert.match(full, /generated metadata/)
  assert.doesNotMatch(full, /unselected secret/)
  assert.deepEqual(await readFile(index), before)
})

it('bounds single-line JSON larger than the old 10 MiB limit', async t => {
  const repo = await seed(t, { file: 'base\n' })
  await writeFile(
    join(repo.path, 'large.json'),
    JSON.stringify({ key: 'x'.repeat(11 * 1024 * 1024) })
  )
  const { files } = await request(repo)
  const result = await getFilesDiffText(repo, files, undefined, true)
  assert.ok(result.length < 8500)
  assert.match(result, /excerpt truncated/)
  assert.match(result, /"key"/)
  await assert.rejects(getFilesDiffText(repo, files), /Diff is too large/)
})

it('does not send unselected lines in either mode', async t => {
  const lines = Array.from({ length: 40 }, (_, i) => 'line ' + i + '\n')
  const repo = await seed(t, { 'a.cs': lines.join('') })
  lines[2] = 'include this\n'
  lines[32] = 'secret content\n'
  await writeFile(join(repo.path, 'a.cs'), lines.join(''))
  const [file] = (await request(repo)).files
  const diff = await getWorkingDirectoryDiff(repo, file)
  assert.equal(diff.kind, DiffType.Text)
  const hunk = diff.hunks[0]
  const selected = file.withSelection(
    DiffSelection.fromInitialSelection(
      DiffSelectionType.None
    ).withRangeSelection(hunk.unifiedDiffStart, hunk.lines.length, true)
  )
  for (const mode of [true, false]) {
    const text = await getFilesDiffText(repo, [selected], undefined, mode)
    assert.match(text, /include this/)
    assert.doesNotMatch(text, /secret content/)
  }
})
