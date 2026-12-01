import { z } from 'zod';
import {
  FEEDBACK_STATUSES,
  GEOCODE_STATUSES,
  NEWS_STATUSES,
  ROLES,
  SCHEDULE_KINDS,
  UPLOAD_RULES,
} from './enums';

/* ---------- Helpers ---------- */
export const normalizePhone = (p: string) => p.replace(/[\s.\-()]/g, '');
export const PHONE_RE = /^(0|\+84)\d{8,10}$/;
export const NATIONAL_ID_RE = /^\d{12}$/;
export const maskNationalId = (last4?: string | null) => (last4 ? `********${last4}` : '');

const str = (max = 255) => z.string().trim().max(max);
const req = (max = 255, msg = 'Không được để trống') => z.string().trim().min(1, msg).max(max);
const urlish = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => v === '' || /^(https?:\/\/|\/)/i.test(v), 'Đường dẫn phải bắt đầu bằng http://, https:// hoặc /');
const optUrl = urlish.optional().default('');
const sort = z.coerce.number().int().min(0).max(100000).default(0);
const enabled = z.coerce.boolean().default(true);
/** SĐT: cho phép rỗng ở một số trường; dùng .refine để bắt buộc. */
const phoneAny = z
  .string()
  .trim()
  .transform(normalizePhone)
  .refine((v) => v === '' || PHONE_RE.test(v), 'Số điện thoại không hợp lệ');
const phoneReq = phoneAny.refine((v) => v !== '', 'Vui lòng nhập số điện thoại');
const landlineOrMobile = z
  .string()
  .trim()
  .transform(normalizePhone)
  .refine((v) => v === '' || /^\+?\d{6,13}$/.test(v), 'Số điện thoại không hợp lệ');

/* ---------- Xác thực admin ---------- */
export const loginSchema = z.object({ username: req(60), password: req(200) });
export const passwordRule = z
  .string()
  .min(10, 'Mật khẩu tối thiểu 10 ký tự')
  .max(200)
  .refine((v) => /[a-z]/.test(v) && /[A-Z]/.test(v) && /\d/.test(v), 'Cần có chữ hoa, chữ thường và chữ số');
export const changePasswordSchema = z.object({ currentPassword: req(200), newPassword: passwordRule });
export const adminUserCreateSchema = z.object({
  username: z.string().trim().min(3).max(60).regex(/^[a-zA-Z0-9._-]+$/, 'Chỉ gồm chữ, số, dấu . _ -'),
  fullName: req(120),
  role: z.enum(ROLES),
  password: passwordRule,
});
export const adminUserUpdateSchema = z.object({
  fullName: req(120).optional(),
  role: z.enum(ROLES).optional(),
  active: z.coerce.boolean().optional(),
  password: passwordRule.optional(),
});

