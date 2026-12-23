@echo off
setlocal
pushd "%ProgramFiles(x86)%\Microsoft Visual Studio\Installer" || exit /b 1
for /f "tokens=*" %%i in ('vswhere.exe -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath') do set "VSROOT=%%i"
popd
if not defined VSROOT exit /b 1
call "%VSROOT%\VC\Auxiliary\Build\vcvars64.bat" >nul || exit /b 1
if not exist dist\nsis\launcher mkdir dist\nsis\launcher
rc /nologo /fo dist\nsis\launcher\icon.res script\custom-launcher.rc || exit /b 1
cl /nologo /O2 /MT /std:c++17 /EHsc /W4 /WX /Fodist\nsis\launcher\launcher.obj /Fedist\nsis\launcher\DesktopPlusCustom.exe script\custom-launcher.cpp dist\nsis\launcher\icon.res /link /SUBSYSTEM:WINDOWS /DYNAMICBASE /NXCOMPAT
exit /b %errorlevel%
