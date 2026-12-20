# Campus Mall 一键启动脚本（Windows PowerShell 5.1）
# 同时启动 Go 后端（:8080）、C 端商城（:5173）与 B 端后台（:5174），Ctrl+C 统一退出

$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$backendDir = Join-Path $repoRoot 'backend'
$frontendDir = Join-Path $repoRoot 'frontend'
$localConfig = Join-Path $backendDir 'configs\config.local.yaml'

if (-not (Test-Path $localConfig) -and -not $env:CAMPUS_MALL_AUTH_SECRET) {
  Write-Host '[提示] 未检测到 backend/configs/config.local.yaml，且未设置 CAMPUS_MALL_AUTH_SECRET，后端可能无法启动。' -ForegroundColor Yellow
}

function Test-PortInUse {
  param([int]$Port)
  $listener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  return $null -ne $listener
}

foreach ($port in @(8080, 5173, 5174)) {
  if (Test-PortInUse -Port $port) {
    Write-Error "端口 $port 已被占用，请先释放后再启动。"
    exit 1
  }
}

$procs = @()

try {
  Write-Host '启动 Go 后端 (http://localhost:8080) ...' -ForegroundColor Cyan
  $procs += Start-Process -FilePath 'go' -ArgumentList 'run', './cmd/server' -WorkingDirectory $backendDir -NoNewWindow -PassThru

  Write-Host '启动 Web C 端 (http://localhost:5173) ...' -ForegroundColor Cyan
  $procs += Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'pnpm dev:web' -WorkingDirectory $frontendDir -NoNewWindow -PassThru

  Write-Host '启动 Web B 端 (http://localhost:5174) ...' -ForegroundColor Cyan
  $procs += Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'pnpm dev:admin' -WorkingDirectory $frontendDir -NoNewWindow -PassThru

  Write-Host ''
  Write-Host '服务已启动，按 Ctrl+C 停止全部进程。' -ForegroundColor Green

  while ($true) {
    foreach ($p in $procs) {
      if ($p.HasExited) {
        throw "子进程 (PID $($p.Id)) 已意外退出，退出码 $($p.ExitCode)"
      }
    }
    Start-Sleep -Milliseconds 500
  }
}
finally {
  Write-Host ''
  Write-Host '正在停止全部服务...' -ForegroundColor Yellow
  foreach ($p in $procs) {
    if ($null -ne $p -and -not $p.HasExited) {
      # 连带回收 go run / pnpm 派生出的子进程树
      cmd.exe /c "taskkill /PID $($p.Id) /T /F >nul 2>&1"
    }
  }
}
