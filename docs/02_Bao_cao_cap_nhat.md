# 02 — Báo cáo cập nhật theo bộ HTML pitching "Hạc Thành Số"

> Căn cứ: `Update/hac-thanh-webadmin.html`, `Update/hac-thanh-miniapp.html` và bảng đối chiếu `01_Mapping_HTML_vs_Source.md`. Ngày: 03/12/2026.
> Nguyên tắc báo cáo: chỉ ghi **PASS** những gì đã chạy thật; mục nào chưa làm hoặc chưa kiểm được ghi rõ ở mục F và H.

## A. Tổng quan thay đổi
| Nhóm | Nội dung |
|---|---|
| **Cập nhật** | Phản ánh (4→5 trạng thái, mức độ, SLA, quá hạn/leo thang, chủ trì/phối hợp, timeline, đánh giá sao, ẩn danh, che SĐT), Dashboard, Lịch tiếp dân (UBND/Công an, đặt hẹn), Dịch vụ hành chính → Thủ tục hành chính (thêm lĩnh vực/nơi nộp/thời gian/lệ phí/hồ sơ), Tổ dân cư → Tổ dân phố (khu vực, tổ trưởng, số hộ, nhập Excel), Tin tức (lượt xem), Cấu hình đơn vị (số liệu phường, SLA, riêng tư, Cổng DVC), Phân quyền (4 vai trò cố định → ma trận module × hành động), Nhật ký (ghi cả xem dữ liệu cá nhân và xuất), giao diện Admin và Mini App |
| **Mới** | Quản lý tính năng (Feature Toggle), PA lĩnh vực & địa bàn, Báo cáo tổ dân phố, Người dùng MiniApp (thống kê), Nhiệm vụ, Hỏi đáp dịch vụ công, Ý kiến & đánh giá, Cam kết (ký trực tuyến), Thông báo Broadcast, Đường dây nóng, Phổ biến pháp luật, Văn hóa – Du lịch, Bản đồ khu vực, Giới thiệu phường |
| **Giữ nguyên** | Cảnh sát khu vực (kèm luồng định vị/xác nhận vị trí làm trước đó), tải ảnh (kiểm magic-bytes, xóa EXIF), xác thực Zalo, geocode Photon, deploy/backup |
| **Ẩn (Hidden — giữ dữ liệu và API, bật lại được)** | Trợ lý ảo (FAQ), Lịch sử hình thành, Banner, Tiện ích, Danh sách người dân (bản cũ), **Hồ sơ cá nhân bắt buộc + CCCD** (`citizen_profile_gate`) |
| **Loại khỏi phạm vi** | **Foodtour, Điểm bán OCOP** — không có trong source gốc; không tạo menu/route/API/DB/khóa tính năng; có test khẳng định registry không chứa |

## B. Mapping nghiệp vụ
Chi tiết ở `01_Mapping_HTML_vs_Source.md`. Trạng thái sau cập nhật:
| Mã | Chức năng | Kết quả |
|---|---|---|
| A1–A4 | Tổng quan, PA lĩnh vực, Báo cáo TDP, Người dùng MiniApp | Xong, dữ liệu thật; số theo dõi OA/lượt truy cập hiện "Chưa kết nối" |
| A5 | Tin tức | Xong |
| A6 | Phản ánh 5 bước | Xong (video: chưa hỗ trợ) |
| A7 | Lịch tiếp dân + lịch hẹn | Xong |
| A8 | Thủ tục + hỏi đáp | Xong (đồng bộ tự động từ Cổng DVC: chưa — nhập tay/liên kết ngoài) |
| A9–A11 | Đánh giá, Cam kết, Nhiệm vụ | Xong |
| A12–A13 | Foodtour, OCOP | Loại khỏi phạm vi theo yêu cầu |
| A14–A17 | Văn hóa, Tổ dân phố, Bản đồ, Broadcast | Xong (ranh giới GIS, gán số nhà từng hộ, gửi qua OA/ZNS: chưa) |
| A18–A20 | Phân quyền, Lịch sử hoạt động, Cài đặt | Xong (job xóa dữ liệu sau 24 tháng: mới có công tắc) |
| A21, A27 | Khung giao diện, Quản lý tính năng | Xong |
| B1–B14, B17–B18 | Các màn Mini App theo HTML | Xong |
| B15–B16 | Foodtour, OCOP (Mini App) | Loại khỏi phạm vi |

