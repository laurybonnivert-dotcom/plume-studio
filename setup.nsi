Unicode True
!include "MUI2.nsh"
Name "Plume Studio"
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
Section
 SetOutPath "$INSTDIR"
 File /r "win/*"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$SMPROGRAMS\Plume Studio.lnk" "$INSTDIR\Plume Studio.exe" "" "$INSTDIR\plume.ico"
 CreateShortcut "$DESKTOP\Plume Studio.lnk" "$INSTDIR\Plume Studio.exe" "" "$INSTDIR\plume.ico"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PlumeStudio" "DisplayName" "Plume Studio"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PlumeStudio" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
 Delete "$SMPROGRAMS\Plume Studio.lnk"
 Delete "$DESKTOP\Plume Studio.lnk"
 DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\PlumeStudio"
 !include "remove-files.nsh"
 RMDir "$INSTDIR"
SectionEnd
