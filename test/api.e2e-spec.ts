import sharp from 'sharp';
import { NestExpressApplication } from '@nestjs/platform-express';
import { PrismaService } from '../src/common/prisma.service';
import { runSeed } from '../src/seed/seed-lib';
import { adminLogin, bearer, createApp, makeUser, mockGeocoder } from './helpers';

let app: NestExpressApplication;
let prisma: PrismaService;
let http: ReturnType<typeof createApp> extends Promise<infer T> ? (T extends { http: infer H } ? H : never) : never;
const tok: Record<string, string> = {};

const png = (w = 40, h = 40) => sharp({ create: { width: w, height: h, channels: 3, background: '#cc3333' } }).png().toBuffer();
const citizenLogin = async (id: string) => (await http().post('/api/auth/zalo').send({ accessToken: `mock:${id}` })).body.token as string;

beforeAll(async () => {
  const r = await createApp();
  app = r.app; prisma = r.prisma; http = r.http as any;
  for (const [u, role] of [['admin1', 'ADMIN'], ['editor1', 'EDITOR'], ['handler1', 'HANDLER']] as const) {
    await makeUser(prisma, u, role);
    tok[u] = (await adminLogin(http as any, u, 'Passw0rd-Test')).body.accessToken;
  }
});
afterAll(async () => { await app.close(); });

describe('Đăng nhập & phân quyền', () => {
  it('chưa đăng nhập → 401', async () => {
    await http().get('/api/admin/feedbacks').expect(401);
    await http().get('/api/admin/hamlets').expect(401);
  });
  it('sai mật khẩu → 401, thông báo chung', async () => {
    const r = await http().post('/api/auth/login').send({ username: 'admin1', password: 'sai-mat-khau' }).expect(401);
    expect(r.body.code).toBe('BAD_CREDENTIALS');
  });
  it('khóa tạm thời sau 5 lần sai', async () => {
    await makeUser(prisma, 'locktest', 'EDITOR');
    for (let i = 0; i < 5; i++) await http().post('/api/auth/login').send({ username: 'locktest', password: 'x-wrong-pass' }).expect(401);
    const r = await http().post('/api/auth/login').send({ username: 'locktest', password: 'Passw0rd-Test' }).expect(401);
    expect(r.body.code).toBe('LOCKED');
  });
  it('tài khoản seed phải đổi mật khẩu lần đầu, rồi đăng nhập được', async () => {
    const r = await adminLogin(http as any, 'superadmin', 'Seed-Admin-Pass1');
    expect(r.status).toBe(200);
    expect(r.body.user.mustChangePassword).toBe(true);
    const blocked = await http().get('/api/admin/dashboard').set(bearer(r.body.accessToken)).expect(403);
    expect(blocked.body.code).toBe('MUST_CHANGE_PASSWORD');
    await http().post('/api/auth/change-password').set(bearer(r.body.accessToken)).send({ currentPassword: 'Seed-Admin-Pass1', newPassword: 'short' }).expect(400);
    const ch = await http().post('/api/auth/change-password').set(bearer(r.body.accessToken)).send({ currentPassword: 'Seed-Admin-Pass1', newPassword: 'New-Strong-Pass9' }).expect(200);
    tok.super = ch.body.accessToken;
    await http().get('/api/admin/dashboard').set(bearer(tok.super)).expect(200);
  });
  it('refresh token xoay vòng, token cũ bị từ chối', async () => {
    const l = await adminLogin(http as any, 'admin1', 'Passw0rd-Test');
    const r1 = await http().post('/api/auth/refresh').send({ refreshToken: l.body.refreshToken }).expect(200);
    await http().post('/api/auth/refresh').send({ refreshToken: l.body.refreshToken }).expect(401);
    expect(r1.body.accessToken).toBeTruthy();
  });
  it('phân quyền theo vai trò ở backend', async () => {
    await http().get('/api/admin/feedbacks').set(bearer(tok.editor1)).expect(403);
    await http().get('/api/admin/settings').set(bearer(tok.editor1)).expect(403);
    await http().get('/api/admin/users').set(bearer(tok.editor1)).expect(403);
    await http().get('/api/admin/news').set(bearer(tok.handler1)).expect(403);
    await http().get('/api/admin/hamlets').set(bearer(tok.handler1)).expect(403);
    await http().get('/api/admin/news').set(bearer(tok.editor1)).expect(200);
    await http().get('/api/admin/feedbacks').set(bearer(tok.handler1)).expect(200);
    await http().get('/api/admin/audit-logs').set(bearer(tok.handler1)).expect(403);
  });
  it('ADMIN không tạo được SUPER_ADMIN', async () => {
    await http().post('/api/admin/users').set(bearer(tok.admin1)).send({ username: 'evil', fullName: 'Evil', role: 'SUPER_ADMIN', password: 'Strong-Pass-123' }).expect(403);
    const ok = await http().post('/api/admin/users').set(bearer(tok.admin1)).send({ username: 'newbie', fullName: 'Người mới', role: 'EDITOR', password: 'Strong-Pass-123' }).expect(201);
    expect(ok.body.passwordHash).toBeUndefined();
  });
  it('nhật ký thao tác ghi lại thay đổi, không lộ nội dung', async () => {
    await http().post('/api/admin/hamlets').set(bearer(tok.admin1)).send({ name: 'Tổ audit' }).expect(201);
    const logs = await http().get('/api/admin/audit-logs?entity=hamlets').set(bearer(tok.admin1)).expect(200);
    expect(logs.body.items.some((l: any) => l.username === 'admin1' && l.action === 'POST')).toBe(true);
    expect(JSON.stringify(logs.body)).not.toContain('Tổ audit');
  });
});

