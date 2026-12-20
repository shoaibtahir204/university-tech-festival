$envFile = Join-Path $PSScriptRoot '..\.env'
$uriLine = Get-Content -LiteralPath $envFile | Where-Object { $_ -match '^MONGODB_URI=' } | Select-Object -First 1
if (-not $uriLine) {
  Write-Error 'MONGODB_URI is not configured in backend/.env.'
  exit 1
}

$sourceUri = $uriLine.Substring('MONGODB_URI='.Length).Trim()
$testDatabase = 'festival_audit_' + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() + '_' + $PID
$pattern = '^(mongodb(?:\+srv)?://[^/]+/)[^?]*(?=\?|$)'
if ($sourceUri -notmatch $pattern) {
  Write-Error 'MONGODB_URI does not contain a MongoDB database path that can be isolated.'
  exit 1
}

$isolatedUri = [regex]::Replace($sourceUri, $pattern, ('$1' + $testDatabase))
$previousMongoUri = $env:MONGODB_URI
$previousJwtSecret = $env:JWT_SECRET
try {
  $env:MONGODB_URI = $isolatedUri
  $env:JWT_SECRET = 'isolated-test-secret'
  node --test-force-exit --test-isolation=none --test (Join-Path $PSScriptRoot '..\test\scheduling.integration.test.js')
  exit $LASTEXITCODE
} finally {
  $env:MONGODB_URI = $previousMongoUri
  $env:JWT_SECRET = $previousJwtSecret
}
