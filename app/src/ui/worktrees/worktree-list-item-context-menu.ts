import { tr } from '../../lib/i18n'
import * as Path from 'path'

import { IMenuItem } from '../../lib/menu-item'
import { writeClipboardText } from '../main-process-proxy'
import { isRepositoryAffectedByAssistedCommit } from '../../lib/git/repository-operation'

interface IWorktreeContextMenuConfig {
  readonly path: string
  readonly isMainWorktree: boolean
  readonly isLocked: boolean
  readonly onRenameWorktree?: (path: string) => void
  readonly onRemoveWorktree?: (path: string) => void
  readonly onOpenInNewWindow?: () => void
  readonly onCopyPath?: (path: string) => void
}

export function generateWorktreeContextMenuItems(
  config: IWorktreeContextMenuConfig
): ReadonlyArray<IMenuItem> {
  const {
    path,
    isMainWorktree,
    isLocked,
    onRenameWorktree,
    onRemoveWorktree,
    onOpenInNewWindow,
    onCopyPath = writeClipboardText,
  } = config
  const name = Path.basename(path)
  const canMutate =
    !isMainWorktree && !isLocked && !isRepositoryAffectedByAssistedCommit(path)
  const items = new Array<IMenuItem>()

  if (onOpenInNewWindow !== undefined) {
    items.push({
      label: __DARWIN__
        ? tr('Open Worktree in New Window')
        : tr('Open worktree in new window'),
      action: () => onOpenInNewWindow(),
    })
    items.push({ type: 'separator' })
  }

  if (onRenameWorktree !== undefined) {
    items.push({
      label: tr('Rename…'),
      action: () => onRenameWorktree(path),
      enabled: canMutate,
    })
  }

  items.push({
    label: __DARWIN__ ? tr('Copy Worktree Name') : tr('Copy worktree name'),
    action: () => writeClipboardText(name),
  })

  items.push({
    label: __DARWIN__ ? tr('Copy Worktree Path') : tr('Copy worktree path'),
    action: () => onCopyPath(path),
  })

  if (onRemoveWorktree !== undefined) {
    items.push({ type: 'separator' })
    items.push({
      label: tr('Delete…'),
      action: () => onRemoveWorktree(path),
      enabled: canMutate,
    })
  }

  return items
}