describe('CRUD nội dung', () => {
  it('tổ dân cư: thêm, sửa, tìm, xóa; validate', async () => {
    await http().post('/api/admin/hamlets').set(bearer(tok.admin1)).send({ name: '' }).expect(400);
    const c = await http().post('/api/admin/hamlets').set(bearer(tok.admin1)).send({ name: 'Tổ thử nghiệm' }).expect(201);
    await http().put(`/api/admin/hamlets/${c.body.id}`).set(bearer(tok.admin1)).send({ name: 'Tổ thử nghiệm 2', sortOrder: 99 }).expect(200);
    const l = await http().get('/api/admin/hamlets?q=nghiệm 2').set(bearer(tok.admin1)).expect(200);
    expect(l.body.total).toBe(1);
    await http().delete(`/api/admin/hamlets/${c.body.id}`).set(bearer(tok.admin1)).expect(200);
    await http().get(`/api/admin/hamlets/${c.body.id}`).set(bearer(tok.admin1)).expect(404);
  });
  it('trợ lý ảo: lĩnh vực + câu hỏi; HTML được làm sạch (XSS)', async () => {
    const cat = await http().post('/api/admin/faq-categories').set(bearer(tok.editor1)).send({ name: 'Lĩnh vực thử' }).expect(201);
    const f = await http().post('/api/admin/faqs').set(bearer(tok.editor1)).send({
      categoryId: cat.body.id, question: 'Câu hỏi?',
      answerHtml: '<p>Trả lời</p><script>alert(1)</script><img src=x onerror=alert(2)><a href="javascript:alert(3)">x</a>',
    }).expect(201);
    expect(f.body.answerHtml).toContain('<p>Trả lời</p>');
    expect(f.body.answerHtml).not.toMatch(/script|onerror|javascript:/i);
  });
  it('dịch vụ hành chính: CRUD & link phải hợp lệ', async () => {
    await http().post('/api/admin/services').set(bearer(tok.editor1)).send({ name: 'Dịch vụ X', url: 'javascript:alert(1)' }).expect(400);
    await http().post('/api/admin/services').set(bearer(tok.editor1)).send({ name: 'Dịch vụ X', url: 'https://dichvucong.gov.vn' }).expect(201);
  });
  it('lịch tiếp dân: lịch lãnh đạo cần ngày; lịch thường xuyên cần thứ', async () => {
    const base = { title: 'Lịch', timeText: '08:00 - 10:30' };
    await http().post('/api/admin/reception-schedules').set(bearer(tok.editor1)).send({ ...base, kind: 'LEADER' }).expect(400);
    await http().post('/api/admin/reception-schedules').set(bearer(tok.editor1)).send({ ...base, kind: 'REGULAR' }).expect(400);
    await http().post('/api/admin/reception-schedules').set(bearer(tok.editor1)).send({ ...base, kind: 'LEADER', date: '2026-12-29' }).expect(201);
    const pub = await http().get('/api/public/reception').expect(200);
    expect(pub.body.leader.length).toBeGreaterThanOrEqual(5);
    expect(pub.body.regular.length).toBe(1);
  });
  it('tin tức: nháp không hiện ra ngoài; xuất bản; ghim; sanitize', async () => {
    const cats = await http().get('/api/public/news-categories').expect(200);
    const categoryId = cats.body.items[0].id;
    const n = await http().post('/api/admin/news').set(bearer(tok.editor1)).send({ categoryId, title: 'Bài nháp thử', contentHtml: '<p>ok</p><iframe src="https://evil"></iframe>', status: 'DRAFT' }).expect(201);
    expect(n.body.contentHtml).toBe('<p>ok</p>');
    await http().get(`/api/public/news/${n.body.id}`).expect(404);
    await http().put(`/api/admin/news/${n.body.id}`).set(bearer(tok.editor1)).send({ categoryId, title: 'Bài nháp thử', contentHtml: '<p>ok</p>', status: 'PUBLISHED', isPinned: true }).expect(200);
    await http().get(`/api/public/news/${n.body.id}`).expect(200);
    const list = await http().get('/api/public/news?pageSize=3').expect(200);
    expect(list.body.items[0].isPinned).toBe(true);
    // lịch xuất bản tương lai: chưa hiện
    const fut = await http().post('/api/admin/news').set(bearer(tok.editor1)).send({ categoryId, title: 'Bài hẹn giờ', status: 'PUBLISHED', publishAt: new Date(Date.now() + 86400_000).toISOString() }).expect(201);
    await http().get(`/api/public/news/${fut.body.id}`).expect(404);
  });
  it('cấu hình đơn vị: chỉ ADMIN; đổi tên hiển thị khắp nơi', async () => {
    const cur = (await http().get('/api/admin/settings').set(bearer(tok.admin1)).expect(200)).body;
    const { unitTypeLabel: _u, id: _i, updatedAt: _t, confirmedAt: _c, logoUploadId: _l, ...form } = cur;
    await http().put('/api/admin/settings').set(bearer(tok.admin1)).send({ ...form, placeName: 'Thử Nghiệm' }).expect(200);
    const home = await http().get('/api/public/home').expect(200);
    expect(home.body.setting.unitName).toBe('Công an xã Thử Nghiệm');
    const d = await http().get('/api/admin/dashboard').set(bearer(tok.admin1)).expect(200);
    expect(d.body.todo.some((t: any) => t.key === 'unit')).toBe(false);
    expect(d.body.todo.some((t: any) => t.key === 'officers')).toBe(true);
  });
  it('trang chủ công khai có đủ dữ liệu khởi tạo', async () => {
    const home = await http().get('/api/public/home').expect(200);
    expect(home.body.menu).toHaveLength(6);
    expect(home.body.utilities).toHaveLength(5);
    const sv = await http().get('/api/public/services').expect(200);
    expect(sv.body.items.length).toBeGreaterThanOrEqual(10);
    expect((await http().get('/api/public/hamlets')).body.items.length).toBeGreaterThanOrEqual(12);
    expect((await http().get('/api/public/officers')).body.items.length).toBe(9);
    expect((await http().get('/api/public/faq')).body.items.length).toBeGreaterThan(3);
    const p = await http().get('/api/public/portal').expect(200);
    expect(p.body.directory.length).toBe(5);
  });
});

