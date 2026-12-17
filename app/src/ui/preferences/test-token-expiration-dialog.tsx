import { tr } from '../../lib/i18n'
import * as React from 'react'
import { Account, getAccountKey } from '../../models/account'
import { IAccountTokenExpiration } from '../../lib/credential-sessions'
import { Dispatcher } from '../dispatcher'
import { Dialog, DialogContent, DialogError, DialogFooter } from '../dialog'
import { OkCancelButtonGroup } from '../dialog/ok-cancel-button-group'
import { Button } from '../lib/button'
import { Select } from '../lib/select'
import { Row } from '../lib/row'

interface ITestTokenExpirationDialogProps {
  readonly accounts: ReadonlyArray<Account>
  readonly dispatcher: Pick<
    Dispatcher,
    | 'getAccountTokenExpirationForTesting'
    | 'setAccountTokenExpirationForTesting'
  >
  readonly onDismissed: () => void
}

interface ITestTokenExpirationDialogState {
  /** The selected account's `getAccountKey`, or '' when there is none. */
  readonly accountKey: string
  readonly expiration: IAccountTokenExpiration | null
  readonly dateTime: string
  readonly busy: boolean
  readonly error: string | null
  readonly message: string | null
}

function firstAccountKey(accounts: ReadonlyArray<Account>): string {
  const first = accounts.at(0)
  return first === undefined ? '' : getAccountKey(first)
}

function localDateTime(expiresAt: number | undefined): string {
  if (expiresAt === undefined) {
    return ''
  }
  const date = new Date(expiresAt)
  return new Date(expiresAt - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 19)
}

function describeExpiration(expiresAt: number | undefined): string {
  return expiresAt === undefined
    ? tr('Unknown')
    : new Date(expiresAt).toLocaleString()
}

/** Session-only controls for exercising access-token expiration and renewal. */
export class TestTokenExpirationDialog extends React.Component<
  ITestTokenExpirationDialogProps,
  ITestTokenExpirationDialogState
