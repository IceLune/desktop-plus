import { tr } from '../../../lib/i18n'
import { ManualConflictResolution } from '../../../models/manual-conflict-resolution'
import {
  ConflictedFileStatus,
  GitStatusEntry,
  isManualConflict,
  ManualConflict,
} from '../../../models/status'
import * as octicons from '../../octicons/octicons.generated'

export type CopilotFileResolutionChoice = 'copilot' | 'ours' | 'theirs'

/** Label and icon for each resolution choice. */
export const resolutionChoices = {
  copilot: { label: 'Copilot', icon: octicons.copilot },
  ours: {
    get label() {
      return tr('Current')
    },
    icon: octicons.chevronLeft,
  },
  theirs: {
    get label() {
      return tr('Incoming')
    },
    icon: octicons.chevronRight,
  },
} as const

/**
 * Derive the resolution choice for a file from the manual resolutions map.
 * Defaults to 'copilot' when no manual override is set.
 */
export function getResolutionChoiceForFile(
  path: string,
  manualResolutions: Map<string, ManualConflictResolution>
): CopilotFileResolutionChoice {
  const manual = manualResolutions.get(path)
  if (manual === ManualConflictResolution.ours) {
    return 'ours'
  }
  if (manual === ManualConflictResolution.theirs) {
    return 'theirs'
  }
  return 'copilot'
}

/**
 * Returns true when the conflicted file status represents a delete-vs-modify
 * conflict: one side deleted the file, the other modified it.
 */
export function isDeleteConflictFile(
  status: ConflictedFileStatus
): status is ManualConflict {
  if (!isManualConflict(status)) {
    return false
  }
  const { us, them } = status.entry
  return (
    (us === GitStatusEntry.Deleted && them !== GitStatusEntry.Deleted) ||
    (them === GitStatusEntry.Deleted && us !== GitStatusEntry.Deleted)
  )
}

/**
 * For a delete-vs-modify conflict, returns which side deleted the file.
 */
export function getDeletedSide(
  status: ManualConflict
): 'ours' | 'theirs' | undefined {
  if (status.entry.us === GitStatusEntry.Deleted) {
    return 'ours'
  }
  if (status.entry.them === GitStatusEntry.Deleted) {
    return 'theirs'
  }
  return undefined
}

/**
 * Context menu labels for a delete-vs-modify conflict file. Returns
 * user-friendly labels like "Keep file (from branch-x)" and
 * "Delete file (from branch-y)" mapped to 'ours' and 'theirs'.
 */
export function getDeleteConflictLabels(
  status: ManualConflict,
  ourBranch?: string,
  theirBranch?: string
): { readonly oursLabel: string; readonly theirsLabel: string } {
  const deletedSide = getDeletedSide(status)

  if (deletedSide === 'ours') {
    const keepSuffix = theirBranch ? tr(' from {0}', theirBranch) : ''
    const deleteSuffix = ourBranch ? tr(' on {0}', ourBranch) : ''
    return {
      oursLabel: tr('Delete file{0}', deleteSuffix),
      theirsLabel: tr('Keep file{0}', keepSuffix),
    }
  }

  const keepSuffix = ourBranch ? tr(' from {0}', ourBranch) : ''
  const deleteSuffix = theirBranch ? tr(' on {0}', theirBranch) : ''
  return {
    oursLabel: tr('Keep file{0}', keepSuffix),
    theirsLabel: tr('Delete file{0}', deleteSuffix),
  }
}

/**
 * For a delete-vs-modify conflict, returns the resolution choice label
 * ("Keep file" or "Delete file") for the current choice.
 */
export function getDeleteConflictChoiceLabel(
  choice: CopilotFileResolutionChoice,
  status: ManualConflict
): string {
  const deletedSide = getDeletedSide(status)

  if (choice === 'copilot') {
    return 'Copilot'
  }

  if (deletedSide === 'ours') {
    return choice === 'ours' ? tr('Delete file') : tr('Keep file')
  }

  return choice === 'ours' ? tr('Keep file') : tr('Delete file')
}

/**
 * Returns the ours/theirs dropdown labels for a conflicted file, handling
 * both delete-vs-modify and regular text conflicts.
 */
export function getOursTheirsLabels(
  status: ConflictedFileStatus | undefined,
  ourBranch?: string,
  theirBranch?: string
): { readonly oursLabel: string; readonly theirsLabel: string } {
  if (status !== undefined && isDeleteConflictFile(status)) {
    return getDeleteConflictLabels(status, ourBranch, theirBranch)
  }

  const oursLabel = ourBranch
    ? tr('Use current file from {0}', ourBranch)
    : tr('Use current file')
  const theirsLabel = theirBranch
    ? tr('Use incoming file from {0}', theirBranch)
    : tr('Use incoming file')
  return { oursLabel, theirsLabel }
}
