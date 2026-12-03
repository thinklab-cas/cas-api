# cas-api — Backend Công an số

NestJS 10 + Prisma 5 + PostgreSQL 16. Phục vụ cả web quản trị (`/api/admin/*`, `/api/auth/*`) và Zalo Mini App (`/api/public/*`, `/api/me/*`). Swagger: `/api/docs`.

## Chạy dev
```bash
npm install                 # build shared/ tự động
npm run dev:db              # PostgreSQL nhúng :54329 (giữ cửa sổ mở)
cp .env.example .env        # sửa nếu cần (ZALO_MOCK=true để thử Mini App ngoài Zalo)
npx prisma migrate deploy
npm run seed                # tạo superadmin/123456 (chỉ dev, buộc đổi ở lần đăng nhập đầu) + dữ liệu mẫu; chạy lại an toàn
npm run seed:images         # (tùy chọn) áp ảnh demo cho banner/tin mẫu
npm run dev                 # http://localhost:3000/api/docs
```
Test: `npm test` (71 test e2e, tự dựng PostgreSQL nhúng). Build: `npm run build` → `dist/` → `npm start`.

## Cấu trúc
`src/modules` (controller theo nghiệp vụ) · `src/common` (guard, config, crypto, sanitize) · `src/seed` · `prisma/` (schema + migration) · `seed-data/` (JSON khởi tạo) · `assets/` (ảnh giữ chỗ/demo, phục vụ ở `/assets`) · `shared/` (zod schema dùng chung) · `deploy/` (Docker Compose, backup/restore) · `docs/` (toàn bộ tài liệu dự án).

## Biến môi trường chính
Xem `.env.example`: `DATABASE_URL`, `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET`, `DATA_ENCRYPTION_KEY` (mã hóa CCCD), `CORS_ORIGINS`, `ZALO_MOCK`, `GEOCODER_*`, `UPLOAD_DIR`, `ASSETS_DIR`, `SEED_DATA_DIR`. Khi `NODE_ENV=production` các khóa bắt buộc phải đặt.

Hướng dẫn tổng (chạy cả 3 repo): `../README.md`.
