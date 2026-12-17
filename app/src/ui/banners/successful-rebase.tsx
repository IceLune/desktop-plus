import { tr } from '../../lib/i18n'
import * as React from 'react'
import { SuccessBanner } from './success-banner'

export function SuccessfulRebase({
  baseBranch,
  targetBranch,
  onDismissed,
}: {
  readonly baseBranch?: string
  readonly targetBranch: string
  readonly onDismissed: () => void
}) {
  const message =
    baseBranch !== undefined ? (
      <span>
        {tr('Successfully rebased ')}
        <strong>{targetBranch}</strong>
        {tr(' onto ')}
        <strong>{baseBranch}</strong>
      </span>
    ) : (
      <span>
        {tr('Successfully rebased ')}
        <strong>{targetBranch}</strong>
      </span>
    )

  return (
    <SuccessBanner timeout={5000} onDismissed={onDismissed}>
      <div className="banner-message">{message}</div>
    </SuccessBanner>
  )
}
