@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\Install-KathaCut-DesktopShortcut.ps1"
if errorlevel 1 (
  echo.
  echo Desktop shortcut installation failed.
  pause
)
