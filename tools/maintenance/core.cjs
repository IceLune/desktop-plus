const { execFile, spawn } = require('node:child_process')
const { promisify } = require('node:util')
const fs = require('node:fs/promises')
const path = require('node:path')
const exec = promisify(execFile)
const repo = 'IceLune/desktop-plus'
const github = 'https://github.com/' + repo
const links = {
  repo: github + '/tree/custom',
  daily: github + '/actions/workflows/watch-upstream.yml',
  draft: github + '/actions/workflows/custom-release.yml',
  releases: github + '/releases',
}
const installedCli =
  process.platform === 'win32' && process.env.ProgramFiles
    ? path.join(process.env.ProgramFiles, 'GitHub CLI', 'gh.exe')
    : null
const gh =
  installedCli && require('node:fs').existsSync(installedCli)
    ? installedCli
    : 'gh'
function workflow(task) {
  return [
    gh,
    'workflow',
    'run',
    'custom-release.yml',
    '--repo',
    repo,
    '--ref',
    'custom',
    '-f',
    'task=' + task,
  ]
}
const jobs = {
  check: ['node', 'script/check-upstream.mjs'],
  sync: ['node', 'script/check-upstream.mjs', '--sync'],
  scan: ['node', 'script/i18n.mjs', '--check', '--report'],
  test: ['npm', 'run', 'i18n:test'],
  preview: ['npm', 'run', 'build:preview'],
  draft: workflow('创建发布草稿'),
  verify: workflow('复验已有草稿'),
}

async function report(file) {
  try {
    const [text, stat] = await Promise.all([
      fs.readFile(file, 'utf8'),
      fs.stat(file),
    ])
    return { ...JSON.parse(text), time: stat.mtimeMs }
  } catch (error) {
    if (error.code === 'ENOENT') return null
    if (error instanceof SyntaxError) return null
    throw new Error(
      '无法读取报告 ' + path.basename(file) + '，请检查文件内容。'
    )
  }
}
async function snapshot(cwd) {
  async function git(...args) {
    const r = await exec('git', args, {
      cwd,
      windowsHide: true,
      maxBuffer: 16 * 1024 * 1024,
    })
    return r.stdout.trimEnd()
  }
  const [branch, head, status, merge, up, scan, config, cli] =
    await Promise.all([
      git('branch', '--show-current'),
      git('rev-parse', 'HEAD'),
      git(
        'status',
        '--porcelain=v1',
        '--no-renames',
        '-z',
        '--ignore-submodules=none'
      ),
      git('rev-parse', '--verify', '-q', 'MERGE_HEAD').catch(() => ''),
      report(path.join(cwd, 'coverage/upstream-report.json')),
      report(path.join(cwd, 'coverage/i18n-report.json')),
      fs.readFile(path.join(cwd, 'app/custom.json'), 'utf8'),
      exec(gh, ['--version'], { cwd, windowsHide: true }).then(
        () => true,
        () => false
      ),
    ])
  const changes = status
    .split('\0')
    .filter(Boolean)
    .map(row => ({ code: row.slice(0, 2), file: row.slice(3) }))
  const current = !!up && up.head === head && branch === 'custom'
  const compare =
    current &&
    /^[a-f0-9]{40}$/.test(up.base) &&
    /^[a-f0-9]{40}$/.test(up.upstream)
      ? 'https://github.com/desktop-plus/desktop-plus/compare/' +
        up.base +
        '...' +
        up.upstream
      : null
  return {
    branch,
    head,
    changes,
    merge,
    up,
    scan,
    current,
    compare,
    cli,
    version: JSON.parse(config).version,
  }
}
function syncBlock(state) {
  if (state.branch !== 'custom') return '请先切换到 custom 分支。'
  if (state.merge) return '正在合并，请先完成或放弃合并。'
  if (state.changes.length) return '请先提交或暂存到 stash，再同步上游。'
  if (!state.current) return '请先检查上游更新。'
  if (state.up.conflicts.length) return '预检发现冲突，请查看冲突文件。'
  if (!state.up.incoming) return '暂无待同步提交。'
  return ''
}
function run(cwd, action, log) {
  if (!Object.hasOwn(jobs, action)) throw new Error('未知操作')
  let [file, ...args] = jobs[action]
  // Only fixed npm script names are passed to cmd on Windows.
  if (file === 'npm' && process.platform === 'win32') {
    file = process.env.ComSpec || 'cmd.exe'
    args = ['/d', '/s', '/c', 'npm.cmd', ...args]
  }
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, {
      cwd,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        GIT_TERMINAL_PROMPT: '0',
        GH_PROMPT_DISABLED: '1',
        NO_COLOR: '1',
      },
    })
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding('utf8')
      stream.on('data', log)
    }
    child.on('error', reject)
    child.on('close', code => resolve(code ?? 1))
  })
}
module.exports = { links, jobs, snapshot, syncBlock, run }
