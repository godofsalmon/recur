# Uninstalls RECUR for the current Windows user. Runs from Settings > Apps > Installed apps.
# Asks first, and asks separately whether to also erase your saved expenses.
param(
  [string]$AppId = 'RECUR',
  [string]$Desktop = [Environment]::GetFolderPath('Desktop'),
  [string]$StartMenu = [Environment]::GetFolderPath('Programs'),
  [string]$DataDir = (Join-Path $env:LOCALAPPDATA 'RECUR'),
  [switch]$Quiet,        # no questions (keeps your data unless -RemoveData)
  [switch]$RemoveData
)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
Add-Type -AssemblyName System.Windows.Forms
function Ask($text, $buttons, $icon, $default = 'Button1') {
  [System.Windows.Forms.MessageBox]::Show($text, 'Uninstall RECUR', $buttons, $icon, $default)
}
function Say($text, $icon = 'Information') {
  if ($Quiet) { Write-Host $text } else { [void](Ask $text 'OK' $icon) }
}
trap { Say "Uninstall stopped: $($_.Exception.Message)" 'Error'; exit 1 }

# 1. confirm
if (-not $Quiet) {
  if ((Ask "Uninstall RECUR?`n`nThis removes the app, its shortcuts and its entry in Installed apps." 'OKCancel' 'Question') -ne 'OK') { exit 0 }
  $RemoveData = (Ask ("Also delete your saved expenses, notes and settings?`n`n" +
    "Choose No to keep them - they come back if you install RECUR again.`n" +
    "Tip: to keep a copy, open RECUR first and use Settings > Back up > Export.") 'YesNo' 'Warning' 'Button2') -eq 'Yes'
}

# 2. close RECUR if it's open (its window is an Edge process using RECUR's own profile folder)
Get-CimInstance Win32_Process -Filter "Name = 'msedge.exe'" |
  Where-Object { $_.CommandLine -and $_.CommandLine -like "*--user-data-dir=*$DataDir*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Start-Sleep -Milliseconds 800

# 3. shortcuts (only ones that open this copy of RECUR)
$shell = New-Object -ComObject WScript.Shell
foreach ($dir in @($root, $Desktop, $StartMenu)) {
  $p = Join-Path $dir 'RECUR.lnk'
  if ((Test-Path $p) -and $shell.CreateShortcut($p).Arguments -like "*$((Join-Path $root 'app') -replace '\\','/')*") { Remove-Item $p -Force }
}

# 4. Installed apps entry
$key = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$AppId"
if (Test-Path $key) { Remove-Item $key -Recurse -Force }

# 5. your data (only if you said so)
$dataMsg = 'Your data was kept.'
if ($RemoveData -and (Test-Path $DataDir)) {
  for ($i = 0; $i -lt 5 -and (Test-Path $DataDir); $i++) {
    try { Remove-Item $DataDir -Recurse -Force } catch { Start-Sleep -Seconds 1 }
  }
  $dataMsg = if (Test-Path $DataDir) { "Some data couldn't be deleted (is RECUR still open?): $DataDir" } else { 'Your data was deleted.' }
}

# 6. the program folder: removed only if it holds nothing but RECUR's own files,
#    so a folder with other things in it is never deleted
$own = 'app', 'install-shortcuts.ps1', 'uninstall.ps1', 'Install RECUR.cmd', 'HOW TO INSTALL.txt', 'recur.ico', 'recur-tock.ico', 'recur-tock-red.ico', 'recur-tock-wide.ico', 'recur-tock-soft.ico', 'RECUR.lnk'
$extra = Get-ChildItem -Force $root | Where-Object { $own -notcontains $_.Name }
if (-not $extra) {
  Set-Location $env:TEMP
  # delete after this script exits (a running script can't remove its own folder)
  Start-Process cmd.exe -ArgumentList "/c ping 127.0.0.1 -n 3 >nul & rmdir /s /q `"$root`"" -WindowStyle Hidden
  $folderMsg = 'The program files were removed.'
} else {
  $folderMsg = "The program folder has other files in it, so it was left in place:`n$root"
}

Say "RECUR was uninstalled.`n`n$dataMsg`n$folderMsg"
