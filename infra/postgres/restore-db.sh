#!/usr/bin/env bash
set -euo pipefail

BACKUP_FILE="${1:?Usage: restore-db.sh <backup_file> [target_container] [target_db] [target_user] [confirm_token]}"
TARGET_CONTAINER="${2:-finanz-dr-db}"
TARGET_DB="${3:-finanz_dr_db}"
TARGET_USER="${4:-finanz_admin}"
CONFIRM_TOKEN="${5:-}"

if [ ! -f "$BACKUP_FILE" ]; then
  echo "Backup file not found: $BACKUP_FILE" >&2
  exit 1
fi

if [ "$TARGET_CONTAINER" = "finanz-db" ] && [ "$CONFIRM_TOKEN" != "RESTORE-LIVE-FINANZ-CONFIRMED" ]; then
  echo "SAFETY GUARD: Refusing to restore directly into live container 'finanz-db' without explicit RESTORE-LIVE-FINANZ-CONFIRMED token." >&2
  exit 1
fi

if [ -f "${BACKUP_FILE}.sha256" ]; then
  sha256sum -c "${BACKUP_FILE}.sha256"
fi

docker cp "$BACKUP_FILE" "${TARGET_CONTAINER}:/tmp/finanz_restore.dump"
docker exec "$TARGET_CONTAINER" pg_restore -U "$TARGET_USER" -d "$TARGET_DB" --clean --if-exists --no-owner --no-privileges /tmp/finanz_restore.dump
docker exec "$TARGET_CONTAINER" rm -f /tmp/finanz_restore.dump
echo "[RESTORE] OK: $TARGET_CONTAINER/$TARGET_DB"

