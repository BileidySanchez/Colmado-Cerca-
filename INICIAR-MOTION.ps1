$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$nodeLocal = Join-Path (Split-Path $PSScriptRoot -Parent) '.tools/node-v26.13.1-win-x64'
if (Test-Path (Join-Path $nodeLocal 'node.exe')) {
    $env:PATH = $nodeLocal + ';' + $env:PATH
}
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) {
    throw 'Instala una versión de Node compatible con este proyecto y vuelve a ejecutar.'
}
if (-not (Test-Path 'node_modules/@capacitor/motion')) {
    & npm.cmd ci
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
Write-Host 'Abrir http://localhost:4301/motion. Ctrl+C detiene el servidor.'
& npm.cmd start -- --port 4301
