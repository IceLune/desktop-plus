import { tr } from '../../lib/i18n'
import * as React from 'react'
import { ENABLE_TELEMETRY } from '../../lib/telemetry-flag'
import { DialogContent } from '../dialog'
import { Checkbox, CheckboxValue } from '../lib/checkbox'
import { LinkButton } from '../lib/link-button'
import { SamplesURL } from '../../lib/stats'
import { isWindowsOpenSSHAvailable } from '../../lib/ssh/ssh'

interface IAdvancedPreferencesProps {
  readonly useWindowsOpenSSH: boolean
  readonly optOutOfUsageTracking: boolean
  readonly useExternalCredentialHelper: boolean
  readonly repositoryIndicatorsEnabled: boolean
  readonly hideWindowOnQuit: boolean
  readonly autoInstallUpdates: boolean
  readonly onUseWindowsOpenSSHChanged: (checked: boolean) => void
  readonly onOptOutofReportingChanged: (checked: boolean) => void
  readonly onUseExternalCredentialHelperChanged: (checked: boolean) => void
  readonly onRepositoryIndicatorsEnabledChanged: (enabled: boolean) => void
  readonly onHideWindowOnQuitChanged: (enabled: boolean) => void
  readonly onAutoInstallUpdatesChanged: (enabled: boolean) => void
}

interface IAdvancedPreferencesState {
  readonly optOutOfUsageTracking: boolean
  readonly canUseWindowsSSH: boolean
  readonly useExternalCredentialHelper: boolean
}

export class Advanced extends React.Component<
  IAdvancedPreferencesProps,
  IAdvancedPreferencesState
