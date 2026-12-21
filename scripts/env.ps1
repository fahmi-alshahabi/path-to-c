# Puts the project's portable tools first on PATH for the current PowerShell session
# and keeps every cache and login inside the project folder.
#
# Usage (from the project root):
#   . .\scripts\env.ps1
#
# Nothing here changes system or user settings; closing the terminal undoes it.

$ProjectRoot = Split-Path -Parent $PSScriptRoot

$env:PATH = @(
    (Join-Path $ProjectRoot 'tools\node'),
    (Join-Path $ProjectRoot 'tools\gh\bin'),
    (Join-Path $ProjectRoot '.venv\Scripts'),
    $env:PATH
) -join ';'

$env:npm_config_cache          = Join-Path $ProjectRoot '.cache\npm'
$env:PIP_CACHE_DIR             = Join-Path $ProjectRoot '.cache\pip'
$env:PLAYWRIGHT_BROWSERS_PATH  = Join-Path $ProjectRoot '.cache\ms-playwright'
$env:GH_CONFIG_DIR             = Join-Path $ProjectRoot '.secrets\gh'
$env:XDG_CONFIG_HOME           = Join-Path $ProjectRoot '.cache\xdg'
$env:WRANGLER_LOG_PATH         = Join-Path $ProjectRoot '.cache\wrangler-logs'
$env:WRANGLER_REGISTRY_PATH    = Join-Path $ProjectRoot '.cache\wrangler-registry'
$env:WRANGLER_SEND_METRICS     = 'false'

# Optional secrets, one value per file, never printed.
$secretMap = @{
    'EPC_API_TOKEN'         = 'epc_api_token.txt'
    'STATS_TOKEN'           = 'stats_token.txt'
    'CLOUDFLARE_API_TOKEN'  = 'cloudflare_api_token.txt'
    'CLOUDFLARE_ACCOUNT_ID' = 'cloudflare_account_id.txt'
}
foreach ($name in $secretMap.Keys) {
    $file = Join-Path $ProjectRoot ".secrets\$($secretMap[$name])"
    if (Test-Path $file) {
        Set-Item -Path "env:$name" -Value ((Get-Content -Raw -Path $file).Trim())
    }
}

Write-Host "Path to C environment ready ($ProjectRoot)"
