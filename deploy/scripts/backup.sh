#!/usr/bin/env bash
# Sao lưu CSDL + ảnh tải lên. Cài lịch hằng ngày: crontab -e →  0 2 * * * /opt/cong-an-so/deploy/scripts/backup.sh >> /var/log/cas-backup.log 2>&1
set -euo pipefail
cd "$(dirname "$0")/.."
DIR="${BACKUP_DIR:-/var/backups/cong-an-so}"; KEEP_DAYS="${KEEP_DAYS:-14}"
mkdir -p "$DIR"; STAMP="$(date +%Y%m%d-%H%M%S)"
set -a; . ./.env; set +a
docker compose exec -T db pg_dump -U "${POSTGRES_USER:-cas}" -d "${POSTGRES_DB:-cas}" -Fc > "$DIR/db-$STAMP.dump"
docker compose exec -T api tar -C /data -czf - uploads > "$DIR/uploads-$STAMP.tar.gz"
find "$DIR" -type f -mtime +"$KEEP_DAYS" -delete
echo "$(date -Is) backup OK → $DIR (db-$STAMP.dump, uploads-$STAMP.tar.gz)"
