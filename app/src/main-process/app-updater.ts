import { autoUpdater as squirrel } from 'electron'

import { CustomUpdate } from './custom-update'
import { ICustomUpdate } from '../models/custom-update'

export function setupCustomUpdater(publish: (state: ICustomUpdate) => void) {
  if (__RELEASE_CHANNEL__ !== 'custom') {
    return
  }
  const {
    NsisUpdater,
    CancellationToken,
  }: typeof import('electron-updater') = require('electron-updater')
  const updater = new NsisUpdater({
    provider: 'generic',
    url: __UPDATES_URL__,
    useMultipleRangeRequest: false,
  })
  // NSIS reads InstallLocation. Passing /D via spawn leaves a trailing
  // quote on paths containing spaces in the assisted installer.
  updater.logger = null
  updater.disableWebInstaller = true
  updater.disableDifferentialDownload = false
  updater.allowDowngrade = false
  custom = new CustomUpdate(updater, () => new CancellationToken(), publish)
  updater.on('download-progress', info =>
    custom?.progress(info.percent, info.bytesPerSecond)
  )
  updater.on('error', error => custom?.onError(error))
  return custom
}

let custom: CustomUpdate | undefined
export const autoUpdater: NodeJS.EventEmitter = squirrel

export async function checkForUpdate(getSquirrelUrl: () => Promise<string>) {
  squirrel.setFeedURL({ url: await getSquirrelUrl() })
  squirrel.checkForUpdates()
}

export function installUpdate() {
  if (__RELEASE_CHANNEL__ === 'custom') {
    custom?.install()
  } else {
    squirrel.quitAndInstall()
  }
}
