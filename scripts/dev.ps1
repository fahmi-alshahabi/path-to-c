#Requires -Version 5.1
<#
.SYNOPSIS
    Builds the site and runs it locally with the real Worker (http://127.0.0.1:8787).

.DESCRIPTION
    If .secrets\epc_api_token.txt exists, it is copied into web\.dev.vars (git-ignored)
    so local postcode lookups hit the real EPC register. Without it, the example plan
    still works and lookups return "not configured".
#>
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'env.ps1')
$web = Join-Path $ProjectRoot 'web'
Set-Location $web

$devVars = Join-Path $web '.dev.vars'
if ($env:EPC_API_TOKEN) {
    Set-Content -Path $devVars -Value "EPC_API_TOKEN=$($env:EPC_API_TOKEN)" -Encoding ascii
} elseif (Test-Path $devVars) {
    Remove-Item $devVars
}

npx vite build
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
npx wrangler dev --port 8787 --ip 127.0.0.1
