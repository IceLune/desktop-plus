import { getLanguage, tr } from '../../lib/i18n'

// Translate only recognized progress lines at display time. Git parsers,
// diagnostics and arbitrary remote output must keep the original text.
export function formatGitProgress(line: string): string
export function formatGitProgress(line?: string): string | undefined
export function formatGitProgress(line?: string) {
  if (!line || getLanguage() !== 'zh-CN') {
    return line
  }
  const match = /^(remote: )?([A-Za-z ]+):\s*(\d.*)$/.exec(line)
  if (!match) {
    return line
  }
  const [, remote, stage, details] = match
  const label = stageLabel(stage)
  if (!label) {
    return line
  }
  const stats = details.replace(/, done\.?\s*$/, () => tr(', done.'))
  return remote
    ? tr('remote: {0}: {1}', label, stats)
    : tr('{0}: {1}', label, stats)
}

function stageLabel(stage: string) {
  switch (stage) {
    case 'Checking out files':
      return tr('Checking out files')
    case 'Updating files':
      return tr('Updating files')
    case 'Receiving objects':
      return tr('Receiving objects')
    case 'Writing objects':
      return tr('Writing objects')
    case 'Resolving deltas':
      return tr('Resolving deltas')
    case 'Compressing objects':
      return tr('Compressing objects')
    case 'Counting objects':
      return tr('Counting objects')
    case 'Enumerating objects':
      return tr('Enumerating objects')
    case 'Filtering content':
      return tr('Filtering content')
    case 'Updating the index':
      return tr('Updating the index')
    case 'Refreshing index':
      return tr('Refreshing index')
    default:
      return undefined
  }
}