> {
  public constructor(props: IAdvancedPreferencesProps) {
    super(props)

    this.state = {
      optOutOfUsageTracking: this.props.optOutOfUsageTracking,
      canUseWindowsSSH: false,
      useExternalCredentialHelper: this.props.useExternalCredentialHelper,
    }
  }

  public componentDidMount() {
    this.checkSSHAvailability()
  }

  private async checkSSHAvailability() {
    this.setState({ canUseWindowsSSH: await isWindowsOpenSSHAvailable() })
  }

  private onReportingOptOutChanged = (
    event: React.FormEvent<HTMLInputElement>
  ) => {
    const value = !event.currentTarget.checked

    this.setState({ optOutOfUsageTracking: value })
    this.props.onOptOutofReportingChanged(value)
  }

  private onUseExternalCredentialHelperChanged = (
    event: React.FormEvent<HTMLInputElement>
  ) => {
    const value = event.currentTarget.checked

    this.setState({ useExternalCredentialHelper: value })
    this.props.onUseExternalCredentialHelperChanged(value)
  }

  private onRepositoryIndicatorsEnabledChanged = (
    event: React.FormEvent<HTMLInputElement>
  ) => {
    this.props.onRepositoryIndicatorsEnabledChanged(event.currentTarget.checked)
  }

  private onUseWindowsOpenSSHChanged = (
    event: React.FormEvent<HTMLInputElement>
  ) => {
    this.props.onUseWindowsOpenSSHChanged(event.currentTarget.checked)
  }

  private onHideWindowOnQuitChanged = (
    event: React.FormEvent<HTMLInputElement>
  ) => {
    this.props.onHideWindowOnQuitChanged(event.currentTarget.checked)
  }

  private onAutoInstallUpdatesChanged = (
    event: React.FormEvent<HTMLInputElement>
  ) => {
    this.props.onAutoInstallUpdatesChanged(event.currentTarget.checked)
  }

  private reportDesktopUsageLabel() {
    return (
      <span>
        {tr('Help Desktop Plus improve by submitting')}{' '}
        <LinkButton uri={SamplesURL}>{tr('usage stats')}</LinkButton>
      </span>
    )
  }

  public render() {
    return (
      <DialogContent>
        {!__DARWIN__ && this.renderAppSettings()}
        <div className="advanced-section">
          <h2>{tr('Background updates')}</h2>
          <Checkbox
            label={tr('Show status icons in the repository list')}
            value={
              this.props.repositoryIndicatorsEnabled
                ? CheckboxValue.On
                : CheckboxValue.Off
            }
            onChange={this.onRepositoryIndicatorsEnabledChanged}
            ariaDescribedBy="periodic-fetch-description"
          />
          <div id="periodic-fetch-description" className="settings-description">
            <p>
              {tr(
                'These icons indicate which repositories have local or remote changes, and require the periodic fetching of repositories that are not currently selected.'
              )}
            </p>
            <p>
              {tr(
                'Turning this off will not stop the periodic fetching of your currently selected repository, but may improve overall app performance for users with many repositories.'
              )}
            </p>
          </div>
        </div>
        {ENABLE_TELEMETRY && (
          <div className="advanced-section">
            <h2>{tr('Usage')}</h2>
            <Checkbox
              label={this.reportDesktopUsageLabel()}
              value={
                this.state.optOutOfUsageTracking
                  ? CheckboxValue.Off
                  : CheckboxValue.On
              }
              onChange={this.onReportingOptOutChanged}
            />
          </div>
        )}
        <h2>{tr('Network and credentials')}</h2>
        {this.renderSSHSettings()}
        <div className="advanced-section">
          <Checkbox
            label={tr('Use Git Credential Manager')}
            value={
              this.state.useExternalCredentialHelper
                ? CheckboxValue.On
                : CheckboxValue.Off
            }
            onChange={this.onUseExternalCredentialHelperChanged}
            ariaDescribedBy="use-external-credential-helper-description"
          />
          <div
            id="use-external-credential-helper-description"
            className="settings-description"
          >
            <p>
              {tr('Use')}{' '}
              <LinkButton uri="https://gh.io/gcm">
                Git Credential Manager{' '}
              </LinkButton>{' '}
              {tr(
                'for private repositories outside of GitHub.com. This feature is experimental and subject to change.'
              )}
            </p>
          </div>
        </div>
      </DialogContent>
    )
  }

  private renderSSHSettings() {
    if (!this.state.canUseWindowsSSH) {
      return null
    }

    return (
      <div className="advanced-section">
        <Checkbox
          label={tr('Use system OpenSSH (recommended)')}
          value={
            this.props.useWindowsOpenSSH ? CheckboxValue.On : CheckboxValue.Off
          }
          onChange={this.onUseWindowsOpenSSHChanged}
        />
      </div>
    )
  }

  private renderAppSettings() {
    return (
      <div className="advanced-section">
        <h2>{tr('App')}</h2>
        <Checkbox
          label={tr('Hide window instead of quitting')}
          value={
            this.props.hideWindowOnQuit ? CheckboxValue.On : CheckboxValue.Off
          }
          onChange={this.onHideWindowOnQuitChanged}
        />
        <div className="settings-description mb">
          <p>
            {tr(
              'When the window is closed, the app will continue running in the background. Use '
            )}
            {this.quitKeyCombination()}
            {tr(' to completely quit the app.')}
          </p>
        </div>
        {__WIN32__ &&
          __RELEASE_CHANNEL__ !== 'preview' &&
          this.renderAutoInstallUpdates()}
      </div>
    )
  }

  private quitKeyCombination() {
    if (__DARWIN__) {
      return 'Cmd+Q'
    }
    if (__WIN32__) {
      return 'Alt+F4'
    }
    return 'Ctrl+Q'
  }

  private renderAutoInstallUpdates() {
    return (
      <>
        <Checkbox
          label={tr('Automatically download and install updates')}
          value={
            this.props.autoInstallUpdates ? CheckboxValue.On : CheckboxValue.Off
          }
          onChange={this.onAutoInstallUpdatesChanged}
          ariaDescribedBy="auto-install-updates-description"
        />
        <div
          id="auto-install-updates-description"
          className="settings-description"
        >
          <p>
            {__RELEASE_CHANNEL__ === 'custom'
              ? tr(
                  'When enabled, updates download automatically and install when you quit. When disabled, use About to check, download and install separately.'
                )
              : tr(
                  'Updates are downloaded in the background and installed the next time the app restarts. You can check for updates manually from the About dialog.'
                )}
          </p>
        </div>
      </>
    )
  }
}
