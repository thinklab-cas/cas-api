# 06 — Hướng dẫn đưa Mini App lên Zalo

> ⚠ **Chưa thử trên Zalo thật** (thiếu App ID). Mã đã bám API `zmp-sdk`, nhưng các điểm đánh dấu “Cần kiểm tra” bên dưới phải thử khi có App ID. Tham khảo tài liệu hiện hành tại https://mini.zalo.me/docs/ và https://developers.zalo.me/ (quy trình/phí có thể thay đổi — chi phí đăng ký/duyệt nằm ngoài báo giá).

## 1. Điều kiện
1. Tài khoản Zalo của đại diện Công an xã; đăng ký tại **Zalo Developers** (developers.zalo.me), tạo **Ứng dụng** → lấy **App ID**.
2. Tạo **Mini App** trong Zalo Mini App Studio (mini.zalo.me); liên kết với Zalo OA nếu Zalo yêu cầu.
3. API phải chạy ở **HTTPS có tên miền** (ví dụ `https://cong-an-so.ten-xa.vn`), `CORS_ORIGINS` gồm `https://h5.zdn.vn` và `zbrowser://h5.zdn.vn`.

## 2. Cấu hình mã nguồn
`apps/mini-app/.env.production`:
```
VITE_API_BASE=https://cong-an-so.ten-xa.vn
VITE_ZALO_MOCK=false
VITE_MAP_TILE_URL=<nhà cung cấp tile có hợp đồng — xem A-18>
```
Trên API: `ZALO_MOCK=false` (bắt buộc). Xác minh người dân bằng **Zalo access token** (`getAccessToken` của SDK → `POST /api/auth/zalo` → backend gọi Zalo Graph API).

## 3. Build và triển khai (đã tích hợp `zmp-vite-plugin`)
Dự án dùng plugin chính thức của Zalo: `npm run build -w @cas/mini-app` xuất ra thư mục **`www`** và tự sinh `www/app-config.json` (listCSS/listSyncJS) mà `zmp deploy` yêu cầu. Khi `zmp deploy` hỏi *"This is not a ZMP Project"* chọn **Deploy your existing project**, *dist folder* nhập **`www`**. Hoặc chạy `npm run deploy:dev -w @cas/mini-app` (chế độ Development) / `deploy:testing`.

> ⚠ Không tạo `app-config.json` ở thư mục gốc `apps/mini-app`: `zmp deploy` đọc file đó trước, nếu rỗng sẽ báo “No asset defined”. Cấu hình `app` nằm trong `vite.config.ts`; plugin tự sinh `www/app-config.json` đầy đủ.

Cách cũ (tham khảo):
Dự án dùng cấu trúc ZMP (`app-config.json`, `src/`, Vite + React). Khuyến nghị:
```bash
npm i -g zmp-cli
cd apps/mini-app
zmp login          # đăng nhập bằng tài khoản Zalo Developers
zmp deploy         # đóng gói và tải lên Mini App đã tạo (nhập App ID/Mini App ID khi được hỏi)
```
Nếu `zmp deploy` yêu cầu cấu trúc template chính thức (ví dụ `zmp-vite-plugin`, `zmp-ui`), tạo project mẫu bằng `zmp create` rồi chép `src/`, `index.html`, `app-config.json` vào — **Cần kiểm tra**. Mã đã tách riêng lớp SDK ở `src/lib/zalo.ts` nên chỉ phải chỉnh một tệp.

## 4. Gửi duyệt
1. Điền thông tin, logo/icon (xem `docs/ASSETS-TODO.md`), mô tả, chính sách quyền riêng tư (xem `docs/SECURITY.md`).
2. Khai báo domain API trong cấu hình “Domain được phép gọi” (nếu Zalo yêu cầu).
3. Quyền sử dụng: ứng dụng chỉ cần định danh Zalo (access token). Không xin quyền số điện thoại (A-14).
4. Gửi duyệt; thời gian duyệt do Zalo quyết định.