describe('Cảnh sát khu vực & geocode (admin phải xác nhận vị trí)', () => {
  let id: number;
  const base = { fullName: 'Cán bộ thử', phone: '0900 111 222', address: 'Số 1 đường A', hamletIds: [] };
  const post = (b: any) => http().post('/api/admin/officers').set(bearer(tok.admin1)).send(b);
  it('dò địa chỉ → xem trước tọa độ, CHƯA lưu gì', async () => {
    const before = mockGeocoder.calls;
    const g = await http().post('/api/admin/geocode').set(bearer(tok.admin1)).send({ query: 'Số 1 đường A' }).expect(201);
    expect(g.body.found).toBe(true);
    expect(g.body.lat).toBeCloseTo(21.03);
    expect(mockGeocoder.calls).toBeGreaterThan(before);
    const n = (await http().get('/api/admin/officers').set(bearer(tok.admin1))).body.total;
    expect(n).toBe(9);
  });
  it('gợi ý địa chỉ khi gõ (typeahead): cần đăng nhập, cần ≥3 ký tự', async () => {
    await http().get('/api/admin/geocode/suggest?q=abc').expect(401);
    const r = await http().get('/api/admin/geocode/suggest?q=10%20Lương%20Thế%20Vinh&lat=19.8&lng=105.78').set(bearer(tok.admin1)).expect(200);
    expect(r.body.items.length).toBe(3);
    expect(r.body.items[0]).toMatchObject({ precision: 'street' });
    expect((await http().get('/api/admin/geocode/suggest?q=ab').set(bearer(tok.admin1)).expect(200)).body.items).toEqual([]);
    expect((await http().get('/api/admin/geocode/suggest?q=KHONGTIM').set(bearer(tok.admin1)).expect(200)).body.items).toEqual([]);
  });
  it('ghim → địa chỉ gần nhất (reverse geocode) để đồng bộ ô địa chỉ', async () => {
    await http().get('/api/admin/geocode/reverse?lat=21&lng=105').expect(401);
    const r = await http().get('/api/admin/geocode/reverse?lat=21.03&lng=105.85').set(bearer(tok.admin1)).expect(200);
    expect(r.body).toMatchObject({ found: true, precision: 'street' });
    expect(r.body.displayName).toContain('21.030');
    expect((await http().get('/api/admin/geocode/reverse?lat=85&lng=105').set(bearer(tok.admin1)).expect(200)).body.found).toBe(false);
    await http().get('/api/admin/geocode/reverse?lat=abc&lng=1').set(bearer(tok.admin1)).expect(400);
  });
  it('chỉ có địa chỉ, chưa có tọa độ → 400 LOCATION_REQUIRED (không tự dò & ghi)', async () => {
    const r = await post(base).expect(400);
    expect(r.body.code).toBe('LOCATION_REQUIRED');
  });
  it('có tọa độ nhưng chưa xác nhận → 400 LOCATION_NOT_CONFIRMED', async () => {
    const r = await post({ ...base, lat: 21.03, lng: 105.85, geocodeStatus: 'OK' }).expect(400);
    expect(r.body.code).toBe('LOCATION_NOT_CONFIRMED');
    await post({ ...base, lat: 21.03, lng: 105.85, locationConfirmed: false }).expect(400);
  });
  it('xác nhận đúng kết quả dò → lưu, trạng thái OK', async () => {
    const r = await post({ ...base, lat: 21.03, lng: 105.85, geocodeStatus: 'OK', locationConfirmed: true }).expect(201);
    expect(r.body.geocodeStatus).toBe('OK');
    expect(r.body.phone).toBe('0900111222');
    id = r.body.id;
  });
  it('kéo ghim chỉnh tay rồi xác nhận → MANUAL; sửa thông tin khác không cần xác nhận lại', async () => {
    await http().put(`/api/admin/officers/${id}`).set(bearer(tok.admin1)).send({ ...base, lat: 21.05, lng: 105.9 }).expect(400);
    const r = await http().put(`/api/admin/officers/${id}`).set(bearer(tok.admin1)).send({ ...base, lat: 21.05, lng: 105.9, geocodeStatus: 'MANUAL', locationConfirmed: true }).expect(200);
    expect(r.body.geocodeStatus).toBe('MANUAL');
    expect(r.body.lat).toBe(21.05);
    const r2 = await http().put(`/api/admin/officers/${id}`).set(bearer(tok.admin1)).send({ ...base, fullName: 'Tên mới', lat: 21.05, lng: 105.9 }).expect(200);
    expect(r2.body.fullName).toBe('Tên mới');
    expect(r2.body.geocodeStatus).toBe('MANUAL');
  });
  it('đổi địa chỉ phải dò và xác nhận lại; địa chỉ không tìm thấy → found=false', async () => {
    await http().put(`/api/admin/officers/${id}`).set(bearer(tok.admin1)).send({ ...base, address: 'Số 2 đường B', lat: 21.05, lng: 105.9 }).expect(400);
    await http().put(`/api/admin/officers/${id}`).set(bearer(tok.admin1)).send({ ...base, address: 'Số 2 đường B', lat: 21.03, lng: 105.85, geocodeStatus: 'OK', locationConfirmed: true }).expect(200);
    const g = await http().post('/api/admin/geocode').set(bearer(tok.admin1)).send({ query: 'KHONGTIM abc' }).expect(201);
    expect(g.body.found).toBe(false);
  });
});

