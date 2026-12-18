import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { blocker, nextConfig } from './prepare-upstream.mjs'

const clean = {
  incoming: 1,
  files: ['app/src/ui/a.ts'],
  messages: [],
  conflicts: [],
}
test('only clean updates pass preflight', () => {
  assert.equal(blocker(clean), undefined)
  for (const change of [
    { incoming: 0 },
    { messages: [{ added: [{ inCatalog: false }] }] },
    { conflicts: ['app/src/ui/a.ts'] },
    { files: ['.github/workflows/watch-upstream.yml'] },
    { files: ['app/custom.json'] },
  ])
    assert.ok(blocker({ ...clean, ...change }))
})

test('never replace a pending manual version', () => {
  assert.throws(() =>
    nextConfig({ version: '1.2.4' }, 'custom-v1.2.3', 'abcdef')
  )
})

test('verified bundle contains a two-parent merge without changing custom', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'custom-candidate-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const git = (...args) =>
    execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  git('init', '-q', '-b', 'custom')
  git('config', 'user.email', 'test@example.invalid')
  git('config', 'user.name', 'Test')
  git('config', 'commit.gpgsign', 'false')
  mkdirSync(join(cwd, 'app'))
  writeFileSync(join(cwd, 'app/custom.json'), '{"version":"1.2.9"}')
  git('add', 'app/custom.json')
  git('commit', '-qm', 'base')
  git('checkout', '-qb', 'upstream-test')
  writeFileSync(join(cwd, 'upstream.txt'), 'new')
  git('add', 'upstream.txt')
  git('commit', '-qm', 'upstream')
  const upstream = git('rev-parse', 'HEAD')
  git('update-ref', 'refs/remotes/upstream/main', upstream)
  git('checkout', '-q', 'custom')
  git('commit', '--allow-empty', '-qm', 'local')
  const head = git('rev-parse', 'HEAD')
  mkdirSync(join(cwd, 'coverage'))
  writeFileSync(
    join(cwd, 'coverage/upstream-report.json'),
    JSON.stringify({ ...clean, upstream, head })
  )
  const output = join(cwd, 'outputs')
  execFileSync(
    process.execPath,
    [join(import.meta.dirname, 'prepare-upstream.mjs')],
    {
      cwd,
      env: {
        ...process.env,
        LATEST_TAG: 'custom-v1.2.9',
        RUNNER_TEMP: cwd,
        GITHUB_OUTPUT: output,
      },
    }
  )
  const commit = git('rev-parse', 'auto-candidate')
  assert.equal(git('rev-parse', 'custom'), head)
  assert.equal(git('rev-parse', commit + '^1'), head)
  assert.equal(git('rev-parse', commit + '^2'), upstream)
  assert.equal(
    JSON.parse(git('show', commit + ':app/custom.json')).version,
    '1.2.10'
  )
  assert.equal(git('show', commit + ':upstream.txt'), 'new')
  assert.ok(readFileSync(output, 'utf8').includes('candidate=' + commit))
  git('bundle', 'verify', 'candidate.bundle')
})
