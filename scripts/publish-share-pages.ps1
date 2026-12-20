# Regenerates the social share pages (web/scripts/share-pages.mjs) and publishes them to the
# gh-pages branch, which GitHub Pages serves at https://fahmi-alshahabi.github.io/path-to-c/.
# Why: LinkedIn's crawler can't connect to *.workers.dev, so links shared there use these.
#
#   powershell -ExecutionPolicy Bypass -File .\scripts\publish-share-pages.ps1

$root = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot "env.ps1") | Out-Null

Push-Location (Join-Path $root "web")
npx vite build | Out-Null
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "vite build failed" }
node scripts/share-pages.mjs dist ../.cache/share
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "share-pages failed" }
Pop-Location

$work = Join-Path $root ".cache\gh-pages"
if (-not (Test-Path (Join-Path $work ".git"))) {
  git -C $root ls-remote --exit-code --heads origin gh-pages | Out-Null
  if ($LASTEXITCODE -eq 0) {
    git -C $root fetch -q origin gh-pages
    git -C $root worktree add $work gh-pages
  } else {
    git -C $root worktree add --orphan -b gh-pages $work
  }
  if ($LASTEXITCODE -ne 0) { throw "could not create the gh-pages worktree" }
}

Get-ChildItem $work -Force | Where-Object { $_.Name -ne ".git" } | Remove-Item -Recurse -Force
Copy-Item (Join-Path $root ".cache\share\*") $work -Recurse -Force
Copy-Item (Join-Path $root ".cache\share\.nojekyll") $work -Force

git -C $work add -A
git -C $work diff --cached --quiet
if ($LASTEXITCODE -eq 0) { Write-Host "Share pages unchanged; nothing to publish."; exit 0 }
git -C $work commit -q -m "Publish share pages"
git -C $work push -q origin gh-pages
if ($LASTEXITCODE -ne 0) { throw "push to gh-pages failed" }
Write-Host "Published. GitHub Pages updates within a minute or two."