describe('Tải ảnh lên', () => {
  let citizenToken: string;
  beforeAll(async () => {
    citizenToken = await citizenLogin('up1');
    const h = (await http().get('/api/public/hamlets')).body.items[0].id;
    await http().put('/api/me/profile').set(bearer(citizenToken)).send({ fullName: 'Người Tải Ảnh', phone: '0911222333', nationalId: '012345678901', hamletId: h, address: 'Địa chỉ thử', consent: true }).expect(200);
  });
  it('admin tải ảnh hợp lệ; trả về đường dẫn tên ngẫu nhiên', async () => {
    const r = await http().post('/api/admin/uploads').set(bearer(tok.editor1)).attach('file', await png(), { filename: 'anh.png', contentType: 'image/png' }).expect(201);
    expect(r.body.url).toMatch(/^\/uploads\/[0-9a-f]{32}\.png$/);
    const got = await http().get(r.body.url).expect(200);
    expect(got.headers['x-content-type-options']).toBe('nosniff');
  });
  it('từ chối tệp giả mạo đuôi (nội dung không phải ảnh)', async () => {
    const r = await http().post('/api/admin/uploads').set(bearer(tok.editor1)).attach('file', Buffer.from('<?php echo 1; ?> <script>alert(1)</script>'), { filename: 'virus.png', contentType: 'image/png' });
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('BAD_FILE_TYPE');
    const svg = await http().post('/api/admin/uploads').set(bearer(tok.editor1)).attach('file', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), { filename: 'x.jpg', contentType: 'image/jpeg' });
    expect(svg.status).toBe(400);
  });
  it('từ chối ảnh quá 5MB', async () => {
    const big = Buffer.concat([await png(), Buffer.alloc(5 * 1024 * 1024 + 10, 1)]);
    const r = await http().post('/api/admin/uploads').set(bearer(tok.editor1)).attach('file', big, { filename: 'big.png', contentType: 'image/png' });
    expect([400, 413]).toContain(r.status);
  });
  it('xóa EXIF/GPS khi tái mã hóa', async () => {
    const withExif = await sharp({ create: { width: 60, height: 60, channels: 3, background: '#336699' } }).jpeg().withExif({ IFD0: { Copyright: 'BI-MAT-GPS' } }).toBuffer();
    expect((await sharp(withExif).metadata()).exif).toBeTruthy();
    const r = await http().post('/api/me/uploads').set(bearer(citizenToken)).attach('file', withExif, { filename: 'a.jpg', contentType: 'image/jpeg' }).expect(201);
    const fs = await import('fs/promises'); const path = await import('path');
    const saved = await fs.readFile(path.join(process.env.UPLOAD_DIR!, r.body.url.replace('/uploads/', '')));
    expect((await sharp(saved).metadata()).exif).toBeUndefined();
    expect(saved.includes(Buffer.from('BI-MAT-GPS'))).toBe(false);
  });
  it('cần đăng nhập mới tải ảnh phản ánh', async () => {
    await http().post('/api/me/uploads').attach('file', await png(), { filename: 'a.png', contentType: 'image/png' }).expect(401);
  });
});

