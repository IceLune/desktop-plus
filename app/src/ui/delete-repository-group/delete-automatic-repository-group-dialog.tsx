import { tr } from '../../lib/i18n'
import * as React from 'react'
import { Dialog, DialogContent, DialogFooter } from '../dialog'
import { OkCancelButtonGroup } from '../dialog/ok-cancel-button-group'
import { TrashNameLabel } from '../lib/context-menu'
import type { IDeleteRepositoryGroupProps } from './delete-repository-group-dialog'

/** Confirm removal of all repositories in an automatic organization group. */
export function DeleteAutomaticRepositoryGroup(
  props: IDeleteRepositoryGroupProps
) {
  const { dispatcher, groupName, repositories, onDismissed } = props
  const [moveToTrash, setMoveToTrash] = React.useState<boolean | null>(null)
  const [deleting, setDeleting] = React.useState(false)

  const keepFolders = React.useCallback(() => setMoveToTrash(false), [])
  const trashFolders = React.useCallback(() => setMoveToTrash(true), [])

  const onSubmit = React.useCallback(async () => {
    if (moveToTrash === null || deleting) {
      return
    }

    setDeleting(true)
    try {
      await dispatcher.removeRepositories(
        repositories.map(repository => ({
          repository,
          moveToTrash: moveToTrash && !repository.missing,
        }))
      )
    } finally {
      onDismissed()
    }
  }, [moveToTrash, deleting, dispatcher, repositories, onDismissed])

  return (
    <Dialog
      id="delete-repository-group"
      type="warning"
      title={__DARWIN__ ? tr('Delete Group') : tr('Delete group')}
      dismissDisabled={deleting}
      loading={deleting}
      disabled={deleting}
      onDismissed={onDismissed}
      onSubmit={onSubmit}
    >
      <DialogContent>
        <p id="delete-group-warning">
          {repositories.length === 1
            ? tr(
                'Deleting the group "{0}" will remove {1} repository in this group from Desktop Plus, including any hidden by your search.',
                groupName,
                repositories.length
              )
            : tr(
                'Deleting the group "{0}" will remove {1} repositories in this group from Desktop Plus, including any hidden by your search.',
                groupName,
                repositories.length
              )}
        </p>
        <div role="radiogroup" aria-labelledby="delete-group-warning">
          <div className="radio-button-component">
            <label>
              <input
                type="radio"
                name="folders"
                checked={moveToTrash === false}
                onChange={keepFolders}
              />
              <span>
                {tr('Remove from Desktop Plus and keep local folders')}
              </span>
            </label>
          </div>
          <div className="radio-button-component">
            <label>
              <input
                type="radio"
                name="folders"
                checked={moveToTrash === true}
                onChange={trashFolders}
              />
              <span>
                {tr(
                  'Remove from Desktop Plus and move to {0}',
                  tr(TrashNameLabel)
                )}
              </span>
            </label>
          </div>
        </div>
      </DialogContent>
      <DialogFooter>
        <OkCancelButtonGroup
          destructive={true}
          okButtonText={tr('Delete')}
          okButtonDisabled={moveToTrash === null || deleting}
        />
      </DialogFooter>
    </Dialog>
  )
}
