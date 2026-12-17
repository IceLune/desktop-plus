import { tr } from '../../lib/i18n'
import * as React from 'react'
import * as URL from 'url'
import { Dialog, DialogContent, DialogFooter } from '../dialog'
import { OkCancelButtonGroup } from '../dialog/ok-cancel-button-group'

interface IUntrustedCertificateProps {
  /** The untrusted certificate. */
  readonly certificate: Electron.Certificate

  /** The URL which was being accessed. */
  readonly url: string

  /** The function to call when the user chooses to dismiss the dialog. */
  readonly onDismissed: () => void

  /**
   * The function to call when the user chooses to continue in the process of
   * trusting the certificate.
   */
  readonly onContinue: (certificate: Electron.Certificate) => void
}

/**
 * The dialog we display when an API request encounters an untrusted
 * certificate.
 *
 * An easy way to test this dialog is to attempt to sign in to GitHub
 * Enterprise using  one of the badssl.com domains, such
 * as https://self-signed.badssl.com/
 */
export class UntrustedCertificate extends React.Component<
  IUntrustedCertificateProps,
  {}
> {
  public render() {
    const host = URL.parse(this.props.url).hostname

    return (
      <Dialog
        title={__DARWIN__ ? tr('Untrusted Server') : tr('Untrusted server')}
        onDismissed={this.props.onDismissed}
        onSubmit={this.onContinue}
        type={__DARWIN__ ? 'warning' : 'error'}
      >
        <DialogContent>
          <p>
            {tr('Desktop Plus cannot verify the identity of ')}
            {host}
            {tr('. The certificate (')}
            {this.props.certificate.subjectName}
            {tr(') is invalid or untrusted.')}{' '}
            <strong>
              {tr('This may indicate attackers are trying to steal your data.')}
            </strong>
          </p>
          <p>{tr('In some cases, this may be expected. For example:')}</p>
          <ul>
            <li>{tr('If this is a GitHub Enterprise trial.')}</li>
            <li>
              {tr(
                'If your GitHub Enterprise instance is run on an unusual top-level domain.'
              )}
            </li>
          </ul>
          <p>
            {tr(
              'If you are unsure of what to do, cancel and contact your system administrator.'
            )}
          </p>
        </DialogContent>
        <DialogFooter>
          <OkCancelButtonGroup
            destructive={true}
            okButtonText={
              __DARWIN__ ? tr('View Certificate') : tr('Add certificate')
            }
          />
        </DialogFooter>
      </Dialog>
    )
  }

  private onContinue = () => {
    this.props.onDismissed()
    this.props.onContinue(this.props.certificate)
  }
}
