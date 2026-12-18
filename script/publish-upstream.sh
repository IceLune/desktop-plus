#!/usr/bin/env bash
set -euo pipefail

# This job runs only trusted scripts from the original custom commit.
[[ "$GITHUB_REPOSITORY" == IceLune/desktop-plus && "$GITHUB_REF" == refs/heads/custom ]]
[[ ( "$GITHUB_EVENT_NAME" == schedule || "$GITHUB_EVENT_NAME" == workflow_dispatch ) && "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
git fetch "$RUNNER_TEMP/candidate.bundle" refs/heads/auto-candidate
test "$(git rev-parse FETCH_HEAD)" = "$CANDIDATE"
test "$(git rev-parse "$CANDIDATE^1")" = "$GITHUB_SHA"
test "$(git show "$CANDIDATE:app/custom.json" | jq -r .version)" = "$VERSION"
notes="$RUNNER_TEMP/release-notes.md"
if [[ "$GITHUB_EVENT_NAME" == schedule ]]; then
  upstream=$(git rev-parse "$CANDIDATE^2")
  base=$(git merge-base "$GITHUB_SHA" "$upstream")
  printf '同步 [Desktop Plus](https://github.com/desktop-plus/desktop-plus) 上游 `main` 分支。\n\n[查看本次上游变更 →](https://github.com/desktop-plus/desktop-plus/compare/%s...%s)\n' "$base" "$upstream" > "$notes"
else
  test "$(git diff --name-only "$GITHUB_SHA" "$CANDIDATE")" = app/custom.json
  git show "$CANDIDATE:app/custom.json" | jq -er '.releaseNotesZh | select(length > 0)' > "$notes"
fi
tag="custom-v$VERSION"
repo="repos/$GITHUB_REPOSITORY"
installer="DesktopPlusCustom-v$VERSION-windows-x64.exe"
assets=("$installer" "$installer.blockmap" latest.yml SHA256SUMS.txt)
dir="$RUNNER_TEMP/assets"
(
  cd "$dir"
  test "$(wc -l < SHA256SUMS.txt)" -eq 3
  for name in "${assets[@]:0:3}"; do
    test -s "$name"
    grep -Fxq "$(sha256sum "$name")" <(tr -d '\r' < SHA256SUMS.txt)
  done
  jq -e --arg v "$VERSION" --arg url "https://github.com/$GITHUB_REPOSITORY/releases/download/$tag/$installer" \
    '.version == $v and .path == $url and .files[0].url == $url' latest.yml
)

check_base() {
  test "$(gh api "$repo/commits/custom" --jq .sha)" = "$GITHUB_SHA"
  test "$(gh api "$repo/releases/latest" --jq .tag_name)" = "custom-v$PREVIOUS"
}
check_base
tags=$(gh api "$repo/releases" --paginate --jq '.[].tag_name')
if grep -Fxq "$tag" <<< "$tags" || git show-ref --verify --quiet "refs/tags/$tag"; then
  echo '版本已存在，停止发布。' >> "$GITHUB_STEP_SUMMARY"
  exit 1
fi

git push --atomic origin "$CANDIDATE:refs/heads/custom" "$CANDIDATE:refs/tags/$tag"
gh release create "$tag" --verify-tag --latest --title "Desktop Plus Custom $VERSION" \
  --notes-file "$notes" "${assets[@]/#/$dir/}" >> "$GITHUB_STEP_SUMMARY"
release=$(gh api "$repo/releases/tags/$tag")
for name in "${assets[@]}"; do
  digest=$(sha256sum "$dir/$name" | cut -d' ' -f1)
  jq -e --arg n "$name" --arg d "sha256:$digest" \
    'any(.assets[]; .name == $n and .state == "uploaded" and .digest == $d)' <<< "$release"
done
test "$(gh api "$repo/releases/latest" --jq .tag_name)" = "$tag"
