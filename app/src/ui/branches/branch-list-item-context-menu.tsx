import { tr } from '../../lib/i18n'
import { IMenuItem } from '../../lib/menu-item'
import { writeClipboardText } from '../main-process-proxy'
import { Branch, BranchType } from '../../models/branch'
import { GitHubRepository } from '../../models/github-repository'
import { getForgejoName } from '../../lib/forgejo-name'
import { assertNever } from '../../lib/fatal-error'

interface IBranchContextMenuConfig {
  branch: Branch
  gitHubRepository: GitHubRepository | null
  onRenameBranch?: (branchName: string) => void
  onViewBranchOnGitHub?: () => void
  onViewPullRequestOnGitHub?: () => void
  onSetAsDefaultBranch?: (branchName: string) => void
  onDuplicateBranch?: (branch: Branch) => void
  onDeleteBranch?: (branchName: string) => void
  onDeleteUnusedLocalBranches?: () => void
  onPullSingleBranch?: (branchName: string) => void
  onCheckoutInNewWorktree?: (branch: Branch) => void
}

export function generateBranchContextMenuItems(
  config: IBranchContextMenuConfig
): IMenuItem[] {
  const {
    branch,
    gitHubRepository,
    onRenameBranch,
    onViewBranchOnGitHub,
    onViewPullRequestOnGitHub,
    onSetAsDefaultBranch,
    onDuplicateBranch,
    onDeleteBranch,
    onDeleteUnusedLocalBranches,
    onPullSingleBranch,
    onCheckoutInNewWorktree,
  } = config
  const items = new Array<IMenuItem>()

  if (onRenameBranch !== undefined) {
    items.push({
      label: tr('Rename…'),
      action: () => onRenameBranch(branch.name),
      enabled: branch.type === BranchType.Local,
    })
  }

  items.push({
    label: __DARWIN__ ? tr('Copy Branch Name') : tr('Copy branch name'),
    action: () => writeClipboardText(branch.name),
  })

  if (onViewBranchOnGitHub !== undefined && gitHubRepository !== null) {
    items.push({
      label: getViewBranchLabel(gitHubRepository),
      action: () => onViewBranchOnGitHub(),
    })
  }

  if (onViewPullRequestOnGitHub !== undefined && gitHubRepository !== null) {
    items.push({
      label: getViewPullRequestLabel(gitHubRepository),
      action: () => onViewPullRequestOnGitHub(),
    })
  }

  if (onCheckoutInNewWorktree !== undefined) {
    items.push({
      label: __DARWIN__
        ? tr('Checkout in New Worktree…')
        : tr('Checkout in new worktree…'),
      action: () => onCheckoutInNewWorktree(branch),
    })
  }

  if (onDuplicateBranch !== undefined) {
    items.push({
      label: __DARWIN__ ? tr('Duplicate Branch…') : tr('Duplicate branch…'),
      action: () => onDuplicateBranch(branch),
    })
  }

  if (onPullSingleBranch) {
    items.push({ type: 'separator' })
    items.push({
      label: __DARWIN__ ? tr('Pull Branch') : tr('Pull branch'),
      action: () => onPullSingleBranch(branch.name),
      enabled: true,
    })
  }

  if (onSetAsDefaultBranch !== undefined) {
    items.push({
      label: __DARWIN__
        ? tr('Set as Default Branch')
        : tr('Set as default branch'),
      action: () => onSetAsDefaultBranch(branch.nameWithoutRemote),
    })
  }

  if (onDeleteBranch !== undefined) {
    items.push({ type: 'separator' })
    items.push({
      label: tr('Delete…'),
      action: () => onDeleteBranch(branch.name),
    })
  }

  if (onDeleteUnusedLocalBranches !== undefined) {
    items.push({
      label: __DARWIN__
        ? tr('Delete Unused Local Branches…')
        : tr('Delete unused local branches…'),
      action: () => onDeleteUnusedLocalBranches(),
    })
  }

  return items
}

function getViewBranchLabel(gitHubRepository: GitHubRepository): string {
  const branch = __DARWIN__ ? tr('Branch') : tr('branch')
  switch (gitHubRepository.type) {
    case 'github':
      return tr('View {0} on GitHub', branch)
    case 'bitbucket':
      return tr('View {0} on Bitbucket', branch)
    case 'gitlab':
      return tr('View {0} on GitLab', branch)
    case 'forgejo':
      return tr(
        'View {0} on {1}',
        branch,
        getForgejoName(gitHubRepository.endpoint)
      )
    case 'gitea':
      return tr('View {0} on Gitea', branch)
    default:
      return assertNever(
        gitHubRepository.type,
        `Unknown repo type: ${gitHubRepository.type}`
      )
  }
}

function getViewPullRequestLabel(gitHubRepository: GitHubRepository): string {
  switch (gitHubRepository.type) {
    case 'github':
      return tr('View Pull Request on GitHub')
    case 'bitbucket':
      return tr('View Pull Request on Bitbucket')
    case 'gitlab':
      return tr('View Merge Request on GitLab')
    case 'forgejo':
      return tr(
        'View Pull Request on {0}',
        getForgejoName(gitHubRepository.endpoint)
      )
    case 'gitea':
      return tr('View Pull Request on Gitea')
    default:
      return assertNever(
        gitHubRepository.type,
        `Unknown repo type: ${gitHubRepository.type}`
      )
  }
}
