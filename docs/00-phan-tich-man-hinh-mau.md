# Phân tích màn hình sản phẩm mẫu (tài liệu nội bộ)

> Tài liệu **nội bộ** phục vụ phân tích. Ảnh thuộc sản phẩm của một đơn vị khác, chỉ dùng để hiểu chức năng, luồng và cấu trúc thông tin. Các nhãn **[ĐẶC THÙ MẪU]** là dữ liệu riêng của đơn vị mẫu, **không** được đưa vào seed, giao diện hay tài liệu bàn giao.

**Tổng số ảnh liệt kê: 28 — đã đọc: 28** (1. trang chủ: 3 · 2. Cảnh sát khu vực: 1 · 3. Trợ lý ảo: 1 · 4. Dịch vụ hành chính: 12 · 5. Cổng thông tin số: 4 · 6. Lịch tiếp dân: 3 · 7. Phản ánh góp ý: 4).

Quy ước thư mục gốc ảnh: `Mẫu tham khảo sản phẩm zalo mini app/`.

---
## 1. Trang chủ

### 1.0 — `1. trang chủ/1.0.png` — Popup chọn tổ dân cư (lần đầu vào app)
- Nền trang chủ bị phủ mờ. Popup trắng giữa màn hình.
- Văn bản: tiêu đề "Chọn Tổ dân phố cư trú"; nhãn "* Tổ dân phố cư trú" (bắt buộc); dropdown placeholder "Chọn tổ dân phố"; nút "Xác nhận" (xanh lá, rộng toàn chiều ngang).
- Hành vi: chọn một tổ rồi "Xác nhận" → lưu, đóng popup, không hỏi lại. Danh sách tổ là **dữ liệu động**. Nội dung danh sách tổ trong dropdown **không hiển thị trong ảnh** (số lượng tổ: [KHÔNG ĐỌC ĐƯỢC]); ảnh 7.0 cho thấy một giá trị ví dụ "Ba Đình 1" [ĐẶC THÙ MẪU].
- UI/UX: không có nút đóng/bỏ qua; dropdown mặc định của hệ điều hành khó dùng khi danh sách dài (không có ô tìm).

### 1.1 + 1.2 — `1. trang chủ/1.1.png`, `1.2.png` — Trang chủ (hai lát cắt liên tiếp, ghép thành một màn hình)
Từ trên xuống:
1. Thanh trạng thái hệ thống Zalo (nút "•••" và "✕" của Zalo ở góc phải).
2. **Header đơn vị:** logo huy hiệu Công an + "Công an phường Hạc Thành" **[ĐẶC THÙ MẪU]** + địa chỉ "Đường Hà Văn Nho, phường Hạc Thành, Tỉnh Thanh Hóa" **[ĐẶC THÙ MẪU]**. Nền xanh lá đậm.
3. **Slider banner** (ảnh lớn bo góc, 5 chấm phân trang; ảnh thực tế của đơn vị mẫu — không dùng lại).
4. **Khẩu hiệu** trong thẻ màu kem có hai ngôi sao: "KỶ LUẬT NHẤT - TRUNG THÀNH NHẤT - GẦN DÂN NHẤT".
5. **Lưới chức năng 3×2** (thẻ xanh mờ, icon 3D + nhãn 2 dòng): Cảnh sát khu vực · Trợ lý ảo CAND · Dịch vụ hành chính · Cổng thông tin số · Lịch tiếp dân · Phản ánh góp ý.
6. **Khối "Tiện ích"** + huy hiệu xanh dương "Đang phát triển": 5 icon tròn cuộn ngang: "Cơ quan công an", "PCCC & CHCN", "Camera giao…" (cụt chữ), "Tra cứu phạt…" (cụt chữ), "Tra cứu biển số".
7. **"Tin tức ANTT"** + liên kết "Xem tất cả >". Danh sách thẻ: ảnh nhỏ bên trái; biểu tượng lửa + nhãn "Nổi bật" (cam) + ngày (dd/MM/yyyy); tiêu đề cắt 2 dòng. (Tin mẫu có tiêu đề riêng của đơn vị [ĐẶC THÙ MẪU] — không dùng.)
8. **Nút gọi nổi** (tròn trắng, icon điện thoại cam) góc dưới phải trên nội dung.
9. **Thanh điều hướng đáy** dạng viên thuốc nổi: Trang chủ · Tin tức · [nút gọi tròn cam ở giữa, nổi lên] · Cam kết · Cá nhân (có badge số "2" màu cam).
- Hành vi: mỗi ô lưới mở màn hình tương ứng (mục 2–7). "Tiện ích" là tính năng đang phát triển. "Xem tất cả" → tab Tin tức. Nút gọi → gọi hotline.
- UI/UX chưa tốt: **hai nút gọi trùng lặp** (nổi + giữa thanh đáy); thanh đáy **che nội dung** cuối trang; chữ nhãn tiện ích bị cắt ("Camera giao…"); chữ trắng trên nền xanh mờ tương phản kém ở thẻ chức năng; khối "Tiện ích" chiếm chỗ dù chưa dùng được; banner khẩu hiệu chữ nhỏ-đậm khó đọc; badge "2" không rõ nghĩa.

