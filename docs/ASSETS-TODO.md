# Tài sản cần thay trước khi chạy thật

Tất cả hình trong hệ thống là **placeholder tự vẽ** (SVG), không lấy từ sản phẩm mẫu. Thư mục `assets/placeholder/` được API phục vụ tại `/assets/placeholder/…`.

| Tệp / vị trí | Hiện tại | Cần thay bằng | Thay ở đâu |
|---|---|---|---|
| `logo.svg` | Huy hiệu giả tự vẽ (khiên + sao) | Logo/huy hiệu hợp lệ do đơn vị cung cấp | Admin › Cấu hình đơn vị › Logo |
| `assets/demo/banner-1.jpg` | **Ảnh cắt từ sản phẩm mẫu** (đơn vị khác, có người thật) — chỉ để demo | 3–5 ảnh ngang 16:9 (hoạt động của đơn vị, có sự đồng ý) | Admin › Banner trang chủ |
| `banner-1…3.svg` | Banner chữ giữ chỗ (không còn dùng sau khi có ảnh demo) | — | — |
| `avatar.svg` | Ảnh đại diện trống | Ảnh chân dung cán bộ (được cán bộ đồng ý) | Admin › Cảnh sát khu vực |
| `assets/demo/news-*.jpg` (5 tệp) | **Ảnh cắt từ sản phẩm mẫu**, độ phân giải thấp — chỉ để demo | Ảnh thật cho từng tin | Admin › Tin tức |
| Mã QR Facebook / Zalo OA | Chưa có (tự sinh từ liên kết) | Nhập liên kết thật | Admin › Cấu hình đơn vị |
| Tệp “Mẫu CT01 _66.doc” | Chưa có tệp | Tệp biểu mẫu thật | Admin › Dịch vụ hành chính |
| Icon ứng dụng Zalo Mini App | Chưa có | Icon 1:1 theo quy định Zalo | Zalo Developers (docs/06) |
| Ảnh ZMP “logo/ảnh mô tả” gửi duyệt | Chưa có | Theo yêu cầu Zalo | Zalo Developers |

> **Trước khi bàn giao/gửi duyệt:** xóa thư mục `assets/demo/` và các bản ghi banner/tin mẫu. Ảnh trong đó thuộc sản phẩm của đơn vị khác (xem ASSUMPTIONS A-35).
