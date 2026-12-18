const { test } = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { jobs, snapshot, run, syncBlock } = require('./core.cjs')

test('草稿操作明确选择远端 custom 的对应工作流任务', () => {
  for (const [key, task] of [
    ['draft', '创建发布草稿'],
    ['verify', '复验已有草稿'],
  ]) {
    assert.deepEqual(jobs[key].slice(1), [
      'workflow',
      'run',
      'custom-release.yml',
      '--repo',
      'IceLune/desktop-plus',
      '--ref',
      'custom',
      '-f',
      'task=' + task,
    ])
  }
})

test('拒绝任意命令、非 custom、旧报告和非干净工作区', () => {
  assert.throws(() => run('.', 'status', () => {}))
  const clean = {
    branch: 'custom',
    merge: '',
    changes: [],
    current: true,
    up: { incoming: 1, conflicts: [] },
  }
  assert.equal(syncBlock(clean), '')
  for (const patch of [
    { branch: 'main' },
    { merge: 'abc' },
    { changes: [{}] },
    { current: false },
    { up: { incoming: 0, conflicts: [] } },
    { up: { incoming: 1, conflicts: ['x'] } },
  ]) {
    assert.ok(syncBlock({ ...clean, ...patch }))
  }
})

for (const conflict of [false, true]) {
  test(
    conflict ? '发现冲突，保留原工作区' : '合并到工作区后扫描，不创建提交',
    async t => {
      // Under coverage for TypeScript module resolution and to avoid touching the real worktree.
      const root = path.resolve(__dirname, '../..')
      const parent = path.join(root, 'coverage')
      fs.mkdirSync(parent, { recursive: true })
      const cwd = fs.mkdtempSync(path.join(parent, 'maintenance-test-'))
      t.after(() =>
        fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 3 })
      )
      const git = (...args) =>
        execFileSync('git', args, {
          cwd,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
        }).trim()
      const put = (file, data) => fs.writeFileSync(path.join(cwd, file), data)
      git('init', '-b', 'main')
      git('config', 'user.name', 'Fixture')
      git('config', 'user.email', 'fixture@example.invalid')
      git('config', 'commit.gpgSign', 'false')
      git('config', 'core.hooksPath', 'disabled-hooks')
      git(
        'config',
        'url.' + pathToFileURL(cwd).href + '.insteadOf',
        'https://github.com/desktop-plus/desktop-plus.git'
      )
      fs.mkdirSync(path.join(cwd, 'app/src/lib/i18n'), { recursive: true })
      fs.mkdirSync(path.join(cwd, 'script'))
      for (const file of [
        'script/check-upstream.mjs',
        'script/upstream-diff.mjs',
      ]) {
        fs.copyFileSync(path.join(root, file), path.join(cwd, file))
      }
      put('.gitignore', 'coverage/\n')
      put('app/custom.json', '{"version":"0.0.0"}')
      put('app/src/lib/i18n/zh-CN.json', '{}')
      put('script/i18n.mjs', "console.log('post-merge scan')")
      const file = 'app/src/view.tsx'
      put(file, 'const view=<b>Before</b>\n')
      git('add', '.')
      git('commit', '-m', 'base')
      git('branch', 'custom')
      put(file, 'const view=<b>After</b>\n')
      git('commit', '-am', 'upstream')
      git('switch', 'custom')
      put(conflict ? file : 'local.txt', 'Local\n')
      git('add', '.')
      git('commit', '-m', 'local')
      const before = git('rev-parse', 'HEAD')
      let log = ''
      const result = await run(cwd, 'check', s => {
        log += s
      })
      assert.equal(result, Number(conflict), log)
      const state = await snapshot(cwd)
      assert.equal(state.up.incoming, 1)
      assert.equal(state.up.messages[0].added[0].text, 'After')
      assert.deepEqual(state.up.conflicts, conflict ? [file] : [])
      assert.equal(Boolean(syncBlock(state)), conflict)
      assert.equal(git('status', '--porcelain'), '')
      assert.equal(
        await run(cwd, 'sync', s => {
          log += s
        }),
        Number(conflict),
        log
      )
      assert.equal(git('rev-parse', 'HEAD'), before)
      const after = await snapshot(cwd)
      assert.equal(Boolean(after.merge), !conflict)
      assert.equal(log.includes('post-merge scan'), !conflict)
      if (conflict) assert.equal(git('status', '--porcelain'), '')
      else assert.equal(git('diff', '--cached', '--name-only'), file)
    }
  )
}
