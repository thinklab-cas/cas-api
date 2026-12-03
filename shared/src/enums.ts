export const ROLES = ['SUPER_ADMIN', 'ADMIN', 'EDITOR', 'HANDLER'] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: 'Quản trị kỹ thuật',
  ADMIN: 'Quản trị đơn vị',
  EDITOR: 'Biên tập nội dung',
  HANDLER: 'Xử lý phản ánh',
};

export const FEEDBACK_STATUSES = ['NEW', 'RECEIVED', 'PROCESSING', 'WAITING_REPLY', 'REPLIED', 'CLOSED'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
export const FEEDBACK_STATUS_LABEL: Record<FeedbackStatus, string> = {
  NEW: 'Chờ tiếp nhận',
  RECEIVED: 'Đã tiếp nhận',
  PROCESSING: 'Đang xử lý',
  WAITING_REPLY: 'Chờ phản hồi',
  REPLIED: 'Hoàn thành',
  CLOSED: 'Đã đóng',
};
/** Màu hiển thị theo trạng thái (admin). */
export const FEEDBACK_STATUS_COLOR: Record<FeedbackStatus, string> = { NEW: 'amber', RECEIVED: 'blue', PROCESSING: 'purple', WAITING_REPLY: 'teal', REPLIED: 'green', CLOSED: 'default' };
/** Chuyển trạng thái hợp lệ (Hoàn thành = REPLIED, bắt buộc có nội dung phản hồi). */
export const FEEDBACK_TRANSITIONS: Record<FeedbackStatus, FeedbackStatus[]> = {
  NEW: ['RECEIVED', 'PROCESSING', 'CLOSED'],
  RECEIVED: ['PROCESSING', 'CLOSED'],
  PROCESSING: ['WAITING_REPLY', 'REPLIED', 'CLOSED'],
  WAITING_REPLY: ['PROCESSING', 'REPLIED', 'CLOSED'],
  REPLIED: ['PROCESSING', 'CLOSED'],
  CLOSED: ['PROCESSING'],
};
/** Trạng thái chưa kết thúc (còn tính hạn xử lý). */
export const FEEDBACK_OPEN: FeedbackStatus[] = ['NEW', 'RECEIVED', 'PROCESSING', 'WAITING_REPLY'];
/** 4 bước hiển thị cho người dân (Mini App). */
export const CITIZEN_STEP: Record<FeedbackStatus, number> = { NEW: 0, RECEIVED: 1, PROCESSING: 3, WAITING_REPLY: 3, REPLIED: 4, CLOSED: 4 };
export const CITIZEN_STEP_LABEL = ['Đã gửi', 'Đã tiếp nhận', 'Đã chuyển xử lý', 'Đang xử lý', 'Đã hoàn thành'];

export const PRIORITIES = ['NORMAL', 'PRIORITY', 'URGENT'] as const;
export type PriorityLevel = (typeof PRIORITIES)[number];
export const PRIORITY_LABEL: Record<PriorityLevel, string> = { NORMAL: 'Bình thường', PRIORITY: 'Ưu tiên', URGENT: 'Khẩn' };

export const NEWS_STATUSES = ['DRAFT', 'PUBLISHED'] as const;
export type NewsStatus = (typeof NEWS_STATUSES)[number];

export const SCHEDULE_KINDS = ['LEADER', 'REGULAR'] as const;
export type ScheduleKind = (typeof SCHEDULE_KINDS)[number];

export const GEOCODE_STATUSES = ['OK', 'MANUAL', 'FAILED', 'PENDING'] as const;
export type GeocodeStatus = (typeof GEOCODE_STATUSES)[number];

/** Khóa các ô chức năng trang chủ (trùng khóa FeatureFlag/route mini app). */
export const MENU_KEYS = [
  'procedures', 'reception', 'broadcast', 'ratings', 'officers', 'hotlines', 'pledges', 'legal',
  'hamlets', 'feedback', 'culture', 'about', 'faq',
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
