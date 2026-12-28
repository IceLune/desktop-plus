import { test } from 'node:test'
import assert from 'node:assert/strict'
import { updateSchedule } from './upstream-schedule.mjs'

function simulate(event, blocked, log, state = 'active') {
  const changes = []
  const request = (path, method, url) => {
    if (path === '--method') {
      assert.equal(method, 'PUT')
      changes.push(url.split('/').pop())
    } else if (path.endsWith('/jobs')) {
      return JSON.stringify({
        jobs: [{ id: 5, steps: [{ conclusion: 'failure' }] }],
      })
    } else if (path.endsWith('/5/logs')) {
      return log
    } else {
      assert.ok(path.endsWith('/watch-upstream.yml'))
      return JSON.stringify({ state })
    }
  }
  updateSchedule({ GITHUB_EVENT_NAME: event, BLOCKED: blocked }, request)
  return changes
}

test('pause on blocked changes, conflicts, build or release failures', () => {
  assert.deepEqual(simulate('schedule', 'true', 'ETIMEDOUT'), ['disable'])
  for (const log of ['预检发现冲突', 'error TS1234', 'release failed']) {
    assert.deepEqual(simulate('schedule', '', log), ['disable'])
  }
})

test('keep the next scheduled check after transient failures', () => {
  for (const log of ['ECONNRESET', 'HTTP 503', 'TLS handshake timeout']) {
    assert.deepEqual(simulate('schedule', '', log), [])
  }
})

test('resume only when the release workflow finds the schedule disabled', () => {
  assert.deepEqual(simulate('workflow_dispatch', '', '', 'disabled_manually'), [
    'enable',
  ])
  assert.deepEqual(simulate('workflow_dispatch', '', ''), [])
})
