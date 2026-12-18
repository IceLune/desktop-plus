import { hasCustomBrand } from '../lib/custom-brand'
import { app } from 'electron'
import { join } from 'path'
import { mkdirSync } from 'fs'

/** Configure paths before anything can cache userData or open a database.
 * Keep the existing preview profile, including Electron's single-instance lock.
 * An explicit profile (e.g. an isolated test) must never use the real data.
 */
if (
  hasCustomBrand(__RELEASE_CHANNEL__) &&
  !app.commandLine.hasSwitch('user-data-dir')
) {
  const profile = join(app.getPath('appData'), 'Desktop Plus Preview')
  // eslint-disable-next-line no-sync
  mkdirSync(profile, { recursive: true })
  app.setPath('userData', profile)
  app.setPath('sessionData', profile)
}
