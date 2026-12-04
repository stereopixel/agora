#!/bin/sh
# Postgres backups: a custom-format pg_dump into /backups every BACKUP_EVERY_HOURS (default 24),
# keeping BACKUP_KEEP_DAYS (default 14) days of them. `backup.sh once` takes one now and exits.
# These stay on the same machine: copy /backups somewhere else too (see docs/deploy.md).
set -eu

KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
EVERY_HOURS="${BACKUP_EVERY_HOURS:-24}"
export PGHOST="${PGHOST:-postgres}" PGUSER="${PGUSER:-agora}" PGDATABASE="${PGDATABASE:-agora}"

dump() {
  stamp=$(date -u +%Y%m%d-%H%M%S)
  file="/backups/agora-$stamp.dump"
  pg_dump --format=custom --no-owner --file="$file.partial"
  mv "$file.partial" "$file"
  echo "backup: wrote $file ($(du -h "$file" | cut -f1))"
  find /backups -name 'agora-*.dump' -mtime "+$KEEP_DAYS" -print -delete | sed 's/^/backup: removed /'
}

if [ "${1:-}" = once ]; then
  dump
  exit 0
fi

# Give postgres a moment after a fresh start, then dump on a fixed rhythm.
sleep 60
while true; do
  dump || echo "backup: FAILED" >&2
  sleep $((EVERY_HOURS * 3600))
done
