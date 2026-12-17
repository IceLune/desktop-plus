import { tr } from '../../lib/i18n'
import * as React from 'react'
import { Dialog, DialogContent, DialogFooter } from '../dialog'
import { LinkButton } from '../lib/link-button'
import { OkCancelButtonGroup } from '../dialog/ok-cancel-button-group'

interface IAttributeMismatchProps {
  /** Called when the dialog should be dismissed. */
  readonly onDismissed: () => void

  /** Called when the user has chosen to replace the update filters. */
  readonly onUpdateExistingFilters: () => void

  readonly onEditGlobalGitConfig: () => void
}

export class AttributeMismatch extends React.Component<IAttributeMismatchProps> {
  public render() {
    return (
      <Dialog
        id="lfs-attribute-mismatch"
        title={
          __DARWIN__
            ? tr('Update Existing Git LFS Filters?')
            : tr('Update existing Git LFS filters?')
        }
        onDismissed={this.props.onDismissed}
        onSubmit={this.onSubmit}
      >
        <DialogContent>
          <p>
            {tr('Git LFS filters are already configured in')}{' '}
            <LinkButton onClick={this.props.onEditGlobalGitConfig}>
              {tr('your global git config')}
            </LinkButton>{' '}
            {tr(
              'but are not the values it expects. Would you like to update them now?'
            )}
          </p>
        </DialogContent>

        <DialogFooter>
          <OkCancelButtonGroup
            okButtonText={
              __DARWIN__
                ? tr('Update Existing Filters')
                : tr('Update existing filters')
            }
            cancelButtonText={__DARWIN__ ? tr('Not Now') : tr('Not now')}
          />
        </DialogFooter>
      </Dialog>
    )
  }

  private onSubmit = () => {
    this.props.onUpdateExistingFilters()
    this.props.onDismissed()
  }
}