describe('Người dân & phản ánh', () => {
  let ct: string; let hamletId: number; let fbId: number;
  beforeAll(async () => {
    ct = await citizenLogin('c1');
    hamletId = (await http().get('/api/public/hamlets')).body.items[2].id;
  });
  it('token Zalo không hợp lệ → 401 (không tin zaloId từ client)', async () => {
    await http().post('/api/auth/zalo').send({ accessToken: 'abc' }).expect(401);
    await http().post('/api/auth/zalo').send({ accessToken: 'mock:x', zaloId: 'hacker' }).expect(200);
  });
  it('chọn tổ dân cư lần đầu', async () => {
    const me0 = await http().get('/api/me').set(bearer(ct)).expect(200);
    expect(me0.body.hamletId).toBeNull();
    const me = await http().patch('/api/me/hamlet').set(bearer(ct)).send({ hamletId }).expect(200);
    expect(me.body.hamletId).toBe(hamletId);
    await http().patch('/api/me/hamlet').set(bearer(ct)).send({ hamletId: 999999 }).expect(404);
  });
  it('CHẶN gửi phản ánh khi hồ sơ chưa hoàn tất (ở backend)', async () => {
    const r = await http().post('/api/me/feedbacks').set(bearer(ct)).send({ title: 'T', content: 'C', location: 'L' }).expect(403);
    expect(r.body.code).toBe('PROFILE_INCOMPLETE');
    await http().post('/api/me/uploads').set(bearer(ct)).attach('file', await png(), { filename: 'a.png', contentType: 'image/png' }).expect(403);
  });
  it('validate hồ sơ: CCCD 12 số, SĐT, đồng ý xử lý dữ liệu', async () => {
    const base = { fullName: 'Nguyễn Thị Thử', phone: '0912345678', nationalId: '012345678901', hamletId, address: 'Thôn 1', consent: true };
    await http().put('/api/me/profile').set(bearer(ct)).send({ ...base, nationalId: '123' }).expect(400);
    await http().put('/api/me/profile').set(bearer(ct)).send({ ...base, phone: 'abc' }).expect(400);
    await http().put('/api/me/profile').set(bearer(ct)).send({ ...base, consent: false }).expect(400);
    const ok = await http().put('/api/me/profile').set(bearer(ct)).send(base).expect(200);
    expect(ok.body.profileComplete).toBe(true);
    expect(ok.body.nationalIdMasked).toBe('********8901');
    const row = await prisma.citizen.findFirstOrThrow({ where: { fullName: 'Nguyễn Thị Thử' } });
    expect(row.nationalIdEnc).not.toContain('012345678901'); // CCCD được mã hóa trong CSDL
    expect(row.consentAt).not.toBeNull();
  });
  it('gửi phản ánh có ảnh; mỗi ảnh chỉ gắn một lần; tối đa 5 ảnh', async () => {
    const ups: number[] = [];
    for (let i = 0; i < 2; i++) ups.push((await http().post('/api/me/uploads').set(bearer(ct)).attach('file', await png(30 + i), { filename: 'a.png', contentType: 'image/png' }).expect(201)).body.id);
    const cats = (await http().get('/api/public/feedback-categories')).body.items;
    expect(cats.length).toBeGreaterThanOrEqual(9);
    await http().post('/api/me/feedbacks').set(bearer(ct)).send({ title: 'x', content: 'y', location: 'z', uploadIds: [1, 2, 3, 4, 5, 6] }).expect(400);
    const r = await http().post('/api/me/feedbacks').set(bearer(ct)).send({ title: 'Đèn đường hỏng', categoryId: cats[0].id, content: 'Đèn đường tối om <b>x</b>', location: 'Ngõ 5', isAnonymous: false, uploadIds: ups }).expect(201);
    expect(r.body.code).toMatch(/^PA-\d{8}-[0-9A-F]{4}$/);
    fbId = r.body.id;
    await http().post('/api/me/feedbacks').set(bearer(ct)).send({ title: 'Trùng ảnh', content: 'y', location: 'z', uploadIds: [ups[0]] }).expect(404);
    const mine = await http().get('/api/me/feedbacks').set(bearer(ct)).expect(200);
    expect(mine.body.items[0].attachments).toHaveLength(2);
  });
  it('người dân khác không xem được phản ánh của bạn', async () => {
    const other = await citizenLogin('c2');
    await http().get(`/api/me/feedbacks/${fbId}`).set(bearer(other)).expect(404);
  });
  it('admin xem chi tiết (công khai thông tin) và xử lý: chuyển trạng thái hợp lệ', async () => {
    const d = await http().get(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1)).expect(200);
    expect(d.body.submitter.fullName).toBe('Nguyễn Thị Thử');
    expect(d.body.submitter.nationalId).toBe('012345678901');
    expect(d.body.attachments).toHaveLength(2);
    expect(d.body.content).not.toContain('<b>');
    await http().patch(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1)).send({ status: 'REPLIED' }).expect(400); // thiếu phản hồi
    await http().patch(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1)).send({ status: 'PROCESSING', internalNote: 'Đã giao tổ trưởng' }).expect(200);
    await http().patch(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1)).send({ status: 'REPLIED', replyContent: 'Đã sửa đèn, cảm ơn bạn.' }).expect(200);
    await http().patch(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1)).send({ status: 'NEW' }).expect(400);
  });
  it('người dân thấy phản hồi; badge phản hồi mới giảm sau khi xem', async () => {
    expect((await http().get('/api/me').set(bearer(ct))).body.unseenReplies).toBe(1);
    const f = await http().get(`/api/me/feedbacks/${fbId}`).set(bearer(ct)).expect(200);
    expect(f.body.status).toBe('REPLIED');
    expect(f.body.replyContent).toBe('Đã sửa đèn, cảm ơn bạn.');
    expect(JSON.stringify(f.body)).not.toContain('Đã giao tổ trưởng'); // ghi chú nội bộ không lộ
    expect((await http().get('/api/me').set(bearer(ct))).body.unseenReplies).toBe(0);
  });
  it('phản ánh ẩn danh: admin KHÔNG thấy thông tin người gửi; xuất Excel che danh tính', async () => {
    const r = await http().post('/api/me/feedbacks').set(bearer(ct)).send({ title: 'Ẩn danh', content: 'nội dung', location: 'đâu đó', isAnonymous: true }).expect(201);
    const d = await http().get(`/api/admin/feedbacks/${r.body.id}`).set(bearer(tok.handler1)).expect(200);
    expect(d.body.submitter.anonymous).toBe(true);
    expect(JSON.stringify(d.body.submitter)).not.toMatch(/Nguyễn Thị Thử|0912345678|012345678901/);
    const x = await http().get('/api/admin/feedbacks/export.xlsx?status=NEW').set(bearer(tok.handler1)).buffer().parse((res, cb) => { const c: Buffer[] = []; res.on('data', (d: Buffer) => c.push(d)); res.on('end', () => cb(null, Buffer.concat(c))); }).expect(200);
    expect(x.headers['content-type']).toContain('spreadsheetml');
    expect((x.body as Buffer).subarray(0, 2).toString()).toBe('PK');
  });
  it('lọc danh sách phản ánh theo trạng thái / tổ dân cư; danh sách người dân che CCCD', async () => {
    const l = await http().get(`/api/admin/feedbacks?status=NEW&hamletId=${hamletId}`).set(bearer(tok.handler1)).expect(200);
    expect(l.body.items.every((i: any) => i.status === 'NEW')).toBe(true);
    const c = await http().get('/api/admin/citizens').set(bearer(tok.handler1)).expect(200);
    expect(JSON.stringify(c.body)).not.toContain('012345678901');
    await http().get('/api/admin/citizens').set(bearer(tok.editor1)).expect(403);
  });
});

