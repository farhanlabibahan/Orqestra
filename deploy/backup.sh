#!/usr/bin/env bash
# Nightly database backup (FR-M12-04). Owner: Person C.
#   deploy/backup.sh [backup-folder]          default ./backups, keeps 14 days
# Cron example (02:30 every night):
#   30 2 * * * cd /opt/orqestra && deploy/backup.sh /var/backups/orqestra >> /var/log/orqestra-backup.log 2>&1
# Restore (tested, see docs/deploy.md):
#   gunzip -c backups/orqestra-<stamp>.sql.gz | docker compose exec -T db psql -U orqestra -d orqestra
# Uploaded files live in the "storage" volume: back that up with your normal volume backup.
set -euo pipefail
umask 077
DIR="${1:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$DIR"
OUT="$DIR/orqestra-$STAMP.sql.gz"
trap 'rm -f "$OUT.part"' EXIT
# --clean --if-exists makes the dump restorable over an existing database.
docker compose exec -T db pg_dump -U orqestra -d orqestra --clean --if-exists --no-owner | gzip > "$OUT.part"
mv "$OUT.part" "$OUT"
trap - EXIT
find "$DIR" -name 'orqestra-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
echo "Backup written: $OUT ($(wc -c < "$OUT") bytes)"
