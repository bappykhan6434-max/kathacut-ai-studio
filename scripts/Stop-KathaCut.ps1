$StateRoot = Join-Path $env:LOCALAPPDATA 'KathaCutAIStudio'
$PidFile = Join-Path $StateRoot 'launcher.pid'
if (Test-Path $PidFile) {
  $processId = (Get-Content $PidFile -Raw).Trim()
  if ($processId -match '^\d+$') { & taskkill.exe /PID ([int]$processId) /T /F 2>$null | Out-Null }
  Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
}
Write-Host 'KathaCut stop request completed.' -ForegroundColor Green
