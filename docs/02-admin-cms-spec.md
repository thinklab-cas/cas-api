# Đặc tả hệ thống quản trị (suy luận từ mini app)

## 1. Ánh xạ: màn hình mini app → dữ liệu → admin

| Màn hình mini app | Thực thể | Trường chính | Ai chỉnh sửa | Màn hình admin |
|---|---|---|---|---|
| Header trang chủ, địa chỉ, nút gọi | `SiteSetting` | tên, loại đơn vị, địa chỉ, logo, khẩu hiệu, màu chủ đạo, hotline, tâm bản đồ | ADMIN | Cấu hình đơn vị |
| Slider banner | `HomeBanner` | ảnh, tiêu đề, link, thứ tự, bật/tắt | ADMIN, EDITOR | Trang chủ → Banner |
| Lưới chức năng | `HomeMenuItem` | khóa, nhãn, icon, bật/tắt, thứ tự, đang phát triển | ADMIN | Trang chủ → Ô chức năng |
| Khối Tiện ích | `UtilityItem` | nhãn, icon, thứ tự, bật/tắt | ADMIN | Trang chủ → Tiện ích |
| Popup chọn tổ dân cư; form hồ sơ | `Hamlet` | tên, thứ tự, bật/tắt | ADMIN | Tổ dân cư |
| Cảnh sát khu vực | `Officer`, `OfficerHamlet` | họ tên, cấp bậc, chức vụ, ảnh, SĐT, địa chỉ, lat/lng, trạng thái geocode, tổ phụ trách | ADMIN | Cảnh sát khu vực (bản đồ, geocode, kéo ghim) |
| Trợ lý ảo | `FaqCategory`, `Faq` | lĩnh vực; câu hỏi, câu trả lời, bật/tắt, thứ tự | ADMIN, EDITOR | Trợ lý ảo |
| Dịch vụ hành chính | `AdminService` | tên, icon/màu, tóm tắt, mô tả thủ tục, link, QR | ADMIN, EDITOR | Dịch vụ hành chính |
| Cổng TT số → Cơ cấu tổ chức | `DirectoryEntry` | thứ tự, chức danh, họ tên, SĐT, mô tả | ADMIN, EDITOR | Cổng thông tin số → Cơ cấu tổ chức |
| Cổng TT số → Lịch sử | `TimelineEntry` | nhãn ngày, nội dung (rich-text), thứ tự | ADMIN, EDITOR | … → Lịch sử hình thành |
| Cổng TT số → Địa chỉ | `SiteSetting` (nhóm địa chỉ) | giới thiệu, địa chỉ, link chỉ đường, SĐT, giờ làm việc, Facebook, Zalo OA | ADMIN | … → Địa chỉ |
| Lịch tiếp dân | `ReceptionSite`, `ReceptionSchedule` | trụ sở; lịch thường xuyên / lãnh đạo | ADMIN, EDITOR | Lịch tiếp dân |
| Phản ánh (form, lịch sử) | `Feedback`, `FeedbackAttachment`, `FeedbackCategory` | tiêu đề, loại, nội dung, địa điểm, GPS, ẩn danh, ảnh, trạng thái, phản hồi | HANDLER, ADMIN | Phản ánh góp ý |
| Hồ sơ cá nhân | `Citizen` | họ tên, SĐT, CCCD, tổ, địa chỉ, đồng ý | (người dân tự nhập) | Người dân (xem/xuất) |
| Tin tức ANTT | `NewsCategory`, `News` | tiêu đề, tóm tắt, nội dung, ảnh bìa, trạng thái, lịch, ghim | EDITOR, ADMIN | Tin tức |
| — | `AdminUser`, `AuditLog`, `Upload` | — | SUPER_ADMIN/ADMIN | Tài khoản, Nhật ký |

## 2. Danh sách màn hình admin
1. Đăng nhập · Đổi mật khẩu (bắt buộc lần đầu)
2. Tổng quan (dashboard + thẻ "Việc cần hoàn thiện trước khi chạy thật")
3. Cấu hình đơn vị
4. Trang chủ: Banner · Ô chức năng · Tiện ích
5. Tổ dân cư
6. Cảnh sát khu vực
7. Trợ lý ảo (lĩnh vực + câu hỏi)
8. Dịch vụ hành chính
9. Cổng thông tin số (3 tab)
10. Lịch tiếp dân (trụ sở · lịch thường xuyên · lịch lãnh đạo)
11. Phản ánh góp ý (danh sách + chi tiết) · Loại phản ánh
12. Tin tức (bài viết · chuyên mục)
13. Người dân
14. Tài khoản quản trị
15. Nhật ký thao tác

## 3. Phân quyền (RBAC, kiểm soát ở backend)

| Chức năng | SUPER_ADMIN | ADMIN | EDITOR | HANDLER |
|---|:-:|:-:|:-:|:-:|
| Tài khoản quản trị, nhật ký | ✔ | nhật ký (xem) | — | — |
| Cấu hình đơn vị, banner, menu, tiện ích, tổ dân cư, cán bộ | ✔ | ✔ | — | — |
| Trợ lý ảo, dịch vụ, cổng TT số, lịch tiếp dân, tin tức | ✔ | ✔ | ✔ | — |
| Phản ánh (xem, xử lý, xuất Excel) | ✔ | ✔ | — | ✔ |
| Người dân (xem, xuất; xem CCCD đầy đủ) | ✔ | ✔ (CCCD đầy đủ) | — | xem hạn chế |
| Dashboard | ✔ | ✔ | ✔ (tin) | ✔ (phản ánh) |

## 4. Luồng nghiệp vụ chính
- **Đăng nhập admin:** sai ≥5 lần → khóa 15 phút; lần đầu `mustChangePassword` → buộc đổi trước khi dùng chức năng khác.
- **Geocode cán bộ:** nhập địa chỉ → "Tìm vị trí" → backend gọi `GeocoderProvider` (cache) → ghim trên bản đồ → admin kéo ghim để chỉnh → lưu (`geocodeStatus` = OK / MANUAL / FAILED).
- **Dịch vụ:** nhập link → nếu chưa tải QR, API sinh QR (PNG) từ link khi lưu.
- **Phản ánh:** `NEW → PROCESSING → REPLIED → CLOSED` (cho phép đóng từ mọi trạng thái; mở lại từ CLOSED về PROCESSING). Ghi chú nội bộ chỉ cán bộ thấy; "phản hồi" hiển thị cho dân và đánh dấu chưa xem.
- **Tin tức:** DRAFT → PUBLISHED (hoặc đặt `publishAt` tương lai: chỉ hiện ra khi đến giờ); ghim tối đa hiển thị trước.
- **Người dân (mini app):** đăng nhập Zalo → (lần đầu) chọn tổ → khi gửi phản ánh mà hồ sơ chưa đủ → form hồ sơ + đồng ý → gửi.
- **Việc cần hoàn thiện:** hệ thống đếm bản ghi còn cờ `isPlaceholder/isMock` và tên đơn vị còn `[TÊN XÃ]`; sửa bản ghi (hoặc bấm "Đánh dấu đã xác nhận") thì bỏ cờ.

> Tab “Địa chỉ” của Cổng thông tin số lấy dữ liệu từ **Cấu hình đơn vị** (địa chỉ, giờ làm việc, Facebook, Zalo OA, giới thiệu) — không cần màn hình riêng.
