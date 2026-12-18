import assert from 'node:assert'
import { it } from 'node:test'
import { join } from 'path'
import * as React from 'react'
import { render, screen, fireEvent } from '../../helpers/ui/render'
import { CommitMessageSettings } from '../../../src/ui/preferences/commit-message-settings'
import {
  getFilterCommitDiff,
  setFilterCommitDiff,
} from '../../../src/lib/copilot/commit-message-mode'

it('defaults to filtering, switches both ways and shows the instruction paths', async t => {
  const home = join(__dirname, 'missing-home')
  const repo = join(__dirname, '../../../..')
  const getDirectory = async () => home
  const key = 'copilot-filter-commit-diff'
  const previous = localStorage.getItem(key)
  t.after(() => {
    if (previous === null) {
      localStorage.removeItem(key)
    } else {
      localStorage.setItem(key, previous)
    }
  })
  localStorage.removeItem(key)
  assert.strictEqual(getFilterCommitDiff(), true)
  const settings = () => (
    <CommitMessageSettings
      getCopilotBaseDirectory={getDirectory}
      repositoryPath={repo}
      filtered={getFilterCommitDiff()}
      onChange={setFilterCommitDiff}
    />
  )
  const { rerender } = render(settings())
  const select = screen.getByRole('combobox')
  fireEvent.change(select, { target: { value: 'full' } })
  assert.strictEqual(getFilterCommitDiff(), false)
  rerender(settings())
  fireEvent.change(select, { target: { value: 'filtered' } })
  assert.strictEqual(getFilterCommitDiff(), true)
  assert.ok(await screen.findByText(join(home, 'copilot-instructions.md')))
  assert.ok(screen.getByText(join(repo, '.github', 'copilot-instructions.md')))
  assert.ok(await screen.findByText('File not found'))
  assert.ok(await screen.findByText('Show in folder'))
  assert.strictEqual(
    screen.getAllByRole('button', { name: 'Copy File Path' }).length,
    2
  )
})
