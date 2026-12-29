$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
  throw 'This installation test requires a disposable GitHub-hosted runner'
}
$setup = (Get-Item dist/nsis/*-windows-x64.exe).FullName
$root = Join-Path $env:RUNNER_TEMP "测试 安装 $([guid]::NewGuid())\DesktopPlusCustom"
$desktop = Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Desktop Plus Custom.lnk'
$menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Desktop Plus Custom.lnk'
$application = Join-Path $root 'DesktopPlusCustom.exe'
$uninstall = Join-Path $root 'Uninstall DesktopPlusCustom.exe'
function Invoke-SetupTest([string]$file, [string]$arguments, [int]$expected = 0) {
  Write-Host "Testing $file $arguments (expected exit $expected)"
  $process = Start-Process -FilePath $file -ArgumentList $arguments -WindowStyle Hidden -PassThru
  if (!$process.WaitForExit(180000) -or $process.ExitCode -ne $expected) {
    throw "Unexpected installer exit code $($process.ExitCode) for $arguments"
  }
}
function Assert-CustomInstall([bool]$shortcut, [string]$version) {
  if (!(Test-Path $application) -or !(Test-Path $uninstall) -or !(Test-Path $menu) -or (Test-Path $desktop) -ne $shortcut) {
    Write-Host "App: $(Test-Path $application), uninstaller: $(Test-Path $uninstall), menu: $(Test-Path $menu), desktop: $(Test-Path $desktop)"
    throw "Incorrect app or shortcuts in $root (desktop expected: $shortcut)"
  }
  # WScript.Shell converts the target through the local ANSI code page.
  $shell = New-Object -ComObject Shell.Application
  foreach ($file in @($menu, $desktop)) {
    if (!(Test-Path $file)) { continue }
    $link = $shell.NameSpace((Split-Path $file)).ParseName((Split-Path $file -Leaf))
    $shortcutInfo = $link.GetLink
    if ($shortcutInfo.Path -ne $application -or $shortcutInfo.WorkingDirectory -ne $root) {
      throw "Invalid shortcut $file -> $($shortcutInfo.Path) (working directory: $($shortcutInfo.WorkingDirectory))"
    }
  }
  $appRoot = $root
  if (Test-Path "$root/current") {
    if ((Get-Content "$root/current" -Raw) -cne $version) { throw 'Incorrect launcher pointer' }
    $appRoot = Join-Path $root "app-$version"
    if (!(Test-Path "$appRoot/DesktopPlusCustom.exe")) { throw 'Missing versioned application' }
  } elseif ($version -eq $target) {
    throw 'Candidate is missing the stable launcher layout'
  }
  $pkg = Get-Content "$appRoot/resources/app/package.json" -Raw | ConvertFrom-Json
  if ($pkg.version -ne $version -or $pkg.productName -ne 'Desktop Plus Custom') {
    throw 'Unexpected installed version'
  }
}
function Remove-TestInstall {
  Invoke-SetupTest $uninstall '/S'
  for ($i=0; $i -lt 60 -and ((Test-Path $application) -or (Test-Path $menu) -or (Test-Path $desktop)); $i++) {
    Start-Sleep -Seconds 1
  }
  if ((Test-Path $application) -or (Test-Path $menu) -or (Test-Path $desktop)) { throw 'Uninstall failed' }
}
# A legacy Squirrel registration must stop installation before any files change.
$legacy = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\DesktopPlusCustom'
if (Test-Path $legacy) { throw 'Unexpected pre-existing installation' }
New-Item -Path $legacy -Force | Out-Null
try {
  Set-ItemProperty $legacy -Name InstallLocation -Value "$env:LOCALAPPDATA\DesktopPlusCustom"
  Invoke-SetupTest $setup "/S /D=$root" 2
  if (Test-Path $application) { throw 'Legacy installation was overwritten' }
} finally {
  Remove-Item -LiteralPath $legacy
}
Invoke-SetupTest $setup '/S --updated' 3
# Test the public installer against the candidate without publishing the candidate.
$target = (Get-Content app/custom.json -Raw | ConvertFrom-Json).version
$hasPrevious = $env:RELEASE_BASE -cne 'none'
if ($hasPrevious) {
  $latest = Get-Content "$env:RUNNER_TEMP/latest-release.json" -Raw | ConvertFrom-Json
  $previous = $env:previous
  if ($latest.tag_name -cne "custom-v$previous" -or [version]$previous -ge [version]$target) {
    throw 'Unexpected Latest release'
  }
}
if ($hasPrevious) {
  $name = "DesktopPlusCustom-v$previous-windows-x64.exe"
  $asset = $latest.assets | Where-Object name -ceq $name
  $prior = Join-Path $env:RUNNER_TEMP $name
  Invoke-WebRequest "https://github.com/IceLune/desktop-plus/releases/download/custom-v$previous/$name" -OutFile $prior
  if ("sha256:$((Get-FileHash $prior).Hash)" -ne $asset.digest) { throw 'Invalid previous installer' }
  Invoke-SetupTest $prior "/S --no-desktop-shortcut /D=$root"
  Assert-CustomInstall $false $previous
  Write-Host "Testing NSIS update $previous -> $target"
} else {
  Invoke-SetupTest $setup "/S --no-desktop-shortcut /D=$root"
  Assert-CustomInstall $false $target
}
function Test-UpgradeProfile([string]$mode) {
  $profilePath = Join-Path $env:APPDATA 'Desktop Plus Preview'
  if ($mode -eq '--seed' -and (Test-Path $profilePath)) { throw 'Unexpected existing profile' }
  & node_modules/electron/dist/electron.exe script/test-custom-profile.cjs "--user-data-dir=$profilePath" $mode | Out-Host
  if ($LASTEXITCODE -ne 0) { throw "Profile test failed: $mode" }
}
if ($env:TEST_CUSTOM_PROFILE -eq 'true') { Test-UpgradeProfile '--seed' }
Invoke-SetupTest $setup '/S --updated'
Assert-CustomInstall $false $target
if ($env:TEST_CUSTOM_PROFILE -eq 'true') { Test-UpgradeProfile '--verify' }
Remove-TestInstall

# Repeat the upgrade with shortcuts enabled. Reproduce Windows following the
# old executable into a still-existing temporary directory during an update.
if ($hasPrevious) {
  Invoke-SetupTest $prior "/S /D=$root"
  Assert-CustomInstall $true $previous
} else {
  Invoke-SetupTest $setup "/S /D=$root"
  Assert-CustomInstall $true $target
}
$staleDir = Join-Path $env:RUNNER_TEMP "shortcut-$([guid]::NewGuid())\old-install"
New-Item -ItemType Directory -Path $staleDir -Force | Out-Null
$staleExe = Join-Path $staleDir 'DesktopPlusCustom.exe'
Copy-Item -LiteralPath $application -Destination $staleExe
$shell = New-Object -ComObject Shell.Application
foreach ($file in @($menu, $desktop)) {
  $item = $shell.NameSpace((Split-Path $file)).ParseName((Split-Path $file -Leaf))
  $link = $item.GetLink
  $link.Path = $staleExe
  $link.WorkingDirectory = $staleDir
  $link.Save()
  if ($item.GetLink.Path -ne $staleExe -or $item.GetLink.WorkingDirectory -ne $staleDir) {
    throw "Could not simulate a stale shortcut: $file"
  }
}
Invoke-SetupTest $setup '/S --updated'
Assert-CustomInstall $true $target
Remove-TestInstall

# Also check the candidate's default desktop shortcut on a clean install.
Invoke-SetupTest $setup "/S /D=$root"
Assert-CustomInstall $true $target
Remove-TestInstall
