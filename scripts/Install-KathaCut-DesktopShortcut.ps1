$ErrorActionPreference = 'Stop'
$AppRoot = Split-Path -Parent $PSScriptRoot
$Launcher = Join-Path $AppRoot 'KathaCut-Start.bat'
if (-not (Test-Path $Launcher)) { throw "Launcher not found: $Launcher" }
$Desktop = [Environment]::GetFolderPath('Desktop')
$ShortcutPath = Join-Path $Desktop 'KathaCut AI Studio.lnk'
$Shell = New-Object -ComObject WScript.Shell
$Shortcut = $Shell.CreateShortcut($ShortcutPath)
$Shortcut.TargetPath = $Launcher
$Shortcut.WorkingDirectory = $AppRoot
$Shortcut.Description = 'Start KathaCut AI Studio'
$Shortcut.IconLocation = "$env:SystemRoot\System32\SHELL32.dll, 167"
$Shortcut.Save()
Write-Host "Desktop shortcut created: $ShortcutPath" -ForegroundColor Green
