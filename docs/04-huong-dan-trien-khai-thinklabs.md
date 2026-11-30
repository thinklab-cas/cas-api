# 04 — Hướng dẫn triển khai (dành cho Thinklabs)

> Hạ tầng do Thinklabs cung cấp. Cấu hình đề xuất: **2 vCPU, 4GB RAM, 80GB SSD, 1 IP public**, Ubuntu 22.04/24.04, Docker Engine + Docker Compose v2.
> ⚠ `docker-compose.yml` chưa được chạy thử trong phiên phát triển (máy dev không bật Docker) — hãy chạy thử trên máy chủ và ghi nhận (ASSUMPTIONS A-25).

> **Cấu trúc 3 repo:** mã nguồn được tách thành `cas-api`, `cas-admin`, `cas-mini-app`. Trên máy chủ, clone **cas-api** và **cas-admin** nằm cạnh nhau (ví dụ `/opt/cong-an-so/cas-api`, `/opt/cong-an-so/cas-admin`); `docker-compose.yml` nằm ở `cas-api/deploy/` và build web quản trị từ `../../cas-admin`. Mini App không chạy trên máy chủ — build rồi đưa lên Zalo (xem `cas-mini-app/docs/06-…`).

## 1. Chuẩn bị
1. Trỏ tên miền (ví dụ `cong-an-so.ten-xa.vn`) về IP máy chủ; mở cổng 80, 443.
2. Tạo cặp domain cho API nếu tách riêng: mặc định **cùng tên miền** — web quản trị ở `/`, API ở `/api`.
3. Clone `cas-api` và `cas-admin` vào `/opt/cong-an-so` (cạnh nhau).

## 2. Cài đặt
```bash
cd /opt/cong-an-so/cas-api/deploy
cp .env.example .env
# Điền DOMAIN, POSTGRES_PASSWORD, SEED_ADMIN_PASSWORD
# Tạo khóa:  openssl rand -base64 48   (JWT_ACCESS_SECRET, JWT_REFRESH_SECRET)
#            openssl rand -base64 32   (DATA_ENCRYPTION_KEY — SAO LƯU AN TOÀN KHÓA NÀY)
docker compose up -d --build
docker compose exec api npx prisma migrate deploy   # (đã chạy tự động khi khởi động)
docker compose exec api node dist/seed/run.js       # nạp dữ liệu khởi tạo (chạy lại an toàn)
./scripts/healthcheck.sh https://<DOMAIN>
```
Đăng nhập `https://<DOMAIN>` bằng `SEED_ADMIN_USERNAME` / `SEED_ADMIN_PASSWORD` → hệ thống bắt đổi mật khẩu.

## 3. Biến môi trường chính
Xem `deploy/.env.example` và `.env.example` ở gốc repo cas-api. Quan trọng: `JWT_*`, `DATA_ENCRYPTION_KEY`, `CORS_ORIGINS` (phải gồm origin của Zalo: `https://h5.zdn.vn`, `zbrowser://h5.zdn.vn`), `GEOCODER_*`. **`ZALO_MOCK` luôn `false` khi chạy thật** (API từ chối khởi động nếu bật trong production).

## 4. Sao lưu và khôi phục
- Sao lưu hằng ngày: `crontab -e` → `0 2 * * * /opt/cong-an-so/cas-api/deploy/scripts/backup.sh` (giữ 14 ngày, chỉnh bằng `KEEP_DAYS`, `BACKUP_DIR`). Gồm `pg_dump` và ảnh tải lên.
- Khôi phục: `./cas-api/deploy/scripts/restore.sh /var/backups/cong-an-so/db-<ngày>.dump [uploads-<ngày>.tar.gz]`.
- Nên sao chép bản sao lưu ra nơi khác máy chủ (Thinklabs quyết định phương án) và **thử khôi phục định kỳ**.

## 5. Cập nhật phiên bản
```bash
cd /opt/cong-an-so/cas-api && ./deploy/scripts/backup.sh
# thay mã nguồn mới, rồi:
cd deploy && docker compose up -d --build   # migration tự chạy khi api khởi động
```

## 6. Giám sát
`/api/health` (kiểm tra kết nối CSDL); log JSON (pino) qua `docker compose logs -f api`; nhật ký thao tác trong admin › Nhật ký thao tác.

## 7. Phát triển/thử trên máy cá nhân (không Docker)
Xem `README.md` ở thư mục chứa 3 repo (chạy một lệnh `./run-all.sh`) hoặc README của từng repo.
