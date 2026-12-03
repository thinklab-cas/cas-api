import { z } from 'zod';
import {
  PRIORITIES,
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
  role: z.enum(ROLES).optional(),
  roleDefId: z.coerce.number().int().optional(),
  hamletId: z.coerce.number().int().nullable().optional(),
  password: passwordRule,
});
export const adminUserUpdateSchema = z.object({
  fullName: req(120).optional(),
  role: z.enum(ROLES).optional(),
  roleDefId: z.coerce.number().int().optional(),
  hamletId: z.coerce.number().int().nullable().optional(),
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
  receiveHours: z.coerce.number().int().min(1).max(72).default(4),
  escalateTo: str(200).default('Báo lãnh đạo UBND phường'),
  privacy: z.object({
    anonymousAllowed: z.boolean().default(true),
    maskPhone: z.boolean().default(true),
    logViews: z.boolean().default(true),
    retentionEnabled: z.boolean().default(false),
    retentionMonths: z.coerce.number().int().min(6).max(120).default(24),
  }).default({}),
  facts: z.object({
    population: str(40).default(''),
    area: str(40).default(''),
    areaCount: str(40).default(''),
    policePoints: str(40).default(''),
    intro: str(2000).default(''),
  }).default({}),
  dvcUrl: optUrl,
  dvcLookupUrl: optUrl,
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
  section: z.enum(['services', 'security', 'explore', 'hidden']).default('services'),
  description: str(120).default(''),
  icon: req(40),
  color: str(20).default('blue'),
  sortOrder: sort,
  enabled,
});
export const utilitySchema = z.object({ label: req(60), icon: req(40), sortOrder: sort, enabled });
export const hamletSchema = z.object({
  name: req(100),
  area: str(100).default(''),
  leaderName: str(120).default(''),
  leaderPhone: landlineOrMobile.default(''),
  householdCount: z.coerce.number().int().min(0).max(100000).default(0),
  sortOrder: sort,
  enabled,
});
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
  agency: z.enum(['UBND', 'CA']).default('UBND'),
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
  field: str(100).default(''),
  agency: str(200).default(''),
  duration: str(200).default(''),
  fee: str(200).default(''),
  requirements: str(5000).default(''),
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
    agency: z.enum(['UBND', 'CA']).default('UBND'),
    enabled,
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'LEADER' && !v.date) ctx.addIssue({ code: 'custom', path: ['date'], message: 'Lịch lãnh đạo cần chọn ngày tiếp' });
    if (v.kind === 'REGULAR' && !v.daysText) ctx.addIssue({ code: 'custom', path: ['daysText'], message: 'Nhập ngày tiếp, ví dụ Thứ 2 - Thứ 6' });
  });
export const feedbackCategorySchema = z.object({
  name: req(100),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Màu dạng #RRGGBB').default('#8a8f98'),
  slaDays: z.coerce.number().int().min(1).max(60).default(5),
  isPolice: z.coerce.boolean().default(false),
  sortOrder: sort,
  enabled,
});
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
  title: str(200).default(''),
  contactName: str(120).default(''),
  contactPhone: landlineOrMobile.default(''),
  hamletId: z.coerce.number().int().nullable().optional(),
  categoryId: z.coerce.number().int().nullable().optional(),
  content: req(5000, 'Vui lòng mô tả nội dung'),
  location: str(300).default(''),
  lat: z.coerce.number().min(-90).max(90).nullable().optional(),
  lng: z.coerce.number().min(-180).max(180).nullable().optional(),
  isAnonymous: z.coerce.boolean().default(true),
  uploadIds: z.array(z.coerce.number().int()).max(UPLOAD_RULES.maxFiles, `Tối đa ${UPLOAD_RULES.maxFiles} ảnh`).default([]),
});
export const feedbackUpdateSchema = z.object({
  status: z.enum(FEEDBACK_STATUSES).optional(),
  internalNote: str(3000).optional(),
  replyContent: str(5000).optional(),
  leadUnit: str(200).optional(),
  coUnit: str(200).optional(),
  priority: z.enum(PRIORITIES).optional(),
  categoryId: z.coerce.number().int().nullable().optional(),
});


