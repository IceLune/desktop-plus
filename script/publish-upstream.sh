#!/usr/bin/env bash
set -euo pipefail

# This job runs only trusted scripts from the original custom commit.
[[ "$GITHUB_REPOSITORY" == IceLune/desktop-plus && "$GITHUB_REF" == refs/heads/custom ]]
[[ "$GITHUB_EVENT_NAME" == schedule && "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
git fetch "$RUNNER_TEMP/candidate.bundle" refs/heads/auto-candidate
test "$(git rev-parse FETCH_HEAD)" = "$CANDIDATE"
test "$(git rev-parse "$CANDIDATE^1")" = "$GITHUB_SHA"
test "$(git show "$CANDIDATE:app/custom.json" | jq -r .version)" = "$VERSION"
upstream=$(git rev-parse "$CANDIDATE^2")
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
  echo '版本或草稿已存在，保留现状。' >> "$GITHUB_STEP_SUMMARY"
  exit 0
fi

# Stage all four attachments before updating the branch. Never overwrite a release.
notes="同步 [Desktop Plus 上游提交](https://github.com/desktop-plus/desktop-plus/commit/$upstream)。Windows x64 安装包未签名，请核对 SHA256SUMS.txt。"
gh release create "$tag" --draft --target custom --title "Desktop Plus Custom $VERSION" \
  --notes "$notes" "${assets[@]/#/$dir/}"
draft=$(gh api "$repo/releases" --jq ".[] | select(.draft and .tag_name == \"$tag\")")
id=$(jq -er '.id' <<< "$draft")
for name in "${assets[@]}"; do
  digest=$(sha256sum "$dir/$name" | cut -d' ' -f1)
  jq -e --arg n "$name" --arg d "sha256:$digest" \
    'any(.assets[]; .name == $n and .state == "uploaded" and .digest == $d)' <<< "$draft"
done
check_base
git push --atomic origin "$CANDIDATE:refs/heads/custom" "$CANDIDATE:refs/tags/$tag"
gh api --method PATCH "$repo/releases/$id" -F draft=false -f make_latest=true \
  -f target_commitish="$CANDIDATE" --jq .html_url >> "$GITHUB_STEP_SUMMARY"
