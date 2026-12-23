!macro customHeader
  !define MUI_LANGDLL_WINDOWTITLE "安装语言 / Installer Language"
  !define MUI_LANGDLL_INFO "请选择语言 / Please select a language."
  LangString CustomUpdating ${LANG_ENGLISH} "Updating Desktop Plus Custom…"
  LangString CustomUpdating ${LANG_SIMPCHINESE} "正在更新 Desktop Plus Custom…"
  LangString CustomReopen ${LANG_ENGLISH} "The app will reopen automatically."
  LangString CustomReopen ${LANG_SIMPCHINESE} "更新完成后将自动重新打开。"
  LangString OldSetup ${LANG_ENGLISH} "Exit Desktop Plus Custom 1.0.0 and uninstall it in Windows Settings > Apps before running this wizard again. Your profile will be kept."
  LangString OldSetup ${LANG_SIMPCHINESE} "请先退出 Desktop Plus Custom 1.0.0，在 Windows 设置 → 应用中卸载旧版，再重新运行此向导。账号和配置会保留。"
  LangString ConfirmTitle ${LANG_ENGLISH} "Ready to install"
  LangString ConfirmTitle ${LANG_SIMPCHINESE} "准备安装"
  LangString ConfirmFolder ${LANG_ENGLISH} "Review the destination before installing."
  LangString ConfirmFolder ${LANG_SIMPCHINESE} "请确认安装位置，然后点击“安装”。"
  LangString DesktopLink ${LANG_ENGLISH} "Create a desktop shortcut"
  LangString DesktopLink ${LANG_SIMPCHINESE} "创建桌面快捷方式"
  LangString Occupied ${LANG_ENGLISH} "This folder is not empty. Go back and choose an empty folder for Desktop Plus Custom."
  LangString Occupied ${LANG_SIMPCHINESE} "此文件夹不为空。请返回上一步，为 Desktop Plus Custom 选择一个空文件夹。"
!macroend

; Unpack the same embedded archive in an isolated, caller-created directory.
; Exit before language selection, process checks, registry and shortcut changes.
!macro preInit
  !ifndef BUILD_UNINSTALLER
    ${StdUtils.TestParameter} $0 "dp-stage"
    ${If} $0 == "true"
      SetErrorLevel 4
      ${IfNot} ${Silent}
        Quit
      ${EndIf}
      ReadEnvStr $INSTDIR "DESKTOP_PLUS_STAGE_DIR"
      ${If} $INSTDIR == ""
        Quit
      ${EndIf}
      ${IfNot} ${FileExists} "$INSTDIR\.dp-stage"
        Quit
      ${EndIf}
      InitPluginsDir
      SetCompress off
      File /oname=$PLUGINSDIR\app-64.7z "${APP_64}"
      SetCompress auto
      SetOutPath "$INSTDIR"
      Nsis7z::Extract "$PLUGINSDIR\app-64.7z"
      ${If} ${FileExists} "$INSTDIR\current"
        SetErrorLevel 0
      ${EndIf}
      Quit
    ${EndIf}
  !endif
!macroend

!macro customInit
  ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\DesktopPlusCustom" "InstallLocation"
  ${If} $0 != ""
    MessageBox MB_ICONEXCLAMATION|MB_OK "$(OldSetup)" /SD IDOK
    SetErrorLevel 2
    Quit
  ${EndIf}
  ${If} ${isUpdated}
    ReadRegStr $0 HKCU "${INSTALL_REGISTRY_KEY}" "InstallLocation"
    ${If} $0 == ""
    ${OrIfNot} ${FileExists} "$0\${APP_EXECUTABLE_FILENAME}"
      SetErrorLevel 3
      Quit
    ${EndIf}
    StrCpy $INSTDIR $0
    ; Background installs on quit omit --force-run and should stay silent.
    ${If} ${Silent}
    ${AndIf} ${isForceRun}
      Banner::show /set 76 "$(CustomReopen)" "$(CustomUpdating)"
    ${EndIf}
  ${EndIf}
  StrCpy $desktopChoice ${BST_CHECKED}
!macroend

!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend

!macro customPageAfterChangeDir
  Var desktopChoice
  Var desktopBox
  Page custom ShowConfirmation SaveConfirmation

  Function ShowConfirmation
    ${If} ${isUpdated}
      Abort
    ${EndIf}
    ; Apply the same product subdirectory rule as electron-builder's install page.
    Call instFilesPre
    !insertmacro MUI_HEADER_TEXT "$(ConfirmTitle)" "$(ConfirmFolder)"
    nsDialogs::Create 1018
    Pop $0
    ${NSD_CreateLabel} 0 0 100% 28u "$INSTDIR"
    Pop $0
    ${NSD_CreateCheckbox} 0 40u 100% 16u "$(DesktopLink)"
    Pop $desktopBox
    ${NSD_SetState} $desktopBox $desktopChoice
    nsDialogs::Show
  FunctionEnd

  Function SaveConfirmation
    ReadRegStr $0 HKCU "${INSTALL_REGISTRY_KEY}" "InstallLocation"
    ${If} $0 != $INSTDIR
    ${AndIf} ${FileExists} "$INSTDIR\*.*"
      System::Call 'shlwapi::PathIsDirectoryEmptyW(w "$INSTDIR") i.r1'
      ${If} $1 == 0
        MessageBox MB_ICONEXCLAMATION|MB_OK "$(Occupied)"
        Abort
      ${EndIf}
    ${EndIf}
    ${NSD_GetState} $desktopBox $desktopChoice
  FunctionEnd
!macroend

; Windows can follow the old executable into the uninstaller's old-install
; directory. Replace the stored file identity as well as the working directory.
!macro refreshCustomShortcut link
  ${If} ${FileExists} "${link}"
    CreateShortCut "${link}" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
    WinShell::SetLnkAUMI "${link}" "${APP_ID}"
  ${EndIf}
!macroend

!macro customInstall
  ${If} ${isUpdated}
    ${If} ${Silent}
    ${AndIf} ${isForceRun}
      Banner::destroy
    ${EndIf}
    ; CreateShortCut takes its working directory from $OUTDIR. Only refresh
    ; existing links so opting out or deleting a shortcut survives updates.
    SetOutPath "$INSTDIR"
    !insertmacro refreshCustomShortcut "$newStartMenuLink"
    ${IfNot} ${isNoDesktopShortcut}
      !insertmacro refreshCustomShortcut "$newDesktopLink"
    ${EndIf}
  ${EndIf}
  ${IfNot} ${Silent}
  ${AndIfNot} ${isUpdated}
  ${AndIf} $desktopChoice == ${BST_UNCHECKED}
    WinShell::UninstShortcut "$newDesktopLink"
    Delete "$newDesktopLink"
  ${EndIf}
!macroend

!macro customUnInstall
  ${IfNot} ${isUpdated}
    ReadRegStr $0 HKCU "Software\Classes\x-github-desktop-dev-auth\shell\open\command" ""
    ${If} $0 == '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --protocol-launcher "%1"'
      DeleteRegKey HKCU "Software\Classes\x-github-desktop-dev-auth"
    ${EndIf}
  ${EndIf}
!macroend
