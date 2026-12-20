$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
if (-not (Get-Command node.exe -ErrorAction SilentlyContinue)) { throw "Install Node.js 24 first." }
if (-not (Get-Command docker.exe -ErrorAction SilentlyContinue)) { throw "Install Docker Desktop and start its Linux engine." }
docker.exe info --format '{{.OSType}}'
if ($LASTEXITCODE -ne 0) { throw "Start Docker Desktop and wait for the engine." }
node.exe setup.cjs
if ($LASTEXITCODE -ne 0) { throw "Environment setup failed." }
docker.exe compose up --build -d
if ($LASTEXITCODE -ne 0) { throw "Build failed. Check the Docker output above." }
docker.exe compose up --wait --wait-timeout 180
if ($LASTEXITCODE -ne 0) { throw "Check docker compose logs." }
docker.exe compose ps
Invoke-RestMethod -Uri "http://localhost:8080/api/health"
Start-Process "http://localhost:8080"
