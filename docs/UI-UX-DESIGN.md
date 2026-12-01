# Thiết kế UI/UX — Công an số

## 1. Nguyên tắc
1. **Đọc được ngay, bấm được ngay** — chữ nội dung ≥ 16px (17px mặc định mini app), chữ phụ ≥ 14px, vùng bấm ≥ 44×44px, tương phản tối thiểu WCAG AA (≥ 4.5:1 chữ thường).
2. **Mọi icon đều có nhãn chữ.** Không dùng icon trơn.
3. **Ít bước:** việc phổ biến (gọi trực ban, gửi phản ánh, xem dịch vụ) tối đa 2 lần chạm từ trang chủ.
4. **Một nút gọi duy nhất, luôn thấy** — thanh "Gọi trực ban 24/24" cố định, ghi rõ bằng chữ.
5. **Ngôn từ gần gũi** ("Gửi phản ánh", "Việc của tôi"), tránh thuật ngữ hành chính.
6. **Trạng thái thân thiện:** đang tải (khung xương), rỗng (kèm hướng dẫn việc tiếp theo), lỗi (kèm nút "Thử lại").
7. **Nhất quán:** cùng một bộ token, component và hành vi ở mọi màn hình.
8. **An toàn nội dung:** nội dung giữ chỗ/mock luôn gắn nhãn rõ trong admin; mini app không hiển thị dữ liệu chưa xác thực như thông tin chính thức khi chạy thật (admin cảnh báo).

## 2. Design tokens
| Nhóm | Token | Giá trị |
|---|---|---|
| Màu | `--c-primary` | `#0B5FA5` (xanh công an, dịu) |
|  | `--c-primary-dark` | `#0A3D6B` |
|  | `--c-primary-soft` | `#E6F0FA` |
|  | `--c-call` | `#C8321F` (nút gọi, chữ trắng đạt 5.3:1) |
|  | `--c-accent` | `#B7791F` (nhấn vàng đồng, chữ trên nền sáng đạt ≥4.5:1) |
|  | `--c-bg` / `--c-surface` | `#F3F6FA` / `#FFFFFF` |
|  | `--c-text` / `--c-muted` | `#14202E` / `#4A5A6B` |
|  | `--c-border` | `#D5DEE8` |
|  | trạng thái | `--c-ok #1E7A46`, `--c-warn #A15C00`, `--c-danger #B42318`, `--c-info #0B5FA5` |
| Chữ | font | `Be Vietnam Pro`, fallback `system-ui` (hỗ trợ tiếng Việt) |
|  | cỡ | 14 phụ · 17 nội dung · 20 tiêu đề thẻ · 24 tiêu đề trang · 28 số liệu |
|  | cao dòng | 1.5 |
| Khoảng cách | thang | 4 · 8 · 12 · 16 · 20 · 24 · 32 |
| Bo góc | | 12 (nút/ô) · 16 (thẻ) · 24 (sheet) · 999 (chip) |
| Bóng | | `0 1px 2px rgba(10,61,107,.08), 0 4px 16px rgba(10,61,107,.06)` |
| Vùng bấm | | `min-height: 48px` cho nút chính; `44px` tối thiểu mọi phần tử bấm |

## 3. Component
`AppHeader` (tiêu đề + quay lại) · `CallBar` (thanh gọi trực ban cố định) · `BottomTabs` (4 tab có nhãn, badge số) · `FeatureCard` (icon tròn màu + nhãn + mô tả ngắn) · `Carousel` (banner, chấm + vuốt + nút) · `NewsCard` · `SectionTitle` · `Chip` (lọc) · `Sheet` (ngăn kéo dưới: chọn tổ, chi tiết) · `Field` (nhãn + ô nhập + lỗi tại chỗ) · `Select` (nhãn lớn, có ô tìm khi >8 mục) · `ImagePicker` (≤5 ảnh, xem trước, xóa) · `StatusBadge` (màu + chữ, không chỉ màu) · `Skeleton` · `EmptyState` · `ErrorState` · `Timeline` · `ContactRow` (tên/chức danh + nút Gọi có chữ) · `MapPins`.

## 4. Wireframe mô tả (viewport 360–430px)

**Trang chủ.** Header: huy hiệu + `Công an xã [TÊN XÃ]` + địa chỉ ngắn. Thẻ chào "Xin chào, <tên>" + dòng "Bạn thuộc <Tổ dân cư> · Đổi". Thanh banner (tỉ lệ 16:7, vuốt được, chấm). **Lưới 2 cột × 3 hàng** thẻ lớn: Cảnh sát khu vực · Dịch vụ hành chính · Gửi phản ánh · Lịch tiếp dân · Cổng thông tin số · Hỏi đáp nhanh (Trợ lý ảo). Phản ánh được làm nổi (thẻ rộng, màu nhấn). Khối **"Sắp ra mắt"** (chip xám, có nhãn "Đang phát triển"): 5 tiện ích. **Tin an ninh trật tự**: 5 thẻ dọc (ảnh trái, ngày, tiêu đề 3 dòng) + nút "Xem tất cả tin". Cuối trang chừa khoảng cho `CallBar` + tab.

**Chọn tổ dân cư (lần đầu).** Sheet toàn chiều ngang: "Bạn ở tổ dân cư nào?" + danh sách chọn lớn (radio, có ô tìm) + nút "Xác nhận". Có "Để sau" (vẫn dùng được, nhắc lại ở tab Cá nhân).

