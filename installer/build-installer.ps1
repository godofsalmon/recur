# Builds dist\RECUR\RECUR Setup.exe (a windowed installer with the app files embedded) and dist\RECUR.zip.
# Uses the C# compiler that ships with Windows (.NET Framework 4), so nothing needs installing.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$app  = Join-Path $root 'app'
$out  = Join-Path $root 'dist\RECUR\RECUR Setup.exe'
$work = Join-Path $env:TEMP 'recur-setup-build'
$csc  = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }

New-Item -ItemType Directory -Force $work | Out-Null

# the version lives in app\version.js; the installer and Installed apps entry show the same number
$verJs = Get-Content (Join-Path $app 'version.js') -Raw
if ($verJs -notmatch "RECUR_VERSION\s*=\s*'(\d+)\.(\d+)\.(\d+)'") { throw "app\version.js needs RECUR_VERSION = 'X.Y.Z'" }
$version = "$($Matches[1]).$($Matches[2]).$($Matches[3])"
$buildInfo = Join-Path $work 'BuildInfo.cs'
@"
using System.Reflection;
[assembly: AssemblyVersion("$version.0")]
[assembly: AssemblyFileVersion("$version.0")]
static class BuildInfo { public const string Version = "$version"; }
"@ | Set-Content -Path $buildInfo -Encoding UTF8

# Tock icon (PNG wrapped in an .ico container), used for the exe and the installed shortcuts
$bytes = [IO.File]::ReadAllBytes((Join-Path $app 'icon.png'))
$ico = Join-Path $work 'recur-tock-soft.ico'
$fs = [IO.File]::Create($ico); $w = New-Object IO.BinaryWriter $fs
$w.Write([UInt16]0); $w.Write([UInt16]1); $w.Write([UInt16]1)
$w.Write([Byte]0); $w.Write([Byte]0); $w.Write([Byte]0); $w.Write([Byte]0)
$w.Write([UInt16]1); $w.Write([UInt16]32); $w.Write([UInt32]$bytes.Length); $w.Write([UInt32]22)
$w.Write($bytes); $w.Close()

# every app file becomes a resource named payload/app/<path>; plus the uninstaller
$res = @("/resource:$ico,recur-tock-soft.ico", "/resource:$(Join-Path $root 'uninstall.ps1'),payload/uninstall.ps1")
Get-ChildItem $app -Recurse -File | ForEach-Object {
  $rel = $_.FullName.Substring($app.Length + 1).Replace('\', '/')
  $res += "/resource:$($_.FullName),payload/app/$rel"
}

$cscArgs = @('/nologo', '/target:winexe', '/optimize+', "/out:$out", "/win32icon:$ico",
  '/r:System.dll', '/r:System.Core.dll', '/r:System.Drawing.dll', '/r:System.Windows.Forms.dll',
  '/r:System.Management.dll', '/r:Microsoft.CSharp.dll') + $res + @((Join-Path $PSScriptRoot 'Setup.cs'), (Join-Path $PSScriptRoot 'Reminders.cs'), $buildInfo)
& $csc @cscArgs
if ($LASTEXITCODE -ne 0) { throw "Compile failed ($LASTEXITCODE)" }
Remove-Item $work -Recurse -Force

# the zip to hand out: the setup program + HOW TO INSTALL.txt
$zip = Join-Path $root 'dist\RECUR.zip'
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path (Join-Path $root 'dist\RECUR') -DestinationPath $zip
Write-Host "Built RECUR $version`: $out ($([math]::Round((Get-Item $out).Length / 1KB)) KB, $($res.Count - 2) app files)"
