# Dữ liệu mẫu (mock) và nội dung giữ chỗ

Toàn bộ dữ liệu khởi tạo nằm ở `packages/seed-data/*.json`; chạy `npm run seed` (idempotent: chỉ tạo nếu chưa có, **không ghi đè** nội dung cán bộ đã sửa).

## 1. Dữ liệu dùng chung — chép từ ảnh mẫu
| Nhóm | Nguồn | Ghi chú |
|---|---|---|
| 10 dịch vụ hành chính (tên, mô tả) | ảnh 4.x | Link giữ chỗ → `https://dichvucong.gov.vn` (A-06) |
| Nhãn 6 ô chức năng, 5 tiện ích | ảnh 1.1, 1.2 | "Camera giao thông", "Tra cứu phạt nguội" suy từ chữ bị cắt (A-04) |
| Loại phản ánh (8 mục + "Khác") | ảnh 7.3 | Viết hoa chữ đầu cho dễ đọc |
| Trường form thông tin cá nhân & phản ánh | ảnh 7.0–7.2 | Có chỉnh theo yêu cầu (A-08…A-10) |

## 2. Nội dung giữ chỗ — dữ liệu đặc thù đơn vị (hiện trong thẻ “Việc cần hoàn thiện” ở dashboard)
Tên đơn vị `Công an xã [TÊN XÃ]` · địa chỉ · hotline `0900 000 000` · khẩu hiệu · 12 tổ dân cư giữ chỗ · 3 banner giữ chỗ · cơ cấu tổ chức (5 dòng, SĐT `0900 000 00x`) · lịch sử hình thành · giới thiệu & giờ làm việc · 3 địa điểm tiếp dân · lịch tiếp dân thường xuyên + 4 lịch lãnh đạo (tên `[Họ tên lãnh đạo]`) · 13 câu hỏi trợ lý ảo (A-29).

**Cách thay bằng dữ liệu thật:** đăng nhập admin → mở từng mục theo thẻ dashboard → sửa → Lưu (cờ giữ chỗ tự tắt). Với “Cấu hình đơn vị” bấm Lưu để xác nhận.

## 3. Dữ liệu mock (chỉ hai phần được phép)
| Phần | Số lượng | Đặc điểm | Thay thế thế nào |
|---|---|---|---|
| **Cảnh sát khu vực** | 9 cán bộ **hư cấu** (`isMock=true`) | Tên giả có hậu tố “(mẫu)”, SĐT `0900000001…009`, địa chỉ chuỗi giữ chỗ, tọa độ rải quanh tâm bản đồ cấu hình, ảnh đại diện placeholder; gán vào tổ dân cư giữ chỗ. Mini app hiện nhãn “Dữ liệu mẫu” | Xóa 9 bản ghi mẫu và thêm cán bộ thật (nhập địa chỉ → định vị → kéo ghim) |
| **Tin tức ANTT** | 12 bài / 4 chuyên mục (`isMock=true`) | Nội dung tuyên truyền chung (phòng chống lừa đảo, PCCC, an toàn giao thông, cư trú/VNeID), không gắn vụ việc thật, có dòng “Bài viết mẫu”. Mini app hiện nhãn “Tin mẫu” | Xóa/ẩn bài mẫu, đăng tin thật. Sửa một bài mẫu = thành bài thật |

Không có tên người thật hay số điện thoại thật nào của đơn vị mẫu trong seed. **Ngoại lệ có chủ đích:** ảnh banner và ảnh bìa tin mẫu lấy từ ảnh chụp sản phẩm mẫu theo yêu cầu (A-35, `assets/demo/`) — chỉ để trình diễn.