**Cảnh sát khu vực.** Bản đồ chiếm ~45% màn hình, ghim hình khiên có chữ viết tắt cấp bậc; ô tìm kiếm *phía trên bản đồ, không che ghim*; nút "Vị trí của tôi". Ngăn dưới kéo được "Cán bộ khu vực (N)": thẻ gồm ảnh, **Cấp bậc + họ tên**, chức vụ, nhãn tổ phụ trách, nút **"Gọi"** (có chữ). Chọn ghim ↔ chọn thẻ; popup thông tin đầy đủ (địa chỉ, SĐT, địa bàn).

**Hỏi đáp nhanh (Trợ lý ảo).** Ô tìm kiếm lớn → chip lĩnh vực cuộn ngang → danh sách câu hỏi; bấm mở **trả lời ngay trong trang** (accordion), không điều hướng thêm.

**Dịch vụ hành chính.** Tìm kiếm; danh sách thẻ (icon, tên, tóm tắt 2 dòng). Chi tiết = trang đầy đủ (không popup cuộn): tên, **nút lớn "Mở trang đăng ký"**, mã QR (kích thước lớn, có nút "Lưu ảnh" khi SDK hỗ trợ), mô tả thủ tục có định dạng.

**Cổng thông tin số.** 3 tab chữ lớn: *Cơ cấu tổ chức* (danh bạ, mỗi dòng có nút **Gọi**), *Lịch sử* (dòng thời gian), *Địa chỉ* (địa chỉ + **Chỉ đường**, giờ làm việc, QR Facebook/Zalo OA có nút mở).

**Lịch tiếp dân.** Phần "Hôm nay / sắp tới" nổi bật ngay đầu trang; chip lọc theo trụ sở; hai tab *Lãnh đạo tiếp dân* | *Tiếp dân thường xuyên*; thẻ ngày lớn (T3 · 01/12) + người tiếp + giờ + nơi tiếp; cuối trang **Trụ sở tiếp dân** + nút **Chỉ đường**.

**Gửi phản ánh.** Bước 1 (nếu thiếu hồ sơ) *Hoàn thiện thông tin* (Họ tên, SĐT, CCCD, tổ, địa chỉ + ô tích đồng ý, giải thích vì sao cần). Bước 2 *Form một cột*: Tiêu đề, Loại (chip chọn), Nội dung, Địa điểm (+ nút "Lấy vị trí"), Ảnh (≤5), Gửi ẩn danh/công khai; nút **Gửi phản ánh** cố định cuối. Sau gửi: màn **thành công** với **mã theo dõi** + nút "Xem phản ánh của tôi".

**Tin tức.** Chip chuyên mục; danh sách phân trang "Xem thêm"; chi tiết: ảnh bìa, tiêu đề, ngày, nội dung cỡ 17px, nút cỡ chữ A+ (tuỳ chọn).

**Cam kết.** Trang giữ chỗ có minh họa + "Tính năng đang phát triển".

**Cá nhân.** Thẻ hồ sơ (ảnh Zalo, tên), mục *Tổ dân cư* (đổi), *Thông tin cá nhân* (sửa), *Phản ánh của tôi* (badge số phản hồi mới), *Về ứng dụng* (phiên bản, chính sách).

**Admin.** Khung trái (menu nhóm theo việc: Nội dung · Phản ánh · Thiết lập), bảng sạch, chữ 14–16px, nút hành động chính một màu, hộp xác nhận trước khi xóa, mọi form có chú thích tiếng Việt; Dashboard có thẻ "Việc cần hoàn thiện trước khi chạy thật" ở đầu trang.

## 5. Điểm cải tiến so với mẫu (từ nhận xét ở bước 0.3)
| Vấn đề ở mẫu | Cải tiến |
|---|---|
| Hai nút gọi trùng lặp, thanh đáy che nội dung | Một `CallBar` có chữ; thanh tab có chừa padding đáy an toàn |
| Chữ nhãn bị cắt ("Camera giao…"), chữ nhỏ | Nhãn tối đa 2 dòng, 17px; tiện ích cuộn có tên đầy đủ |
| Chữ trắng trên nền xanh mờ tương phản kém | Thẻ nền sáng, chữ đậm tối màu, đã kiểm AA |
| Lưới icon 3D, bố cục dày | Lưới 2 cột thẻ lớn, icon nét (lucide) trong vòng màu + nhãn |
| Popup chọn tổ không đóng được, dropdown khó dùng | Sheet có tìm kiếm, "Để sau" |
| Nút gọi chỉ là icon | Nút "Gọi" có chữ ở mọi nơi có số điện thoại |
| Popup dịch vụ dài, QR nằm cuối, nút "Link" mơ hồ | Trang chi tiết, nút "Mở trang đăng ký" nổi bật, QR ngay dưới |
| Dịch vụ không có mô tả → ô trống | Trạng thái rỗng có hướng dẫn "Xem trên cổng DVC" |
| Lịch tiếp dân: carousel ngang khó phát hiện, "Xem thêm" cụt | Tab + danh sách dọc, nội dung hiển thị đủ, gợi ý "Hôm nay/sắp tới" |
| Phản ánh: GPS bắt buộc, video 25MB, không báo sau gửi | GPS tùy chọn, chỉ ảnh ≤5MB, màn thành công + mã theo dõi |
| Trợ lý ảo là chatbot lỗi | Hỏi đáp có sẵn, tìm kiếm, không phụ thuộc AI |
| Không có đồng ý dữ liệu cá nhân | Ô đồng ý + giải thích (NĐ 13/2023) |
| Badge "2" không nghĩa | Badge = phản ánh có phản hồi mới |