## 2. Cảnh sát khu vực
### 2.0 — `2. Cảnh sát khu vực/2.0.png`
- Header "Cảnh sát khu vực" + nút quay lại.
- Bản đồ (nền bản đồ chung) với **ô tìm kiếm** nổi "Tìm kiếm cán bộ, khu vực…", **ghim tròn có hình chiến sĩ** tại các vị trí, vùng địa bàn tô hồng (đa giác).
- **Popup trên ghim** được chọn: "Thiếu tá Nguyễn Tá Hải" (tên [ĐẶC THÙ MẪU]) / "Cán bộ chiến sĩ - Cảnh sát khu vực" / "SĐT: 0982 969 887" (gạch chân, bấm để gọi) / nút đóng "×".
- **Bottom sheet kéo được** "Chiến sĩ địa bàn (65)" liệt kê thẻ: ảnh đại diện tròn, "Đại úy Vi Anh Quyền", "Cán bộ chiến sĩ - Cảnh sát khu vực", nhãn vị trí xanh "Mật Sơn 1" (tên tổ/địa bàn phụ trách), **nút gọi tròn xanh** bên phải. Thẻ đang chọn được tô nổi. (Tên và số liệu [ĐẶC THÙ MẪU].)
- Hành vi: bấm ghim → popup; bấm thẻ trong danh sách ↔ chọn ghim tương ứng; bấm số/nút gọi → gọi điện [SUY LUẬN từ ảnh, ghi ASSUMPTIONS].
- UI/UX: nút gọi chỉ là icon, không có chữ; ô tìm kiếm đè lên bản đồ; popup che ghim lân cận; không có nút "chỉ đường/định vị tôi".

## 3. Trợ lý ảo CAND
### 3.0 — `3. Trợ lý ảo CAND/3.0.png`
- Giao diện **chat**: header "Trợ lý ảo CAND" + trạng thái "● Đang hoạt động" + avatar; bong bóng người dùng (xanh): "Trụ sở tiếp dân phường Hạc Thành ở đâu?" [ĐẶC THÙ MẪU]; bong bóng thử "Fvvgh"; bong bóng bot: "Không thể xử lý yêu cầu lúc này. Vui lòng thử lại sau."; ô nhập "Nhập câu hỏi của bạn" + nút gửi.
- Nhận xét: sản phẩm mẫu **chưa hoạt động** (chatbot lỗi). Theo yêu cầu: sản phẩm mới chỉ làm **danh sách lĩnh vực → danh sách câu hỏi → câu trả lời có sẵn** + tìm kiếm, không chatbot/AI. Mẫu không có dữ liệu câu hỏi thường gặp nào để chép → bộ câu hỏi seed do Thinklabs soạn mới (không phải "dữ liệu chép từ mẫu").

