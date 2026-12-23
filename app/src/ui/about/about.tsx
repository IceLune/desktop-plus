import { hasCustomBrand } from '../../lib/custom-brand'
import { customUpdateAction } from '../main-process-proxy'
import { getLanguage, tr } from '../../lib/i18n'
import { customUpdateMessage } from '../../lib/custom-update-error'
import * as React from 'react'

import { Row } from '../lib/row'
import { Button } from '../lib/button'
import {
  Dialog,
  DialogError,
  DialogContent,
  DefaultDialogFooter,
} from '../dialog'
import { LinkButton } from '../lib/link-button'
import { IUpdateState, UpdateStatus } from '../lib/update-store'
import { Loading } from '../lib/loading'
import { RelativeTime } from '../relative-time'
import { assertNever } from '../../lib/fatal-error'
import {
  DesktopPlusReleaseNotesUri,
  UpstreamReleaseNotesUri,
} from '../lib/releases'
import { encodePathAsUrl } from '../../lib/path'
import { isOSNoLongerSupportedByElectron } from '../../lib/get-os'
import { AriaLiveContainer } from '../accessibility/aria-live-container'
import { formatDate } from '../../lib/format-date'
import { getAutoInstallUpdates } from '../../lib/auto-install-updates'

const logoPath = 'static/logo.png'
const DesktopLogo = encodePathAsUrl(__dirname, logoPath)

interface IAboutProps {
  /**
   * Event triggered when the dialog is dismissed by the user in the
   * ways described in the Dialog component's dismissible prop.
   */
  readonly onDismissed: () => void

  /**
   * The name of the currently installed (and running) application
   */
  readonly applicationName: string

  /**
   * The currently installed (and running) version of the app.
   */
  readonly applicationVersion: string

  /**
   * The currently installed (and running) architecture of the app.
   */
  readonly applicationArchitecture: string

  /** A function to call to kick off a non-staggered update check. */
  readonly onCheckForNonStaggeredUpdates: () => void

  readonly onShowAcknowledgements: () => void

  /** A function to call when the user wants to see Terms and Conditions. */
  readonly onShowTermsAndConditions: () => void
  readonly onQuitAndInstall: () => void

  readonly updateState: IUpdateState

  /**
   * A flag to indicate whether the About dialog should ignore that
   * it's running in development mode. Used exclusively by the AboutTestDialog
   */
  readonly allowDevelopment?: boolean
}

interface IUpdateInfoProps {
  readonly message: string
  readonly richMessage?: JSX.Element
  readonly loading?: boolean
}

class UpdateInfo extends React.Component<IUpdateInfoProps> {
  public render() {
    return (
      <div className="update-status">
        <AriaLiveContainer message={this.props.message} />

        {this.props.loading && <Loading />}
        {this.props.richMessage ?? this.props.message}
      </div>
    )
  }
}

/**
 * A dialog that presents information about the
 * running application such as name and version.
 */
export class About extends React.Component<IAboutProps> {
  private get canCheckForUpdates() {
    if (!__WIN32__ || __RELEASE_CHANNEL__ === 'preview') {
      return false
    }

    return (
      __RELEASE_CHANNEL__ !== 'development' ||
      this.props.allowDevelopment === true
    )
  }

  private onDownload = () => customUpdateAction('download')
  private onCancelDownload = () => customUpdateAction('cancel')

