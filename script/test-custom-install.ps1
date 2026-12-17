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
function Assert-CustomInstall([bool]$shortcut) {
  if (!(Test-Path $application) -or !(Test-Path $uninstall) -or !(Test-Path $menu) -or (Test-Path $desktop) -ne $shortcut) {
    Write-Host "App: $(Test-Path $application), uninstaller: $(Test-Path $uninstall), menu: $(Test-Path $menu), desktop: $(Test-Path $desktop)"
    throw "Incorrect app or shortcuts in $root (desktop expected: $shortcut)"
  }
  # WScript.Shell converts the target through the local ANSI code page.
  $shell = New-Object -ComObject Shell.Application
  foreach ($file in @($menu, $desktop)) {
    if (!(Test-Path $file)) { continue }
    $link = $shell.NameSpace((Split-Path $file)).ParseName((Split-Path $file -Leaf))
    $target = $link.GetLink.Path
    if ($target -ne $application) { throw "Unexpected target $target" }
  }
  $pkg = Get-Content "$root/resources/app/package.json" -Raw | ConvertFrom-Json
  if ($pkg.version -ne (Get-Content app/custom.json -Raw | ConvertFrom-Json).version -or $pkg.productName -ne 'Desktop Plus Custom') {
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
Invoke-SetupTest $setup "/S --no-desktop-shortcut /D=$root"
Assert-CustomInstall $false
# Exercise the update path and registry fallback with the same payload.
Invoke-SetupTest $setup '/S --updated'
Assert-CustomInstall $false
Remove-TestInstall
Invoke-SetupTest $setup "/S /D=$root"
Assert-CustomInstall $true
Remove-TestInstall
