$ErrorActionPreference = 'Stop'
$AppRoot = Split-Path -Parent $PSScriptRoot
$StateRoot = Join-Path $env:LOCALAPPDATA 'KathaCutAIStudio'
New-Item -ItemType Directory -Force -Path $StateRoot | Out-Null
$PidFile = Join-Path $StateRoot 'launcher.pid'
$OutLog = Join-Path $StateRoot 'server.log'
$ErrLog = Join-Path $StateRoot 'server-error.log'
$InstallLog = Join-Path $StateRoot 'install.log'
$Url = 'http://localhost:5173'
$HealthUrl = 'http://localhost:3001/api/health'
function Test-PortReady([int]$Port) {
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $async = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
    if (-not $async.AsyncWaitHandle.WaitOne(1500, $false)) { return $false }
    $client.EndConnect($async)
    return $true
  } catch { return $false }
  finally { $client.Close() }
}
function Test-KathaCutReady {
  return ((Test-PortReady 5173) -and (Test-PortReady 3001))
}
function Open-KathaCut {
  $chromeCandidates = @(
    (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
    (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe')
  )
  $chrome = $chromeCandidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
  if ($chrome) { Start-Process -FilePath $chrome -ArgumentList '--app=http://localhost:5173' }
  else { Start-Process 'http://localhost:5173' }
}
if (Test-KathaCutReady) { Open-KathaCut; exit 0 }
$node = Get-Command node -ErrorAction SilentlyContinue
$npm = Get-Command npm -ErrorAction SilentlyContinue
if (-not $node -or -not $npm) {
  Write-Host 'Node.js is missing. Install Node.js 22 LTS, then run this shortcut again.' -ForegroundColor Red
  Read-Host 'Press Enter to close'; exit 1
}
$nodeVersion = (& node -v).Trim()
if ($nodeVersion -notmatch '^v(\d+)\.(\d+)\.') {
  Write-Host "Could not identify Node.js version: $nodeVersion" -ForegroundColor Red
  Read-Host 'Press Enter to close'; exit 1
}
$major = [int]$Matches[1]; $minor = [int]$Matches[2]
$versionOk = ($major -gt 22) -or ($major -eq 22 -and $minor -ge 12) -or ($major -eq 20 -and $minor -ge 19)
if (-not $versionOk) {
  Write-Host "Installed Node.js is $nodeVersion. KathaCut requires Node.js 22.12+ (recommended: Node.js 22 LTS)." -ForegroundColor Red
  Read-Host 'Press Enter to close'; exit 1
}
foreach ($port in @(3001, 5173)) {
  $listener = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($listener) {
    Write-Host "Port $port is already in use by another process, and KathaCut is not responding. Close that app or change its port before retrying." -ForegroundColor Red
    Read-Host 'Press Enter to close'; exit 1
  }
}
if (-not (Test-Path (Join-Path $AppRoot 'node_modules\vite'))) {
  Write-Host 'First launch: installing app dependencies. This may take a few minutes...' -ForegroundColor Cyan
  Push-Location $AppRoot
  try {
    & npm ci *>&1 | Tee-Object -FilePath $InstallLog
    if ($LASTEXITCODE -ne 0) { throw 'npm ci failed. Check install.log under Local AppData\KathaCutAIStudio.' }
  } finally { Pop-Location }
}
Write-Host 'Starting KathaCut AI Studio...' -ForegroundColor Cyan
$process = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','npm run dev:all' -WorkingDirectory $AppRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput $OutLog -RedirectStandardError $ErrLog
Set-Content -Path $PidFile -Value $process.Id -Encoding ASCII
$ready = $false
for ($i = 0; $i -lt 60; $i++) {
  Start-Sleep -Seconds 1
  if (Test-KathaCutReady) { $ready = $true; break }
  if ($process.HasExited) { break }
}
if (-not $ready) {
  Write-Host 'KathaCut did not start successfully. Check this log:' -ForegroundColor Red
  Write-Host $OutLog
  if (-not $process.HasExited) { & taskkill.exe /PID $process.Id /T /F | Out-Null }
  Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
  Read-Host 'Press Enter to close'; exit 1
}
Open-KathaCut
Write-Host 'KathaCut is ready.' -ForegroundColor Green