> {
  private requestId = 0
  private readonly presets = [
    {
      get label() {
        return tr('Expired')
      },
      onClick: () => this.usePreset(-1),
    },
    {
      get label() {
        return tr('In 10 min')
      },
      onClick: () => this.usePreset(10),
    },
    {
      get label() {
        return tr('In 1h')
      },
      onClick: () => this.usePreset(60),
    },
    {
      get label() {
        return tr('In 62 min')
      },
      onClick: () => this.usePreset(62),
    },
    {
      get label() {
        return tr('In 8h')
      },
      onClick: () => this.usePreset(480),
    },
  ]

  public constructor(props: ITestTokenExpirationDialogProps) {
    super(props)
    this.state = {
      accountKey: firstAccountKey(props.accounts),
      expiration: null,
      dateTime: '',
      busy: false,
      error: null,
      message: null,
    }
  }

  public componentDidMount() {
    void this.loadExpiration()
  }

  public componentDidUpdate(prevProps: ITestTokenExpirationDialogProps) {
    const account = this.getSelectedAccount()
    const previousAccount = prevProps.accounts.find(
      a => getAccountKey(a) === this.state.accountKey
    )
    if (
      account === undefined &&
      (this.state.accountKey !== '' || this.props.accounts.length > 0)
    ) {
      this.setState(
        { accountKey: firstAccountKey(this.props.accounts) },
        this.loadExpiration
      )
    } else if (account !== previousAccount) {
      void this.loadExpiration()
    }
  }

  public componentWillUnmount() {
    this.requestId++
  }

  public render() {
    const { expiration, busy, error, dateTime, message } = this.state
    const disabled = busy || expiration?.isRefreshable !== true
    return (
      <Dialog
        id="test-token-expiration"
        title={tr('Test Token Expiration')}
        onSubmit={this.onApply}
        onDismissed={this.props.onDismissed}
      >
        {error !== null && <DialogError>{error}</DialogError>}
        <DialogContent>
          <p>
            {tr(
              "Change Desktop's local access-token expiration, not GitHub's actual token lifetime. Overrides reset on token renewal or app restart. No credentials are displayed or saved by this dialog."
            )}
          </p>
          {this.props.accounts.length === 0 ? (
            <p>
              {tr(
                'Sign in to an account with a refreshable token to test expiration.'
              )}
            </p>
          ) : (
            <>
              <Row>
                <Select
                  label={tr('Account')}
                  value={this.state.accountKey}
                  disabled={busy}
                  onChange={this.onAccountChanged}
                >
                  {this.props.accounts.map(account => (
                    <option
                      key={getAccountKey(account)}
                      value={getAccountKey(account)}
                    >
                      {account.login} ({account.friendlyEndpoint})
                    </option>
                  ))}
                </Select>
              </Row>
              {expiration !== null && (
                <>
                  <p>
                    {tr('Current local expiry:')}{' '}
                    {describeExpiration(expiration.expiresAt)}
                    {expiration.isOverridden && tr(' (overridden)')}
                  </p>
                  {expiration.isOverridden && (
                    <p>
                      {tr('Original expiry:')}{' '}
                      {describeExpiration(expiration.originalExpiresAt)}
                    </p>
                  )}
                  {!expiration.isRefreshable && (
                    <p>
                      {tr(
                        'This account does not have a refreshable token. Sign in again with short-lived tokens enabled to test expiration.'
                      )}
                    </p>
                  )}
                </>
              )}
              <Row>
                <div className="text-box-component">
                  <label htmlFor="test-token-expiration-date-time">
                    {tr('Expiration (local time)')}
                  </label>
                  <input
                    id="test-token-expiration-date-time"
                    type="datetime-local"
                    step={1}
                    value={dateTime}
                    disabled={disabled}
                    required={true}
                    onChange={this.onDateTimeChanged}
                  />
                </div>
              </Row>
              <Row className="token-expiration-presets">
                {this.presets.map(preset => (
                  <Button
                    key={preset.label}
                    type="button"
                    disabled={disabled}
                    onClick={preset.onClick}
                  >
                    {preset.label}
                  </Button>
                ))}
              </Row>
              <p>
                {tr(
                  'Ordinary requests refresh within 10 minutes of expiry. Copilot session creation refreshes within 61 minutes and 1 second. Renewal happens when authenticated work next requests a token.'
                )}
              </p>
              <Row>
                <Button
                  type="button"
                  disabled={busy || expiration?.isOverridden !== true}
                  onClick={this.onReset}
                >
                  {tr('Reset override')}
                </Button>
                <Button
                  type="button"
                  disabled={busy}
                  onClick={this.loadExpiration}
                >
                  {tr('Reload details')}
                </Button>
              </Row>
            </>
          )}
          {message !== null && <p role="status">{message}</p>}
        </DialogContent>
        <DialogFooter>
          <OkCancelButtonGroup
            okButtonText={tr('Apply expiry')}
            okButtonDisabled={
              disabled || this.getChosenExpiration() === undefined
            }
            cancelButtonText={tr('Close')}
          />
        </DialogFooter>
      </Dialog>
    )
  }

  private getSelectedAccount() {
    return this.props.accounts.find(
      a => getAccountKey(a) === this.state.accountKey
    )
  }

  private getChosenExpiration(): number | undefined {
    const value = new Date(this.state.dateTime).getTime()
    return Number.isSafeInteger(value) && value >= 0 ? value : undefined
  }

  private loadExpiration = async () => {
    const id = ++this.requestId
    const account = this.getSelectedAccount()
    this.setState({
      expiration: null,
      busy: account !== undefined,
      error: null,
      message: null,
    })
    if (account === undefined) {
      return
    }
    try {
      const expiration =
        await this.props.dispatcher.getAccountTokenExpirationForTesting(account)
      if (id === this.requestId) {
        this.setState({
          expiration,
          dateTime: localDateTime(expiration.expiresAt),
          busy: false,
        })
      }
    } catch (error) {
      log.error('Unable to read test token expiration', error)
      if (id === this.requestId) {
        this.setState({
          error:
            error instanceof Error
              ? error.message
              : tr('Unable to read token expiration. See the log for details.'),
          busy: false,
        })
      }
    }
  }

  private onAccountChanged = (event: React.FormEvent<HTMLSelectElement>) => {
    this.setState(
      { accountKey: event.currentTarget.value },
      this.loadExpiration
    )
  }

  private onDateTimeChanged = (event: React.ChangeEvent<HTMLInputElement>) => {
    this.setState({ dateTime: event.currentTarget.value, message: null })
  }

  private usePreset(minutes: number) {
    this.setState({
      dateTime: localDateTime(Date.now() + minutes * 60_000),
      message: null,
    })
  }

  private onApply = async () => {
    const expiresAt = this.getChosenExpiration()
    if (expiresAt === undefined) {
      this.setState({
        error: tr('Choose a valid token expiration date and time.'),
      })
      return
    }
    await this.updateExpiration(expiresAt)
  }

  private onReset = () => this.updateExpiration(undefined)

  private async updateExpiration(expiresAt: number | undefined) {
    const account = this.getSelectedAccount()
    if (account === undefined) {
      this.setState({ error: tr('Select a signed-in account.') })
      return
    }
    const id = ++this.requestId
    this.setState({ busy: true, error: null, message: null })
    try {
      const expiration =
        await this.props.dispatcher.setAccountTokenExpirationForTesting(
          account,
          expiresAt
        )
      if (id === this.requestId) {
        this.setState({
          expiration,
          dateTime: localDateTime(expiration.expiresAt),
          busy: false,
          message:
            expiresAt === undefined
              ? tr('Original expiration restored.')
              : tr('Expiration override applied.'),
        })
      }
    } catch (error) {
      log.error('Unable to change test token expiration', error)
      if (id === this.requestId) {
        this.setState({
          error:
            error instanceof Error
              ? error.message
              : tr(
                  'Unable to change token expiration. See the log for details.'
                ),
          busy: false,
        })
      }
    }
  }
}
