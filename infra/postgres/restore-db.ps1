param(
  [Parameter(Mandatory = $true)][string]$BackupFile,
  [string]$TargetContainer = "finanz-dr-db",
  [string]$TargetDb = "finanz_dr_db",
  [string]$TargetUser = "finanz_admin",
  [string]$LiveOverwriteConfirmation = ""
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BackupFile)) {
  throw "Backup file not found: $BackupFile"
}

if ($TargetContainer -eq "finanz-db" -and $LiveOverwriteConfirmation -ne "RESTORE-LIVE-FINANZ-CONFIRMED") {
  throw "SAFETY GUARD: Refusing to restore directly into live container 'finanz-db'. Explicit token 'RESTORE-LIVE-FINANZ-CONFIRMED' is required after stopping backend."
}

$checksumFile = "${BackupFile}.sha256"
if (Test-Path $checksumFile) {
  $expected = ((Get-Content $checksumFile -Raw).Trim() -split "\s+")[0].ToLowerInvariant()
  $actual = (Get-FileHash -Path $BackupFile -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($expected -ne $actual) {
    throw "Checksum mismatch! expected=$expected actual=$actual"
  }
  Write-Host "[RESTORE] SHA-256 verified: $actual"
}

$sw = [System.Diagnostics.Stopwatch]::StartNew()
$tmpPath = "/tmp/finanz_restore.dump"
docker cp $BackupFile "${TargetContainer}:${tmpPath}"
if ($LASTEXITCODE -ne 0) { throw "docker cp to $TargetContainer failed" }

docker exec $TargetContainer pg_restore -U $TargetUser -d $TargetDb --clean --if-exists --no-owner --no-privileges $tmpPath
if ($LASTEXITCODE -ne 0) { throw "pg_restore failed with exit code $LASTEXITCODE" }

docker exec $TargetContainer rm -f $tmpPath | Out-Null
$sw.Stop()

Write-Host "[RESTORE] OK: target=$TargetContainer/$TargetDb durationMs=$($sw.ElapsedMilliseconds)"

