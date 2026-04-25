param(
  [Parameter(Mandatory = $true)]
  [int]$Port
)

$ErrorActionPreference = "Stop"

$logDir = Join-Path $env:TEMP "kite-desktop"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

$viteOut = Join-Path $logDir "vite-dev.out.log"
$viteErr = Join-Path $logDir "vite-dev.err.log"
Remove-Item -Force -ErrorAction SilentlyContinue $viteOut, $viteErr

$vite = $null
try {
  $vite = Start-Process -PassThru -NoNewWindow `
    -WorkingDirectory "frontend" `
    -FilePath "node" `
    -ArgumentList @("./node_modules/vite/bin/vite.js", "--port", "$Port", "--strictPort") `
    -RedirectStandardOutput $viteOut `
    -RedirectStandardError $viteErr

  $url = "http://localhost:$Port"
  $deadline = (Get-Date).AddSeconds(90)
  while ((Get-Date) -lt $deadline) {
    try {
      Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 -Uri $url | Out-Null
      break
    } catch {
      Start-Sleep -Milliseconds 300
    }
  }

  if ((Get-Date) -ge $deadline) {
    Write-Host ("Vite dev server not ready after 90s: " + $url)
    if (Test-Path $viteErr) { Write-Host "--- vite stderr ---"; Get-Content $viteErr -Tail 120 }
    if (Test-Path $viteOut) { Write-Host "--- vite stdout ---"; Get-Content $viteOut -Tail 120 }
    exit 1
  }

  # Run the app (this blocks until the window closes)
  wails3 task run
  exit 0
} finally {
  if ($vite -ne $null) {
    try { Stop-Process -Id $vite.Id -Force -ErrorAction SilentlyContinue } catch {}
  }
}

