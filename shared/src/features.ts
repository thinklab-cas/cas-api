/**
 * REGISTRY TÍNH NĂNG (Feature Toggle) — nguồn sự thật dùng chung cho API, Admin và Mini App.
 * - Mỗi khóa tương ứng một bản ghi `FeatureFlag` (bật/tắt do SUPER_ADMIN, trang "Quản lý tính năng hệ thống").
 * - `defaultState: 'ON'`  = thuộc phạm vi bộ HTML pitching Trường Lâm Số, bật mặc định.
 *   `defaultState: 'HIDDEN'` = tính năng của bản Công an số cũ, KHÔNG nằm trong pitching mới: ẩn mặc định, không xóa, kích hoạt lại được.
 * - Foodtour, OCOP: bị loại khỏi phạm vi, CỐ Ý không có trong registry.
 * - `locked`: lõi hệ thống, không cho tắt.
 * Feature Toggle quyết định "có thuộc phạm vi sử dụng hay không"; Role/Permission (permissions.ts) quyết định "ai được dùng".
 */
export type FeatureState = 'ON' | 'HIDDEN';
export interface FeatureDef {
  key: string;
  label: string;
  description: string;
  /** khóa cha (chức năng con) */
  parent?: string;
  /** nhóm hiển thị ở trang quản lý */
  group: string;
  defaultState: FeatureState;
  locked?: boolean;
  /** nơi tính năng xuất hiện */
  surfaces: ('admin' | 'api' | 'mini')[];
}

const F = (key: string, label: string, description: string, group: string, surfaces: FeatureDef['surfaces'], extra: Partial<FeatureDef> = {}): FeatureDef =>
  ({ key, label, description, group, surfaces, defaultState: 'ON', ...extra });

export const FEATURE_GROUPS = ['Điều hành', 'Tương tác người dân', 'An ninh trật tự', 'Khám phá Trường Lâm', 'Địa bàn & tổ chức', 'Hệ thống', 'Tính năng cũ (ẩn mặc định)'] as const;

