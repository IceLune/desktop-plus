import { tr } from '../../lib/i18n'
import * as React from 'react'
import { SuccessBanner } from './success-banner'

export function SuccessfulMerge({
  ourBranch,
  theirBranch,
  onDismissed,
}: {
  readonly ourBranch: string
  readonly theirBranch?: string
  readonly onDismissed: () => void
}) {
  const message =
    theirBranch !== undefined ? (
      <span>
        {tr('Successfully merged ')}
        <strong>{theirBranch}</strong>
        {tr(' into ')}
        <strong>{ourBranch}</strong>
      </span>
    ) : (
      <span>
        {tr('Successfully merged into ')}
        <strong>{ourBranch}</strong>
      </span>
    )

  return (
    <SuccessBanner timeout={5000} onDismissed={onDismissed}>
      <div className="banner-message">{message}</div>
    </SuccessBanner>
  )
}
