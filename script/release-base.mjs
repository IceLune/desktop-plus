import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { appendFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

function api(...args) {
  return JSON.parse(
    execFileSync('gh', ['api', ...args], {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    })
  )
}

export function releaseBase(repo, request = api) {
  const endpoint = 'repos/' + repo + '/releases'
  // Only a successful, complete listing can establish that no stable release exists.
  const pages = request(endpoint + '?per_page=100', '--paginate', '--slurp')
  assert.ok(Array.isArray(pages) && pages.length && pages.every(Array.isArray))
  const stable = pages.flat().filter(r => !r.draft && !r.prerelease)
  if (!stable.length) return null
  const latest = request(endpoint + '/latest')
  assert.ok(Number.isSafeInteger(latest.id) && latest.published_at)
  assert.match(latest.tag_name, /^custom-v\d+\.\d+\.\d+$/)
  assert.ok(
    stable.some(r => r.id === latest.id && r.tag_name === latest.tag_name)
  )
  return latest
}

function baseKey(release) {
  return release ? release.id + ':' + release.tag_name : 'none'
}

export function verifyBase(release, expected) {
  const key = baseKey(release)
  assert.equal(key, expected, '上一正式版已变化，请重新运行发布流程')
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const release = releaseBase(process.env.GITHUB_REPOSITORY)
  if (process.argv.includes('--prepare')) {
    const key = baseKey(release)
    appendFileSync(process.env.GITHUB_OUTPUT, 'base=' + key + '\n')
    console.log(release?.tag_name ?? 'none')
  } else {
    verifyBase(release, process.env.RELEASE_BASE)
    if (process.argv.includes('--build')) {
      if (release) {
        writeFileSync(
          join(process.env.RUNNER_TEMP, 'latest-release.json'),
          JSON.stringify(release)
        )
      } else {
        appendFileSync(
          process.env.GITHUB_STEP_SUMMARY,
          '没有已发布的正式版。保留全新安装、同版本覆盖安装及模拟增量测试，跳过跨版本升级和实际增量测量。\n'
        )
      }
    }
  }
}
