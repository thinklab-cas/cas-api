# Mô hình dữ liệu

Triển khai bằng Prisma (`apps/api/prisma/schema.prisma`) trên PostgreSQL 16.

```mermaid
erDiagram
  SiteSetting ||--o{ HomeBanner : "cấu hình"
  Hamlet ||--o{ Citizen : "cư trú"
  Hamlet }o--o{ Officer : "phụ trách"
  FaqCategory ||--o{ Faq : "gồm"
  ReceptionSite ||--o{ ReceptionSchedule : "tại"
  Citizen ||--o{ Feedback : "gửi"
  FeedbackCategory ||--o{ Feedback : "loại"
  Feedback ||--o{ FeedbackAttachment : "ảnh"
  Upload ||--o{ FeedbackAttachment : "tệp"
  NewsCategory ||--o{ News : "gồm"
  AdminUser ||--o{ AuditLog : "thực hiện"
  AdminUser ||--o{ Feedback : "xử lý"
  AdminUser ||--o{ News : "tác giả"
```

| Bảng | Mục đích | Ghi chú |
|---|---|---|
| `SiteSetting` | 1 dòng (id=1): thông tin đơn vị, địa chỉ, giờ làm việc, MXH, tâm bản đồ | `unitType` XA/PHUONG/THI_TRAN |
| `HomeBanner`, `HomeMenuItem`, `UtilityItem` | Cấu hình trang chủ | `sortOrder`, `enabled`, `isComingSoon` |
| `Hamlet` | Tổ dân cư | `isPlaceholder` |
| `Officer` + `OfficerHamlet` | Cảnh sát khu vực (m–n với tổ) | `lat`,`lng`,`geocodeStatus`,`isMock` |
| `FaqCategory`, `Faq` | Trợ lý ảo | `isPlaceholder` |
| `AdminService` | Dịch vụ hành chính | `url`, `qrUrl` (ảnh QR tải lên; nếu trống mini app tự sinh QR từ `url`) |
| `DirectoryEntry` | Cơ cấu tổ chức (danh bạ) | |
| `TimelineEntry` | Lịch sử hình thành | rich-text đã sanitize |
| `ReceptionSite`, `ReceptionSchedule` | Lịch tiếp dân | `kind` REGULAR/LEADER |
| `Citizen` | Tài khoản Zalo + hồ sơ | `zaloId` unique; CCCD mã hóa `nationalIdEnc` + `nationalIdLast4`; `consentAt`, `profileCompletedAt` |
| `FeedbackCategory`, `Feedback`, `FeedbackAttachment` | Phản ánh | mã `PA-yyMMdd-xxxx`; `status` NEW/PROCESSING/REPLIED/CLOSED |
| `NewsCategory`, `News` | Tin tức | `status`, `publishAt`, `isPinned`, `isMock` |
| `AdminUser` | Tài khoản quản trị | `role`, `mustChangePassword`, `failedAttempts`, `lockedUntil`, `refreshTokenHash` |
| `AuditLog` | Nhật ký thao tác | không lưu dữ liệu cá nhân nhạy cảm |
| `Upload` | Tệp tải lên (đã xử lý) | tên ngẫu nhiên, `kind` |
| `GeocodeCache` | Cache geocode | khóa = hash truy vấn |
