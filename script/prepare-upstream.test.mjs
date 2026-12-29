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
import { blocker, nextConfig, manualConfig } from './prepare-upstream.mjs'

import { releaseBase, verifyBase } from './release-base.mjs'

test('allow a missing stable release only after a successful listing', () => {
  const repo = 'IceLune/desktop-plus'
  assert.equal(
    releaseBase(repo, () => [[]]),
    null
  )
  assert.equal(
    releaseBase(repo, () => [[{ draft: true }], [{ prerelease: true }]]),
    null
  )
  for (const response of [[], null, { message: 'Not Found' }]) {
    assert.throws(() => releaseBase(repo, () => response))
  }
  assert.throws(
    () =>
      releaseBase(repo, () => {
        throw new Error('HTTP 403')
      }),
    /403/
  )
  const stable = {
    id: 42,
    published_at: '2026-12-01',
    tag_name: 'custom-v1.2.9',
  }
  assert.equal(
    releaseBase(repo, path =>
      path.endsWith('/latest') ? stable : [[], [stable]]
    ),
    stable
  )
  assert.throws(
    () =>
      releaseBase(repo, path => {
        if (path.endsWith('/latest')) throw new Error('HTTP 404')
        return [[stable]]
      }),
    /404/
  )
  verifyBase(null, 'none')
  verifyBase(stable, '42:custom-v1.2.9')
  assert.throws(() => verifyBase(stable, 'none'))
  assert.throws(() => verifyBase(null, '42:custom-v1.2.9'))
  assert.throws(() => verifyBase(stable, '41:custom-v1.2.9'))
})

test('manual and scheduled releases use the committed version without Latest', () => {
  const config = { version: '1.0.14' }
  assert.equal(nextConfig(config, 'none', 'abcdef').version, '1.0.15')
  assert.equal(manualConfig(config, 'none', '1.0.16', '更新').version, '1.0.16')
  assert.throws(() => manualConfig(config, 'none', '1.0.14', '更新'))
  assert.throws(() => nextConfig(config, undefined, 'abcdef'))
  assert.throws(() => manualConfig(config, '', '1.0.16', '更新'))
})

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
    { files: ['script/release-base.mjs'] },
  ])
    assert.ok(blocker({ ...clean, ...change }))
})

test('never replace a pending manual version', () => {
  assert.throws(() =>
    nextConfig({ version: '1.2.4' }, 'custom-v1.2.3', 'abcdef')
  )
})

test('manual releases require a newer Windows version and nonblank notes', () => {
  const config = { version: '1.2.9' }
  const create = (v, notes) => manualConfig(config, 'custom-v1.2.9', v, notes)
  for (const v of [
    '1.2.9',
    '1.2.8',
    '1.2',
    '1.02.10',
    'v1.2.10',
    '2.0.65536',
    '1.2.10-beta',
  ]) {
    assert.throws(() => create(v, 'Update'))
  }
  assert.throws(() => create('1.3.0', '   '))
  assert.throws(() => manualConfig(config, 'custom-v1.2.8', '1.3.0', 'update'))
  assert.equal(create('2.0.0', '更新').version, '2.0.0')
})

test('verified bundle contains a two-parent merge without changing main', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'custom-candidate-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const git = (...args) =>
    execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  git('init', '-q', '-b', 'main')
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
  git('checkout', '-q', 'main')
  git('commit', '--allow-empty', '-qm', 'local')
  const head = git('rev-parse', 'HEAD')
  mkdirSync(join(cwd, 'coverage'))
  writeFileSync(
    join(cwd, 'coverage/upstream-report.json'),
    JSON.stringify({ ...clean, upstream, head })
  )
  const output = join(cwd, 'outputs')
  const report = join(cwd, 'coverage/upstream-report.json')
  const original = readFileSync(report)
  for (const incoming of [0, 1]) {
    writeFileSync(
      report,
      JSON.stringify({
        ...clean,
        incoming,
        files: ['.github/workflows/watch-upstream.yml'],
      })
    )
    writeFileSync(output, '')
    execFileSync(
      process.execPath,
      [join(import.meta.dirname, 'prepare-upstream.mjs')],
      {
        cwd,
        env: {
          ...process.env,
          GITHUB_OUTPUT: output,
          GITHUB_STEP_SUMMARY: join(cwd, 'summary'),
        },
      }
    )
    assert.equal(readFileSync(output, 'utf8'), incoming ? 'blocked=true\n' : '')
  }
  writeFileSync(report, original)
  writeFileSync(output, '')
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
  assert.equal(git('rev-parse', 'main'), head)
  assert.equal(git('rev-parse', commit + '^1'), head)
  assert.equal(git('rev-parse', commit + '^2'), upstream)
  assert.equal(
    JSON.parse(git('show', commit + ':app/custom.json')).version,
    '1.2.10'
  )
  assert.equal(git('show', commit + ':upstream.txt'), 'new')
  assert.ok(readFileSync(output, 'utf8').includes('candidate=' + commit))
  git('bundle', 'verify', 'candidate.bundle')
  const manual = join(cwd, 'manual')
  mkdirSync(manual)
  const notes = '## 变更\\n- 修复 "登录" $(echo test)\\n- 更新图标'
  execFileSync(
    process.execPath,
    [join(import.meta.dirname, 'prepare-upstream.mjs'), '--manual'],
    {
      cwd,
      env: {
        ...process.env,
        LATEST_TAG: 'custom-v1.2.9',
        RUNNER_TEMP: manual,
        GITHUB_OUTPUT: join(manual, 'output'),
        RELEASE_VERSION: '1.3.0',
        RELEASE_NOTES: notes,
      },
    }
  )
  assert.equal(git('rev-parse', 'auto-candidate^'), head)
  assert.equal(
    git('diff', '--name-only', head, 'auto-candidate'),
    'app/custom.json'
  )
  const pkg = JSON.parse(git('show', 'auto-candidate:app/custom.json'))
  assert.equal(pkg.version, '1.3.0')
  assert.equal(
    pkg.releaseNotes,
    '## 变更\n- 修复 "登录" $(echo test)\n- 更新图标'
  )
  assert.equal(pkg.releaseNotesZh, pkg.releaseNotes)
  git('bundle', 'verify', 'manual/candidate.bundle')
})
