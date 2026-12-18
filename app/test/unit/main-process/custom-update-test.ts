import assert from 'node:assert/strict'
import { it } from 'node:test'
import { CancellationToken } from 'builder-util-runtime'
import { CustomUpdate } from '../../../src/main-process/custom-update'
import { ICustomUpdate } from '../../../src/models/custom-update'

function fixture() {
  const states: ICustomUpdate[] = []
  let downloads = 0
  let installs = 0
  const info = {
    version: '1.1.0',
    files: [{ size: 500, url: 'test.exe', sha512: 'test' }],
    releaseDate: '',
    path: 'test.exe',
    sha512: 'test',
    releaseNotes: 'Notes',
    releaseNotesZh: '说明',
  }
  const updater = {
    autoDownload: true,
    autoInstallOnAppQuit: true,
    checkForUpdates: async () => ({
      isUpdateAvailable: true,
      updateInfo: info,
      versionInfo: info,
    }),
    downloadUpdate: async () => {
      downloads++
      return ['test.exe']
    },
    quitAndInstall: (silent?: boolean, restart?: boolean) => {
      assert.ok(silent && restart)
      installs++
    },
  }
  const controller = new CustomUpdate(
    updater,
    () => new CancellationToken(),
    s => states.push(s)
  )
  return {
    controller,
    updater,
    state: () => states[states.length - 1],
    counts: () => [downloads, installs],
  }
}

it('checks without downloading and waits for explicit installation in manual mode', async () => {
  const { controller, updater, state, counts } = fixture()
  await controller.run('sync')
  assert.equal(state().phase, 'idle')
  await controller.run('manual')
  assert.equal(updater.autoDownload, false)
  assert.equal(state().phase, 'available')
  assert.equal(state().notesZh, '说明')
  assert.equal(state().size, 500)
  controller.install()
  assert.deepEqual(counts(), [0, 0])
  await controller.run('download')
  assert.equal(state().phase, 'ready')
  assert.equal(updater.autoInstallOnAppQuit, false)
  assert.deepEqual(counts(), [1, 0])
  controller.install()
  assert.deepEqual(counts(), [1, 1])
})

it('shares automatic downloads across windows and respects opt-out before quit', async () => {
  const { controller, updater, state, counts } = fixture()
  await Promise.all([controller.run('automatic'), controller.run('automatic')])
  assert.equal(state().phase, 'ready')
  assert.equal(updater.autoInstallOnAppQuit, true)
  await controller.run('disable')
  await controller.run('manual')
  assert.equal(updater.autoInstallOnAppQuit, false)
  assert.deepEqual(counts(), [1, 0])
})

it('observes opt-out while checking and allows a cancelled transfer to be retried', async () => {
  const { controller, updater, state, counts } = fixture()
  const checking = controller.run('automatic')
  await controller.run('disable')
  await checking
  assert.equal(state().phase, 'available')
  const downloading = controller.run('download')
  controller.progress(30, 120)
  assert.equal(state().percent, 30)
  assert.equal(state().speed, 120)
  await controller.run('cancel')
  await downloading
  await controller.run('automatic')
  assert.equal(state().phase, 'available')
  assert.deepEqual(counts(), [1, 0])
  updater.downloadUpdate = async () => {
    throw new Error('sha512 mismatch - private')
  }
  await controller.run('download')
  assert.equal(state().error, 'verification')
  assert.equal(JSON.stringify(state()).includes('private'), false)
  updater.downloadUpdate = async () => ['test.exe']
  await controller.run('download')
  assert.equal(state().phase, 'ready')
  assert.equal(state().error, undefined)
})
