import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { createTempDirectory } from '../app/test/helpers/temp'
import { findElectronArchive, windowsElectronOptions } from './electron-archive'

const file = 'electron-v1.0.0-win32-x64.zip'
const sha = createHash('sha256').update('verified').digest('hex')

test('only uses an exact, checksum-verified Electron archive across mirrors', async t => {
  const root = await createTempDirectory(t)
  const mirror = join(root, 'mirror')
  await mkdir(mirror)
  await writeFile(join(mirror, file.replace('x64', 'arm64')), 'verified')
  assert.equal(await findElectronArchive(root, file, sha), undefined)
  await writeFile(join(mirror, file), 'partial')
  assert.equal(await findElectronArchive(root, file, sha), undefined)
  const other = join(root, 'another-mirror')
  await mkdir(other)
  await writeFile(join(other, file), 'verified')
  assert.equal(await findElectronArchive(root, file, sha), other)
})

test('missing cache falls back to a bounded, checksum-verified download', async t => {
  const before = process.env.electron_config_cache
  t.after(() => {
    if (before === undefined) {
      delete process.env.electron_config_cache
    } else {
      process.env.electron_config_cache = before
    }
  })
  process.env.electron_config_cache = join(
    await createTempDirectory(t),
    'missing'
  )
  const { download } = await windowsElectronOptions('x64')
  assert.ok(download)
  assert.ok(download.downloadOptions.signal instanceof AbortSignal)
  assert.ok(
    Object.keys(download.checksums).some(key => key.endsWith('-win32-x64.zip'))
  )
})
