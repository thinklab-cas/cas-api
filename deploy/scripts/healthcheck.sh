#!/usr/bin/env bash
# Kiểm tra sức khỏe: ./healthcheck.sh https://ten-mien   (thoát mã 0 = bình thường)
URL="${1:-http://localhost:3000}"
curl -fsS --max-time 8 "$URL/api/health" | grep -q '"status":"ok"' && echo "OK" || { echo "LỖI: API không phản hồi" >&2; exit 1; }
