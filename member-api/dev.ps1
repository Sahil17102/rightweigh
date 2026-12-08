$ErrorActionPreference = 'Stop'
$apiRoot = $PSScriptRoot
$phpCommand = Get-Command php.exe -ErrorAction SilentlyContinue
$phpPath = if ($phpCommand) { $phpCommand.Source } else { $null }
$extensionDirectory = $null

if (-not $phpPath) {
    $wingetPackages = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages'
    $phpPackage = Get-ChildItem $wingetPackages -Directory -Filter 'PHP.PHP.8.4*' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($phpPackage) {
        $candidate = Join-Path $phpPackage.FullName 'php.exe'
        if (Test-Path -LiteralPath $candidate) { $phpPath = $candidate }
    }
}

if (-not $phpPath) {
    throw 'PHP 8.3 or newer is required. Install PHP, then run npm run dev:member again.'
}

$runtimeRoot = Split-Path -Parent $phpPath
$candidateExtensions = Join-Path $runtimeRoot 'ext'
if (Test-Path -LiteralPath $candidateExtensions) { $extensionDirectory = $candidateExtensions }
$phpIni = Join-Path $env:TEMP 'rightweigh-member-php.ini'
$iniLines = @()
if ($extensionDirectory) {
    $iniLines += "extension_dir=`"$extensionDirectory`""
    foreach ($extensionName in @('curl', 'fileinfo', 'intl', 'mbstring', 'openssl', 'pdo_mysql', 'pdo_sqlite', 'sqlite3')) {
        $extensionFile = Join-Path $extensionDirectory "php_$extensionName.dll"
        if (Test-Path -LiteralPath $extensionFile) { $iniLines += "extension=$extensionName" }
    }
}
[System.IO.File]::WriteAllLines($phpIni, $iniLines)

Push-Location $apiRoot
try {
    if (-not (Test-Path -LiteralPath '.env')) { Copy-Item -LiteralPath '.env.example' -Destination '.env' }
    $envContents = Get-Content -LiteralPath '.env' -Raw
    if ($envContents -notmatch '(?m)^SANCTUM_STATEFUL_DOMAINS=') {
        Add-Content -LiteralPath '.env' -Value "`nSANCTUM_STATEFUL_DOMAINS=localhost:5173,127.0.0.1:5173,localhost,127.0.0.1"
        $envContents = Get-Content -LiteralPath '.env' -Raw
    }
    if ($envContents -match '(?m)^APP_KEY=\s*$') {
        & $phpPath -c $phpIni artisan key:generate --force --no-interaction --no-ansi
        if ($LASTEXITCODE -ne 0) { throw 'Could not create the local application key.' }
    }
    & $phpPath -c $phpIni artisan migrate --force --no-interaction --no-ansi
    if ($LASTEXITCODE -ne 0) { throw 'Database migrations failed. Check member-api/.env and start the configured MySQL database.' }
    if ((Get-Content -LiteralPath '.env' -Raw) -match '(?m)^APP_ENV=local\s*$') {
        & $phpPath -c $phpIni artisan db:seed --force --no-interaction --no-ansi
        if ($LASTEXITCODE -ne 0) { throw 'Local development branch setup failed.' }
    }
    Write-Host 'Rightweigh member API listening at http://localhost:8000'
    & $phpPath -c $phpIni -S 127.0.0.1:8000 -t public public/index.php
} finally {
    Pop-Location
}
