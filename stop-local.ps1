# Stop Alantir local frontend + backend (dev)
# Usage: .\stop-local.ps1
$ErrorActionPreference = "Continue"
$Root = $PSScriptRoot
$PidDir = Join-Path $Root ".local-run"

function Stop-Tree([int]$ProcessId) {
  if ($ProcessId -le 0) { return }
  # Kill process tree so npm + node children die together
  & taskkill /PID $ProcessId /T /F 2>$null | Out-Null
}

function Stop-ByPidFile([string]$Name) {
  $pidFile = Join-Path $PidDir "$Name.pid"
  if (-not (Test-Path $pidFile)) {
    Write-Host "[skip] no pid file for $Name" -ForegroundColor DarkGray
    return
  }
  $raw = (Get-Content $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
  $procId = 0
  [void][int]::TryParse("$raw", [ref]$procId)
  if ($procId -gt 0) {
    Write-Host "[stop] $Name pid=$procId" -ForegroundColor Cyan
    Stop-Tree $procId
  }
  Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
}

function Stop-PortListeners([int]$Port, [string]$Label) {
  try {
    $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  } catch {
    $conns = $null
  }
  if (-not $conns) {
    Write-Host "[ok] nothing listening on :$Port ($Label)" -ForegroundColor Green
    return
  }
  $ids = $conns | Select-Object -ExpandProperty OwningProcess -Unique
  foreach ($procId in $ids) {
    if ($procId -le 0) { continue }
    try {
      $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
      $name = if ($p) { $p.ProcessName } else { "?" }
      Write-Host "[stop] :$Port $Label pid=$procId ($name)" -ForegroundColor Cyan
      Stop-Tree $procId
    } catch {}
  }
}

Write-Host "=== Alantir local stop ===" -ForegroundColor White

Stop-ByPidFile "frontend"
Stop-ByPidFile "backend"

# Fallback: free ports even if pid files missing / stale
Stop-PortListeners -Port 3000 -Label "frontend"
Stop-PortListeners -Port 4000 -Label "backend"

Start-Sleep -Milliseconds 500

$left3000 = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
$left4000 = Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue
if ($left3000 -or $left4000) {
  Write-Host "[warn] some listeners still up — try running this script again as Admin" -ForegroundColor Yellow
} else {
  Write-Host "[ok] frontend :3000 and backend :4000 stopped" -ForegroundColor Green
}
