# Prepares a new RECUR release:
#   1. sets the version in app\version.js (and the GitHub repo, the first time)
#   2. builds the installer with that version and puts the files to upload in dist\release\
#      (RECUR-Setup.exe, RECUR.zip), plus latest.json at the top of the project
#   3. publishes it on GitHub if you add -Publish and have the GitHub CLI ("gh") signed in;
#      otherwise it prints the few clicks to do it on github.com.
#
#   .\installer\release.ps1 -Version 1.1.0
#   .\installer\release.ps1 -Version 1.1.0 -Repo yourname/recur          # first time: where releases live
#   .\installer\release.ps1 -Version 1.1.0 -Notes "Fixed the calendar" -Publish
param(
  [Parameter(Mandatory)][string]$Version,
  [string]$Repo,
  [string]$Notes = '',
  [switch]$Publish
)
$ErrorActionPreference = 'Stop'
trap { Write-Host ''; Write-Host $_.Exception.Message -ForegroundColor Red; exit 1 }
$root = Split-Path $PSScriptRoot -Parent
$verFile = Join-Path $root 'app\version.js'
$js = Get-Content $verFile -Raw

if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw "Use a version like 1.1.0 (got '$Version')." }
if ($js -notmatch "RECUR_VERSION\s*=\s*'([\d.]+)'") { throw 'app\version.js has no RECUR_VERSION line.' }
$old = $Matches[1]
if ([version]$Version -lt [version]$old) { throw "$Version is older than the current version $old. Pick a higher number." }
if ($Repo) {
  if ($Repo -notmatch '^[\w.-]+/[\w.-]+$') { throw "Repo should look like yourname/recur (got '$Repo')." }
  $js = $js -replace "RECUR_REPO\s*=\s*'[^']*'", "RECUR_REPO = '$Repo'"
}
if ($js -notmatch "RECUR_REPO\s*=\s*'([^']*)'") { throw 'app\version.js has no RECUR_REPO line.' }
$repoNow = $Matches[1]
if (-not $repoNow) { Write-Host "Note: no GitHub repo set yet, so this build won't check for updates. Add -Repo yourname/recur." -ForegroundColor Yellow }

$js = $js -replace "RECUR_VERSION\s*=\s*'[^']*'", "RECUR_VERSION = '$Version'"
[IO.File]::WriteAllText($verFile, $js)   # UTF-8, no BOM
Write-Host "Version: $old -> $Version" -ForegroundColor Green

& (Join-Path $PSScriptRoot 'build-installer.ps1')

# the files to attach to the release, with names that stay the same on GitHub (it turns spaces into dots)
$rel = Join-Path $root 'dist\release'
New-Item -ItemType Directory -Force $rel | Out-Null
$exe = Join-Path $rel 'RECUR-Setup.exe'
$zip = Join-Path $rel 'RECUR.zip'
Copy-Item (Join-Path $root 'dist\RECUR\RECUR Setup.exe') $exe -Force
Copy-Item (Join-Path $root 'dist\RECUR.zip') $zip -Force

$tag = $Version   # no "v": every release on GitHub is tagged like 1.4.0, and latest.json links to that tag
# latest.json: the update check's backup source (see app\update.js). Push it AFTER the release is published.
if ($repoNow) {
  $latest = [ordered]@{ version = $Version; exe = "https://github.com/$repoNow/releases/download/$tag/RECUR-Setup.exe" } | ConvertTo-Json
  [IO.File]::WriteAllText((Join-Path $root 'latest.json'), $latest + "`n")
}
$gh = Get-Command gh -ErrorAction SilentlyContinue
if ($Publish) {
  if (-not $repoNow) { throw 'Set the repo first: add -Repo yourname/recur.' }
  if (-not $gh) { throw 'The GitHub CLI (gh) is not installed. Publish on github.com instead (steps below without -Publish).' }
  $ghArgs = @('release', 'create', $tag, $exe, $zip, '--repo', $repoNow, '--title', "RECUR $Version")
  if ($Notes) { $ghArgs += @('--notes', $Notes) } else { $ghArgs += '--generate-notes' }
  & gh @ghArgs
  if ($LASTEXITCODE -ne 0) { throw 'gh release create failed (see above).' }
  Write-Host "Published $tag. Everyone's RECUR will show the update banner the next time it checks." -ForegroundColor Green
  Write-Host 'Last step: commit and push the changed app\version.js and latest.json.'
} else {
  $url = if ($repoNow) { "https://github.com/$repoNow/releases/new" } else { 'https://github.com/<you>/<repo>/releases/new' }
  Write-Host ''
  Write-Host 'Now publish it on GitHub:'
  Write-Host "  1. Open $url"
  Write-Host "  2. Tag: $tag   Title: RECUR $Version   Describe what changed."
  Write-Host "  3. Attach: $exe"
  Write-Host "            $zip"
  Write-Host '  4. Click "Publish release". (Not "pre-release" or draft: those are not picked up.)'
  Write-Host '  5. Then commit and push the changed app\version.js and latest.json (or upload them on github.com).'
}
