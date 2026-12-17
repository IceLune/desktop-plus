import { getLanguage, tr } from '../../lib/i18n'
import * as React from 'react'
import { getHTMLURL } from '../../lib/api'
import { lookupPreferredEmail } from '../../lib/email'
import type {
  CopilotQuotaSnapshots,
  ICopilotQuotaSnapshot,
} from '../../lib/stores/copilot-store'
import { isEnterpriseAccount, type Account } from '../../models/account'
import type { IAvatarUser } from '../../models/avatar'
import { Avatar } from '../lib/avatar'
import { Button } from '../lib/button'
import { TooltippedContent } from '../lib/tooltipped-content'
import { TooltipDirection } from '../lib/tooltip'
import { formatNumber } from '../../lib/format-number'
import { getNumberFormatPreference } from '../../models/formatting-preferences'

const snapshotDisplayNames: Record<string, string> = {
  get chat() {
    return tr('Chat messages')
  },
  get completions() {
    return tr('Code completions')
  },
  get premium_interactions() {
    return tr('Premium requests')
  },
  get session() {
    return tr('Session limits')
  },
  get weekly() {
    return tr('Weekly limits')
  },
}

const tokenBasedSnapshotDisplayNames: Record<string, string> = {
  get premium_interactions() {
    return tr('AI credits')
  },
}

const quotaKeys = ['chat', 'completions', 'premium_interactions']
const rateLimitKeys = ['session', 'weekly']

export interface ICategorizedSnapshot {
  readonly key: string
  readonly displayName: string
  readonly snapshot: ICopilotQuotaSnapshot
}

interface ISnapshotCardProps {
  readonly account: Account
  readonly snapshots: CopilotQuotaSnapshots | null
  readonly onConfigureModels?: (account: Account) => void
}

interface ISnapshotUsageItemProps {
  readonly item: ICategorizedSnapshot
  readonly tokenBasedBilling?: boolean
}

interface IQuotaProgressBarProps {
  readonly snapshot: ICopilotQuotaSnapshot
}

function getAccountAvatarUser(account: Account): IAvatarUser {
  return {
    name: account.name,
    email: lookupPreferredEmail(account),
    avatarURL: account.avatarURL,
    endpoint: account.endpoint,
  }
}

function hasTokenBasedBilling(snapshots: CopilotQuotaSnapshots): boolean {
  for (const snapshot of snapshots.values()) {
    if (snapshot.tokenBasedBilling) {
      return true
    }
  }

  return false
}

function getSnapshotDisplayName(
  key: string,
  tokenBasedBilling: boolean
): string {
  if (tokenBasedBilling) {
    const displayName = tokenBasedSnapshotDisplayNames[key]
    if (displayName !== undefined) {
      return displayName
    }
  }

  return snapshotDisplayNames[key] ?? key
}

function getUsedPercentage(snapshot: ICopilotQuotaSnapshot): number {
  if (snapshot.isUnlimitedEntitlement) {
    return 0
  }

  return Math.max(
    0,
    Math.min(100, Math.round(100 - snapshot.remainingPercentage))
  )
}

function formatAiCreditValue(credits: number): string {
  if (!Number.isFinite(credits) || credits <= 0) {
    return '0'
  }

  if (credits < 0.01) {
    return `<${formatNumber(0.01)}`
  }

  const maximumFractionDigits = credits >= 100 ? 0 : credits >= 10 ? 1 : 2

  return formatNumber(credits, {
    ...getNumberFormatPreference(),
    maximumFractionDigits,
  })
}

function formatUsedPercentage(snapshot: ICopilotQuotaSnapshot): string {
  return `${getUsedPercentage(snapshot)}%`
}

function formatUsageTooltip(
  snapshot: ICopilotQuotaSnapshot,
  displayName: string,
  isCredit: boolean
): string | undefined {
  if (snapshot.isUnlimitedEntitlement || snapshot.entitlementRequests <= 0) {
    return undefined
  }

  if (isCredit) {
    return tr(
      '{0} / {1} AI credits used',
      formatAiCreditValue(snapshot.usedRequests),
      formatAiCreditValue(snapshot.entitlementRequests)
    )
  }

  const formatRequests = (value: number) =>
    formatNumber(value, {
      ...getNumberFormatPreference(),
      maximumFractionDigits: 2,
    })

  return tr(
    '{0} / {1} {2} used',
    formatRequests(snapshot.usedRequests),
    formatRequests(snapshot.entitlementRequests),
    displayName.toLowerCase()
  )
}

