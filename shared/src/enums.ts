export const ROLES = ['SUPER_ADMIN', 'ADMIN', 'EDITOR', 'HANDLER'] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: 'Quản trị kỹ thuật',
  ADMIN: 'Quản trị đơn vị',
  EDITOR: 'Biên tập nội dung',
  HANDLER: 'Xử lý phản ánh',
};

export const FEEDBACK_STATUSES = ['NEW', 'PROCESSING', 'REPLIED', 'CLOSED'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
export const FEEDBACK_STATUS_LABEL: Record<FeedbackStatus, string> = {
  NEW: 'Mới',
  PROCESSING: 'Đang xử lý',
  REPLIED: 'Đã trả lời',
  CLOSED: 'Đã đóng',
};
/** Chuyển trạng thái hợp lệ. */
export const FEEDBACK_TRANSITIONS: Record<FeedbackStatus, FeedbackStatus[]> = {
  NEW: ['PROCESSING', 'REPLIED', 'CLOSED'],
  PROCESSING: ['REPLIED', 'CLOSED'],
  REPLIED: ['PROCESSING', 'CLOSED'],
  CLOSED: ['PROCESSING'],
};

export const NEWS_STATUSES = ['DRAFT', 'PUBLISHED'] as const;
export type NewsStatus = (typeof NEWS_STATUSES)[number];

export const SCHEDULE_KINDS = ['LEADER', 'REGULAR'] as const;
export type ScheduleKind = (typeof SCHEDULE_KINDS)[number];

export const GEOCODE_STATUSES = ['OK', 'MANUAL', 'FAILED', 'PENDING'] as const;
export type GeocodeStatus = (typeof GEOCODE_STATUSES)[number];

/** Khóa các ô chức năng trang chủ (tương ứng route mini app). */
export const MENU_KEYS = [
  'officers',
  'assistant',
  'services',
  'portal',
  'reception',
  'feedback',
] as const;
export type MenuKey = (typeof MENU_KEYS)[number];

export const UPLOAD_RULES = {
  maxFiles: 5,
  maxBytes: 5 * 1024 * 1024,
  allowedMime: ['image/jpeg', 'image/png', 'image/webp'] as const,
};

export const PROFILE_INCOMPLETE_CODE = 'PROFILE_INCOMPLETE';

export const HOME_MENU_DEFAULT_LABELS = 'Cảnh sát khu vực · Trợ lý ảo CAND · Dịch vụ hành chính · Cổng thông tin số · Lịch tiếp dân · Phản ánh góp ý';
export const COMING_SOON_TEXT = 'Tính năng đang phát triển';

/** Nhóm quyền theo chức năng (backend kiểm soát; admin chỉ dùng để ẩn menu). */
export const ADMIN_PERMISSIONS: Record<'settings' | 'content' | 'feedback' | 'citizens' | 'users' | 'audit', Role[]> = {
  settings: ['SUPER_ADMIN', 'ADMIN'],
  content: ['SUPER_ADMIN', 'ADMIN', 'EDITOR'],
  feedback: ['SUPER_ADMIN', 'ADMIN', 'HANDLER'],
  citizens: ['SUPER_ADMIN', 'ADMIN', 'HANDLER'],
  users: ['SUPER_ADMIN', 'ADMIN'],
  audit: ['SUPER_ADMIN', 'ADMIN'],
};