  private renderUpdateButton() {
    if (!this.canCheckForUpdates) {
      return null
    }

    const { custom, status: updateStatus } = this.props.updateState
    if (custom?.phase === 'available') {
      return (
        <Row>
          {!getAutoInstallUpdates() && (
            <Button
              type="button"
              onClick={this.props.onCheckForNonStaggeredUpdates}
            >
              {tr('Check for Updates')}
            </Button>
          )}
          <Button type="button" onClick={this.onDownload}>
            {custom.error ? tr('Retry download') : tr('Download now')}
          </Button>
        </Row>
      )
    }
    if (custom?.phase === 'preparing') {
      return null
    }
    if (custom?.phase === 'downloading' || custom?.phase === 'cancelling') {
      return (
        <Row>
          <Button
            type="button"
            disabled={custom.phase === 'cancelling'}
            onClick={this.onCancelDownload}
          >
            {custom.phase === 'cancelling'
              ? tr('Cancelling…')
              : tr('Cancel download')}
          </Button>
        </Row>
      )
    }

    switch (updateStatus) {
      case UpdateStatus.UpdateReady:
        return (
          <Row>
            <Button onClick={this.props.onQuitAndInstall}>
              {custom
                ? tr('Restart and install')
                : tr('Quit and Install Update')}
            </Button>
          </Row>
        )
      case UpdateStatus.UpdateNotAvailable:
      case UpdateStatus.CheckingForUpdates:
      case UpdateStatus.UpdateAvailable:
      case UpdateStatus.UpdateNotChecked:
        const disabled =
          ![
            UpdateStatus.UpdateNotChecked,
            UpdateStatus.UpdateNotAvailable,
          ].includes(updateStatus) || isOSNoLongerSupportedByElectron()

        const buttonTitle = tr('Check for Updates')

        return (
          <Row>
            <Button
              disabled={disabled}
              onClick={this.props.onCheckForNonStaggeredUpdates}
            >
              {buttonTitle}
            </Button>
          </Row>
        )
      default:
        return assertNever(
          updateStatus,
          `Unknown update status ${updateStatus}`
        )
    }
  }