export const FEATURES: FeatureDef[] = [
  // ----- Điều hành
  F('dashboard', 'Tổng quan', 'Trung tâm điều hành: KPI, biểu đồ, cảnh báo, nhắc việc', 'Điều hành', ['admin', 'api'], { locked: true }),
  F('report_area', 'Phản ánh theo lĩnh vực & địa bàn', 'Ma trận lĩnh vực × tổ dân phố, xuất Excel', 'Điều hành', ['admin', 'api']),
  F('report_hamlet', 'Báo cáo tổ dân phố', 'Hiệu quả theo từng tổ: người dùng, phản ánh, xử lý', 'Điều hành', ['admin', 'api']),
  F('report_users', 'Người dùng MiniApp', 'Thống kê tổng hợp, không hiển thị dữ liệu định danh', 'Điều hành', ['admin', 'api']),
  // ----- Tương tác người dân
  F('news', 'Tin tức', 'Bài viết hiển thị trên Mini App', 'Tương tác người dân', ['admin', 'api', 'mini']),
  F('feedback', 'Phản ánh', 'Tiếp nhận, phân công, xử lý, phản hồi người dân', 'Tương tác người dân', ['admin', 'api', 'mini']),
  F('feedback.sla', 'Thời hạn xử lý & leo thang', 'Thiết lập SLA theo lĩnh vực, cảnh báo quá hạn, leo thang', 'Tương tác người dân', ['admin', 'api'], { parent: 'feedback' }),
  F('feedback.rating', 'Đánh giá sau xử lý', 'Người dân chấm sao sau khi nhận phản hồi', 'Tương tác người dân', ['admin', 'api', 'mini'], { parent: 'feedback' }),
  F('reception', 'Lịch tiếp dân', 'Lịch tiếp dân UBND / Công an, lãnh đạo tiếp dân định kỳ', 'Tương tác người dân', ['admin', 'api', 'mini']),
  F('reception.appointments', 'Đặt lịch hẹn', 'Người dân đặt lịch hẹn qua Mini App, cán bộ xác nhận', 'Tương tác người dân', ['admin', 'api', 'mini'], { parent: 'reception' }),
  F('procedures', 'Thủ tục hành chính', 'Danh mục thủ tục hiển thị trên Mini App', 'Tương tác người dân', ['admin', 'api', 'mini']),
  F('procedures.qa', 'Hỏi đáp dịch vụ công', 'Người dân đặt câu hỏi, cán bộ trả lời', 'Tương tác người dân', ['admin', 'api', 'mini'], { parent: 'procedures' }),
  F('ratings', 'Ý kiến & đánh giá', 'Mức độ hài lòng của người dân', 'Tương tác người dân', ['admin', 'api', 'mini']),
  F('pledges', 'Cam kết', 'Mẫu cam kết và bản ký của người dân, hộ kinh doanh', 'Tương tác người dân', ['admin', 'api', 'mini']),
  F('tasks', 'Quản lý nhiệm vụ', 'Nhiệm vụ giao cho tổ dân phố và cán bộ', 'Tương tác người dân', ['admin', 'api']),
  F('broadcast', 'Thông báo Broadcast', 'Gửi thông báo toàn xã hoặc theo tổ dân phố', 'Tương tác người dân', ['admin', 'api', 'mini']),
  // ----- An ninh trật tự
  F('officers', 'Cảnh sát khu vực', 'Bản đồ, danh sách và liên hệ cán bộ CSKV', 'An ninh trật tự', ['admin', 'api', 'mini']),
  F('hotlines', 'Đường dây nóng', 'Số điện thoại trực ban và khẩn cấp', 'An ninh trật tự', ['admin', 'api', 'mini']),
  F('legal', 'Phổ biến pháp luật', 'Văn bản, cảnh báo, hướng dẫn', 'An ninh trật tự', ['admin', 'api', 'mini']),
  // ----- Khám phá
  F('culture', 'Văn hóa – Du lịch', 'Di tích, công viên, lễ hội, sự kiện', 'Khám phá Trường Lâm', ['admin', 'api', 'mini'], { defaultState: 'HIDDEN' }),
  // ----- Địa bàn & tổ chức
  F('hamlets', 'Tổ dân phố', 'Danh sách tổ, tổ trưởng, CSKV phụ trách, số hộ', 'Địa bàn & tổ chức', ['admin', 'api', 'mini']),
  F('map', 'Bản đồ khu vực', 'Bản đồ điểm phản ánh theo lĩnh vực', 'Địa bàn & tổ chức', ['admin', 'api']),
  F('about', 'Giới thiệu xã', 'Bộ máy, số liệu, liên hệ', 'Địa bàn & tổ chức', ['admin', 'api', 'mini']),
  // ----- Hệ thống
  F('accounts', 'Tài khoản & phân quyền', 'Vai trò và ma trận quyền', 'Hệ thống', ['admin', 'api'], { locked: true }),
  F('audit', 'Lịch sử hoạt động', 'Nhật ký thao tác, xem dữ liệu cá nhân, xuất dữ liệu', 'Hệ thống', ['admin', 'api'], { locked: true }),
  F('settings', 'Cài đặt & cấu hình đơn vị', 'Thông tin đơn vị, thời hạn xử lý, bảo vệ dữ liệu', 'Hệ thống', ['admin', 'api'], { locked: true }),
  F('features', 'Quản lý tính năng hệ thống', 'Bật/tắt module (chỉ SUPER_ADMIN)', 'Hệ thống', ['admin', 'api'], { locked: true }),
  // ----- Tính năng cũ (Công an số): giữ lại, ẩn mặc định
  F('faq', 'Trợ lý ảo (FAQ)', 'Hỏi đáp theo lĩnh vực của bản Công an số cũ', 'Tính năng cũ (ẩn mặc định)', ['admin', 'api', 'mini'], { defaultState: 'HIDDEN' }),
  F('timeline', 'Lịch sử hình thành', 'Mốc lịch sử đơn vị (Cổng thông tin số cũ)', 'Tính năng cũ (ẩn mặc định)', ['admin', 'api', 'mini'], { defaultState: 'HIDDEN' }),
  F('banners', 'Banner trang chủ', 'Slider banner của giao diện cũ', 'Tính năng cũ (ẩn mặc định)', ['admin', 'api', 'mini'], { defaultState: 'HIDDEN' }),
  F('utilities', 'Tiện ích trang chủ', 'Khối tiện ích của giao diện cũ', 'Tính năng cũ (ẩn mặc định)', ['admin', 'api', 'mini'], { defaultState: 'HIDDEN' }),
  F('citizens', 'Danh sách người dân (có thông tin cá nhân)', 'Màn "Người dân" của bản cũ (SĐT, CCCD che, xuất Excel)', 'Tính năng cũ (ẩn mặc định)', ['admin', 'api'], { defaultState: 'HIDDEN' }),
  F('citizen_profile_gate', 'Bắt buộc hồ sơ cá nhân + CCCD khi phản ánh', 'Hành vi cũ: thu CCCD, yêu cầu đồng ý xử lý dữ liệu trước khi gửi phản ánh. Pitching mới KHÔNG thu CCCD.', 'Tính năng cũ (ẩn mặc định)', ['api', 'mini'], { defaultState: 'HIDDEN' }),
];

export const FEATURE_MAP: Record<string, FeatureDef> = Object.fromEntries(FEATURES.map((f) => [f.key, f]));
export const featureDefault = (key: string): boolean => FEATURE_MAP[key]?.defaultState === 'ON';
/** Tính năng cha tắt thì con cũng coi như tắt. */
export function isFeatureOn(flags: Record<string, boolean>, key: string): boolean {
  const def = FEATURE_MAP[key];
  if (!def) return false;
  if (def.locked) return true;
  const own = key in flags ? flags[key] : def.defaultState === 'ON';
  return own && (!def.parent || isFeatureOn(flags, def.parent));
}
