import { tr } from '../../lib/i18n'
import * as React from 'react'
import { SuccessBanner } from './success-banner'

interface ISuccessfulSignInProps {
  readonly login: string
  readonly friendlyEndpoint: string
  readonly onDismissed: () => void
}

export class SuccessfulSignIn extends React.Component<ISuccessfulSignInProps> {
  public render() {
    return (
      <SuccessBanner timeout={5000} onDismissed={this.props.onDismissed}>
        {tr('Successfully signed in to ')}
        {this.props.friendlyEndpoint}
        {tr(' as')} <strong>{this.props.login}</strong>.
      </SuccessBanner>
    )
  }
}
