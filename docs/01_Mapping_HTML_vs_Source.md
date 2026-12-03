# 01 — Mapping HTML pitching (Hạc Thành Số) ↔ source code gốc (Công an số)

> Nguồn: `Update/hac-thanh-webadmin.html` (19 màn quản trị) và `Update/hac-thanh-miniapp.html` (31 màn Mini App). Đã đọc toàn bộ CSS/JS/dữ liệu minh họa của cả hai tệp.
> Source gốc: 3 repo `cas-api`, `cas-admin`, `cas-mini-app` (kế thừa, không viết lại).
> **Phát hiện then chốt:** HTML mới không chỉ là giao diện mới. Sản phẩm đổi trọng tâm từ "Cổng thông tin **Công an** xã" sang "Cổng thông tin số của **UBND phường Hạc Thành**" (Hạc Thành Số): có thêm quy trình xử lý phản ánh có hạn/leo thang, quản lý nhiệm vụ, lịch hẹn, hỏi đáp dịch vụ công, cam kết ký trực tuyến, thông báo broadcast, báo cáo theo tổ dân phố, phân quyền theo ma trận, và **bỏ việc thu CCCD** (nguyên tắc giảm thiểu dữ liệu).

Nhóm: **M** Matching · **U** Need Update · **N** New Feature · **H** Hidden Feature (giữ trong hệ thống, ẩn mặc định, bật lại được) · **X** Excluded.

