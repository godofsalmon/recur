# Installs RECUR for the current Windows user (no admin rights needed):
#   - icon, plus shortcuts in this folder, on the Desktop and in the Start menu
#   - an entry in Settings > Apps > Installed apps, whose Uninstall button runs uninstall.ps1
# Re-run any time, e.g. if you move this folder. Your data is kept.
param(
  [string]$AppId = 'RECUR',                                          # registry key name (tests use another)
  [string]$Desktop = [Environment]::GetFolderPath('Desktop'),
  [string]$StartMenu = [Environment]::GetFolderPath('Programs')
)
# no trailing backslash: it would break the quoting in the uninstall command below
$Desktop = $Desktop.TrimEnd('\'); $StartMenu = $StartMenu.TrimEnd('\')
$ErrorActionPreference = 'Stop'
# show a plain message instead of a PowerShell error dump
trap { Write-Host ''; Write-Host $_.Exception.Message -ForegroundColor Red; exit 1 }
$root = $PSScriptRoot
$app  = Join-Path $root 'app'
if (-not (Test-Path (Join-Path $app 'index.html'))) { throw "Can't find the 'app' folder next to this script. Extract the whole zip first." }
# Running straight from inside a zip (Windows extracts to a temp folder) would leave a broken shortcut
if ($root -like "$env:TEMP*") { throw 'Extract the zip to a permanent folder first (e.g. Documents\RECUR), then run the installer from there.' }
# files downloaded from the internet are flagged by Windows; clear that so the app loads cleanly
Get-ChildItem -Path $root -Recurse -File | Unblock-File

# --- icon: app\icon.png is Tock's head; only draw the old yellow square if it is missing ---
$png = Join-Path $app 'icon.png'
if (-not (Test-Path $png)) {
Add-Type -AssemblyName System.Drawing
$size = 256
$bmp = New-Object System.Drawing.Bitmap $size, $size
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = 'None'
$g.Clear([System.Drawing.Color]::Transparent)
$ink = [System.Drawing.Color]::FromArgb(29,29,27)
$g.FillRectangle((New-Object System.Drawing.SolidBrush $ink), 34, 34, 210, 210)                         # hard shadow
$g.FillRectangle((New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(234,193,25))), 12, 12, 210, 210)
$g.DrawRectangle((New-Object System.Drawing.Pen $ink, 14), 19, 19, 196, 196)
$g.FillRectangle((New-Object System.Drawing.SolidBrush $ink), 82, 82, 70, 70)
$g.Dispose()
$bmp.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
}

# wrap the PNG in an .ico container
$bytes = [IO.File]::ReadAllBytes($png)
$ico = Join-Path $root 'recur-tock-soft.ico'   # new name whenever the icon changes, or Windows keeps showing its cached copy of the old one
$fs = [IO.File]::Create($ico); $w = New-Object IO.BinaryWriter $fs
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]1)
$w.Write([Byte]0); $w.Write([Byte]0); $w.Write([Byte]0); $w.Write([Byte]0)
$w.Write([UInt16]1); $w.Write([UInt16]32); $w.Write([UInt32]$bytes.Length); $w.Write([UInt32]22)
$w.Write($bytes); $w.Close()

# --- shortcuts: Edge in "app" mode = its own window, no tabs/address bar ---
$edge = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") |
        Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge not found.' }
$url  = 'file:///' + ((Join-Path $app 'index.html') -replace '\\','/')
$data = Join-Path $env:LOCALAPPDATA 'RECUR'   # private browser profile = where your data lives
$flags = "--app=`"$url`" --user-data-dir=`"$data`" --window-size=1440,920 --no-first-run --no-default-browser-check --disable-sync --disable-extensions"   # no sync or extensions in RECUR's profile

$shell = New-Object -ComObject WScript.Shell
foreach ($dir in @($root, $Desktop, $StartMenu)) {
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
  $lnk = $shell.CreateShortcut((Join-Path $dir 'RECUR.lnk'))
  $lnk.TargetPath = $edge
  $lnk.Arguments = $flags
  $lnk.WorkingDirectory = $app
  $lnk.IconLocation = "$ico,0"
  $lnk.Description = 'RECUR - recurring expense tracker'
  $lnk.Save()
  Write-Host "Shortcut: $(Join-Path $dir 'RECUR.lnk')"
}

# --- card reminders: let RECUR's own Edge profile show them (Edge must not be using that profile) ---
$helper = Join-Path $root 'installer\Reminders.cs'
if (Test-Path $helper) {
  $open = Get-CimInstance Win32_Process -Filter "Name = 'msedge.exe'" | Where-Object { $_.CommandLine -like "*--user-data-dir=*$data*" }
  if ($open) { Write-Host 'RECUR is open, so card reminders were not set up. Close it and run this again to allow them.' }
  else {
    try { Add-Type -Path $helper; if ([Reminders]::Allow($data)) { Write-Host 'Card reminders allowed' } }
    catch { Write-Host "Card reminders could not be set up: $($_.Exception.Message)" }
  }
}

# --- Settings > Apps > Installed apps (per-user, so no admin prompt) ---
$uninstaller = Join-Path $root 'uninstall.ps1'
if (Test-Path $uninstaller) {
  $key = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\$AppId"
  if (-not (Test-Path $key)) { New-Item -Path $key -Force | Out-Null }
  $kb = [int]((Get-ChildItem $root -Recurse -File | Measure-Object Length -Sum).Sum / 1KB)
  $ps = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$uninstaller`" -AppId `"$AppId`" -Desktop `"$Desktop`" -StartMenu `"$StartMenu`""
  $ver = '1.0.0'
  if ((Get-Content (Join-Path $app 'version.js') -Raw -ErrorAction SilentlyContinue) -match "RECUR_VERSION\s*=\s*'([\d.]+)'") { $ver = $Matches[1] }
  $vals = @{
    DisplayName = 'RECUR - Recurring Expense Tracker'; DisplayVersion = $ver; Publisher = 'RECUR'
    DisplayIcon = "$ico,0"; InstallLocation = $root; InstallDate = (Get-Date -Format 'yyyyMMdd')
    UninstallString = $ps; QuietUninstallString = "$ps -Quiet"
  }
  foreach ($k in $vals.Keys) { Set-ItemProperty -Path $key -Name $k -Value $vals[$k] }
  foreach ($k in 'NoModify', 'NoRepair') { New-ItemProperty -Path $key -Name $k -Value 1 -PropertyType DWord -Force | Out-Null }
  New-ItemProperty -Path $key -Name EstimatedSize -Value $kb -PropertyType DWord -Force | Out-Null
  Write-Host 'Added to Settings > Apps > Installed apps'
}
