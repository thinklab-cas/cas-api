# Checklist yêu cầu rút ra từ file mô tả (REQ)

Nguồn: `Mẫu tham khảo sản phẩm zalo mini app/Mô tả các chức năng cơ bản có trong app.md` (viết tắt **MT**, kèm số mục) và các prompt điều chỉnh (**P1** = PROMPT_ClaudeCode_CongAnSo.md, **P2** = prompt1.1.md).

| REQ | Yêu cầu | Nguồn | Nơi hiện thực |
|---|---|---|---|
| REQ-01 | Hệ thống CMS gồm 2 phần: admin web (backend + frontend) và Zalo Mini App | MT mở đầu | `apps/api`, `apps/admin`, `apps/mini-app` |
| REQ-02 | Admin được suy luận ngược từ chức năng của mini app | MT mở đầu | `docs/02-admin-cms-spec.md`, toàn bộ `apps/admin` |
| REQ-03 | Lần đầu vào app (Zalo chưa đăng ký) hỏi **tổ dân cư** bằng dropdown, lưu lại | MT 1 / ảnh 1.0 | Mini app `components/HamletPicker.tsx`; API `GET /public/hamlets`, `PATCH /me/hamlet` |
| REQ-04 | Trang chủ gồm header đơn vị, banner, khẩu hiệu, lưới chức năng, khối Tiện ích, tin ANTT, nút gọi, thanh đáy (thiết kế lại) | MT 1 / ảnh 1.1–1.2, P2 §1 | Mini app `pages/Home.tsx`; admin: Cấu hình đơn vị, Banner, Menu, Tiện ích |
| REQ-05 | Hai khối chính hoạt động: lưới chức năng và tin tức ANTT | MT 1 | `pages/Home.tsx`, `NewsList` (pages/News.tsx) |
| REQ-06 | Phần đang phát triển giữ chỗ trong layout, bấm báo "Tính năng đang phát triển" | MT 1 | Khối Tiện ích, tab Cam kết |
| REQ-07 | Cảnh sát khu vực: bản đồ, ghim chiến sĩ, popup thông tin | MT 2 / ảnh 2.0 | Mini app `pages/Officers.tsx`; API `GET /public/officers` |
| REQ-08 | Bấm biểu tượng điện thoại thì gọi cán bộ (câu bị cụt — suy luận) | MT 2 | `lib/zalo.ts#callPhone` (SDK `openPhone`, fallback `tel:`) |
| REQ-09 | Admin CRUD cán bộ; nhập địa chỉ → tự geocode lên bản đồ; kéo ghim chỉnh tay | MT 2, P1 §3.2 | Admin `pages/Officers.tsx`; API `POST /admin/geocode`, `GeocoderProvider` |
| REQ-10 | Trợ lý ảo: danh sách câu hỏi có sẵn, phân loại theo lĩnh vực; không chatbot/AI | MT 3 | Mini app `pages/Assistant.tsx`; admin `Assistant` (pages/Content.tsx) |
| REQ-11 | Dịch vụ hành chính: 10 dịch vụ, hiển thị thông tin + link/QR, không logic nghiệp vụ | MT 4 / ảnh folder 4 | Mini app `pages/Services.tsx`; admin `Services` (pages/Content.tsx); seed 10 dịch vụ |
| REQ-12 | Admin tự sinh QR từ link khi chưa tải QR | P1 §3.2 | Mini app tự sinh QR từ link bằng thư viện `qrcode` (`pages/Services.tsx`); API chỉ lưu `qrUrl` khi tải ảnh QR riêng |
| REQ-13 | Cổng thông tin số gồm 3 mục: cơ cấu tổ chức, lịch sử hình thành, địa chỉ; admin tự CRUD | MT 5 / ảnh 5.x | Mini app `pages/Portal.tsx`; admin `Portal` (pages/Content.tsx) (danh bạ, mốc thời gian, địa chỉ) |
| REQ-14 | Lịch tiếp dân có 2 loại: lãnh đạo (cập nhật thường xuyên) và thường xuyên (ít đổi) | MT 6 / ảnh 6.x | Mini app `pages/Reception.tsx`; admin `Reception` (pages/Content.tsx) |
| REQ-15 | Phản ánh góp ý: kiểm tra hồ sơ cá nhân trước (ảnh 7.0), chặn cả ở backend | MT 7, P1 §3.1.7 | `POST /me/feedbacks` trả 403 `PROFILE_INCOMPLETE`; mini app `ProfileForm` (pages/Feedback.tsx) |
| REQ-16 | Form phản ánh có ảnh đính kèm (≤5 ảnh, ≤5MB, jpeg/png/webp) | MT 7, P1 §3.1.7 | `UploadsService` (`modules/uploads.ts`); mini app `FeedbackPage` (pages/Feedback.tsx) |
| REQ-17 | Người dân xem lại phản ánh đã gửi, trạng thái và phản hồi | P1 §3.1.7, ảnh 7.1 ("Lịch sử") | Mini app `MyFeedbacks`/`FeedbackDetail` (pages/Profile.tsx) |
| REQ-18 | Tin tức ANTT như CMS thường: danh sách + trang đọc | MT 8 | Mini app `NewsList`, `NewsDetail` (pages/News.tsx); admin `News` (pages/Content.tsx) |
| REQ-19 | Tab Cam kết, Cá nhân có mặt trong layout | MT 1, P1 §3.1.9 | Mini app `Pledge` (giữ chỗ), `Me` (pages/Profile.tsx) |
| REQ-20 | UI/UX mới, thân thiện (chữ ≥16px, vùng bấm ≥44px, WCAG AA), không sao chép mẫu | P1 §1.1, P2 §1 | `docs/UI-UX-DESIGN.md`, design tokens mini app/admin |
| REQ-21 | Tên đơn vị là ô giữ chỗ `Công an xã [TÊN XÃ]`, đặt tập trung, đổi một chỗ | P1 §1.1, P2 §2 | `SiteSetting`, `packages/shared/src/unit.config.ts` |
| REQ-22 | Không dùng tên/địa danh/người/SĐT thật của đơn vị mẫu | P1 §1.1, P2 §2 | Quét repo ở M6 |
| REQ-23 | Dữ liệu giữ chỗ dễ nhận ra; dashboard có thẻ "Việc cần hoàn thiện trước khi chạy thật" | P1 §1.1 | Admin `Dashboard`; API `GET /admin/dashboard` (trường `todo`); `docs/MOCK-DATA.md` |
| REQ-24 | Đăng nhập, phân quyền 4 vai trò, đổi mật khẩu, buộc đổi lần đầu, audit log | P1 §3.2 | API `auth.controller.ts`, `audit.service.ts`; admin `Login`, `Audit` |
| REQ-25 | Dashboard: số người dân, phản ánh theo trạng thái, tin mới, biểu đồ | P1 §3.2 | `Dashboard` (pages/Dashboard.tsx) |
| REQ-26 | Cấu hình đơn vị: tên, địa chỉ, logo, khẩu hiệu, màu, hotline, banner, bật/tắt & sắp xếp ô chức năng, tiện ích | P1 §3.2 | Admin `Settings`, `Banners`, `MenuItems`, `Utilities` |
| REQ-27 | CRUD & sắp xếp tổ dân cư | P1 §3.2 | Admin `Hamlets` (pages/Content.tsx) |
| REQ-28 | Quản lý phản ánh: lọc, xem ảnh, đổi trạng thái (Mới→Đang xử lý→Đã trả lời→Đóng), ghi chú nội bộ, phản hồi cho dân, xuất Excel | P1 §3.2 | Admin `Feedback` (pages/Feedback.tsx) |
| REQ-29 | Quản lý tin: chuyên mục, nháp/xuất bản, ảnh đại diện, rich-text, ghim, lịch xuất bản | P1 §3.2 | Admin `NewsPage` |
| REQ-30 | Quản lý người dân + xuất Excel, tối thiểu hóa dữ liệu | P1 §3.2 | Admin `Citizens` (pages/Misc.tsx) (CCCD che, chỉ xem khi cần) |
| REQ-31 | Xác thực mini app: Zalo token → backend xác minh → JWT; `ZALO_MOCK=true` cho dev | P1 §4 | API `POST /auth/zalo` |
| REQ-32 | Upload qua interface lưu trữ; kiểm MIME bằng nội dung; xóa EXIF bằng sharp; tên ngẫu nhiên | P1 §4 | API `modules/uploads.ts`, `StorageDriver`/`LocalStorage` |
| REQ-33 | Rich-text được làm sạch ở backend | P1 §4 | `sanitize-html` trong `cleanHtml` (`common/sanitize.ts`) |
| REQ-34 | Một triển khai cho một đơn vị, không multi-tenant | P1 §4 | Kiến trúc |
| REQ-35 | Seed idempotent (`npm run seed`), dữ liệu ở `packages/seed-data/*.json` | P1 §5 | `apps/api/src/seed/run.ts`, `seed-lib.ts` |
| REQ-36 | Mock chỉ cho Cảnh sát khu vực (8–10) và Tin tức (~12, `isMock`) | P1 §5, P2 §3 | seed-data `officers.json`, `news.json` |
| REQ-37 | Bảo mật: CORS chặt, rate limit, khóa đăng nhập sai, RBAC, không log dữ liệu nhạy cảm | P1 §6 | API |
| REQ-38 | Đồng ý xử lý dữ liệu cá nhân (consentAt), Nghị định 13/2023/NĐ-CP | P1 §6 | Form hồ sơ + `Citizen.consentAt` |
| REQ-39 | Hạ tầng triển khai: docker-compose, Caddy TLS, backup/restore, healthcheck | P1 §4 | `deploy/` |
| REQ-40 | Tài liệu: giới thiệu, deploy, hướng dẫn admin, đưa lên Zalo, UI-UX, ASSUMPTIONS, MOCK-DATA, ASSETS-TODO | P1 §10 | `docs/` |
| REQ-41 | Báo giá Excel theo template, tổng đúng 120.000.000 đ gồm hạ tầng năm 1 (6.000.000), từ năm 2: 6.000.000 đ/năm | P1 §7, P2 §4 | `Tài liệu và báo giá kinh phí/Bao-gia-Cong-an-so-*.xlsx` |
| REQ-42 | Tiêu chí nghiệm thu P2 §5 (UI/UX mới, tên xã khác, không nhầm dữ liệu, báo giá theo template, ≤120 triệu) | P2 §5 | `docs/ui-review/`, báo cáo cuối |

**Cổng kiểm tra 0.5:** 28/28 ảnh đã đọc (xem `00-phan-tich-man-hinh-mau.md`); 42/42 REQ đều có nơi hiện thực; các điểm chưa chắc đã ghi trong `ASSUMPTIONS.md`.
