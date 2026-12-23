import { app, autoUpdater as squirrel } from 'electron'
import { enumerateValues, HKEY, RegistryValueType, setValue } from 'registry-js'
import { dirname } from 'path'

import { launcherPath, StagedUpdate, versionRoot } from './staged-update'
import { CustomUpdate } from './custom-update'
import { ICustomUpdate } from '../models/custom-update'

// Fast activation bypasses NSIS. Only change this install's existing entry in
// Windows Settings, never a portable copy or a different installation.
function refreshInstalledVersion(exe: string, version: string) {
  const id = '638802a9-e229-573d-a583-e474f510b768'
  const hive = HKEY.HKEY_CURRENT_USER
  const location = enumerateValues(hive, 'Software\\' + id).find(
    v => v.name === 'InstallLocation'
  )
  if (location?.data !== dirname(launcherPath(exe))) {
    return
  }
  const key = 'Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\' + id
  setValue(hive, key, 'DisplayVersion', RegistryValueType.REG_SZ, version)
  setValue(
    hive,
    key,
    'DisplayName',
    RegistryValueType.REG_SZ,
    'Desktop Plus Custom ' + version
  )
}

export async function confirmCustomUpdate() {
  if (
    versionRoot(process.execPath) &&
    (await new StagedUpdate(process.execPath).confirm())
  ) {
    refreshInstalledVersion(process.execPath, app.getVersion())
  }
}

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
  const staged = versionRoot(process.execPath)
    ? new StagedUpdate(process.execPath)
    : undefined
  custom = new CustomUpdate(
    updater,
    () => new CancellationToken(),
    publish,
    staged && {
      prepare: (file, version, hash) => staged.prepare(file, version, hash),
      wasRejected: version => staged.wasRejected(version),
      activate: () => staged.activate(),
      restart: () => {
        app.relaunch({ execPath: launcherPath(process.execPath), args: [] })
        squirrel.emit('before-quit-for-update')
        app.quit()
      },
    }
  )
  app.on('quit', (_, code) => {
    try {
      custom?.onQuit(code)
    } catch (error) {
      log.error('Could not activate the prepared update', error)
    }
  })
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