function isFutureResetDate(resetDate: string | undefined): boolean {
  if (resetDate === undefined) {
    return false
  }

  return new Date(resetDate).getTime() > Date.now()
}

function pluralize(value: number, singular: 'minute' | 'hour' | 'day'): string {
  if (getLanguage() === 'zh-CN') {
    return tr(singular)
  }
  return value === 1 ? singular : `${singular}s`
}

function formatResetText(resetDate: string): string | null {
  const millisecondsUntilReset = new Date(resetDate).getTime() - Date.now()
  if (!Number.isFinite(millisecondsUntilReset) || millisecondsUntilReset <= 0) {
    return null
  }

  const minutes = Math.ceil(millisecondsUntilReset / (60 * 1000))
  if (minutes < 60) {
    return tr('resets in {0} {1}', minutes, pluralize(minutes, 'minute'))
  }

  const hours = Math.ceil(minutes / 60)
  if (hours < 24) {
    return tr('resets in {0} {1}', hours, pluralize(hours, 'hour'))
  }

  const days = Math.ceil(hours / 24)
  return tr('resets in {0} {1}', days, pluralize(days, 'day'))
}

function isQuotaVisible(snapshot: ICopilotQuotaSnapshot): boolean {
  return snapshot.isUnlimitedEntitlement || snapshot.entitlementRequests > 0
}

function isRateLimitVisible(snapshot: ICopilotQuotaSnapshot): boolean {
  return !snapshot.isUnlimitedEntitlement && snapshot.remainingPercentage < 100
}

function getCategorizedSnapshot(
  key: string,
  snapshot: ICopilotQuotaSnapshot,
  tokenBasedBilling: boolean
): ICategorizedSnapshot {
  return {
    key,
    displayName: getSnapshotDisplayName(key, tokenBasedBilling),
    snapshot,
  }
}

export function getVisibleQuotaSnapshots(
  snapshots: CopilotQuotaSnapshots,
  tokenBasedBilling: boolean
): ReadonlyArray<ICategorizedSnapshot> {
  const visibleSnapshots = new Array<ICategorizedSnapshot>()
  const premiumInteractions = snapshots.get('premium_interactions')
  const hasActivePremiumInteractions =
    premiumInteractions !== undefined && isQuotaVisible(premiumInteractions)

  for (const key of quotaKeys) {
    const snapshot = snapshots.get(key)
    if (snapshot === undefined || !isQuotaVisible(snapshot)) {
      continue
    }

    if (tokenBasedBilling && key === 'chat' && hasActivePremiumInteractions) {
      continue
    }

    visibleSnapshots.push(
      getCategorizedSnapshot(key, snapshot, tokenBasedBilling)
    )
  }

  return visibleSnapshots
}

export function getVisibleRateLimitSnapshots(
  snapshots: CopilotQuotaSnapshots,
  tokenBasedBilling: boolean
): ReadonlyArray<ICategorizedSnapshot> {
  const visibleSnapshots = new Array<ICategorizedSnapshot>()

  for (const key of rateLimitKeys) {
    const snapshot = snapshots.get(key)
    if (snapshot !== undefined && isRateLimitVisible(snapshot)) {
      visibleSnapshots.push(
        getCategorizedSnapshot(key, snapshot, tokenBasedBilling)
      )
    }
  }

  return visibleSnapshots
}

function QuotaProgressBar({ snapshot }: IQuotaProgressBarProps) {
  const usedPercentage = getUsedPercentage(snapshot)
  const disabled = snapshot.isUnlimitedEntitlement

  return (
    <div
      className={`copilot-snapshot-progress${disabled ? ' disabled' : ''}`}
      role="progressbar"
      aria-valuenow={usedPercentage}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={disabled ? tr('No usage limit') : undefined}
      aria-label={
        disabled ? tr('No usage limit') : tr('{0}% quota used', usedPercentage)
      }
    >
      <div
        className="copilot-snapshot-progress-value"
        style={{ width: `${usedPercentage}%` }}
      />
    </div>
  )
}

