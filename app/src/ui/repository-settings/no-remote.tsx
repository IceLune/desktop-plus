import { tr } from '../../lib/i18n'
import * as React from 'react'
import { LinkButton } from '../lib/link-button'
import { CallToAction } from '../lib/call-to-action'

const HelpURL = 'https://help.github.com/articles/about-remote-repositories/'

interface INoRemoteProps {
  /** The function to call when the users chooses to publish. */
  readonly onPublish: () => void
}

/** The component for when a repository has no remote. */
export class NoRemote extends React.Component<INoRemoteProps, {}> {
  public render() {
    return (
      <CallToAction actionTitle={tr('Publish')} onAction={this.props.onPublish}>
        <div className="no-remote-publish-message">
          {tr('Publish your repository to GitHub. Need help?')}{' '}
          <LinkButton uri={HelpURL}>
            {tr('Learn more about remote repositories.')}
          </LinkButton>
        </div>
      </CallToAction>
    )
  }
}
