import { tr } from '../../lib/i18n'
import * as React from 'react'
import { SuccessBanner } from './success-banner'

interface IConfigDirMigratedBannerProps {
  readonly migratedFromAppName: string
  readonly onDismissed: () => void
}

export class ConfigDirMigratedBanner extends React.Component<IConfigDirMigratedBannerProps> {
  public render() {
    return (
      <SuccessBanner timeout={15000} onDismissed={this.props.onDismissed}>
        {tr('Your settings from ')}
        <strong>{this.props.migratedFromAppName}</strong>{' '}
        {tr('were migrated successfully.')}
      </SuccessBanner>
    )
  }
}