describe('Lưu thông tin theo Zalo ID', () => {
  it('đăng nhập lại (token mới) vẫn ra đúng hồ sơ và tổ dân cư đã chọn — chỉ chọn tổ một lần', async () => {
    const hamletId = (await http().get('/api/public/hamlets')).body.items[4].id;
    const t1 = await citizenLogin('persist1');
    expect((await http().post('/api/auth/zalo').send({ accessToken: 'mock:persist1' })).body.needsHamlet).toBe(true);
    await http().patch('/api/me/hamlet').set(bearer(t1)).send({ hamletId }).expect(200);
    await http().put('/api/me/profile').set(bearer(t1)).send({ fullName: 'Lưu Zalo Id', phone: '0987654321', nationalId: '098765432109', hamletId, address: 'Số 9', consent: true }).expect(200);
    // "mở lại app": Zalo trả cùng id → JWT mới
    const again = await http().post('/api/auth/zalo').send({ accessToken: 'mock:persist1' }).expect(200);
    expect(again.body.needsHamlet).toBe(false); // không hỏi lại tổ dân cư
    const me = await http().get('/api/me').set(bearer(again.body.token)).expect(200);
    expect(me.body.hamletId).toBe(hamletId);
    expect(me.body.profileComplete).toBe(true);
    expect(me.body.fullName).toBe('Lưu Zalo Id');
    expect(await prisma.citizen.count({ where: { zaloId: 'mock-persist1' } })).toBe(1); // không tạo bản ghi trùng
    // tài khoản Zalo khác là người khác
    const other = await citizenLogin('persist2');
    expect((await http().get('/api/me').set(bearer(other))).body.hamletId).toBeNull();
  });
});