## C. Backend (`cas-api`)
- **Feature Toggle:** bảng `FeatureFlag`; registry dùng chung `shared/src/features.ts` (33 khóa; tính năng cha tắt thì con tắt); `FeatureGuard` toàn cục + `@Feature()`/`@Can()` trả `403 FEATURE_DISABLED`; CRUD chung cũng bị chặn; `GET /public/features`, `GET /admin/features[/enabled]`, `PUT /admin/features/:key` (chỉ SUPER_ADMIN, khóa lõi không tắt được).
- **Phân quyền:** `RoleDef` (9 vai trò hệ thống: 6 vai trò theo HTML + 3 vai trò cũ), `@Can(module, action)`, phạm vi theo tổ dân phố (`scope=HAMLET` + `AdminUser.hamletId`), chống leo thang đặc quyền khi cấp quyền; tài khoản cũ tự map sang vai trò tương ứng.
- **API mới:** `/admin/{tasks, appointments, questions, ratings/summary, pledges/summary, pledges/:id/signatures, broadcasts (+send), roles, features, reports/{matrix(.xlsx), hamlets(.xlsx), miniapp-users, map}, hamlets-import}`, `/admin/feedbacks/{counts, :id/remind}`, `/admin/geocode/{suggest, reverse}`; `/public/{features, hotlines, legal, culture, pledges, questions}`; `/me/{appointments, questions, ratings, pledges/:id/sign, notices, notices/:id/read, feedbacks/:id/rate}`.
- **API cập nhật:** feedbacks (trạng thái/SLA/chủ trì/ẩn danh/nhật ký), citizens (tính năng cũ, SĐT/CCCD che), dashboard, settings, users, public home/hamlets/services/reception/portal/news.
- **CSDL:** migration `20261203022357_hac_thanh_so` — **chỉ thêm** cột/bảng/enum (cột có mặc định), không xóa dữ liệu. Đã kiểm: áp lên DB trống; áp lên bản sao DB dev đang có dữ liệu (giữ nguyên tài khoản superadmin); `prisma migrate diff` = không lệch schema.
- **Khắc phục từ đợt QA trước:** BR-02 (CCCD không bao giờ trả đầy đủ; SĐT che theo quyền), BR-06 (ghi nhật ký `VIEW_PII` và `EXPORT`), BR-11 (Excel theo giờ Việt Nam, thống kê ngày theo giờ Việt Nam), BR-12 (mã phản ánh dài hơn + thử lại khi trùng).
- **Seed:** idempotent; không ghi đè lựa chọn Feature Toggle hay ma trận quyền đã chỉnh; dữ liệu mẫu giữ cờ `isPlaceholder`/`isMock` (thẻ "Việc cần hoàn thiện").

## D. Frontend / Admin Web (`cas-admin`)
24 màn hình đã dựng và nối API thật (không dùng dữ liệu giả): Tổng quan, PA lĩnh vực & địa bàn, Báo cáo TDP, Người dùng MiniApp, Tin tức, Phản ánh (drawer chi tiết), Lịch tiếp dân (4 tab), Thủ tục (+ hỏi đáp), Ý kiến & đánh giá, Cam kết, Nhiệm vụ, Cảnh sát khu vực, Đường dây nóng, Phổ biến pháp luật, Văn hóa – Du lịch, Tổ dân phố, Bản đồ, Giới thiệu phường, Broadcast, Tài khoản & phân quyền, Lịch sử hoạt động, Cài đặt (6 tab), Quản lý tính năng, cộng 5 màn bản cũ. Theme đỏ `#B3121B`, font Be Vietnam Pro; sidebar có nút nhanh và số đếm; menu **tự lọc theo Feature Toggle × quyền**.

## E. Zalo Mini App (`cas-mini-app`)
Giao diện làm lại theo HTML (hero đỏ, ô theo nhóm, thanh đáy 5 mục có nút Hotline ở giữa, nút nổi Gọi ngay / Phản ánh). Màn hình: Trang chủ, Tin tức, Thủ tục (+ chi tiết, hỏi đáp), Lịch tiếp dân (UBND/Công an) + đặt lịch hẹn, Thông báo, Ý kiến & đánh giá, Cảnh sát khu vực, Đường dây nóng, Cam kết (ký bằng ngón tay), Phổ biến pháp luật, Văn hóa – Du lịch, Giới thiệu phường, Tổ dân phố, Phản ánh (gửi / của tôi / chi tiết + đánh giá sao).
**Khác Admin:** không có màn quản trị; ô trang chủ và route tự ẩn theo Feature Toggle (route bị tắt hiện "Tính năng chưa mở", API vẫn bị chặn ở backend). **Bỏ:** hồ sơ cá nhân/CCCD bắt buộc, tab Cam kết giữ chỗ, tab Cá nhân, popup ép chọn tổ.

