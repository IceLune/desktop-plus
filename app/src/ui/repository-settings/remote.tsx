import { tr } from '../../lib/i18n'
import * as React from 'react'
import { IRemote } from '../../models/remote'
import { TextBox } from '../lib/text-box'
import { Repository } from '../../models/repository'
import { getDotComAPIEndpoint, getEndpointForRepository } from '../../lib/api'
import { getDefaultRemoteUrl } from '../../lib/repository-remote-url'

interface IRemoteProps {
  /** The remote being shown. */
  readonly remote: IRemote

  readonly repository: Repository

  /** The default branch being shown. */
  readonly defaultBranch: string | undefined

  /** The function to call when the remote URL is changed by the user. */
  readonly onRemoteUrlChanged: (url: string) => void

  /** The function to call when the default branch is changed by the user. */
  readonly onDefaultBranchChanged: (branch: string) => void
}

/** The Remote component. */
export class Remote extends React.Component<IRemoteProps, {}> {
  public render() {
    const { remote, defaultBranch } = this.props

    const url = getDefaultRemoteUrl(this.props.repository)
    const repoEndpoint = url ? getEndpointForRepository(url) : null
    const endpoint = repoEndpoint ?? getDotComAPIEndpoint()

    return (
      <>
        <div className="config-row">
          <TextBox
            placeholder={tr('Remote URL')}
            label={
              __DARWIN__
                ? tr('Primary Remote Repository ({0}) URL', remote.name)
                : tr('Primary remote repository ({0}) URL', remote.name)
            }
            value={remote.url}
            onValueChanged={this.props.onRemoteUrlChanged}
          />
        </div>
        <div className="config-row">
          <p>{tr("Override the remote's default branch")}</p>
          <TextBox
            placeholder={tr('Default branch')}
            value={defaultBranch}
            onValueChanged={this.props.onDefaultBranchChanged}
          />
        </div>
        <div className="config-row">
          <TextBox
            placeholder={tr('Endpoint')}
            readOnly={true}
            label={tr('API Endpoint')}
            value={endpoint}
          />
        </div>
      </>
    )
  }
}
