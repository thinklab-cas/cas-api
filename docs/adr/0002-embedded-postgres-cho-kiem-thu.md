# ADR 0002 — PostgreSQL nhúng cho phát triển/kiểm thử cục bộ

Máy phát triển không bật Docker và không cài PostgreSQL. Dùng gói `embedded-postgres` (PostgreSQL 16 thật, tải về qua npm) để chạy `dev:db` và test e2e. **Môi trường chạy thật vẫn là PostgreSQL 16 trong `docker-compose.yml`** (chưa thể chạy thử trong phiên này — xem ASSUMPTIONS A-25).
