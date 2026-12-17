$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$config = Get-Content app/custom.json -Raw | ConvertFrom-Json
$version = $config.version
if ($version -notmatch '^\d+\.\d+\.\d+$' -or $config.repository -cne 'IceLune/desktop-plus' -or $config.id -cne 'DesktopPlusCustom') {
  throw 'Unexpected custom release identity'
}
$root = 'dist/nsis'
$installer = "DesktopPlusCustom-v$version-windows-x64.exe"
$exe = Get-Item "$root/$installer"
$feed = Get-Content "$root/latest.yml" -Raw | ConvertFrom-Json
$url = "https://github.com/$($config.repository)/releases/download/custom-v$version/$installer"
$sha = [Convert]::ToBase64String([Convert]::FromHexString((Get-FileHash $exe.FullName -Algorithm SHA512).Hash))
if ($exe.Length -lt 10MB -or $feed.version -cne $version -or $feed.files.Count -ne 1 -or
    $feed.files[0].size -ne $exe.Length -or $feed.files[0].url -cne $url -or $feed.path -cne $url -or
    $feed.files[0].sha512 -cne $sha -or $feed.sha512 -cne $sha) {
  throw 'Invalid NSIS installer or update manifest'
}
$installer, 'latest.yml' | ForEach-Object {
  "$((Get-FileHash "$root/$_" -Algorithm SHA256).Hash.ToLowerInvariant())  $_"
} | Set-Content "$root/SHA256SUMS.txt" -Encoding ascii
Get-Content "$root/SHA256SUMS.txt"
