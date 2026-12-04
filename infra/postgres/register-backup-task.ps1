param(
  [string]$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path,
  [string]$DailyTime = "02:00",
  [string]$BackupDir = "$env:USERPROFILE\.finanz-backups",
  [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"

$backupScript = Join-Path $RepoRoot "infra\postgres\backup-db.ps1"
if (-not (Test-Path $backupScript)) {
  throw "Backup script not found: $backupScript"
}

$taskName = "FinanZ-Daily-Postgres-Backup"
$argLine = "-NoProfile -ExecutionPolicy Bypass -File `"$backupScript`" -BackupDir `"$BackupDir`" -RetentionDays $RetentionDays"
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument $argLine
$trigger = New-ScheduledTaskTrigger -Daily -At $DailyTime
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Settings $settings -Description "Respaldo diario automatizado PostgreSQL FinanZ con verificación SHA-256" -Force
Write-Host "[SCHEDULER] Registered task '$taskName' daily at $DailyTime -> $BackupDir (retention ${RetentionDays}d)"
