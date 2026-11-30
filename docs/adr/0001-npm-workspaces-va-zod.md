# ADR 0001 — npm workspaces thay cho pnpm; zod thay cho class-validator

**Bối cảnh.** Prompt đề xuất `pnpm workspaces` và `class-validator`. Trên máy phát triển, binary `pnpm` bị hệ điều hành chặn (thoát mã 137), không dùng được. Ngoài ra, hệ thống cần chia sẻ kiểu và schema kiểm tra dữ liệu giữa API, admin và mini app.

**Quyết định.**
- Dùng **npm workspaces** (có sẵn cùng Node, không phụ thuộc công cụ thêm).
- Dùng **zod** đặt trong `packages/shared`, dùng chung cho API (pipe kiểm tra), admin và mini app (kiểu suy ra). Thay cho `class-validator`.

**Hệ quả.** Một nguồn sự thật cho kiểu dữ liệu; ít mã lặp. Lệnh trong tài liệu dùng `npm`. Có thể chuyển sang pnpm sau mà không đổi mã.
