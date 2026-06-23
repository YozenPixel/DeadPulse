param(
  [switch]$SkipSeed
)

$ErrorActionPreference = "Stop"

Write-Host "Checking PostgreSQL at localhost:5432..." -ForegroundColor Cyan
Push-Location $PSScriptRoot\..

try {
  Push-Location backend
  npx prisma generate
  npx prisma db push

  if (-not $SkipSeed) {
    npm run db:seed
  }

  Write-Host "Database setup complete." -ForegroundColor Green
}
catch {
  Write-Host "Database setup failed. Ensure PostgreSQL is running and backend/.env credentials are correct." -ForegroundColor Red
  Write-Host $_.Exception.Message
  exit 1
}
finally {
  Pop-Location
  Pop-Location
}
