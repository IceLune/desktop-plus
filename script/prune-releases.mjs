import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const repo = 'IceLune/desktop-plus'
const root = 'repos/' + repo
const run = (cmd, ...args) =>
  execFileSync(cmd, args, {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  }).trim()

function version(tag) {
  const match = /^custom-v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(tag)
  return match?.slice(1).map(Number)
}

export function oldTags(current, releases, tags, wasReleased) {
  const latest = version(current)
  assert.ok(latest)
  const candidates = new Set([...releases.map(r => r.tag_name), ...tags])
  const result = []
  for (const tag of candidates) {
    const v = version(tag)
    if (!v) continue
    const i = v.findIndex((n, j) => n !== latest[j])
    if (i < 0 || v[i] >= latest[i]) continue
    const matches = releases.filter(r => r.tag_name === tag)
    if (matches.length > 1) continue
    const [release] = matches
    if (release) {
      if (
        release.draft ||
        release.prerelease ||
        !release.published_at ||
        release.immutable
      )
        continue
    } else if (!wasReleased(tag)) continue
    result.push({ tag, id: release?.id })
  }
  return result
}

export function prune(env, exec = run) {
  assert.equal(env.GITHUB_REPOSITORY, repo)
  assert.equal(env.GITHUB_REF, 'refs/heads/main')
  const current = 'custom-v' + env.VERSION
  assert.ok(version(current))
  const git = (...args) => exec('git', ...args)
  const api = (...args) => exec('gh', 'api', ...args)
  const checkLatest = () => {
    const latest = JSON.parse(api(root + '/releases/latest'))
    assert.equal(latest.tag_name, current)
    assert.ok(latest.published_at && !latest.draft && !latest.prerelease)
  }
  checkLatest()
  const releases = JSON.parse(
    api(root + '/releases?per_page=100', '--paginate', '--slurp')
  ).flat()
  const tags = new Map()
  for (const line of git(
    'ls-remote',
    '--tags',
    '--refs',
    'origin',
    'refs/tags/custom-v*'
  ).split('\n')) {
    const [sha, ref] = line.split('\t')
    if (ref) tags.set(ref.slice('refs/tags/'.length), sha)
  }
  assert.equal(tags.get(current), env.CANDIDATE)
  // A manually removed release can leave its original workflow tag behind.
  const historical = tag => {
    const sha = tags.get(tag)
    return (
      git('log', '-1', '--format=%s', sha) ===
        'Release Desktop Plus Custom ' + tag.slice(8) &&
      git('merge-base', sha, env.CANDIDATE) === sha &&
      JSON.parse(git('show', sha + ':app/custom.json')).version === tag.slice(8)
    )
  }
  const removed = []
  for (const { tag, id } of oldTags(
    current,
    releases,
    tags.keys(),
    historical
  )) {
    checkLatest()
    if (id !== undefined) {
      const release = JSON.parse(api(root + '/releases/' + id))
      assert.equal(release.tag_name, tag)
      assert.ok(
        release.published_at &&
          !release.draft &&
          !release.prerelease &&
          !release.immutable
      )
      api('--method', 'DELETE', root + '/releases/' + id)
    }
    if (tags.has(tag)) {
      const ref = 'refs/tags/' + tag
      // Reject deletion if another process has moved this tag.
      git(
        'push',
        '--force-with-lease=' + ref + ':' + tags.get(tag),
        'origin',
        ':' + ref
      )
    }
    removed.push(tag)
    console.log('已清理 ' + tag)
  }
  return removed
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const removed = prune(process.env)
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    '清理旧正式版及标签：' + (removed.join('、') || '无需清理') + '\n'
  )
}
