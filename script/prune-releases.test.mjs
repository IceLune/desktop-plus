import { test } from 'node:test'
import assert from 'node:assert/strict'
import { oldTags, prune } from './prune-releases.mjs'

const env = {
  GITHUB_REPOSITORY: 'IceLune/desktop-plus',
  GITHUB_REF: 'refs/heads/main',
  CANDIDATE: 'current',
  VERSION: '1.0.15',
}
const old = { tag_name: 'custom-v1.0.9', id: 9, published_at: '2026-12-01' }
const latest = { ...old, tag_name: 'custom-v1.0.15', id: 15 }

test('keep latest, higher versions, drafts, prereleases and unrelated tags', () => {
  const releases = [
    old,
    latest,
    { ...old, tag_name: 'custom-v1.0.10', draft: true },
    { ...old, tag_name: 'custom-v1.0.11', prerelease: true },
    { ...old, tag_name: 'custom-v1.0.12', immutable: true },
  ]
  assert.deepEqual(
    oldTags(
      latest.tag_name,
      releases,
      [
        'v1.0.1',
        'custom-v1.0.1-beta',
        'custom-v1.0.13',
        'custom-v1.0.14',
        'custom-v1.0.16',
        'custom-v2.0.0',
      ],
      tag => tag === 'custom-v1.0.14'
    ),
    [
      { tag: old.tag_name, id: 9 },
      { tag: 'custom-v1.0.14', id: undefined },
    ]
  )
})

function simulate(changes, options = {}) {
  return prune(env, (cmd, ...args) => {
    if (args[0] === 'ls-remote')
      return 'current\trefs/tags/custom-v1.0.15\nprevious\trefs/tags/custom-v1.0.9'
    if (args[0] === 'push') {
      changes.push(args)
      return ''
    }
    if (args.includes('DELETE')) {
      if (options.fail) throw new Error('delete refused')
      changes.push(args.at(-1))
      return ''
    }
    if (args[1].endsWith('/latest'))
      return JSON.stringify(options.latest || latest)
    if (args.includes('--paginate')) return JSON.stringify([[latest], [old]])
    if (args[1].endsWith('/9')) return JSON.stringify(old)
    throw new Error('unexpected call')
  })
}

test('delete the older release before deleting its exact tag', () => {
  const changes = []
  assert.deepEqual(simulate(changes), [old.tag_name])
  assert.deepEqual(changes, [
    'repos/IceLune/desktop-plus/releases/9',
    [
      'push',
      '--force-with-lease=refs/tags/custom-v1.0.9:previous',
      'origin',
      ':refs/tags/custom-v1.0.9',
    ],
  ])
})

test('stop on a different Latest or failed release deletion', () => {
  for (const options of [{ latest: old }, { fail: true }]) {
    const changes = []
    assert.throws(() => simulate(changes, options))
    assert.deepEqual(changes, [])
  }
})
