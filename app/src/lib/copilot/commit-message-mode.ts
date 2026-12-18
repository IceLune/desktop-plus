import { getBoolean, setBoolean } from '../local-storage'

const key = 'copilot-filter-commit-diff'

export function getFilterCommitDiff() {
  return getBoolean(key, true)
}

export function setFilterCommitDiff(enabled: boolean) {
  setBoolean(key, enabled)
}
