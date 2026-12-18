import { execFileSync, spawnSync } from 'node:child_process'
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { diffMessages } from './upstream-diff.mjs'

function git(...args) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'inherit'],
  })
}

const sync = process.argv.includes('--sync')
const target = 'refs/remotes/upstream/main'
const remote = 'https://github.com/desktop-plus/desktop-plus.git'
if (git('branch', '--show-current').trim() !== 'custom') {
  throw new Error('请在 custom 分支运行此命令。')
}
if (sync) {
  const state = [
    'MERGE_HEAD',
    'CHERRY_PICK_HEAD',
    'REVERT_HEAD',
    'rebase-apply',
    'rebase-merge',
    'sequencer',
  ]
  if (
    git('status', '--porcelain', '--ignore-submodules=none') ||
    state.some(name => existsSync(git('rev-parse', '--git-path', name).trim()))
  ) {
    throw new Error('工作区不干净，或有 Git 操作未结束。未执行合并。')
  }
}

git('fetch', '--no-tags', remote, 'refs/heads/main:' + target)
const head = git('rev-parse', 'HEAD').trim()
const upstream = git('rev-parse', target).trim()
const base = git('merge-base', head, upstream).trim()
const incoming = Number(git('rev-list', '--count', head + '..' + upstream))
const files = git('diff', '--no-renames', '--name-only', '-z', base, upstream)
  .split('\0')
  .filter(Boolean)
const catalog = JSON.parse(readFileSync('app/src/lib/i18n/zh-CN.json', 'utf8'))
const messages = []
const paths = new Set(
  git('ls-tree', '-r', '--name-only', '-z', base, 'app/src').split('\0')
)
const next = new Set(
  git('ls-tree', '-r', '--name-only', '-z', upstream, 'app/src').split('\0')
)
for (const file of files) {
  if (!/^app\/src\/.*\.tsx?$/.test(file)) continue
  const before = paths.has(file) ? git('show', base + ':' + file) : ''
  const after = next.has(file) ? git('show', upstream + ':' + file) : ''
  const delta = diffMessages(file, before, after, catalog)
  if (delta.added.length || delta.removed.length) messages.push(delta)
}
const result = spawnSync(
  'git',
  ['merge-tree', '--write-tree', '--name-only', head, upstream],
  { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }
)
if (result.status !== 0 && result.status !== 1)
  throw result.error ?? new Error(result.stderr)
const conflicts =
  result.status === 1
    ? result.stdout
        .split(/\r?\n\r?\n/)[0]
        .split(/\r?\n/)
        .slice(1)
    : []
const added = messages.flatMap(m => m.added)
const summary = [
  '上游 main 待同步提交 ' +
    incoming +
    '，变更文件 ' +
    files.length +
    '，冲突文件 ' +
    conflicts.length,
  '英文候选新增 ' +
    added.length +
    '，其中词库未收录 ' +
    added.filter(x => !x.inCatalog).length +
    '，移除 ' +
    messages.flatMap(m => m.removed).length,
  'https://github.com/desktop-plus/desktop-plus/compare/' +
    base +
    '...' +
    upstream,
  '详细报告见 coverage/upstream-report.json',
].join('\n\n')
mkdirSync('coverage', { recursive: true })
writeFileSync(
  'coverage/upstream-report.json',
  JSON.stringify(
    { head, base, upstream, incoming, files, conflicts, messages },
    null,
    2
  ) + '\n'
)
console.log(summary)
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n')
if (!incoming) process.exit(0)
console.log(git('log', '-10', '--oneline', head + '..' + upstream))
if (result.status !== 0) {
  console.error(result.stdout)
  throw new Error('预检发现冲突，未执行合并。')
}
if (!sync) {
  console.log(
    '未发现冲突。运行 npm run upstream:sync 可合并到工作区，供检查后提交。'
  )
  process.exit(0)
}
git('merge', '--no-ff', '--no-commit', upstream)
console.log(
  '已合并到工作区，尚未提交或推送。请检查 git status 和翻译报告。放弃可运行 git merge --abort。'
)
const check = spawnSync(
  process.execPath,
  ['script/i18n.mjs', '--check', '--report'],
  { stdio: 'inherit' }
)
process.exitCode = check.status ?? 1