## F. Kiểm thử
| Hạng mục | Kết quả |
|---|---|
| Test e2e API (`cas-api`) | **71/71 đạt** (trước đó 44): Feature Toggle (tắt/bật, cha–con, khóa lõi, registry không có Foodtour/OCOP), ma trận quyền, chống leo thang, phạm vi tổ, quy trình 5 bước, SLA/quá hạn/leo thang, ẩn danh, che dữ liệu cá nhân, chế độ cũ CCCD (bật lại), nhiệm vụ, lịch hẹn, hỏi đáp, đánh giá, cam kết có chữ ký, broadcast (toàn phường/tổ/hẹn giờ/đã đọc), báo cáo và xuất Excel, nhập Excel, seed idempotent |
| Typecheck + build `cas-admin`, `cas-mini-app` | Đạt |
| Duyệt giao diện trên trình duyệt thật (Playwright/Chromium, API + DB tạm) | Admin: 24 màn mở được, 0 lỗi console. Mini App: 18 màn + luồng chọn tổ → gửi phản ánh → xem tiến trình → ký cam kết đạt, 0 lỗi console |
| Migration | Đạt (DB trống + bản sao DB có dữ liệu + so schema) |
| **Chưa kiểm** | Zalo thật (cần App ID), docker-compose, hiệu năng/tải, trình duyệt ngoài Chromium, thiết bị thật, đối chiếu từng pixel với HTML (đã theo màu/bố cục/phông; chưa đo pixel) |

Lỗi đã xử lý trong quá trình: thiếu cột ở model `AdminService` (phát hiện nhờ test, đã sửa cả migration); tài khoản cũ mất quyền khi chưa gán vai trò (thêm fallback theo vai trò cũ); ảnh bìa tin trống hiện icon vỡ (thêm khối màu thay thế); nhãn thanh đáy bị xuống dòng.

## G. Hướng dẫn vận hành
```bash
# 3 repo đặt cạnh nhau, chạy tất cả (xem github/README.md):
./run-all.sh
# Đăng nhập admin dev: superadmin / 123456 → buộc đổi mật khẩu
# Quản lý tính năng: Admin → Hệ thống → "Quản lý tính năng" (chỉ superadmin)
# Bật lại hành vi cũ: Quản lý tính năng → nhóm "Tính năng cũ" (FAQ, Banner, Tiện ích, Lịch sử hình thành, Người dân, Hồ sơ + CCCD)
# Nâng cấp DB đang có: npx prisma migrate deploy && npm run seed   (không mất dữ liệu)
```
Biến môi trường: không bắt buộc biến mới (tùy chọn `GEOCODER_PHOTON_URL`). Mini App: `VITE_API_BASE` bắt buộc khi build thật.

## H. Giả định và rủi ro còn mở (cần khách hàng/BA xác nhận)
1. **Pitching đổi trọng tâm sang UBND phường** (không còn "Công an xã"): tên đơn vị mặc định "UBND phường Hạc Thành"; Cảnh sát khu vực và Công an giữ như một nhánh (HTML vẫn có). Địa chỉ/SĐT/địa điểm tiếp dân Công an lấy từ HTML và đánh dấu *cần xác nhận*.
2. Ma trận quyền mặc định của 6 vai trò theo HTML là **do tôi suy luận** (HTML chỉ minh họa ma trận của "Lãnh đạo UBND") — cần chốt với khách hàng.
3. Cảnh sát khu vực vẫn có màn quản trị (HTML admin không có) vì Mini App cần dữ liệu; có thể tắt bằng Feature Toggle.
4. **Chưa làm:** gửi thông báo qua Zalo OA/ZNS, đồng bộ Cổng DVC, ranh giới GIS của tổ, gán số nhà từng hộ, video phản ánh, xuất Word, job xóa dữ liệu 24 tháng (chỉ có công tắc). Các chỗ này có ghi chú trên giao diện.
5. Giới hạn tốc độ gửi phản ánh đang tính theo IP (5 lần/10 phút) — có thể chặn nhầm người dùng chung IP di động; nên đổi sang theo tài khoản trước go-live.
6. Mini App phụ thuộc phông Google Fonts và ảnh nền OpenStreetMap (xem rủi ro BR-04 ở `QA_Testing_Review`).
7. Bộ tài liệu QA trước (`QA_Testing_Review`, checklist Excel) mô tả bản Công an số cũ; cần cập nhật theo bản này trước khi giao tester.
