#!/usr/bin/env bash
set -euo pipefail

CONTAINER_NAME="${1:-finanz-db}"
DB_NAME="${2:-finanz_db}"
PG_USER="${3:-finanz_admin}"
BACKUP_DIR="${4:-$HOME/.finanz-backups}"
RETENTION_DAYS="${5:-14}"

mkdir -p "$BACKUP_DIR"
TS="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="${BACKUP_DIR}/${DB_NAME}_${TS}.dump"

docker exec "$CONTAINER_NAME" pg_dump -U "$PG_USER" -d "$DB_NAME" -Fc -f "/tmp/finanz_backup_${TS}.dump"
docker cp "${CONTAINER_NAME}:/tmp/finanz_backup_${TS}.dump" "$BACKUP_FILE"
docker exec "$CONTAINER_NAME" rm -f "/tmp/finanz_backup_${TS}.dump"

docker run --rm -v "${BACKUP_DIR}:/backups:ro" postgres:16-alpine pg_restore --list "/backups/${DB_NAME}_${TS}.dump" >/dev/null
sha256sum "$BACKUP_FILE" > "${BACKUP_FILE}.sha256"

find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.dump*' -mtime +"$RETENTION_DAYS" -delete
echo "[BACKUP] OK: $BACKUP_FILE"