## 5. Các điểm Cần kiểm tra trên Zalo thật
| Điểm | Mã liên quan | Dự phòng |
|---|---|---|
| `getAccessToken` | `lib/zalo.ts` | — |
| `openPhone` (gọi điện) | `callPhone` | `tel:` |
| `openWebview` (mở link ngoài) | `openLink` | `window.open` |
| `chooseImage` (chọn ảnh, trả về `tempFiles`/`filePaths`) | `pickImages` | hộp chọn tệp |
| Định vị: dùng `navigator.geolocation` (cần xác nhận webview Zalo hỗ trợ; nếu không dùng API `getLocation` của SDK + giải mã token ở backend) | `getPosition` | người dân bỏ qua (tùy chọn) |
| Bản đồ: tile OSM công cộng chỉ nên dùng thử | `OfficersPage` | đổi `VITE_MAP_TILE_URL` |
| Thanh tiêu đề/nút capsule Zalo che góc phải | `AppBar` (đã chừa 104px) | — |

## 6. Test nhanh trên điện thoại (chế độ thật)
Mã nguồn **mặc định là chế độ thật** (`ZALO_MOCK=false`, `VITE_ZALO_MOCK=false`): đăng nhập bằng tài khoản Zalo, không có đường tắt giả lập.
1. **API công khai bằng HTTPS** (một trong hai):
   - Máy chủ Thinklabs: làm theo `docs/04` (Caddy tự cấp HTTPS) → `https://<DOMAIN>`.
   - Thử nhanh từ máy bạn: `./run-all.sh` rồi mở tunnel tới cổng 3000, ví dụ `cloudflared tunnel --url http://localhost:3000` (hoặc `ngrok http 3000`) → có URL `https://xxxx.trycloudflare.com`.
2. Điền `apps/mini-app/.env.production`: `VITE_API_BASE=<URL API ở bước 1>`, giữ `VITE_ZALO_MOCK=false`.
3. Trên API đặt `CORS_ORIGINS` gồm origin của Mini App (mặc định đã có `https://h5.zdn.vn`, `zbrowser://h5.zdn.vn`). Nếu khi chạy trên điện thoại gọi API bị lỗi CORS, xem origin trong log lỗi và thêm vào `CORS_ORIGINS`.
4. Build/đẩy lên Zalo (mục 3), mở bằng Zalo trên điện thoại: lần đầu Zalo hỏi quyền chia sẻ thông tin → chọn **Cho phép** → app hỏi chọn tổ dân cư (**chỉ một lần**) → các lần sau vào thẳng trang chủ.

### Thông tin được lưu theo Zalo ID như thế nào
- Mỗi lần mở app: lấy Zalo access token → `POST /api/auth/zalo` → backend gọi Zalo Graph API xác minh và lấy `zaloId` → tạo/cập nhật `Citizen` theo `zaloId` (không tạo trùng) → cấp JWT cho phiên đó.
- Tổ dân cư đã chọn và hồ sơ cá nhân (họ tên, SĐT, CCCD mã hóa, địa chỉ, đồng ý xử lý dữ liệu) lưu ở máy chủ gắn với `zaloId`. Mở lại app, đổi/xóa dữ liệu trình duyệt, hay đổi điện thoại (cùng tài khoản Zalo) đều **không phải nhập/chọn lại**.
- Có test e2e: `Lưu thông tin theo Zalo ID` (đăng nhập lại → không hỏi lại tổ dân cư, hồ sơ còn nguyên, không tạo bản ghi trùng).

## 7. Chạy thử bằng trình duyệt máy tính (chỉ cho dev, không dùng khi deploy)
`MOCK=1 ./run-all.sh` (đặt `ZALO_MOCK=true` cho API và `VITE_ZALO_MOCK=true` cho mini app) → mở `http://localhost:5174`. Mỗi trình duyệt là một “người dân thử”. API **từ chối khởi động** nếu `ZALO_MOCK=true` khi `NODE_ENV=production`.
