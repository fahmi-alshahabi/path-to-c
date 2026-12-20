#Requires -Version 5.1
<#
.SYNOPSIS
    Installs project-local copies of Node.js and the GitHub CLI, then creates the
    Python virtual environment. Nothing is installed system-wide.

.DESCRIPTION
    Every download is checked against the publisher's SHA-256 checksum before it is
    unpacked. Re-running the script is safe: finished steps are skipped.

.EXAMPLE
    powershell -ExecutionPolicy Bypass -File .\scripts\setup-tools.ps1
#>
[CmdletBinding()]
param(
    [string]$NodeVersion = 'v26.15.1',
    [string]$GhVersion = '2.108.0'
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # Invoke-WebRequest is far faster without the progress bar

$root  = Split-Path -Parent $PSScriptRoot
$tools = Join-Path $root 'tools'
$cache = Join-Path $root '.cache'
New-Item -ItemType Directory -Force -Path $tools, $cache | Out-Null

function Get-VerifiedFile {
    param(
        [Parameter(Mandatory)] [string]$Url,
        [Parameter(Mandatory)] [string]$OutFile,
        [Parameter(Mandatory)] [string]$ExpectedSha256
    )
    if (-not (Test-Path $OutFile)) {
        Write-Host "Downloading $Url"
        Invoke-WebRequest -Uri $Url -OutFile $OutFile -UseBasicParsing
    }
    $actual = (Get-FileHash -Algorithm SHA256 -Path $OutFile).Hash.ToLowerInvariant()
    if ($actual -ne $ExpectedSha256.Trim().ToLowerInvariant()) {
        Remove-Item -Force $OutFile
        throw "Checksum mismatch for $OutFile. Expected $ExpectedSha256, got $actual."
    }
    $sizeMb = [math]::Round((Get-Item $OutFile).Length / 1MB, 1)
    Write-Host "Verified $(Split-Path -Leaf $OutFile) ($sizeMb MB, SHA-256 OK)"
}

function Get-ChecksumFor {
    param([string]$ChecksumUrl, [string]$FileName)
    $text = (Invoke-WebRequest -Uri $ChecksumUrl -UseBasicParsing).Content
    if ($text -is [byte[]]) { $text = [System.Text.Encoding]::UTF8.GetString($text) }
    foreach ($line in ($text -split "`r?`n")) {
        $parts = $line.Trim() -split '\s+'
        if ($parts.Count -ge 2 -and $parts[1].TrimStart('*') -eq $FileName) { return $parts[0] }
    }
    throw "No checksum for $FileName in $ChecksumUrl"
}

# --- Node.js (portable zip) -------------------------------------------------
$nodeDir = Join-Path $tools 'node'
if (-not (Test-Path (Join-Path $nodeDir 'node.exe'))) {
    $name = "node-$NodeVersion-win-x64"
    $sha  = Get-ChecksumFor "https://nodejs.org/dist/$NodeVersion/SHASUMS256.txt" "$name.zip"
    $zip  = Join-Path $cache "$name.zip"
    Get-VerifiedFile -Url "https://nodejs.org/dist/$NodeVersion/$name.zip" -OutFile $zip -ExpectedSha256 $sha
    tar -xf $zip -C $tools
    if ($LASTEXITCODE -ne 0) { throw 'Extracting Node.js failed' }
    Rename-Item -Path (Join-Path $tools $name) -NewName 'node'
}
Write-Host ("Node.js " + (& (Join-Path $nodeDir 'node.exe') --version))

# --- GitHub CLI (portable zip) ----------------------------------------------
$ghDir = Join-Path $tools 'gh'
if (-not (Test-Path (Join-Path $ghDir 'bin\gh.exe'))) {
    $name = "gh_${GhVersion}_windows_amd64.zip"
    $base = "https://github.com/cli/cli/releases/download/v$GhVersion"
    $sha  = Get-ChecksumFor "$base/gh_${GhVersion}_checksums.txt" $name
    $zip  = Join-Path $cache $name
    Get-VerifiedFile -Url "$base/$name" -OutFile $zip -ExpectedSha256 $sha
    New-Item -ItemType Directory -Force -Path $ghDir | Out-Null
    tar -xf $zip -C $ghDir
    if ($LASTEXITCODE -ne 0) { throw 'Extracting GitHub CLI failed' }
}
Write-Host ((& (Join-Path $ghDir 'bin\gh.exe') --version) | Select-Object -First 1)

# --- Python virtual environment -----------------------------------------------
$venvPython = Join-Path $root '.venv\Scripts\python.exe'
if (-not (Test-Path $venvPython)) {
    python -m venv (Join-Path $root '.venv')
    if ($LASTEXITCODE -ne 0) { throw 'Creating the virtual environment failed' }
}
$env:PIP_CACHE_DIR = Join-Path $cache 'pip'
& $venvPython -m pip install --quiet --upgrade pip
$pipeline = Join-Path $root 'pipeline'
if (Test-Path (Join-Path $pipeline 'pyproject.toml')) {
    & $venvPython -m pip install --quiet -e "$pipeline[dev]"
    if ($LASTEXITCODE -ne 0) { throw 'Installing the pipeline package failed' }
}
Write-Host ((& $venvPython --version) + ' in .venv')

Write-Host 'Setup complete. Run  . .\scripts\env.ps1  to use these tools in this terminal.'