/* ================= Hạc Thành Số ================= */
export const departmentSchema = z.object({ name: req(150), sortOrder: sort, enabled });
export const cultureSiteSchema = z.object({
  name: req(200), type: str(60).default('Di tích'), description: str(3000).default(''), address: str(300).default(''),
  hamletId: z.coerce.number().int().nullable().optional(), imageUrl: optUrl, sortOrder: sort, enabled,
});
export const hotlineSchema = z.object({
  name: req(150), phone: landlineOrMobile.refine((v) => v !== '', 'Vui lòng nhập số điện thoại'), note: str(200).default(''),
  icon: str(40).default('phone'), color: str(10).default('c1'), sortOrder: sort, enabled,
});
export const legalDocSchema = z.object({ title: req(250), summary: str(400).default(''), url: optUrl, icon: str(40).default('file'), color: str(10).default('c2'), sortOrder: sort, enabled });
export const pledgeTemplateSchema = z.object({ title: req(250), audience: str(150).default(''), content: str(10000).default(''), icon: str(40).default('pen'), sortOrder: sort, enabled });
export const taskSchema = z.object({
  title: req(250), category: str(100).default(''), description: str(5000).default(''), priority: z.enum(PRIORITIES).default('NORMAL'),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Chọn ngày bắt đầu'), toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Chọn ngày kết thúc'),
  /** true = giao cho toàn bộ tổ dân phố đang bật */
  allHamlets: z.coerce.boolean().default(false),
  hamletIds: z.array(z.coerce.number().int()).default([]),
  units: z.array(str(150)).default([]),
}).superRefine((v, ctx) => {
  if (v.toDate < v.fromDate) ctx.addIssue({ code: 'custom', path: ['toDate'], message: 'Ngày kết thúc phải sau ngày bắt đầu' });
  if (!v.allHamlets && !v.hamletIds.length && !v.units.length) ctx.addIssue({ code: 'custom', path: ['hamletIds'], message: 'Chọn tổ dân phố hoặc cán bộ được giao' });
});
export const broadcastSchema = z.object({
  title: req(200), content: req(5000), targetHamletId: z.coerce.number().int().nullable().optional(),
  scheduledAt: z.string().datetime().nullable().optional(), sendNow: z.coerce.boolean().default(false),
});
export const appointmentCreateSchema = z.object({
  purpose: req(200, 'Chọn nội dung cần làm việc'), preferredDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Chọn ngày mong muốn'),
  session: z.enum(['SANG', 'CHIEU']).default('SANG'), name: req(120, 'Nhập họ tên'), phone: phoneReq, scheduleId: z.coerce.number().int().nullable().optional(),
});
export const questionCreateSchema = z.object({ field: str(100).default(''), question: req(2000, 'Nhập câu hỏi'), phone: landlineOrMobile.default('') });
export const questionAnswerSchema = z.object({ answer: req(5000, 'Nhập câu trả lời'), isPublic: z.coerce.boolean().default(true) });
export const ratingCreateSchema = z.object({ stars: z.coerce.number().int().min(1).max(5), field: str(100).default(''), comment: str(1000).default('') });
export const feedbackRateSchema = z.object({ stars: z.coerce.number().int().min(1).max(5) });
export const pledgeSignSchema = z.object({
  name: req(120, 'Nhập họ tên'), address: req(300, 'Nhập địa chỉ / tổ dân phố'), phone: phoneReq,
  agree: z.literal(true, { errorMap: () => ({ message: 'Cần xác nhận đã đọc và đồng ý nội dung cam kết' }) }),
  /** Ảnh chữ ký dạng data URL PNG (vẽ trên màn hình) */
  signature: z.string().max(400_000).optional().default(''),
});
export const roleDefSchema = z.object({
  name: req(100), description: str(300).default(''), scope: z.enum(['ALL', 'HAMLET']).default('ALL'),
  permissions: z.record(z.array(z.enum(['view', 'create', 'edit', 'approve', 'export']))),
});
export const featureToggleSchema = z.object({ enabled: z.coerce.boolean() });
