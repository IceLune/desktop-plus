import assert from 'node:assert/strict'
import { test } from 'node:test'
import { diffMessages } from './upstream-diff.mjs'

test('shows new and replaced labels without reporting moved text or imports', () => {
  const report = diffMessages(
    'app/src/ui/view.tsx',
    "import a from 'old-module'\nconst v = <b title='Open'>Save</b>",
    "import b from 'new-module'\n\nconst v = <b title='Open file'>Save</b>",
    { 'Open file': '打开文件' }
  )
  assert.deepEqual(report.added, [
    { text: 'Open file', lines: [3], count: 1, inCatalog: true },
  ])
  assert.deepEqual(
    report.removed.map(x => x.text),
    ['Open']
  )
})

test('reports added occurrences, JSX text and template strings', () => {
  const report = diffMessages(
    'view.tsx',
    "const a='Save'",
    "const a='Save'; const b='Save'\nconst view=<div>New label</div>\nconst info = `Remove ${count} files`",
    {}
  )
  assert.deepEqual(
    report.added.map(x => x.text),
    ['Save', 'New label', 'Remove {} files']
  )
  assert.equal(report.added[0].count, 1)
  assert.equal(report.added[1].inCatalog, false)
  assert.deepEqual(report.removed, [])
})
