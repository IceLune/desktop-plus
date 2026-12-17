import { tr } from '../../lib/i18n'
import * as React from 'react'
import { GitHubRepository } from '../../models/github-repository'
import {
  RepoRulesMetadataFailure,
  RepoRulesMetadataFailures,
} from '../../models/repo-rules'
import { RepoRulesetsForBranchLink } from './repo-rulesets-for-branch-link'
import { RepoRulesetLink } from './repo-ruleset-link'

interface IRepoRulesMetadataFailureListProps {
  readonly repository: GitHubRepository
  readonly branch: string
  readonly failures: RepoRulesMetadataFailures

  /**
   * Text that will come before the standard text, should be the name of the rule
   * that's being checked. For example, "The email in your global Git config" or
   * "This commit message".
   */
  readonly leadingText: string | JSX.Element
}

/**
 * Returns a standard message for failed repo metadata rules.
 */
export class RepoRulesMetadataFailureList extends React.Component<IRepoRulesMetadataFailureListProps> {
  public render() {
    const { repository, branch, failures, leadingText } = this.props

    const totalFails = failures.failed.length + failures.bypassed.length
    let endText: string
    if (failures.status === 'bypass') {
      endText = tr(
        ', but you can bypass {0?}. Proceed with caution!',
        totalFails === 1 ? 'it' : 'them'
      )
    } else {
      endText = '.'
    }

    return (
      <div className="repo-rules-failure-list-component">
        <p>
          {leadingText}
          {tr(' fails ')}
          {totalFails}
          {totalFails > 1 ? tr(' rules') : tr(' rule')}
          {endText}{' '}
          <RepoRulesetsForBranchLink repository={repository} branch={branch}>
            {tr('View all rulesets for this branch.')}
          </RepoRulesetsForBranchLink>
        </p>
        {this.renderRuleFailureList(failures.failed, tr('Failed'))}
        {this.renderRuleFailureList(failures.bypassed, tr('Bypassed'))}
      </div>
    )
  }

  private renderRuleFailureList(
    failures: RepoRulesMetadataFailure[],
    label: string
  ) {
    if (failures.length === 0) {
      return null
    }
    const rulesText = __DARWIN__ ? tr('Rules') : tr('rules')
    const labelId = `repo-rule-list-label-${label.toLowerCase()}`
    return (
      <div className="repo-rule-list">
        <label id={labelId}>
          {label} {rulesText}:
        </label>
        <ul aria-labelledby={labelId}>
          {failures.map(f => (
            <li key={`${f.description}-${f.rulesetId}`}>
              <RepoRulesetLink
                repository={this.props.repository}
                rulesetId={f.rulesetId}
              >
                {f.description}
              </RepoRulesetLink>
            </li>
          ))}
        </ul>
      </div>
    )
  }
}
