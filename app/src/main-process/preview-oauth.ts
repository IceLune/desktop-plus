import { launcherPath } from './staged-update'
import { enumerateValues, HKEY } from 'registry-js'

export const devAuthProtocol = 'x-github-desktop-dev-auth'
export const protocolLauncherArg = '--protocol-launcher'

type ProtocolClient = Pick<
  Electron.App,
  'isDefaultProtocolClient' | 'setAsDefaultProtocolClient'
>

/** Only claim the development callback when a Windows preview starts sign-in. */
export function preparePreviewOAuth(
  app: ProtocolClient,
  readValues = enumerateValues
): boolean {
  if (
    !__WIN32__ ||
    (__RELEASE_CHANNEL__ !== 'preview' && __RELEASE_CHANNEL__ !== 'custom') ||
    !__DEV_SECRETS__
  ) {
    return false
  }

  const protocol = devAuthProtocol
  const args = [protocolLauncherArg]
  const exe = launcherPath(process.execPath)
  // UserChoice takes precedence over the command in HKEY_CLASSES_ROOT.
  const choice = readValues(
    HKEY.HKEY_CURRENT_USER,
    `Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\${protocol}\\UserChoice`
  ).find(v => v.name.toLowerCase() === 'progid')
  if (choice && choice.data !== protocol) {
    return false
  }

  if (app.isDefaultProtocolClient(protocol, exe, args)) {
    return true
  }

  // Portable previews can move. Only replace our own launcher, never another
  // development client's handler or the installed app's production scheme.
  const command = readValues(
    HKEY.HKEY_CLASSES_ROOT,
    `${protocol}\\shell\\open\\command`
  ).find(v => v.name === '')
  if (command) {
    if (
      typeof command.data !== 'string' ||
      !/^"[^"]+\\DesktopPlus(?:Preview|Custom)\.exe" --protocol-launcher "%1"$/i.test(
        command.data
      )
    ) {
      return false
    }
  } else if (readValues(HKEY.HKEY_CLASSES_ROOT, protocol).length > 0) {
    return false
  }

  return (
    app.setAsDefaultProtocolClient(protocol, exe, args) &&
    app.isDefaultProtocolClient(protocol, exe, args)
  )
}
