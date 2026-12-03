/**
 * Ma trận quyền: module × hành động. Lưu ở bảng RoleDef.permissions = { module: [actions] }.
 * Backend kiểm tra bằng @Can(module, action); SUPER_ADMIN luôn toàn quyền.
 */
export const PERM_ACTIONS = ['view', 'create', 'edit', 'approve', 'export'] as const;
export type PermAction = (typeof PERM_ACTIONS)[number];
export const PERM_ACTION_LABEL: Record<PermAction, string> = { view: 'Xem', create: 'Thêm', edit: 'Sửa', approve: 'Duyệt/Phân công', export: 'Xuất dữ liệu' };

export interface PermModule { key: string; label: string; group: string }
export const PERM_MODULES: PermModule[] = [
  { key: 'dashboard', label: 'Tổng quan', group: 'Điều hành' },
  { key: 'report_area', label: 'Phản ánh lĩnh vực & địa bàn', group: 'Điều hành' },
  { key: 'report_hamlet', label: 'Báo cáo tổ dân phố', group: 'Điều hành' },
  { key: 'report_users', label: 'Người dùng MiniApp', group: 'Điều hành' },
  { key: 'news', label: 'Tin tức', group: 'Tương tác người dân' },
  { key: 'feedback', label: 'Phản ánh', group: 'Tương tác người dân' },
  { key: 'reception', label: 'Lịch tiếp dân', group: 'Tương tác người dân' },
  { key: 'procedures', label: 'Thủ tục hành chính', group: 'Tương tác người dân' },
  { key: 'ratings', label: 'Ý kiến & đánh giá', group: 'Tương tác người dân' },
  { key: 'pledges', label: 'Cam kết', group: 'Tương tác người dân' },
  { key: 'tasks', label: 'Quản lý nhiệm vụ', group: 'Tương tác người dân' },
  { key: 'broadcast', label: 'Thông báo Broadcast', group: 'Tương tác người dân' },
  { key: 'officers', label: 'Cảnh sát khu vực', group: 'An ninh trật tự' },
  { key: 'hotlines', label: 'Đường dây nóng', group: 'An ninh trật tự' },
  { key: 'legal', label: 'Phổ biến pháp luật', group: 'An ninh trật tự' },
  { key: 'culture', label: 'Văn hóa – Du lịch', group: 'Khám phá Hạc Thành' },
  { key: 'hamlets', label: 'Tổ dân phố', group: 'Địa bàn & tổ chức' },
  { key: 'map', label: 'Bản đồ khu vực', group: 'Địa bàn & tổ chức' },
  { key: 'about', label: 'Giới thiệu phường', group: 'Địa bàn & tổ chức' },
  { key: 'accounts', label: 'Tài khoản & phân quyền', group: 'Hệ thống' },
  { key: 'audit', label: 'Lịch sử hoạt động', group: 'Hệ thống' },
  { key: 'settings', label: 'Cài đặt', group: 'Hệ thống' },
  // Tính năng cũ (khóa quyền vẫn tồn tại để bật lại)
  { key: 'faq', label: 'Trợ lý ảo (cũ)', group: 'Tính năng cũ' },
  { key: 'timeline', label: 'Lịch sử hình thành (cũ)', group: 'Tính năng cũ' },
  { key: 'banners', label: 'Banner (cũ)', group: 'Tính năng cũ' },
  { key: 'utilities', label: 'Tiện ích (cũ)', group: 'Tính năng cũ' },
  { key: 'citizens', label: 'Người dân (cũ)', group: 'Tính năng cũ' },
];
export type Perms = Record<string, PermAction[]>;
const all = (...a: PermAction[]) => a;
const FULL: PermAction[] = ['view', 'create', 'edit', 'approve', 'export'];
const RW: PermAction[] = ['view', 'create', 'edit'];
const mods = (keys: string[], acts: PermAction[]): Perms => Object.fromEntries(keys.map((k) => [k, acts]));
const merge = (...p: Perms[]): Perms => Object.assign({}, ...p);
const ALL_KEYS = PERM_MODULES.map((m) => m.key);
const LEGACY = ['faq', 'timeline', 'banners', 'utilities', 'citizens'];
const CORE = ALL_KEYS.filter((k) => !LEGACY.includes(k));