  private renderUpdateDetails() {
    if (__RELEASE_CHANNEL__ === 'preview') {
      return <p>{tr('Updates are disabled for this standalone preview.')}</p>
    }

    if (__LINUX__) {
      return (
        <p>
          {tr(
            'Please visit the Desktop Plus release page for release notes and to download the latest version.'
          )}
        </p>
      )
    }

    if (__DARWIN__) {
      return null
    }

    if (!this.canCheckForUpdates) {
      return (
        <p>
          {tr(
            'The application is currently running in development and will not receive any updates.'
          )}
        </p>
      )
    }

    const { status, lastSuccessfulCheck, custom } = this.props.updateState
    if (custom?.version) {
      const notes =
        getLanguage() === 'zh-CN'
          ? custom.notesZh ?? custom.notes
          : custom.notes ?? custom.notesZh
      const percent = custom.percent
      return (
        <div className="custom-update">
          <strong>{tr('Version {0}', custom.version)}</strong>
          {custom.size !== undefined && (
            <span>
              {tr('Installer size: {0} MB', (custom.size / 1000000).toFixed(1))}
            </span>
          )}
          {notes && (
            <div
              role="region"
              className="custom-notes selectable-text"
              aria-label={tr('Release notes')}
            >
              {notes}
            </div>
          )}
          {custom.phase === 'preparing' && (
            <div role="status">
              <progress aria-label={tr('Preparing update…')} />
              <span>{tr('Preparing update…')}</span>
            </div>
          )}
          {(custom.phase === 'downloading' ||
            custom.phase === 'cancelling') && (
            <>
              <progress
                max={100}
                value={percent}
                aria-label={tr('Downloading update…')}
              />
              <span>
                {percent === undefined
                  ? tr('Downloading update…')
                  : tr(
                      '{0}% · {1} MB/s',
                      Math.floor(percent),
                      ((custom.speed ?? 0) / 1000000).toFixed(2)
                    )}
              </span>
            </>
          )}
          {custom.phase === 'ready' && (
            <UpdateInfo
              message={tr(
                'An update has been downloaded and is ready to be installed.'
              )}
            />
          )}
        </div>
      )
    }

    switch (status) {
      case UpdateStatus.CheckingForUpdates:
        return (
          <UpdateInfo message={tr('Checking for updates…')} loading={true} />
        )
      case UpdateStatus.UpdateAvailable:
        return <UpdateInfo message={tr('Downloading update…')} loading={true} />
      case UpdateStatus.UpdateNotAvailable:
        if (!lastSuccessfulCheck) {
          return null
        }

        const richMessage = (
          <p>
            {tr('You have the latest version (last checked')}{' '}
            <RelativeTime date={lastSuccessfulCheck} />)
          </p>
        )

        const absoluteDate = formatDate(lastSuccessfulCheck)

        return (
          <UpdateInfo
            message={tr(
              'You have the latest version (last checked {0})',
              absoluteDate
            )}
            richMessage={richMessage}
          />
        )
      case UpdateStatus.UpdateReady:
        return (
          <UpdateInfo
            message={tr(
              'An update has been downloaded and is ready to be installed.'
            )}
          />
        )
      case UpdateStatus.UpdateNotChecked:
        return null
      default:
        return assertNever(status, `Unknown update status ${status}`)
    }
  }

  private renderUpdateErrors() {
    if (__LINUX__) {
      return null
    }

    if (!this.canCheckForUpdates) {
      return null
    }

    if (isOSNoLongerSupportedByElectron()) {
      return (
        <DialogError>
          {tr(
            'This operating system is no longer supported. Software updates have been disabled.'
          )}{' '}
          <LinkButton uri="https://docs.github.com/en/desktop/installing-and-configuring-github-desktop/overview/supported-operating-systems">
            {tr('Supported operating systems')}
          </LinkButton>
        </DialogError>
      )
    }

    if (__RELEASE_CHANNEL__ === 'custom') {
      const reason = this.props.updateState.custom?.error
      return reason ? (
        <DialogError>{customUpdateMessage(reason)}</DialogError>
      ) : null
    }

    // Without background checks, there may not have been any check at all
    if (!getAutoInstallUpdates()) {
      return null
    }

    if (!this.props.updateState.lastSuccessfulCheck) {
      return (
        <DialogError>
          {tr(
            "Couldn't determine the last time an update check was performed. You may be running an old version. Please try manually checking for updates and contact GitHub Support if the problem persists"
          )}
        </DialogError>
      )
    }

    return null
  }

  private renderBetaLink() {
    return (
      <Row>
        <p className="no-padding">
          <LinkButton uri={DesktopPlusReleaseNotesUri}>
            {tr('Desktop Plus Releases')}
          </LinkButton>
          <span className="separator">|</span>
          <LinkButton uri={UpstreamReleaseNotesUri}>
            {tr('Upstream Releases')}
          </LinkButton>
        </p>
      </Row>
    )
  }

  public render() {
    const name = this.props.applicationName
    const version = this.props.applicationVersion
    const releaseNotesLink = (
      <LinkButton uri={DesktopPlusReleaseNotesUri}>
        {tr('release notes')}
      </LinkButton>
    )

    const versionText = __DEV__
      ? tr('Build {0}', version)
      : tr('Version {0}', version)
    const titleId = 'Dialog_about'

    return (
      <Dialog
        id="about"
        titleId={titleId}
        onSubmit={this.props.onDismissed}
        onDismissed={this.props.onDismissed}
      >
        {this.renderUpdateErrors()}
        <DialogContent>
          <Row className="logo">
            <img src={DesktopLogo} alt={__APP_NAME__} width="64" height="64" />
          </Row>
          <h1 id={titleId}>
            {tr('About ')}
            {name}
          </h1>
          <p className="no-padding">
            <span className="selectable-text">
              {versionText} ({this.props.applicationArchitecture})
              {hasCustomBrand(__RELEASE_CHANNEL__) && (
                <span>
                  {' '}
                  · {tr('Upstream version {0}', __UPSTREAM_VERSION__)}
                </span>
              )}
            </span>{' '}
            ({releaseNotesLink})
          </p>
          {this.renderUpdateDetails()}
          {this.renderUpdateButton()}
          {this.renderBetaLink()}
          <div className="terms-and-license-container">
            <p className="no-padding terms-and-license">
              <LinkButton onClick={this.props.onShowTermsAndConditions}>
                {tr('Terms and Conditions')}
              </LinkButton>
            </p>
            <p className="no-padding terms-and-license">
              <LinkButton onClick={this.props.onShowAcknowledgements}>
                {tr('License and Open Source Notices')}
              </LinkButton>
            </p>
            <p className="terms-and-license">
              <LinkButton uri="https://gh.io/copilot-for-desktop-transparency">
                {tr('Responsible use of Copilot in Desktop Plus')}
              </LinkButton>
            </p>
          </div>
        </DialogContent>
        <DefaultDialogFooter />
      </Dialog>
    )
  }
}
