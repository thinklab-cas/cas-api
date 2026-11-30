# PROGRESS — Công an số (checkpoint)

> Đọc file này đầu tiên khi bắt đầu phiên mới.

## Quyết định kỹ thuật quan trọng
- **npm workspaces** (pnpm bị chặn trên máy dev) — ADR 0001. Lệnh: `npm run build`, `npm test`, `npm run seed`…
- **zod** trong `packages/shared` dùng chung API/admin/mini-app (thay class-validator).
- **Prisma 5 + NestJS 10 + sanitize-html 2.13.1** (bản mới hơn là ESM, hỏng jest). PostgreSQL nhúng cho dev/test (`npm run dev:db`, cổng 54329) — ADR 0002.
- Schema Prisma có cờ `isPlaceholder`/`isMock` từng bản ghi → thẻ "Việc cần hoàn thiện" ở dashboard.
- CCCD mã hóa AES-256-GCM (`DATA_ENCRYPTION_KEY`), chỉ lưu 4 số cuối dạng rõ để che.
- Tên đơn vị: `packages/shared/src/unit.config.ts` + bảng `SiteSetting` (placeName `[TÊN XÃ]`).
- Một phiên Claude khác từng ghi vào repo (đã dừng theo yêu cầu người dùng); đã gộp: giữ schema.prisma, enums.ts, unit.config.ts, docs/01.

## Milestone
- [x] M0 Phân tích 28 ảnh, REQ, ASSUMPTIONS, spec admin, ER, UI/UX (docs/)
- [x] M1–M4 Backend NestJS đầy đủ + seed idempotent + **38 test e2e đạt**
- [x] M2/M3 Web admin (apps/admin) — build sạch, đã chụp & thử đăng nhập/đổi mật khẩu/dashboard/cấu hình/cán bộ
- [x] M5 Zalo Mini App (apps/mini-app) — 26 màn hình chạy thật với API (ZALO_MOCK)
- [x] M6 Rà soát UI/UX (docs/ui-review, 26/26 đạt), quét tên đơn vị mẫu (0 kết quả), bảo mật (test e2e)
- [x] M7 Báo giá Excel (120.000.000 đ; xem Tài liệu và báo giá kinh phí/) (template: `Template file báo giá/`, đầu ra: `Tài liệu và báo giá kinh phí/`)
- [x] M8 Tài liệu bàn giao (04/05/06, MOCK-DATA, ASSETS-TODO, SECURITY, ACCEPTANCE, README, deploy/)

## Chưa làm / chưa kiểm chứng
- Docker compose chưa chạy thử (máy dev không bật Docker). Mini app chưa thử trên Zalo thật. Chưa tính lại Excel bằng LibreOffice (không có) — đã kiểm công thức bằng bộ tính riêng.
- Test e2e cho admin/mini-app UI: mới có kiểm tự động bằng Playwright (không có test đơn vị).
