import { tr } from './i18n'

// The updater can embed HTTP headers and cookies in its error message.
// Only these categories may cross the IPC boundary.
export function customUpdateFailure(error: unknown) {
  const detail = error instanceof Error ? error.message : ''
  if (
    /ERR_UPDATER_CHANNEL_FILE_NOT_FOUND|Cannot find channel|HttpError: 404/i.test(
      detail
    )
  ) {
    return 'missing-feed'
  }
  if (/sha512|checksum|signature|digest/i.test(detail)) {
    return 'verification'
  }
  if (/net::|ENOTFOUND|ECONN|ETIMEDOUT|EAI_AGAIN|timeout/i.test(detail)) {
    return 'network'
  }
  return 'failed'
}

export function customUpdateMessage(reason: string) {
  switch (reason) {
    case 'missing-feed':
      return tr(
        'No update information is available yet. Try again later or check Releases.'
      )
    case 'network':
      return tr(
        'Cannot reach the update server. Check your connection and try again.'
      )
    case 'verification':
      return tr(
        'The update failed verification. Download the installer from Releases.'
      )
    default:
      return tr(
        'The update could not be completed. Try again or download the installer from Releases.'
      )
  }
}
