$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$config = Get-Content app/custom.json -Raw | ConvertFrom-Json
$version = $config.version
if ($version -notmatch '^\d+\.\d+\.\d+$' -or $config.repository -cne 'IceLune/desktop-plus' -or $config.id -cne 'DesktopPlusCustom') {
  throw 'Unexpected custom release identity'
}
$root = 'dist/custom'
$installer = "DesktopPlusCustom-v$version-windows-x64.exe"
$package = "DesktopPlusCustom-x64-$version-full.nupkg"
$tag = "custom-v$version"
$url = "https://github.com/$($config.repository)/releases/download/$tag/$package"
$feed = (Get-Content "$root/RELEASES" -Raw).Trim()
$sha = (Get-FileHash "$root/$package" -Algorithm SHA1).Hash
$size = (Get-Item "$root/$package").Length
if ($feed -cne "$sha $url $size" -and $feed -cne "$($sha.ToLowerInvariant()) $url $size") {
  throw "Invalid RELEASES manifest: $feed"
}
if ((Get-Item "$root/$installer").Length -lt 10MB) { throw 'Incomplete installer' }
$zip = [IO.Compression.ZipFile]::OpenRead((Resolve-Path "$root/$package").Path)
try {
  foreach ($file in 'DesktopPlusCustom.exe', 'resources/app/main.js', 'resources/app/renderer.js', 'resources/app/package.json') {
    $entry = @($zip.Entries | Where-Object { $_.FullName.Replace('\','/').EndsWith("/$file") })
    if ($entry.Count -ne 1 -or !$entry[0].Length) { throw "Missing or duplicate $file" }
  }
  $reader = [IO.StreamReader]::new($entry[0].Open())
  try { $pkg = $reader.ReadToEnd() | ConvertFrom-Json } finally { $reader.Dispose() }
  if ($pkg.version -cne $version -or $pkg.productName -cne $config.name) { throw 'Wrong packaged app' }
} finally { $zip.Dispose() }
$files = @($installer, $package, 'RELEASES')
$files | ForEach-Object {
  "$((Get-FileHash "$root/$_" -Algorithm SHA256).Hash.ToLowerInvariant())  $_"
} | Set-Content "$root/SHA256SUMS.txt" -Encoding ascii
Get-Content "$root/SHA256SUMS.txt"
