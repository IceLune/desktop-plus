import { tr } from '../../lib/i18n'
import * as React from 'react'
import { Dialog, DialogContent, DialogFooter } from '../dialog'
import { OkCancelButtonGroup } from '../dialog/ok-cancel-button-group'
import { Ref } from '../lib/ref'
import { Branch } from '../../models/branch'

interface ICantDeleteMainBranchProps {
  readonly branchToDelete: Branch
  readonly onDismissed: () => void
}

export class CantDeleteMainBranch extends React.Component<ICantDeleteMainBranchProps> {
  public render() {
    const { branchToDelete } = this.props
    return (
      <Dialog
        id="cant-delete-main-branch"
        title={
          __DARWIN__ ? tr('Cannot Delete Branch') : tr('Cannot delete branch')
        }
        onSubmit={this.props.onDismissed}
        onDismissed={this.props.onDismissed}
      >
        <DialogContent>
          <p>
            {tr('You cannot delete the default branch')}{' '}
            <Ref>{branchToDelete.name}</Ref>
            {tr(' because it is currently checked-out.')}
          </p>
          <p>
            {tr(
              'You will need to switch to a different branch before removing this one.'
            )}
          </p>
          <div className="secondary-text">
            {tr(
              'Tip: You can right-click on a branch and select "Set as default branch" to change the default branch for the repository.'
            )}
          </div>
        </DialogContent>
        <DialogFooter>
          <OkCancelButtonGroup
            okButtonText={tr('Close')}
            cancelButtonVisible={false}
          />
        </DialogFooter>
      </Dialog>
    )
  }
}