## A. Web quản trị
| # | Màn hình HTML | Nội dung chính trong HTML | Source gốc | Nhóm | Hướng xử lý |
|---|---|---|---|---|---|
| A1 | Tổng quan | 6 KPI (tổng PA, hoàn thành, chờ tiếp nhận, đang xử lý, quá hạn, điểm hài lòng), biểu đồ theo ngày, cảnh báo & nhắc việc (bấm → lọc), donut theo lĩnh vực, top tổ dân phố, thẻ người dùng Mini App | Dashboard cũ (số người dân, PA theo trạng thái, biểu đồ 7 ngày, thẻ việc cần hoàn thiện) | **U** | Viết lại dashboard theo HTML từ dữ liệu thật (API `/admin/reports/overview`); giữ thẻ "việc cần hoàn thiện" |
| A2 | PA lĩnh vực & địa bàn | Ma trận lĩnh vực × tổ dân phố, tô đậm theo số lượng, xuất Excel | Không có | **N** | API `/admin/reports/matrix` + xuất xlsx |
| A3 | Báo cáo tổ dân phố | Theo tháng/khu vực: tổ trưởng, người dùng MiniApp, PA, hoàn thành, quá hạn, tỷ lệ xử lý; xuất báo cáo | Không có | **N** | API `/admin/reports/hamlets` + xlsx (xuất Word: **chưa làm**, ghi nhận) |
| A4 | Người dùng MiniApp | Thống kê tổng hợp (không định danh): tổng tài khoản, theo dõi OA, đã chọn TDP, lượt truy cập; tăng trưởng 30 ngày; top TDP | Màn "Người dân" (danh sách có SĐT/CCCD che, xuất Excel) | **U** + **H** | Trang thống kê mới (không PII). Màn "Người dân" cũ → Hidden (`citizens.list`). *Theo dõi OA / lượt truy cập / giờ sử dụng: hệ thống không có nguồn dữ liệu → hiển thị "chưa kết nối", không bịa số* |
| A5 | Tin tức | Danh sách (tiêu đề, chuyên mục, ngày đăng, lượt xem, trạng thái), thêm/sửa | Tin tức ANTT (nháp/xuất bản/ghim/lịch/rich text) | **U** | Giữ nghiệp vụ; thêm `viewCount` + hiển thị lượt xem; đổi giao diện |
| A6 | Phản ánh (quản lý) | 5 trạng thái, lọc lĩnh vực/TDP/vai trò chủ trì-phối hợp, Quá hạn, drawer chi tiết: người gửi (ẩn danh/SĐT che), chủ trì, phối hợp, hạn, timeline 5 bước, phân công, phản hồi, nhắc việc; lĩnh vực ANTT chuyển Công an; thiết lập thời hạn & leo thang | Phản ánh (4 trạng thái Mới/Đang xử lý/Đã trả lời/Đã đóng; ghi chú nội bộ; ẩn danh; xuất Excel) | **U** | Mở rộng: 5 trạng thái, mức độ, hạn xử lý theo lĩnh vực (SLA), quá hạn tự tính, chủ trì/phối hợp, timeline sự kiện, nhắc việc, đánh giá sao, ẩn SĐT theo quyền |
| A7 | Lịch tiếp dân | Lãnh đạo tiếp dân định kỳ (kèm số đăng ký) + Lịch hẹn của người dân (xác nhận) | Lịch tiếp dân (trụ sở, lịch thường xuyên/lãnh đạo) | **U** + **N** | Giữ lịch; thêm `Appointment` (đặt hẹn từ Mini App, xác nhận ở admin) |
| A8 | Thủ tục hành chính | Hỏi đáp dịch vụ công (trả lời, công khai) + danh mục thủ tục hiển thị (thứ tự, ẩn/hiện, đồng bộ DVC) | Dịch vụ hành chính (10 dịch vụ, link, QR) | **U** + **N** | Dịch vụ cũ → "Thủ tục hiển thị" (thêm lĩnh vực, nơi nộp, thời gian, lệ phí, hồ sơ); `ServiceQuestion` mới. *Đồng bộ tự động từ Cổng DVC: không có API → nhập tay, ghi nhận* |
| A9 | Ý kiến & đánh giá | Điểm TB, phân bố sao, theo lĩnh vực, góp ý gần đây | Không có | **N** | Model `Rating`; API thống kê |
| A10 | Cam kết | 4 mẫu cam kết, số bản đã ký | Không có (Mini App chỉ có tab "Cam kết" giữ chỗ) | **N** | `PledgeTemplate`/`PledgeSignature` (họ tên, địa chỉ, SĐT, chữ ký ảnh; không CCCD, không ảnh mặt) |
| A11 | Quản lý nhiệm vụ | KPI, lọc, thêm nhiệm vụ giao cho TDP/cán bộ, tiến độ n/m, mức độ, trạng thái (Đang thực hiện/Hoàn thành/Quá hạn) | Không có | **N** | `Task` + `TaskTarget` (tiến độ theo từng TDP) |
| A12 | Foodtour | Lộ trình tour + duyệt cơ sở ẩm thực | Không có | **X** | **Loại khỏi phạm vi** (theo yêu cầu). Không tạo menu/API/DB |
| A13 | Điểm bán OCOP | Duyệt điểm bán | Không có | **X** | **Loại khỏi phạm vi** |
| A14 | Văn hóa – Du lịch | Di tích, công viên, lễ hội/sự kiện (tên, loại, TDP, hiển thị) | Không có | **N** | `CultureSite` |
| A15 | Tổ dân phố | Danh sách 65 tổ, tổ trưởng, SĐT, CSKV phụ trách, số hộ, người dùng MiniApp; nhập số nhà từ Excel | Tổ dân cư (tên, thứ tự, bật/tắt) + liên kết Cảnh sát khu vực | **U** | Đổi tên "Tổ dân phố"; thêm khu vực, tổ trưởng, SĐT, số hộ; nhập Excel (danh sách tổ). *Gán số nhà từng hộ: chưa có dữ liệu hộ → chưa làm* |
| A16 | Bản đồ khu vực | Bản đồ + điểm phản ánh tô màu theo lĩnh vực, bấm mở phản ánh | Bản đồ Leaflet (chỉ ở form cán bộ) | **N** | Trang bản đồ Leaflet với điểm phản ánh có tọa độ. *Ranh giới 65 TDP: không có dữ liệu GIS → chưa vẽ, ghi nhận* |
| A17 | Thông báo Broadcast | Lịch sử gửi (đối tượng, số gửi, tỷ lệ mở), soạn mới (toàn phường/theo TDP, hẹn giờ) | Không có | **N** | `Broadcast` + `BroadcastRead`; hiển thị trong màn "Thông báo" Mini App. *Gửi qua Zalo OA/ZNS: chưa tích hợp → ghi nhận rõ trên giao diện* |
| A18 | Tài khoản & phân quyền | Vai trò (6 vai trò hệ thống), ma trận quyền module × (Xem, Thêm, Sửa, Duyệt/Phân công, Xuất dữ liệu) | 4 vai trò cố định (SUPER_ADMIN/ADMIN/EDITOR/HANDLER) kiểm bằng `@Roles` | **U** | `RoleDef` + ma trận quyền lưu DB; guard kiểm theo module/hành động; 4 vai trò cũ được map thành vai trò hệ thống; giữ SUPER_ADMIN |
| A19 | Lịch sử hoạt động | Lọc thời gian/tài khoản/hành động (xuất dữ liệu, phân công) | Nhật ký thao tác (chỉ ghi thay đổi; bỏ qua GET) | **U** | Ghi cả "xem chi tiết có PII" và "xuất dữ liệu"; bộ lọc (khắc phục BR-06) |
| A20 | Cài đặt | Thời hạn xử lý theo lĩnh vực, thời hạn tiếp nhận, leo thang; công tắc bảo vệ dữ liệu cá nhân | Cấu hình đơn vị (tên, địa chỉ, logo, tâm bản đồ…) | **U** | Giữ "Cấu hình đơn vị"; thêm thiết lập SLA/leo thang/quyền riêng tư (lưu DB, có tác dụng thật) |
| A21 | Khung chung | Sidebar thương hiệu đỏ, 3 nút nhanh (Thêm tin tức/nhiệm vụ/thông báo), menu nhóm có đếm, topbar tìm kiếm + chuông | Layout AntD xanh | **U** | Đổi theme (đỏ #B3121B, Be Vietnam Pro), menu động theo quyền + feature toggle |
| A22 | — (không có trong HTML) | — | Cảnh sát khu vực (admin) | **M/giữ** | **Giữ hiển thị**: Mini App vẫn có màn CSKV (bản đồ, gọi) nên cần nơi quản lý dữ liệu; đưa vào nhóm "Địa bàn & tổ chức" |
| A23 | — | — | Trợ lý ảo (FAQ) | **H** | Ẩn (`faq`) |
| A24 | — | — | Cổng thông tin số (cơ cấu, lịch sử, địa chỉ) | **U** | Dùng cho "Giới thiệu phường" (bộ máy) → giữ ON; mốc lịch sử `timeline` Hidden |
| A25 | — | — | Banner trang chủ / Ô chức năng / Tiện ích / Loại phản ánh | **U/H** | Ô chức năng → cấu hình các ô trang chủ mới (có nhóm); Loại phản ánh → "Lĩnh vực phản ánh"; Banner & Tiện ích → Hidden |
| A26 | — | — | Tài khoản quản trị | **U** | Gộp vào A18 |
| A27 | — | — | Quản lý tính năng hệ thống | **N** (theo prompt) | Trang riêng cho SUPER_ADMIN, bật/tắt module & chức năng con, đồng bộ Admin + API + Mini App |

## B. Zalo Mini App
| # | Màn hình HTML | Source gốc | Nhóm | Hướng xử lý |
|---|---|---|---|---|
| B1 | Trang chủ: hero + 5 nhóm ô (Dịch vụ chính, An ninh trật tự, Tổ dân phố của bạn, Khám phá, Tin nổi bật) + số liệu + đánh giá sao | Trang chủ 6 ô + banner + tiện ích + tin | **U** | Ô lấy từ API (`HomeMenuItem` có nhóm) lọc theo feature toggle; thẻ TDP; số liệu từ cấu hình; đánh giá sao gọi API thật |
| B2 | Thủ tục HC: tra cứu hồ sơ, Cổng DVC, thủ tục thường gặp, chi tiết, hỏi đáp | Dịch vụ hành chính | **U/N** | Danh sách+chi tiết từ API; hỏi đáp gửi thật; *Tra cứu hồ sơ & nộp trực tuyến mở Cổng DVC (liên kết ngoài, cấu hình được); không tích hợp API DVC* |
| B3 | Lịch tiếp dân (UBND / Công an) + Đặt lịch hẹn | Lịch tiếp dân | **U/N** | Hai tab theo `ReceptionSite.agency`; đặt hẹn gửi thật |
| B4 | Thông báo | Không có | **N** | Từ `Broadcast` (toàn phường + theo TDP của người dùng) |
| B5 | Ý kiến & đánh giá | Không có | **N** | `POST /me/ratings` |
| B6 | Cảnh sát khu vực (tìm kiếm, bản đồ, danh sách, gọi) | Có (bản đồ, popup) | **M/U** | Giữ nghiệp vụ; bổ sung ô tìm kiếm, lọc theo TDP đã chọn |
| B7 | Đường dây nóng | Không có | **N** | `Hotline` (CRUD admin) |
| B8 | Cam kết + ký cam kết | Giữ chỗ | **N** | Mẫu + ký thật (canvas → ảnh) |
| B9 | Phổ biến pháp luật | Không có | **N** | `LegalDoc` |
| B10 | Tổ dân phố (chọn khu vực + tổ, liên hệ tổ trưởng/CSKV) | Chọn tổ ở popup lần đầu | **U** | Màn riêng; lấy tổ trưởng/CSKV từ dữ liệu |
| B11 | Phản ánh: tab Gửi / Của tôi, lĩnh vực chip, ảnh, vị trí, ẩn danh, họ tên/SĐT tùy chọn, tiến trình 4 bước, đánh giá | Phản ánh (bắt buộc hồ sơ + CCCD + đồng ý; ≤5 ảnh) | **U** | **Bỏ ràng buộc CCCD/hồ sơ** (feature `citizen.profile_gate` mặc định OFF — hành vi cũ còn nguyên, bật lại được); họ tên/SĐT tùy chọn; chọn lĩnh vực; lấy vị trí; tiến trình + sao |
| B12 | Tin tức (chip chuyên mục) | Có | **M/U** | Đổi giao diện |
| B13 | Văn hóa – Du lịch | Không có | **N** | `CultureSite` |
| B14 | Giới thiệu phường (số liệu, bộ máy) | Cổng thông tin số | **U** | Dùng `DirectoryEntry` + `SiteSetting.facts` |
| B15 | Foodtour, Đăng ký cơ sở ẩm thực | Không có | **X** | Loại; không có tile, route, API |
| B16 | Điểm bán OCOP, Đăng ký điểm bán OCOP | Không có | **X** | Loại |
| B17 | Trợ lý ảo (FAQ) | Có | **H** | Ẩn bằng toggle |
| B18 | Thanh đáy (Trang chủ, Tin tức, Hotline giữa, Thủ tục, Tổ dân phố) + nút nổi Gọi ngay/Phản ánh | Thanh đáy cũ | **U** | Làm lại theo HTML |

## C. Cơ chế Feature Toggle
- Registry khóa tính năng dùng chung (`shared/features.ts`): module → nhóm → chức năng con, trạng thái mặc định `ON` hoặc `HIDDEN`.
- Bảng `FeatureFlag`; seed idempotent không ghi đè lựa chọn đã có; trang **Quản lý tính năng** (SUPER_ADMIN) bật/tắt; API chặn khi tắt (`403 FEATURE_DISABLED`); menu admin và ô Mini App tự lọc theo trạng thái.
- Foodtour, OCOP: **không có trong registry** (không thể kích hoạt thông thường).
- Feature Toggle quyết định "có thuộc phạm vi dùng hay không"; Role/Permission quyết định "ai được dùng" — hai lớp độc lập, đều kiểm tra ở backend.

## D. Giả định & điểm chưa đủ căn cứ (không tự triển khai bừa)
1. "Theo dõi OA", "lượt truy cập", "giờ sử dụng": không có nguồn dữ liệu (Zalo OA/analytics chưa tích hợp) → hiển thị "chưa kết nối".
2. Broadcast gửi tới Zalo OA/ZNS: chưa tích hợp; thông báo hiển thị trong Mini App.
3. Đồng bộ thủ tục từ Cổng Dịch vụ công; tra cứu hồ sơ theo mã: không có API → liên kết ngoài / nhập tay.
4. Ranh giới GIS của tổ dân phố, gán số nhà từng hộ: chưa có dữ liệu → chưa thực hiện.
5. Phản ánh có video (≤1): chưa hỗ trợ video, chỉ ảnh.
6. Xuất báo cáo Word: chưa làm; xuất Excel đã làm.
7. "Tự xóa dữ liệu phản ánh đã đóng sau 24 tháng": có công tắc nhưng cần job chạy định kỳ → thực hiện bằng script `npm run retention` (không tự chạy nền).
8. CSKV phụ trách theo TDP "lấy từ dữ liệu Công an": không có tích hợp; dùng liên kết Cán bộ ⇄ Tổ dân phố nhập tay đã có.
9. Dữ liệu minh họa (tên người, SĐT, số lượng 2.023 người dùng…) trong HTML **không** đưa vào hệ thống thật; chỉ dùng tên địa danh (Hạc Thành, Thanh Hóa, các khu vực, tổ dân phố) và nội dung hướng dẫn.
