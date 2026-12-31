; Extend electron-builder's assisted installer. Its standard scope page handles UAC,
; existing installations, shortcuts and the matching uninstall registry hive.
!macro customWelcomePage
  LangString InstallIntro 1033 "Choose who can use CustomBot on this PC, then choose its installation folder.$\r$\n$\r$\nChoose Only for me on a personal PC. Installing for all Windows users requires administrator permission."
  LangString InstallIntro 2052 "接下来请选择哪些 Windows 用户可以使用 CustomBot，然后选择安装位置。$\r$\n$\r$\n个人电脑通常选「仅为我安装」。如需让这台电脑上的所有用户使用，请选「为所有用户安装」，这需要管理员权限。"
  LangString InstallIntro 1028 "接下來請選擇哪些 Windows 使用者可以使用 CustomBot，然後選擇安裝位置。$\r$\n$\r$\n個人電腦通常選「僅為我安裝」。如需讓這台電腦上的所有使用者使用，請選「為所有使用者安裝」，這需要系統管理員權限。"
  !insertmacro skipPageIfUpdated
  !define MUI_WELCOMEPAGE_TEXT "$(InstallIntro)"
  !insertmacro MUI_PAGE_WELCOME
!macroend

; Own only the directory page so its leave callback validates the exact path NSIS will use.
!macro customPageAfterChangeDir
  LangString InstallFolderHint 1033 "Use the proposed folder or choose an empty folder dedicated to CustomBot. For an upgrade, you can reuse the existing installation folder."
  LangString InstallFolderHint 2052 "请使用默认位置，或选择专门用于 CustomBot 的空文件夹。升级时可以沿用原安装位置。"
  LangString InstallFolderHint 1028 "請使用預設位置，或選擇專供 CustomBot 使用的空資料夾。升級時可以沿用原安裝位置。"
  !define MUI_DIRECTORYPAGE_TEXT_TOP "$(InstallFolderHint)"
  !insertmacro skipPageIfUpdated
  !define MUI_PAGE_CUSTOMFUNCTION_LEAVE VerifyCustomBotDirectory
  !insertmacro MUI_PAGE_DIRECTORY
!macroend

; NSIS removes the application tree on uninstall. Don't let an unrelated,
; non-empty directory become that tree through the interactive directory page.
!macro customHeader
!ifndef BUILD_UNINSTALLER
Function VerifyCustomBotDirectory
  ReadRegStr $0 SHCTX "${INSTALL_REGISTRY_KEY}" "InstallLocation"
  StrCmp $INSTDIR $0 done
  ClearErrors
  FindFirst $0 $1 "$INSTDIR\*"
  IfErrors done
  loop:
    StrCmp $1 "." next
    StrCmp $1 ".." next
    FindClose $0
    MessageBox MB_OK|MB_ICONEXCLAMATION "$(InstallFolderHint)"
    Abort
  next:
    FindNext $0 $1
    IfErrors finished loop
  finished:
    FindClose $0
  done:
FunctionEnd

; Explorer may cache CustomBot.exe,0 across an upgrade. Move only our default
; links to the installed DisplayIcon file. Editing the existing ShellLink
; retains its AppUserModelID, arguments, hotkey and window preferences.
!include "Win\COM.nsh"
Function CustomBotMigrateIcon
  Exch $5
  System::Store "S"
  ; Missing files return -1. Also skip read-only, directory and reparse entries.
  System::Call 'kernel32::GetFileAttributesW(w r5) i.r2'
  IntOp $2 $2 & 0x411
  StrCmp $2 0 0 done

  !insertmacro ComHlpr_CreateInProcInstance ${CLSID_ShellLink} ${IID_IShellLinkW} r0 ""
  StrCmp $0 0 done
  ${IUnknown::QueryInterface} $0 '("${IID_IPersistFile}",.r1)'
  StrCmp $1 0 releaseLink
  ${IPersistFile::Load} $1 '(r5,0).r2'
  StrCmp $2 0 0 releaseFile
  ; SLGP_RAWPATH: compare the saved target without resolving or launching it.
  ${IShellLink::GetPath} $0 '(.r3,${NSIS_MAX_STRLEN},0,4).r2'
  StrCmp $2 0 0 releaseFile
  StrCmp $3 $appExe 0 releaseFile
  ${IShellLink::GetIconLocation} $0 '(.r3,${NSIS_MAX_STRLEN},.r4).r2'
  StrCmp $2 0 0 releaseFile
  StrCmp $3 $appExe 0 releaseFile
  StrCmp $4 0 0 releaseFile

  ${IShellLink::SetIconLocation} $0 '("$INSTDIR\uninstallerIcon.ico",0).r2'
  StrCmp $2 0 0 releaseFile
  ${IPersistFile::Save} $1 '(r5,1).r2'
  releaseFile:
    ${IUnknown::Release} $1 ""
  releaseLink:
    ${IUnknown::Release} $0 ""
  done:
    System::Store "L"
    Pop $5
FunctionEnd
!endif
!macroend

!macro CustomBotRefreshIcon item
  ${If} ${FileExists} "${item}"
    ; SHCNE_UPDATEITEM, SHCNF_PATHW | SHCNF_FLUSHNOWAIT
    System::Call 'shell32::SHChangeNotify(i 0x00002000, i 0x00002005, w "${item}", p 0)'
  ${EndIf}
!macroend

!macro CustomBotUpdateLink link
  ${If} ${FileExists} "$INSTDIR\uninstallerIcon.ico"
    Push "${link}"
    Call CustomBotMigrateIcon
  ${EndIf}
  !insertmacro CustomBotRefreshIcon "${link}"
!macroend

!macro customInstall
  !insertmacro CustomBotRefreshIcon "$appExe"
  !insertmacro CustomBotRefreshIcon "$INSTDIR\uninstallerIcon.ico"
  !ifndef DO_NOT_CREATE_START_MENU_SHORTCUT
    !insertmacro CustomBotUpdateLink "$newStartMenuLink"
  !endif
  !ifndef DO_NOT_CREATE_DESKTOP_SHORTCUT
    ${IfNot} ${isNoDesktopShortcut}
      !insertmacro CustomBotUpdateLink "$newDesktopLink"
    ${EndIf}
  !endif
!macroend

!macro customUnWelcomePage
  LangString UninstallIntro 1033 "This wizard removes CustomBot from this installation and removes its shortcuts.$\r$\n$\r$\nChats, bots and settings stored in your user data folder are kept. Close CustomBot before continuing."
  LangString UninstallIntro 2052 "此向导将移除此处安装的 CustomBot 程序及其快捷方式。$\r$\n$\r$\n保存在用户数据目录中的聊天记录、机器人和设置会保留。继续前请先关闭 CustomBot。"
  LangString UninstallIntro 1028 "此精靈將移除此處安裝的 CustomBot 程式及其捷徑。$\r$\n$\r$\n儲存在使用者資料夾中的聊天記錄、機器人和設定會保留。繼續前請先關閉 CustomBot。"
  !define MUI_WELCOMEPAGE_TEXT "$(UninstallIntro)"
  !insertmacro MUI_UNPAGE_WELCOME
  !insertmacro MUI_UNPAGE_CONFIRM
!macroend
