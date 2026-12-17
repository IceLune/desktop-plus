import { getLanguage, tr } from '../../../lib/i18n'
import * as React from 'react'
import { Octicon } from '../../octicons'
import * as octicons from '../../octicons/octicons.generated'
import { LinkButton } from '../link-button'

export function renderUnmergedFilesSummary(conflictedFilesCount: number) {
  // localization, it burns :vampire:
  const message =
    conflictedFilesCount === 1
      ? tr('1 conflicted file')
      : tr('{0} conflicted files', conflictedFilesCount)
  return <h2 className="summary">{message}</h2>
}

export function renderAllResolved() {
  return (
    <div className="all-conflicts-resolved">
      <div className="green-circle">
        <Octicon symbol={octicons.check} />
      </div>
      <div className="message">{tr('All conflicts resolved')}</div>
    </div>
  )
}

export function renderShellLink(openThisRepositoryInShell: () => void) {
  return (
    <div>
      <LinkButton onClick={openThisRepositoryInShell}>
        {tr('Open in command line,')}
      </LinkButton>
      {getLanguage() === 'en' && ' '}
      {tr('your tool of choice, or close to resolve manually.')}
    </div>
  )
}
