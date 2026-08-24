# Start Alantir local frontend + backend (dev)
# Usage: .\start-local.ps1
$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot
$PidDir = Join-Path $Root ".local-run"
$BackendDir = Join-Path $Root "backend"
$FrontendDir = Join-Path $Root "frontend"

New-Item -ItemType Directory -Force -Path $PidDir | Out-Null

function Test-PortOpen([int]$Port) {
  try {
    $c = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
    return $null -ne $c
  } catch {
    return $false
  }
}

function Start-NpmDev([string]$Name, [string]$WorkDir, [int]$Port, [string]$PidFile) {
  if (Test-PortOpen $Port) {
    Write-Host "[skip] $Name already listening on :$Port" -ForegroundColor Yellow
    return
  }
  if (-not (Test-Path (Join-Path $WorkDir "package.json"))) {
    throw "Missing package.json in $WorkDir"
  }

  Write-Host "[start] $Name (port $Port) ..." -ForegroundColor Cyan
  $logOut = Join-Path $PidDir "$Name.out.log"
  $logErr = Join-Path $PidDir "$Name.err.log"
  # npm on Windows is npm.cmd — Start-Process cannot launch .cmd directly
  $proc = Start-Process -FilePath "cmd.exe" `
    -ArgumentList "/c", "npm run dev" `
    -WorkingDirectory $WorkDir `
    -WindowStyle Hidden `
    -RedirectStandardOutput $logOut `
    -RedirectStandardError $logErr `
    -PassThru
  Set-Content -Path $PidFile -Value $proc.Id -Encoding ascii
  Write-Host "[ok] $Name pid=$($proc.Id)  logs: $logOut" -ForegroundColor Green
}

Write-Host "=== Alantir local start ===" -ForegroundColor White
Write-Host "Root: $Root"

Start-NpmDev -Name "backend" -WorkDir $BackendDir -Port 4000 -PidFile (Join-Path $PidDir "backend.pid")
Start-NpmDev -Name "frontend" -WorkDir $FrontendDir -Port 3000 -PidFile (Join-Path $PidDir "frontend.pid")

Write-Host ""
Write-Host "Waiting for health ..." -ForegroundColor Cyan
$deadline = (Get-Date).AddSeconds(45)
$backendOk = $false
$frontendOk = $false
while ((Get-Date) -lt $deadline) {
  if (-not $backendOk) {
    try {
      $h = Invoke-WebRequest -Uri "http://127.0.0.1:4000/health" -UseBasicParsing -TimeoutSec 2
      if ($h.StatusCode -eq 200) { $backendOk = $true; Write-Host "[ok] backend health" -ForegroundColor Green }
    } catch {}
  }
  if (-not $frontendOk) {
    try {
      $f = Invoke-WebRequest -Uri "http://127.0.0.1:3000/" -UseBasicParsing -TimeoutSec 2
      if ($f.StatusCode -eq 200) { $frontendOk = $true; Write-Host "[ok] frontend ready" -ForegroundColor Green }
    } catch {}
  }
  if ($backendOk -and $frontendOk) { break }
  Start-Sleep -Seconds 1
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
if ($backendOk -and $frontendOk) {
  Write-Host "  Services are RUNNING in background" -ForegroundColor Green
} elseif ($backendOk -or $frontendOk) {
  Write-Host "  Services PARTIALLY ready" -ForegroundColor Yellow
} else {
  Write-Host "  Services NOT ready yet — check logs" -ForegroundColor Red
}
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "  Frontend:  http://localhost:3000/globe" -ForegroundColor Cyan
Write-Host "  Backend:   http://localhost:4000/health" -ForegroundColor DarkGray
Write-Host "  Login:     admin / admin123" -ForegroundColor DarkGray
Write-Host ""
Write-Host "  This window will close soon." -ForegroundColor DarkGray
Write-Host "  Closing it does NOT stop services." -ForegroundColor DarkGray
Write-Host "  Stop with: stop-local.bat" -ForegroundColor DarkGray
if (-not $backendOk) { Write-Host "[warn] backend not healthy — check .local-run\backend.err.log" -ForegroundColor Yellow }
if (-not $frontendOk) { Write-Host "[warn] frontend not ready — check .local-run\frontend.err.log" -ForegroundColor Yellow }
