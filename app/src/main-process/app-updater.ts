import { autoUpdater as squirrel } from 'electron'

import { customUpdateFailure } from '../lib/custom-update-error'

function createCustomUpdater() {
  const {
    NsisUpdater,
  }: typeof import('electron-updater') = require('electron-updater')
  const updater = new NsisUpdater({
    provider: 'generic',
    url: __UPDATES_URL__,
  })
  // NSIS reads InstallLocation. Passing /D via spawn leaves a trailing
  // quote on paths containing spaces in the assisted installer.
  updater.logger = null
  updater.disableWebInstaller = true
  updater.disableDifferentialDownload = true
  updater.allowDowngrade = false
  return updater
}

const custom = __RELEASE_CHANNEL__ === 'custom' ? createCustomUpdater() : null

// All windows must listen to the same updater, including background downloads.
export const autoUpdater: NodeJS.EventEmitter = custom ?? squirrel

export async function checkForUpdate(getSquirrelUrl: () => Promise<string>) {
  if (custom) {
    // electron-updater also emits errors via the shared error event.
    try {
      const result = await custom.checkForUpdates()
      await result?.downloadPromise
    } catch (error) {
      log.warn(`Custom update failed: ${customUpdateFailure(error)}`)
    }
  } else {
    squirrel.setFeedURL({ url: await getSquirrelUrl() })
    squirrel.checkForUpdates()
  }
}

export function installUpdate() {
  if (custom) {
    custom.quitAndInstall(true, true)
  } else {
    squirrel.quitAndInstall()
  }
}
