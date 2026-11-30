#!/usr/bin/env bash
# Khôi phục: ./restore.sh <db-xxx.dump> [uploads-xxx.tar.gz]   ⚠ GHI ĐÈ dữ liệu hiện tại.
set -euo pipefail
[ $# -ge 1 ] || { echo "Cách dùng: $0 <db.dump> [uploads.tar.gz]"; exit 1; }
cd "$(dirname "$0")/.."; set -a; . ./.env; set +a
read -r -p "Thao tác sẽ GHI ĐÈ CSDL hiện tại. Gõ 'dong y' để tiếp tục: " ok; [ "$ok" = "dong y" ] || exit 1
docker compose stop api
docker compose exec -T db pg_restore -U "${POSTGRES_USER:-cas}" -d "${POSTGRES_DB:-cas}" --clean --if-exists --no-owner < "$1"
[ -z "${2:-}" ] || docker compose run --rm -T --entrypoint sh api -c "rm -rf /data/uploads && tar -C /data -xzf -" < "$2"
docker compose start api && echo "Khôi phục xong."
