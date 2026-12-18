import { bundleID, companyName, productName, version } from './package.json'
import custom from './custom.json'
import { hasCustomBrand } from './src/lib/custom-brand'

export function isCustom() {
  return hasCustomBrand(process.env.RELEASE_CHANNEL)
}

export function getProductName() {
  // Electron uses the product name for its per-user profile and instance lock.
  if (isCustom()) {
    return custom.name
  }
  return process.env.NODE_ENV === 'development'
    ? `${productName}-dev`
    : productName
}

export function getCompanyName() {
  return isCustom() ? 'IceLune' : companyName
}

export function getVersion() {
  return isCustom() ? custom.version : process.env.APP_VERSION || version
}

export function getSemverCompatibleVersion() {
  return isCustom()
    ? custom.version
    : process.env.SEMVER_COMPATIBLE_VERSION || version
}

export function getBundleID() {
  if (process.env.RELEASE_CHANNEL === 'custom') {
    return 'io.github.icelune.DesktopPlusCustom'
  }
  return process.env.NODE_ENV === 'development' ? `${bundleID}Dev` : bundleID
}
