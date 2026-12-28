# Allows card reminders for a RECUR that runs straight from this folder (the installer does this by itself).
# Waits until RECUR is closed, because Edge rewrites its settings file when it closes.
param([string]$Data = (Join-Path $env:LOCALAPPDATA 'RECUR'), [int]$WaitSeconds = 300)
$ErrorActionPreference = 'Stop'
$prefs = Join-Path $Data 'Default\Preferences'
if (-not (Test-Path $prefs)) { Write-Host "RECUR hasn't been opened on this computer yet: $prefs is missing."; exit 1 }
$pattern = '--user-data-dir="?' + [regex]::Escape($Data) + '"?(\s|$)'
function Test-Open { [bool](Get-CimInstance Win32_Process -Filter "Name = 'msedge.exe'" | Where-Object { $_.CommandLine -match $pattern }) }
if (Test-Open) {
  Write-Host 'Please close the RECUR window. Waiting...'
  $end = (Get-Date).AddSeconds($WaitSeconds)
  while (Test-Open) { if ((Get-Date) -gt $end) { Write-Host 'RECUR is still open, so nothing was changed. Close it and run this again.'; exit 1 }; Start-Sleep -Milliseconds 500 }
  Start-Sleep -Seconds 1 # let Edge finish saving
}
Copy-Item $prefs "$prefs.before-reminders" -Force
Add-Type -Path (Join-Path $PSScriptRoot 'Reminders.cs')
if ([Reminders]::Allow($Data)) { Write-Host 'Done. Open RECUR and turn on Card reminders in Settings.' }
elseif ([IO.File]::ReadAllText($prefs) -match '"file:///\*,\*":\{[^}]*"setting":1') { Write-Host 'Reminders were already allowed. Nothing was changed.' }
else { Write-Host "Reminders couldn't be allowed. Nothing was changed."; exit 1 }
