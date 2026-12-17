import { execFileSync, spawnSync } from 'node:child_process'

function git(...args) {
  try {
    return execFileSync('git', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
    }).trim()
  } catch (error) {
    if (error.code) console.error(error.message)
    process.exit(error.status || 1)
  }
}

// Inspect a potential merge without switching branches or modifying the index.
const target = 'upstream/main'
const remote = 'https://github.com/desktop-plus/desktop-plus.git'
if (git('branch', '--show-current') !== 'feature/i18n') {
  console.error('请在 feature/i18n 分支运行此命令。')
  process.exit(1)
}

git('fetch', '--no-tags', remote, 'refs/heads/main:refs/remotes/' + target)
const incoming = git('rev-list', '--count', 'HEAD..' + target)
console.log(
  '上游版本',
  git('rev-parse', '--short', target),
  '待同步提交',
  incoming
)
if (incoming === '0') process.exit(0)

console.log(git('log', '-10', '--oneline', 'HEAD..' + target))
console.log(git('diff', '--shortstat', 'HEAD...' + target))
const result = spawnSync(
  'git',
  ['merge-tree', '--write-tree', 'HEAD', target],
  {
    encoding: 'utf8',
  }
)
if (result.status !== 0) {
  console.error(result.error?.message || result.stderr || result.stdout)
  process.exit(1)
}
console.log(
  '未发现合并冲突。请在工作区干净时按 docs/technical/i18n.md 合并并检查译文。'
)