/* ---------- Cấu hình & nội dung ---------- */
export const siteSettingSchema = z.object({
  unitType: z.enum(['XA', 'PHUONG', 'THI_TRAN']),
  placeName: req(100),
  address: req(300),
  hotline: req(30),
  slogan: str(200),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Màu dạng #RRGGBB'),
  logoUrl: optUrl,
  workingHours: str(200),
  addressIntro: str(4000).optional().default(''),
  directionsUrl: optUrl,
  facebookUrl: optUrl,
  zaloOaUrl: optUrl,
  mapCenterLat: z.coerce.number().min(-90).max(90),
  mapCenterLng: z.coerce.number().min(-180).max(180),
  mapZoom: z.coerce.number().int().min(3).max(19),
});
export const bannerSchema = z.object({
  title: str(150).default(''),
  imageUrl: urlish.refine((v) => v.length > 0, 'Cần có ảnh'),
  linkUrl: optUrl,
  sortOrder: sort,
  enabled,
});
export const menuItemSchema = z.object({
  label: req(60),
  description: str(120).default(''),
  icon: req(40),
  color: str(20).default('blue'),
  sortOrder: sort,
  enabled,
});
export const utilitySchema = z.object({ label: req(60), icon: req(40), sortOrder: sort, enabled });
export const hamletSchema = z.object({ name: req(100), sortOrder: sort, enabled });
export const directorySchema = z.object({
  title: req(200),
  holderName: str(120).default(''),
  phone: landlineOrMobile.default(''),
  description: str(1000).default(''),
  sortOrder: sort,
  enabled,
});
export const timelineSchema = z.object({
  label: req(120),
  contentHtml: str(100000),
  sortOrder: sort,
  enabled,
});
export const receptionSiteSchema = z.object({
  name: req(150),
  address: str(300).default(''),
  description: str(2000).default(''),
  directionsUrl: optUrl,
  sortOrder: sort,
  enabled,
});
export const officerSchema = z.object({
  fullName: req(120),
  rank: str(60).default(''),
  position: str(120).default('Cán bộ chiến sĩ - Cảnh sát khu vực'),
  phone: phoneReq,
  address: str(300).default(''),
  areaNote: str(300).default(''),
  avatarUrl: optUrl,
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
  geocodeStatus: z.enum(GEOCODE_STATUSES).optional(),
  /** Admin đã bấm “Xác nhận vị trí” — bắt buộc khi địa chỉ/tọa độ thay đổi (xem OfficersService.save) */
  locationConfirmed: z.boolean().optional(),
  hamletIds: z.array(z.coerce.number().int()).default([]),
  sortOrder: sort,
  enabled,
});
export const faqCategorySchema = z.object({ name: req(100), icon: str(40).default('help-circle'), sortOrder: sort, enabled });
export const faqSchema = z.object({
  categoryId: z.coerce.number().int(),
  question: req(300),
  answerHtml: req(10000),
  sortOrder: sort,
  enabled,
});
export const adminServiceSchema = z.object({
  name: req(250),
  icon: str(40).default('file-text'),
  color: str(20).default('green'),
  summary: str(400).default(''),
  description: str(10000).default(''),
  url: optUrl,
  qrUrl: optUrl,
  attachmentName: str(200).default(''),
  attachmentUrl: optUrl,
  sortOrder: sort,
  enabled,
});
const time = z.string().trim().max(120);
export const receptionScheduleSchema = z
  .object({
    kind: z.enum(SCHEDULE_KINDS),
    title: req(200),
    content: str(3000).default(''),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    daysText: str(120).default(''),
    timeText: time.refine((v) => v.length > 0, 'Nhập khung giờ, ví dụ 08:00 - 10:30'),
    leaderName: str(120).default(''),
    leaderTitle: str(120).default(''),
    siteId: z.coerce.number().int().nullable().optional(),
    enabled,
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'LEADER' && !v.date) ctx.addIssue({ code: 'custom', path: ['date'], message: 'Lịch lãnh đạo cần chọn ngày tiếp' });
    if (v.kind === 'REGULAR' && !v.daysText) ctx.addIssue({ code: 'custom', path: ['daysText'], message: 'Nhập ngày tiếp, ví dụ Thứ 2 - Thứ 6' });
  });
export const feedbackCategorySchema = z.object({ name: req(100), sortOrder: sort, enabled });
export const newsCategorySchema = z.object({ name: req(100), sortOrder: sort, enabled });
export const newsSchema = z.object({
  categoryId: z.coerce.number().int(),
  title: req(250),
  summary: str(500).default(''),
  contentHtml: str(200000).default(''),
  coverUrl: optUrl,
  status: z.enum(NEWS_STATUSES).default('DRAFT'),
  isPinned: z.coerce.boolean().default(false),
  publishAt: z.string().datetime().nullable().optional(),
});

/* ---------- Người dân (mini app) ---------- */
export const zaloLoginSchema = z.object({ accessToken: req(4000), name: str(120).optional(), avatar: urlish.optional() });
export const hamletSelectSchema = z.object({ hamletId: z.coerce.number().int({ message: 'Vui lòng chọn tổ dân cư' }) });
export const citizenProfileSchema = z.object({
  fullName: req(120, 'Vui lòng nhập họ và tên'),
  phone: phoneReq,
  nationalId: z.string().trim().regex(NATIONAL_ID_RE, 'Số CCCD gồm 12 chữ số'),
  hamletId: z.coerce.number().int({ message: 'Vui lòng chọn tổ dân cư' }),
  address: req(300, 'Vui lòng nhập địa chỉ'),
  consent: z.literal(true, { errorMap: () => ({ message: 'Cần đồng ý để chúng tôi xử lý thông tin' }) }),
});
export const feedbackCreateSchema = z.object({
  title: req(200, 'Vui lòng nhập tiêu đề'),
  categoryId: z.coerce.number().int().nullable().optional(),
  content: req(5000, 'Vui lòng mô tả nội dung'),
  location: req(300, 'Vui lòng nhập địa điểm'),
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
  isAnonymous: z.coerce.boolean().default(true),
  uploadIds: z.array(z.coerce.number().int()).max(UPLOAD_RULES.maxFiles, `Tối đa ${UPLOAD_RULES.maxFiles} ảnh`).default([]),
});
export const feedbackUpdateSchema = z.object({
  status: z.enum(FEEDBACK_STATUSES).optional(),
  internalNote: str(3000).optional(),
  replyContent: str(5000).optional(),
});
