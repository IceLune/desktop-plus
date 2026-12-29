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
      /^(\.github\/|\.gitmodules$|app\/custom\.json$|script\/(check-upstream|prepare-upstream|upstream-schedule|prune-releases|release-base|upstream-diff|i18n)\.mjs$)/i.test(
        path
      )
    )
  )
    return '上游修改了工作流、检查脚本、子模块配置或版本文件，需要人工复核'
}

export function nextConfig(config, latest, upstream) {
  const match = /^(\d+\.\d+)\.(\d+)$/.exec(config.version)
  if (!match || (latest !== 'none' && latest !== 'custom-v' + config.version)) {
    throw new Error('当前版本与 Latest 不一致，停止自动升版')
  }
  const revision = upstream.slice(0, 12)
  return {
    ...config,
    version: match[1] + '.' + (Number(match[2]) + 1),
    releaseNotes: 'Synced Desktop Plus main at ' + revision + '.',
    releaseNotesZh: '同步 Desktop Plus 上游 main 分支，提交 ' + revision + '。',
  }
}

export function manualConfig(config, latest, version, notes) {
  const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
  if (
    !stable.test(version) ||
    !stable.test(config.version) ||
    (latest !== 'none' && latest !== 'custom-v' + config.version)
  )
    throw new Error('请填写三段式版本号，并确认当前版本与 Latest 一致')
  const parts = version.split('.').map(Number)
  const previous = config.version.split('.').map(Number)
  const first = parts.findIndex((n, i) => n !== previous[i])
  if (parts.some(n => n > 65535) || first < 0 || parts[first] < previous[first])
    throw new Error('版本号必须高于当前版本，每段不超过 65535')
  const text = notes.replaceAll('\\n', '\n').trim()
  if (!text) throw new Error('发布正式版必须填写更新说明')
  return { ...config, version, releaseNotes: text, releaseNotesZh: text }
}

function prepare() {
  const git = (...args) =>
    execFileSync('git', args, { encoding: 'utf8' }).trim()
  const head = git('rev-parse', 'HEAD')
  const config = JSON.parse(git('show', 'HEAD:app/custom.json'))
  const parents = ['-p', head]
  let next
  if (process.argv.includes('--manual')) {
    next = manualConfig(
      config,
      process.env.LATEST_TAG,
      process.env.RELEASE_VERSION.trim(),
      process.env.RELEASE_NOTES
    )
    git('read-tree', head)
  } else {
    const report = JSON.parse(
      readFileSync('coverage/upstream-report.json', 'utf8')
    )
    const reason = blocker(report)
    if (reason) {
      if (report.incoming) {
        appendFileSync(process.env.GITHUB_OUTPUT, 'blocked=true\n')
      }
      appendFileSync(
        process.env.GITHUB_STEP_SUMMARY,
        '\n暂停自动发布：' + reason + '\n'
      )
      return
    }
    const { upstream } = report
    if (
      report.head !== head ||
      upstream !== git('rev-parse', 'refs/remotes/upstream/main')
    )
      throw new Error('预检提交已变化')
    next = nextConfig(config, process.env.LATEST_TAG, upstream)
    parents.push('-p', upstream)
    // Keep upstream files out of the trusted working tree.
    git('read-tree', git('merge-tree', '--write-tree', head, upstream))
  }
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
    ...parents,
    '-m',
    'Release Desktop Plus Custom ' + next.version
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