## 4. Dịch vụ hành chính
### 4.0.1 + 4.0.2 — `4. Dịch vụ hành chính/0. trang chủ/0.1.png`, `0.2.png` — "Dịch vụ công trực tuyến" (2 lát cắt, ghép)
- Header "Dịch vụ công trực tuyến". Ô tìm kiếm "Tìm kiếm dịch vụ công" (icon kính lúp, mũi tên ▾). Tiêu đề nhóm "Dịch vụ phổ biến".
- Danh sách **10 thẻ**, mỗi thẻ: icon vuông bo góc (nền màu pastel khác nhau xoay vòng: xanh lá, cam, tím, xanh dương, đỏ nhạt), tiêu đề đậm, mô tả xám 1–2 dòng, mũi tên ">". Danh sách đủ 10 (ghép 0.1 + 0.2):

| # | Tiêu đề (nguyên văn) | Mô tả hiển thị trên thẻ (nguyên văn) |
|---|---|---|
| 1 | Đăng ký xe lần đầu trực tuyến toàn trình đối với xe sản xuất lắp ráp trong nước (tiêu đề đầy đủ xem popup 4.1) | Cách thức thực hiện + Chủ xe thực hiện kê khai đăng ký xe trên Cổng… |
| 2 | Cấp đổi giấy phép lái xe | (trống) |
| 3 | Điều chỉnh thông tin về cư trú trong Cơ sở dữ liệu về cư trú | Điều chỉnh thông tin về cư trú trong Cơ sở dữ liệu về cư trú |
| 4 | Xóa đăng ký tạm trú | Xóa đăng ký tạm trú |
| 5 | Xác nhận thông tin về cư trú | Xác nhận thông tin về cư trú |
| 6 | Đăng ký thường trú | Đăng ký thường trú |
| 7 | Xóa đăng ký thường trú | Xóa đăng ký thường trú |
| 8 | Đăng ký tạm trú | Cổng dịch vụ công đăng ký tạm trú |
| 9 | Tách hộ | Khai báo thủ tục Tách hộ qua cổng DVC quốc gia |
| 10 | Khai báo tạm vắng | Khai báo tạm vắng trên cổng dịch vụ công |

