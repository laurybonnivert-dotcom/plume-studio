Unicode True
!include "MUI2.nsh"
Name "Plume Studio"
VIProductVersion "1.1.0.0"
VIAddVersionKey "ProductName" "Plume Studio"
VIAddVersionKey "FileDescription" "Installation de Plume Studio"
VIAddVersionKey "FileVersion" "1.1.0"
VIAddVersionKey "ProductVersion" "1.1.0"
VIAddVersionKey "LegalCopyright" "Plume Studio"
OutFile "dist/Plume-Studio-Windows-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Plume Studio"
RequestExecutionLevel user
Icon "plume.ico"
SetCompressor zlib
!define MUI_ICON "plume.ico"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Plume Studio.exe"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"
!include "FileFunc.nsh"
Function .onInit
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/PLUMEWAIT=" $1
  IfErrors done
  System::Call 'kernel32::OpenProcess(i 0x100000, i 0, i r1) p.r2'
  StrCmp $2 0 done
  System::Call 'kernel32::WaitForSingleObject(p r2, i 60000) i.r3'
  System::Call 'kernel32::CloseHandle(p r2)'
  StrCmp $3 0 done
  SetErrorLevel 1
  Abort
  done:
FunctionEnd

Function .onInstSuccess
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/PLUMERESTART" $1
  IfErrors done
  Exec '"$INSTDIR\Plume Studio.exe"'
  done:
FunctionEnd

Section
 SetOutPath "$INSTDIR"
 File /r "win/*"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$SMPROGRAMS\Plume Studio.lnk" "$INSTDIR\Plume Studio.exe" "" "$INSTDIR\plume.ico"
 CreateShortcut "$DESKTOP\Plume Studio.lnk" "$INSTDIR\Plume Studio.exe" "" "$INSTDIR\plume.ico"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PlumeStudio" "DisplayName" "Plume Studio"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PlumeStudio" "DisplayVersion" "1.1.0"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PlumeStudio" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
 Delete "$SMPROGRAMS\Plume Studio.lnk"
 Delete "$DESKTOP\Plume Studio.lnk"
 DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PlumeStudio"
 !include "remove-files.nsh"
 RMDir "$INSTDIR"
SectionEnd
