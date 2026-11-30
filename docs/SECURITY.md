# Bảo mật & dữ liệu cá nhân

## Đã hiện thực (có test e2e trong `apps/api/test/api.e2e-spec.ts`)
| Rủi ro | Biện pháp |
|---|---|
| Truy cập trái phép | JWT access 15 phút + refresh xoay vòng (lưu băm); **kiểm soát vai trò ở backend** (guard), JWT người dân và admin tách biệt |
| Dò mật khẩu | argon2; khóa 15 phút sau 5 lần sai; giới hạn 10 lần/phút/IP ở đăng nhập; đổi mật khẩu bắt buộc ở lần đầu; chính sách mật khẩu ≥10 ký tự |
| Giả mạo Zalo | Backend gọi Zalo Graph API xác minh token, **không tin `zaloId` do client gửi**; `ZALO_MOCK` bị chặn khi `NODE_ENV=production` |
| Gửi phản ánh khi chưa đủ hồ sơ | `ProfileCompleteGuard` ở backend (mã `PROFILE_INCOMPLETE`), áp cả cho tải ảnh |
| Tải tệp độc hại | Kiểm tra **nội dung** (magic bytes) JPG/PNG/WebP, ≤5MB, tái mã hóa bằng sharp (xóa EXIF/GPS), tên ngẫu nhiên, `X-Content-Type-Options: nosniff`, giới hạn 5 ảnh/phản ánh |
| XSS | `sanitize-html` làm sạch rich-text ở backend; nội dung người dân nhập được lọc hết thẻ; link chỉ http/https/mailto/tel |
| Lộ dữ liệu cá nhân | CCCD mã hóa AES-256-GCM; danh sách chỉ hiện 4 số cuối; phản ánh ẩn danh **không** lộ người gửi cho cán bộ; log không ghi body, ẩn header Authorization; ghi chú nội bộ không trả về cho người dân |
| Lạm dụng | Rate limit toàn cục 300/phút/IP, 5 phản ánh/10 phút/người, tải ảnh 20/phút |
| CORS/Header | CORS theo danh sách origin; `helmet`; HSTS ở Caddy |
| Truy vết | Nhật ký thao tác mọi thay đổi ở admin (ai, làm gì, khi nào, IP) |

## Khách hàng cần tự hoàn thiện
1. **Chính sách quyền riêng tư** hiển thị trong ứng dụng/trang đăng ký Zalo, cơ chế người dân yêu cầu xem/sửa/xóa dữ liệu (Nghị định 13/2023/NĐ-CP; Luật Bảo vệ dữ liệu cá nhân — theo hiểu biết hiện tại có hiệu lực từ 01/01/2026, đơn vị cần đối chiếu văn bản hiện hành).
2. **Đánh giá cấp độ an toàn thông tin hệ thống** (ngoài phạm vi báo giá).
3. Quy trình quản lý khóa: `DATA_ENCRYPTION_KEY` (mất khóa = không đọc lại CCCD), `JWT_*`; quy trình cấp/thu hồi tài khoản quản trị.
4. Kiểm thử xâm nhập bởi bên thứ ba (ngoài phạm vi).
5. Giới hạn thời gian lưu trữ phản ánh/ảnh và quy trình xóa theo quy định.

## Giới hạn đã biết
- Ảnh người dân tải lên mà không gửi phản ánh chưa được dọn tự động (A-32).
- Chưa chạy thử trên Zalo thật; API ZMP SDK cần xác nhận lại khi gửi duyệt (A-24).
