import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

function api(...args) {
  return execFileSync('gh', ['api', '--allow-escape-sequences', ...args], {
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  })
}

// Job-level continue-on-error can make the whole run look successful.
function failedLog(request, root, env) {
  const run =
    root + '/runs/' + env.GITHUB_RUN_ID + '/attempts/' + env.GITHUB_RUN_ATTEMPT
  const { jobs } = JSON.parse(request(run + '/jobs'))
  const failed = jobs.find(job =>
    job.steps?.some(s => s.conclusion === 'failure')
  )
  if (!failed) return ''
  return request(root + '/jobs/' + failed.id + '/logs').slice(-12000)
}

export function updateSchedule(env, request = api) {
  const root = 'repos/' + env.GITHUB_REPOSITORY + '/actions'
  const workflow = root + '/workflows/watch-upstream.yml'
  if (env.GITHUB_EVENT_NAME === 'workflow_dispatch') {
    if (JSON.parse(request(workflow)).state === 'active')
      return '每日检查已启用。'
    request('--method', 'PUT', workflow + '/enable')
    return '手动正式版已发布，已恢复每日上游检查。'
  }
  if (env.GITHUB_EVENT_NAME !== 'schedule') throw new Error('不支持的触发方式')
  if (env.BLOCKED !== 'true') {
    let log = ''
    try {
      log = failedLog(request, root, env)
    } catch {
      console.warn('无法读取失败日志，按发布阻塞处理。')
    }
    if (
      !log.includes('预检发现冲突') &&
      /ETIMEDOUT|ECONNRESET|EAI_AGAIN|ENETUNREACH|ECONNREFUSED|socket hang up|connection (reset|timed out)|could not resolve host|failed to connect to|TLS handshake timeout|empty reply from server|HTTP(?:\/[\d.]+)? (?:429|50[0234])\b/i.test(
        log
      )
    )
      return '疑似临时网络故障，保留次日检查。'
  }
  request('--method', 'PUT', workflow + '/disable')
  return '已暂停每日上游检查。通过「Windows 构建与发布」成功发布正式版后自动恢复。'
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    updateSchedule(process.env) + '\n'
  )
}