export interface RolePreset { key: string; name: string; description: string; scope: 'ALL' | 'HAMLET'; legacyRole: 'ADMIN' | 'EDITOR' | 'HANDLER'; permissions: Perms }
/** Vai trò hệ thống (mặc định, sửa được ma trận). Ba vai trò đầu tương ứng 4 vai trò enum của bản cũ. */
export const ROLE_PRESETS: RolePreset[] = [
  { key: 'leader', name: 'Lãnh đạo UBND', description: 'Xem toàn bộ, duyệt/phân công; xuất dữ liệu phản ánh', scope: 'ALL', legacyRole: 'ADMIN',
    permissions: merge(mods(CORE, all('view', 'create', 'edit', 'approve')), { feedback: FULL, accounts: ['view'], settings: ['view'] }) },
  { key: 'office', name: 'Văn phòng UBND', description: 'Điều phối phản ánh, nhiệm vụ, lịch tiếp dân, thông báo', scope: 'ALL', legacyRole: 'ADMIN',
    permissions: merge(mods(['dashboard', 'report_area', 'report_hamlet', 'report_users', 'audit'], ['view']),
      mods(['feedback', 'tasks', 'reception', 'procedures', 'broadcast'], FULL), mods(['ratings', 'pledges', 'hamlets', 'map', 'officers', 'about', 'hotlines', 'news', 'culture', 'legal'], ['view', 'edit', 'create'])) },
  { key: 'specialist', name: 'Cán bộ chuyên môn', description: 'Xử lý phản ánh, nhiệm vụ, hỏi đáp thủ tục thuộc chuyên môn', scope: 'ALL', legacyRole: 'HANDLER',
    permissions: merge(mods(['dashboard', 'map', 'hamlets', 'ratings'], ['view']), { feedback: ['view', 'edit', 'approve'], tasks: ['view', 'edit'], procedures: ['view', 'edit'], reception: ['view', 'edit', 'approve'] }) },
  { key: 'hamlet_head', name: 'Tổ trưởng tổ dân phố', description: 'Chỉ thấy phản ánh và nhiệm vụ của tổ dân phố mình', scope: 'HAMLET', legacyRole: 'HANDLER',
    permissions: { dashboard: ['view'], feedback: ['view', 'edit'], tasks: ['view', 'edit'], broadcast: ['view'], hamlets: ['view'] } },
  { key: 'urban_team', name: 'Đội trật tự đô thị', description: 'Nhận phản ánh trật tự đô thị được giao', scope: 'ALL', legacyRole: 'HANDLER',
    permissions: { dashboard: ['view'], feedback: ['view', 'edit'], tasks: ['view', 'edit'], map: ['view'] } },
  { key: 'editor_news', name: 'Biên tập tin tức', description: 'Soạn, sửa, duyệt tin tức và nội dung truyền thông', scope: 'ALL', legacyRole: 'EDITOR',
    permissions: merge({ dashboard: ['view'] }, mods(['news', 'culture', 'legal', 'about'], ['view', 'create', 'edit', 'approve'])) },
  // Vai trò của bản Công an số cũ — giữ nguyên quyền để không phá dữ liệu/tài khoản đã có
  { key: 'admin', name: 'Quản trị đơn vị', description: 'Toàn quyền nghiệp vụ (trừ quản lý tính năng)', scope: 'ALL', legacyRole: 'ADMIN',
    permissions: mods(ALL_KEYS, FULL) },
  { key: 'editor', name: 'Biên tập nội dung', description: 'Quản lý nội dung hiển thị trên Mini App', scope: 'ALL', legacyRole: 'EDITOR',
    permissions: merge({ dashboard: ['view'] }, mods(['news', 'faq', 'procedures', 'about', 'reception', 'banners', 'timeline', 'culture', 'legal', 'hotlines', 'pledges'], FULL.slice(0, 4))) },
  { key: 'handler', name: 'Xử lý phản ánh', description: 'Tiếp nhận và xử lý phản ánh', scope: 'ALL', legacyRole: 'HANDLER',
    permissions: merge({ dashboard: ['view'], feedback: ['view', 'edit', 'approve', 'export'] }, mods(['citizens'], ['view', 'export'])) },
];
export const LEGACY_ROLE_PRESET: Record<string, string> = { ADMIN: 'admin', EDITOR: 'editor', HANDLER: 'handler' };
export function can(perms: Perms | undefined, module: string, action: PermAction): boolean {
  return !!perms?.[module]?.includes(action);
}
void RW;