describe('Bảo mật bổ sung', () => {
  it('JWT của người dân không dùng được ở API admin và ngược lại', async () => {
    const ct = await citizenLogin('sec1');
    await http().get('/api/admin/feedbacks').set(bearer(ct)).expect(401);
    await http().get('/api/me').set(bearer(tok.admin1)).expect(401);
  });
  it('token giả mạo bị từ chối', async () => {
    await http().get('/api/admin/dashboard').set(bearer('eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIiwidHlwIjoiYWRtaW4ifQ.')).expect(401);
  });
  it('giới hạn tần suất đăng nhập (429)', async () => {
    process.env.THROTTLE_OFF = '0';
    try {
      let last = 0;
      for (let i = 0; i < 14; i++) last = (await http().post('/api/auth/login').send({ username: 'nobody', password: 'x' })).status;
      expect(last).toBe(429);
    } finally { process.env.THROTTLE_OFF = '1'; }
  });
  it('health check', async () => {
    const r = await http().get('/api/health').expect(200);
    expect(r.body.status).toBe('ok');
  });
});

describe('Seed', () => {
  it('idempotent: chạy lại không nhân bản dữ liệu', async () => {
    const counts = async () => Promise.all([
      prisma.hamlet.count(), prisma.homeMenuItem.count(), prisma.utilityItem.count(), prisma.homeBanner.count(), prisma.adminService.count({ where: { isPlaceholder: true } }),
      prisma.faq.count(), prisma.faqCategory.count(), prisma.directoryEntry.count(), prisma.timelineEntry.count(), prisma.receptionSite.count(),
      prisma.officer.count({ where: { isMock: true } }), prisma.news.count({ where: { isMock: true } }), prisma.feedbackCategory.count(), prisma.siteSetting.count(),
    ]);
    const a = await counts();
    await runSeed(prisma, () => {});
    await runSeed(prisma, () => {});
    expect(await counts()).toEqual(a);
    expect((await prisma.news.count({ where: { isMock: true } }))).toBeGreaterThanOrEqual(12);
  });
});