function SnapshotUsageItem({
  item,
  tokenBasedBilling = false,
}: ISnapshotUsageItemProps) {
  const { snapshot, displayName } = item
  const usageLabel = snapshot.isUnlimitedEntitlement
    ? tr('No usage limit')
    : formatUsedPercentage(snapshot)
  const usageTooltip = formatUsageTooltip(
    snapshot,
    displayName,
    item.key === 'premium_interactions' && tokenBasedBilling
  )
  const resetText =
    snapshot.resetDate !== undefined && isFutureResetDate(snapshot.resetDate)
      ? formatResetText(snapshot.resetDate)
      : null
  const showMonthlyResetFallback =
    item.key === 'premium_interactions' &&
    tokenBasedBilling &&
    !snapshot.isUnlimitedEntitlement &&
    resetText === null

  return (
    <div className="copilot-snapshot-item">
      <div className="copilot-snapshot-header">
        <span className="copilot-snapshot-title">
          <span className="copilot-snapshot-name">{displayName}</span>
          {!snapshot.isUnlimitedEntitlement && resetText !== null ? (
            <span className="copilot-snapshot-reset">({resetText})</span>
          ) : showMonthlyResetFallback ? (
            <span className="copilot-snapshot-reset">
              {tr('(resets monthly)')}
            </span>
          ) : null}
        </span>
        <TooltippedContent
          tooltip={usageTooltip}
          direction={TooltipDirection.NORTH}
          className="copilot-snapshot-usage"
        >
          {usageLabel}
        </TooltippedContent>
      </div>
      <QuotaProgressBar snapshot={snapshot} />
    </div>
  )
}

export class SnapshotCard extends React.Component<ISnapshotCardProps> {
  public render() {
    const { account, snapshots, onConfigureModels } = this.props
    const avatarUser = getAccountAvatarUser(account)

    return (
      <div className="copilot-snapshot-card">
        <div className="copilot-snapshot-account">
          <div className="copilot-snapshot-account-identity">
            <Avatar
              accounts={[account]}
              user={avatarUser}
              size={34}
              tooltip={false}
            />
            <div className="copilot-snapshot-account-info">
              {isEnterpriseAccount(account) ? (
                <>
                  <div className="account-title">
                    {account.name === account.login
                      ? `@${account.login}`
                      : `@${account.login} (${account.name})`}
                  </div>
                  <div className="endpoint">{getHTMLURL(account.endpoint)}</div>
                </>
              ) : (
                <>
                  <div className="name">{account.name}</div>
                  <div className="login">@{account.login}</div>
                </>
              )}
            </div>
          </div>
          {onConfigureModels !== undefined && (
            <Button onClick={this.onConfigureModelsClick}>
              {tr('Configure…')}
            </Button>
          )}
        </div>
        {snapshots === null
          ? renderLoadingSnapshots()
          : renderSnapshots(snapshots)}
      </div>
    )
  }

  private onConfigureModelsClick = () => {
    this.props.onConfigureModels?.(this.props.account)
  }
}

function renderLoadingSnapshots(): JSX.Element {
  return <p className="copilot-usage-empty">{tr('Loading Copilot usage…')}</p>
}

function renderSnapshots(snapshots: CopilotQuotaSnapshots): JSX.Element {
  const tokenBasedBilling = hasTokenBasedBilling(snapshots)
  const rateLimits = getVisibleRateLimitSnapshots(snapshots, tokenBasedBilling)
  const quotas = getVisibleQuotaSnapshots(snapshots, tokenBasedBilling)

  if (rateLimits.length === 0 && quotas.length === 0) {
    return (
      <p className="copilot-usage-empty">
        {tr('No Copilot usage data available yet.')}
      </p>
    )
  }

  return (
    <>
      {rateLimits.length > 0 && (
        <div className="copilot-snapshot-card-list">
          {rateLimits.map(item => (
            <SnapshotUsageItem key={item.key} item={item} />
          ))}
        </div>
      )}
      {quotas.length > 0 && (
        <div className="copilot-snapshot-card-list">
          {quotas.map(item => (
            <SnapshotUsageItem
              key={item.key}
              item={item}
              tokenBasedBilling={tokenBasedBilling}
            />
          ))}
        </div>
      )}
    </>
  )
}
