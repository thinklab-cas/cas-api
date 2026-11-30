# deploy/

| Tệp | Công dụng |
|---|---|
| `docker-compose.yml` | PostgreSQL 16, API, web quản trị (tĩnh) + Caddy (TLS tự động) |
| (repo cas-admin) `Dockerfile`, `Caddyfile` | Build web quản trị và reverse proxy; compose build từ `../../cas-admin` |
| `.env.example` | Biến môi trường (sao chép thành `.env`) |
| `scripts/backup.sh` | Sao lưu `pg_dump` + ảnh tải lên theo lịch |
| `scripts/restore.sh` | Khôi phục |
| `scripts/healthcheck.sh` | Kiểm tra `/api/health` |

Hướng dẫn đầy đủ: `docs/04-huong-dan-trien-khai-thinklabs.md`.
