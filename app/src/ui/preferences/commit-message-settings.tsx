import * as React from 'react'
import { join } from 'path'
import { tr } from '../../lib/i18n'
import { pathExists } from '../../lib/path-exists'
import { showItemInFolder } from '../main-process-proxy'
import { CopyButton } from '../copy-button'
import { LinkButton } from '../lib/link-button'
import { Select } from '../lib/select'

interface ICommitMessageSettingsProps {
  readonly getCopilotBaseDirectory: () => Promise<string>
  readonly repositoryPath?: string
  readonly filtered: boolean
  readonly onChange: (filtered: boolean) => void
}

function InstructionPath({
  label,
  path,
}: {
  readonly label: string
  readonly path: string
}) {
  const reveal = React.useCallback(() => showItemInFolder(path), [path])
  const [exists, setExists] = React.useState<boolean>()
  React.useEffect(() => {
    let active = true
    const refresh = () =>
      pathExists(path).then(value => {
        if (active) {
          setExists(value)
        }
      })
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
    }
  }, [path])
  return (
    <div className="copilot-instruction-file">
      <div>
        {label}{' '}
        {exists === true && (
          <LinkButton onClick={reveal}>{tr('Show in folder')}</LinkButton>
        )}
        {exists === false && <span>{tr('File not found')}</span>}
      </div>
      <div className="copilot-instruction-path">
        <code className="selectable-text">{path}</code>
        <CopyButton ariaLabel={tr('Copy File Path')} copyContent={path} />
      </div>
    </div>
  )
}

export function CommitMessageSettings({
  getCopilotBaseDirectory,
  repositoryPath,
  filtered,
  onChange,
}: ICommitMessageSettingsProps) {
  const [directory, setDirectory] = React.useState<string>()
  React.useEffect(() => {
    let active = true
    getCopilotBaseDirectory()
      .then(path => {
        if (active) {
          setDirectory(path)
        }
      })
      .catch(e => log.warn('Cannot locate Copilot home', e))
    return () => {
      active = false
    }
  }, [getCopilotBaseDirectory])
  const changeMode = React.useCallback(
    (event: React.FormEvent<HTMLSelectElement>) =>
      onChange(event.currentTarget.value === 'filtered'),
    [onChange]
  )
  const file = 'copilot-instructions.md'
  return (
    <div className="copilot-section copilot-commit-settings">
      <Select
        label={tr('Commit message and assisted commit mode')}
        value={filtered ? 'filtered' : 'full'}
        onChange={changeMode}
      >
        <option value="filtered">{tr('Local filtering (recommended)')}</option>
        <option value="full">{tr('Full diff (original)')}</option>
      </Select>
      <p className="settings-description">
        {filtered
          ? tr(
              'Use file paths and line counts to select diffs locally. Assisted commits group changes without a detailed diff as one unit per file.'
            )
          : tr(
              'Send full diffs for commit messages (10 MiB limit). Assisted commits use the original prompt (4 MiB limit).'
            )}
      </p>
      <h2>{tr('Copilot instruction files')}</h2>
      {directory && (
        <InstructionPath
          label={tr('All repositories')}
          path={join(directory, file)}
        />
      )}
      {repositoryPath ? (
        <InstructionPath
          key={repositoryPath}
          label={tr('Current repository')}
          path={join(repositoryPath, '.github', file)}
        />
      ) : (
        <p>{tr('Select a repository to see its instruction file.')}</p>
      )}
    </div>
  )
}
