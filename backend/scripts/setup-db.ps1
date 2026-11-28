param(
  [switch]$SkipSeed
)

$ErrorActionPreference = "Stop"

function Invoke-Step([string]$Command) {
  Invoke-Expression $Command
  if ($LASTEXITCODE -ne 0) { throw "Command failed: $Command" }
}

Write-Host "Setting up the database defined in backend/.env..." -ForegroundColor Cyan
Push-Location "$PSScriptRoot\.."

try {
  Invoke-Step "npx prisma generate"
  Invoke-Step "npx prisma migrate deploy"

  if (-not $SkipSeed) {
    # The seed erases products, price history and alerts before inserting samples
    Invoke-Step "npm run db:seed"
  }

  Write-Host "Database setup complete." -ForegroundColor Green
}
catch {
  Write-Host "Database setup failed. Check PostgreSQL and backend/.env, then run: npm run db:check" -ForegroundColor Red
  Write-Host $_.Exception.Message
  exit 1
}
finally {
  Pop-Location
}
