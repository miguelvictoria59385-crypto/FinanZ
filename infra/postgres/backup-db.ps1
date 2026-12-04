param(
  [string]$ContainerName = "finanz-db",
  [string]$DatabaseName = "finanz_db",
  [string]$PgUser = "finanz_admin",
  [string]$BackupDir = "$env:USERPROFILE\.finanz-backups",
  [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"

New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$backupFile = Join-Path $BackupDir "${DatabaseName}_${timestamp}.dump"
$checksumFile = "${backupFile}.sha256"

$sw = [System.Diagnostics.Stopwatch]::StartNew()
Write-Host "[BACKUP] Generating custom-format dump from $ContainerName/$DatabaseName..."
docker exec $ContainerName pg_dump -U $PgUser -d $DatabaseName -Fc -f "/tmp/finanz_backup_${timestamp}.dump"
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed with exit code $LASTEXITCODE" }

docker cp "${ContainerName}:/tmp/finanz_backup_${timestamp}.dump" $backupFile
if ($LASTEXITCODE -ne 0) { throw "docker cp failed with exit code $LASTEXITCODE" }

docker exec $ContainerName rm -f "/tmp/finanz_backup_${timestamp}.dump" | Out-Null

# Verify archive integrity via pg_restore --list
Get-Content -Raw -Encoding Byte $backupFile | Out-Null
docker run --rm -v "${BackupDir}:/backups:ro" postgres:16-alpine pg_restore --list "/backups/${DatabaseName}_${timestamp}.dump" | Out-Null
if ($LASTEXITCODE -ne 0) { throw "pg_restore --list verification failed!" }

$hash = (Get-FileHash -Path $backupFile -Algorithm SHA256).Hash.ToLowerInvariant()
"$hash  $(Split-Path -Leaf $backupFile)" | Out-File -FilePath $checksumFile -Encoding ascii -NoNewline

$sw.Stop()
$sizeBytes = (Get-Item $backupFile).Length

# Retention pruning (only .dump and .sha256 older than RetentionDays)
$cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem -Path $BackupDir -Filter "*.dump*" | Where-Object { $_.LastWriteTime -lt $cutoff } | Remove-Item -Force

Write-Host "[BACKUP] OK: file=$backupFile sizeBytes=$sizeBytes sha256=$hash durationMs=$($sw.ElapsedMilliseconds)"