(Ảnh 7 hiển thị phía dưới thẻ #10 dòng mô tả "Khai báo tạm vắng trên cổng dịch vụ" — cùng nội dung với #10.)

### 4.1 → 4.10 — `4. Dịch vụ hành chính/1.png … 10.png` — Popup chi tiết dịch vụ
Đối chiếu từng ảnh popup: `1.png` Đăng ký xe lần đầu…; `2.png` Cấp đổi giấy phép lái xe; `3.png` Điều chỉnh thông tin về cư trú…; `4.png` = phần cuộn xuống của chính popup `3.png` (chỉ còn khối QRcode); `5.png` Xóa đăng ký tạm trú; `6.png` Xác nhận thông tin về cư trú; `7.png` Đăng ký thường trú; `8.png` Đăng ký tạm trú; `9.png` Tách hộ; `10.png` Khai báo tạm vắng. Dịch vụ **"Xóa đăng ký thường trú"** (#7 trong danh sách) **không có ảnh popup riêng** — dùng cùng cấu trúc chung, mô tả = tiêu đề như thẻ danh sách. Tổng: 9 popup riêng + 1 popup cuộn (đủ 12 ảnh của folder 4 kể cả 2 ảnh danh sách).

**Cấu trúc popup chi tiết (chung):** icon + tiêu đề + nút đóng ✕ · đường kẻ · khối **"Mô tả thủ tục"** (icon ⓘ; nội dung nền xám nhạt) · dòng **"Đường dẫn dịch vụ: Link ↗"** (mở link ngoài) · (tuỳ dịch vụ) khối **"Tài liệu đính kèm"** với tệp tải về (ví dụ "Mẫu CT01_66.doc" — tên tệp hiển thị lỗi font "Máº«u CT01 _66.doc") ở dịch vụ Điều chỉnh cư trú và Đăng ký thường trú · khối **"QRcode"** (nút tải ⬇) hiển thị **ảnh áp phích** có mã QR.

Văn bản nguyên văn quan trọng:
- #1 **Đăng ký xe lần đầu trực tuyến toàn trình đối với xe sản xuất lắp ráp trong nước** — Mô tả thủ tục: "Cách thức thực hiện\n+ Chủ xe thực hiện kê khai đăng ký xe trên Cổng dịch vụ công hoặc Ứng dụng định danh quốc gia. Cơ quan đăng ký xe tiếp nhận hồ sơ trong giờ làm việc.\n\n+ Trả kết quả qua dịch vụ bưu chính hoặc trực tiếp tại cơ quan đăng ký xe."
- #2 **Cấp đổi giấy phép lái xe** — Mô tả thủ tục: (trống — màn hình trạng thái rỗng thiếu thân thiện).
- #3 Mô tả: "Điều chỉnh thông tin về cư trú trong Cơ sở dữ liệu về cư trú" · Tài liệu: "Mẫu CT01_66.doc".
- #4 "Xóa đăng ký tạm trú" · #5 "Xác nhận thông tin về cư trú" · #7 "Đăng ký thường trú" (+ tài liệu "Mẫu CT01_66.doc") · #8 "Cổng dịch vụ công đăng ký tạm trú" · #9 "Khai báo thủ tục Tách hộ qua cổng DVC quốc gia" · #10 "Khai báo tạm vắng trên cổng dịch vụ công".
- Đường dẫn: chỉ hiển thị chữ "Link" — **địa chỉ thật không đọc được từ ảnh** → `[KHÔNG ĐỌC ĐƯỢC]`. Seed dùng cổng dịch vụ công quốc gia `https://dichvucong.gov.vn` làm giá trị mặc định, ghi vào ASSUMPTIONS để khách xác nhận từng đường dẫn.
- Poster QR (mẫu) chứa tiêu đề "Dịch vụ công trực tuyến trong Lĩnh vực Đăng ký, quản lý cư trú / Quét mã QR để được hướng dẫn và nộp hồ sơ trực tuyến / Lợi ích của công dân khi thực hiện dịch vụ công trực tuyến: Tiết kiệm thời gian và chi phí · Giao dịch mọi lúc, mọi nơi · Tăng tính minh bạch · Đơn giản hóa thủ tục" kèm tên đơn vị mẫu và ảnh người thật → **không sao chép**; sản phẩm mới tự sinh mã QR từ đường dẫn.
- UI/UX chưa tốt: mô tả trùng lặp tiêu đề (không hữu ích); popup dài phải cuộn, QR nằm cuối; nút "Link" không nói rõ đi đâu; thẻ #2 trống; chữ nhỏ; ô tìm kiếm có mũi tên ▾ gây hiểu lầm.

## 5. Cổng thông tin số
### 5.1 — `5. Cổng thông tin số/5.1.png` — Tab "Cơ cấu tổ chức"
- Header "Cổng thông tin số"; **3 tab dạng viên thuốc**: Cơ cấu tổ chức (đang chọn, xanh) · Lịch sử hình thành · Địa chỉ.
- Tiêu đề khối: "Cơ cấu tổ chức - Danh sách số điện thoại trực ban, trưởng phó phường".
- **Danh sách đánh số 1…n**, mỗi mục: chức danh/đơn vị (đậm), số điện thoại có icon (bấm gọi), dòng mô tả vai trò. Mục thấy được: 1 "Trực ban Công an phường (24/24)" – SĐT – "Lực lượng công an luôn có bộ phận trực chiến, tiếp nhận tin báo tố giác tội phạm và đảm bảo an ninh trật tự 24/24 tất cả các ngày trong tuần, kể cả các ngày lễ và Thứ 7, Chủ nhật."; 2 "Đồng chí [cấp bậc họ tên], Trưởng Công an phường" – "Phụ trách chung công tác đơn vị"; 3 "… Phó Trưởng Công an phường" – "Phụ trách công tác Tổng hợp"; 4 "… Phó Trưởng Công an phường" – "Phụ trách công tác Cảnh sát khu vực"; 5 (cụt) "Phụ trách công tác Cảnh sát trật tự". (Họ tên, SĐT [ĐẶC THÙ MẪU].)
- → **Mô hình: danh bạ cấu trúc** (thứ tự, chức danh, họ tên, SĐT, mô tả), không phải rich-text.

### 5.2 — `5.2.png` — Tab "Lịch sử hình thành"
- Tiêu đề "Lịch sử hình thành". **Dòng thời gian**: mỗi mốc có icon hình thoi đỏ + ngày "01/07/2025" + đoạn văn dài (nội dung đặc thù đơn vị mẫu [ĐẶC THÙ MẪU]: thành lập, sáp nhập, dân số, diện tích, phương châm "Vì Nhân dân phục vụ"…).
- → Mô hình: **danh sách mốc thời gian** (ngày/nhãn + nội dung rich-text), sắp xếp được.

### 5.3.1 + 5.3.2 — `5.3.1.png`, `5.3.2.png` — Tab "Địa chỉ" (2 lát cắt, ghép)
- Tiêu đề = tên đơn vị; đoạn giới thiệu; **Địa chỉ** (icon ghim) + liên kết "Chỉ đường"; "Số điện thoại: …"; "Giờ làm việc: Buổi sáng: 07:00 – 11:30; Buổi chiều: 13:30 – 17:00." (giờ làm việc hành chính là thông tin chung); phần "Kết nối mạng xã hội — Theo dõi trang chính thức để cập nhật thông tin nhanh nhất"; thẻ "Quét mã QR để kết nối" gồm 2 mã QR "Facebook" và "Zalo OA"; hai nút "Theo dõi Facebook" (xanh dương) và "Theo dõi Zalo OA" (viền) mở link ngoài.
- → Mô hình: các trường: tên, giới thiệu, địa chỉ, link chỉ đường (hoặc tọa độ), SĐT, giờ làm việc, link Facebook, link Zalo OA (QR sinh tự động).

## 6. Lịch tiếp dân
### 6.1 + 6.2 + 6.3 — `6. Lịch tiếp dân/6.1.png … 6.3.png` (cuộn dọc + carousel ngang, ghép)
- Header "Lịch tiếp dân". **Bộ lọc "Tất cả địa điểm"** (dropdown theo trụ sở).
- **Carousel thẻ nổi bật (cuộn ngang):** thẻ 1 "Tiếp dân thường xuyên" (nhãn hồng) · "Từ 07:00 - 11:30 và 13:30 - 17:00" · "Cán bộ trực ban tiếp công dân tại trụ sở Công an phường. Ngườ… Xem thêm" · "Thứ 2 - Thứ 6". Thẻ 2 "Lãnh đạo tiếp dân" (nhãn tím/hồng) · "08:00 - 10:30" · avatar + "Thượng tá Mai Anh Tiến" [ĐẶC THÙ MẪU] · "Tiếp dân hàng tuần vào thứ 3 để giải quyết các vấn đề nóng tro… Xem thêm" · "Thứ Ba, 01/12/2026".
- Khối **"Tất cả lịch tiếp dân"**: thẻ có ô ngày bên trái (hồng nhạt: "T3 / 01/12"), tiêu đề "Lãnh đạo tiếp dân", mô tả "… Xem thêm", người tiếp "Thượng tá Mai Anh Tiến", giờ "08:00 - 10:30", nơi tiếp "Trụ sở chính" (icon ghim xanh).
- Khối **"Trụ sở tiếp dân"**: các thẻ địa điểm: "Trụ sở chính" (địa chỉ + liên kết "Chỉ đường" + mô tả nền xám), "Cụm tiếp dân số 2" (địa chỉ, "Chỉ đường", mô tả), "Cụm tiếp dân số 3"… (nội dung địa danh [ĐẶC THÙ MẪU]).
- → Mô hình: `ReceptionSite` (trụ sở/cụm: tên, địa chỉ, mô tả, link chỉ đường) + `ReceptionSchedule` kind = REGULAR (giờ, thứ trong tuần, mô tả) | LEADER (ngày, giờ, người tiếp + chức danh, nội dung, trụ sở).
- UI/UX: chữ "Xem thêm" cắt cụt; thẻ chồng carousel khó phát hiện cuộn ngang; ô ngày màu hồng tương phản thấp; bố cục dày.

## 7. Phản ánh góp ý
### 7.0 — `7. Phản ảnh góp ý/7.0.png` — Popup "Hoàn thiện thông tin cá nhân"
- Phủ trên màn "Gửi phản ánh". Nút "Quét CCCD" (icon máy ảnh, viền xanh) **[ngoài phạm vi: OCR CCCD — xem ASSUMPTIONS]**.
- Trường (đều có dấu * bắt buộc): **Họ và tên** (placeholder "Nhập họ và tên") · **Số điện thoại** ("Nhập số điện thoại") · **Số căn cước công dân (CCCD)** ("Nhập số CCCD") · **Tổ dân phố cư trú** (dropdown, đã chọn sẵn từ lần đầu vào app) · **Địa chỉ** ("Nhập địa chỉ cư trú"). Nút "Xác nhận". Nút đóng ✕.
- Không có ô đồng ý xử lý dữ liệu cá nhân → sản phẩm mới **bổ sung** (Nghị định 13/2023).

### 7.1 + 7.2 + 7.3 — `7.1.png`, `7.2.png`, `7.3.png` — Form "Gửi phản ánh"
- Header "Gửi phản ánh"; liên kết "Lịch sử" (đỏ gạch chân, góc phải) → danh sách phản ánh đã gửi.
- Hộp thông tin xanh: "Lưu ý: Vui lòng cung cấp thông tin chính xác và đầy đủ để chúng tôi có thể xử lý phản ánh của bạn một cách nhanh chóng và hiệu quả."
- Các trường: *** Tiêu đề phản ánh** ("Tóm tắt vấn đề") · **Loại phản ánh** (dropdown "Chọn loại phản ánh", không bắt buộc) · **\* Nội dung phản ánh** (textarea "Mô tả chi tiết") · **\* Địa điểm** ("Địa điểm nơi xảy ra") · **\* Hình ảnh/video đính kèm** ("Tối đa 5 tệp (Ảnh/Video ≤ 25MB)", khung nét đứt xanh) · **\* Lấy vị trí GPS** (nút "Lấy vị trí hiện tại") · **Thông tin người gửi phản ánh**: radio "Gửi ẩn danh" (mặc định) / "Công khai thông tin cá nhân" · nút **"Gửi phản ánh"** (icon máy bay giấy).
- **Danh mục "Loại phản ánh" (nguyên văn, ảnh 7.3, có thanh cuộn nên có thể còn mục sau):** AN NINH TRẬT TỰ · GÂY RỐI TRẬT TỰ CÔNG CỘNG · MÔI TRƯỜNG · NGƯỜI NGHI VẤN · TRỘM CẮP & PHÁ HOẠI TÀI SẢN · MA TUÝ · CƯ TRÚ · DỪNG ĐỖ XE SAI QUY ĐỊNH · [còn mục khác — KHÔNG ĐỌC ĐƯỢC].
- UI/UX chưa tốt: mẫu yêu cầu video 25MB (yêu cầu mới: chỉ ảnh ≤5MB); GPS bắt buộc nhưng bấm tay; dấu * không nhất quán (Loại phản ánh không *); thanh đáy che nút gửi; không có thông báo sau gửi (cần màn thành công + mã theo dõi).
