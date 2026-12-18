import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export function blocker(report) {
  if (!report.incoming) return '上游没有新提交'
  if (report.messages.some(m => m.added.some(x => !x.inCatalog)))
    return '有词库未收录的候选文案，请查看上游报告'
  if (report.conflicts.length) return '存在合并冲突'
  if (
    report.files.some(path =>
      /^(\.github\/|\.gitmodules$|app\/custom\.json$|script\/(check-upstream|prepare-upstream|upstream-diff|i18n)\.mjs$)/i.test(
        path
      )
    )
  )
    return '上游修改了工作流、检查脚本、子模块配置或版本文件，需要人工复核'
}

export function nextConfig(config, latest, upstream) {
  const match = /^(\d+\.\d+)\.(\d+)$/.exec(config.version)
  if (!match || latest !== 'custom-v' + config.version) {
    throw new Error('当前版本与 Latest 不一致，停止自动升版')
  }
  const revision = upstream.slice(0, 12)
  return {
    ...config,
    version: match[1] + '.' + (Number(match[2]) + 1),
    releaseNotes: 'Updated Desktop Plus to upstream commit ' + revision + '.',
    releaseNotesZh: '同步 Desktop Plus 上游提交 ' + revision + '。',
  }
}

function prepare() {
  const git = (...args) =>
    execFileSync('git', args, { encoding: 'utf8' }).trim()
  const report = JSON.parse(
    readFileSync('coverage/upstream-report.json', 'utf8')
  )
  const reason = blocker(report)
  if (reason) {
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      '\n暂停自动发布：' + reason + '\n'
    )
    return
  }
  const { head, upstream } = report
  if (
    head !== git('rev-parse', 'HEAD') ||
    upstream !== git('rev-parse', 'refs/remotes/upstream/main')
  )
    throw new Error('预检提交已变化')
  const config = JSON.parse(git('show', 'HEAD:app/custom.json'))
  const next = nextConfig(config, process.env.LATEST_TAG, upstream)
  // Build a merge commit without checking out or executing upstream files.
  const tree = git('merge-tree', '--write-tree', head, upstream)
  git('read-tree', tree)
  const blob = execFileSync('git', ['hash-object', '-w', '--stdin'], {
    input: JSON.stringify(next, null, 2) + '\n',
    encoding: 'utf8',
  }).trim()
  git(
    'update-index',
    '--add',
    '--cacheinfo',
    '100644,' + blob + ',app/custom.json'
  )
  const commit = git(
    'commit-tree',
    git('write-tree'),
    '-p',
    head,
    '-p',
    upstream,
    '-m',
    'Sync Desktop Plus ' + upstream.slice(0, 12) + ' for Custom ' + next.version
  )
  git('update-ref', 'refs/heads/auto-candidate', commit)
  git(
    'bundle',
    'create',
    process.env.RUNNER_TEMP + '/candidate.bundle',
    'refs/heads/auto-candidate',
    '^' + head
  )
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    'candidate=' +
      commit +
      '\nversion=' +
      next.version +
      '\nprevious=' +
      config.version +
      '\n'
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  prepare()
