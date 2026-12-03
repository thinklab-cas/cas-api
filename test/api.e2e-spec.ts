import sharp from 'sharp';
import * as ExcelJS from 'exceljs';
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
const toggle = (key: string, enabled: boolean) => http().put(`/api/admin/features/${key}`).set(bearer(tok.super)).send({ enabled });
const xlsxBody = (res: any, cb: any) => { const c: Buffer[] = []; res.on('data', (d: Buffer) => c.push(d)); res.on('end', () => cb(null, Buffer.concat(c))); };

beforeAll(async () => {
  const r = await createApp();
  app = r.app; prisma = r.prisma; http = r.http as any;
  for (const [u, role] of [['admin1', 'ADMIN'], ['editor1', 'EDITOR'], ['handler1', 'HANDLER']] as const) {
    await makeUser(prisma, u, role);
    tok[u] = (await adminLogin(http as any, u, 'Passw0rd-Test')).body.accessToken;
  }
  await makeUser(prisma, 'leader1', 'ADMIN', { roleKey: 'leader' });
  tok.leader1 = (await adminLogin(http as any, 'leader1', 'Passw0rd-Test')).body.accessToken;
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
  it('phân quyền theo vai trò ở backend (ma trận module × hành động)', async () => {
    await http().get('/api/admin/feedbacks').set(bearer(tok.editor1)).expect(403);
    await http().get('/api/admin/settings').set(bearer(tok.editor1)).expect(403);
    await http().get('/api/admin/users').set(bearer(tok.editor1)).expect(403);
    await http().get('/api/admin/news').set(bearer(tok.handler1)).expect(403);
    await http().get('/api/admin/hamlets').set(bearer(tok.handler1)).expect(403);
    await http().get('/api/admin/news').set(bearer(tok.editor1)).expect(200);
    await http().get('/api/admin/feedbacks').set(bearer(tok.handler1)).expect(200);
    await http().get('/api/admin/audit-logs').set(bearer(tok.handler1)).expect(403);
    // leader1 (Lãnh đạo UBND): xem tài khoản nhưng không tạo/sửa
    await http().get('/api/admin/users').set(bearer(tok.leader1)).expect(200);
    await http().post('/api/admin/users').set(bearer(tok.leader1)).send({ username: 'x1x', fullName: 'X', roleDefId: 1, password: 'Strong-Pass-123' }).expect(403);
  });
  it('ADMIN không tạo được SUPER_ADMIN; tạo tài khoản bằng vai trò (roleDefId)', async () => {
    await http().post('/api/admin/users').set(bearer(tok.admin1)).send({ username: 'evil', fullName: 'Evil', role: 'SUPER_ADMIN', password: 'Strong-Pass-123' }).expect(403);
    const roles = (await http().get('/api/admin/roles').set(bearer(tok.admin1)).expect(200)).body.items;
    const editorNews = roles.find((r: any) => r.key === 'editor_news');
    await http().post('/api/admin/users').set(bearer(tok.admin1)).send({ username: 'newbie2', fullName: 'Thiếu vai trò', password: 'Strong-Pass-123' }).expect(400);
    const ok = await http().post('/api/admin/users').set(bearer(tok.admin1)).send({ username: 'newbie', fullName: 'Người mới', roleDefId: editorNews.id, password: 'Strong-Pass-123' }).expect(201);
    expect(ok.body.passwordHash).toBeUndefined();
    expect(ok.body.roleDef.key).toBe('editor_news');
  });
  it('nhật ký thao tác ghi lại thay đổi, không lộ nội dung', async () => {
    await http().post('/api/admin/hamlets').set(bearer(tok.admin1)).send({ name: 'Tổ audit' }).expect(201);
    const logs = await http().get('/api/admin/audit-logs?entity=hamlets').set(bearer(tok.admin1)).expect(200);
    expect(logs.body.items.some((l: any) => l.username === 'admin1' && l.action === 'POST')).toBe(true);
    expect(JSON.stringify(logs.body)).not.toContain('Tổ audit');
  });
});

describe('Feature Toggle (quản lý tính năng)', () => {
  it('chỉ SUPER_ADMIN xem/bật/tắt; Foodtour & OCOP không tồn tại trong registry', async () => {
    await http().get('/api/admin/features').set(bearer(tok.admin1)).expect(403);
    await http().put('/api/admin/features/tasks').set(bearer(tok.admin1)).send({ enabled: false }).expect(403);
    const l = await http().get('/api/admin/features').set(bearer(tok.super)).expect(200);
    const keys = l.body.items.map((i: any) => i.key);
    expect(keys).toEqual(expect.arrayContaining(['feedback', 'tasks', 'faq', 'citizen_profile_gate']));
    expect(keys.some((k: string) => /food|ocop/i.test(k))).toBe(false);
    await toggle('foodtour', true).expect(403); // không thể kích hoạt thông thường
    expect(l.body.items.find((i: any) => i.key === 'faq')).toMatchObject({ defaultState: 'HIDDEN', enabled: false, effective: false });
    expect(l.body.items.find((i: any) => i.key === 'tasks')).toMatchObject({ defaultState: 'ON', effective: true });
  });
  it('tính năng lõi không tắt được', async () => {
    const r = await toggle('dashboard', false).expect(403);
    expect(r.body.code).toBe('FEATURE_LOCKED');
  });
  it('tắt module → API admin và public bị chặn (403 FEATURE_DISABLED), menu/ô trang chủ biến mất; bật lại hoạt động', async () => {
    await http().get('/api/admin/tasks').set(bearer(tok.admin1)).expect(200);
    await http().get('/api/public/hotlines').expect(200);
    expect((await http().get('/api/public/home')).body.menu.some((m: any) => m.key === 'hotlines')).toBe(true);
    await toggle('tasks', false).expect(200);
    await toggle('hotlines', false).expect(200);
    const r = await http().get('/api/admin/tasks').set(bearer(tok.admin1)).expect(403);
    expect(r.body.code).toBe('FEATURE_DISABLED');
    await http().get('/api/admin/hotlines').set(bearer(tok.admin1)).expect(403); // CRUD chung cũng bị chặn
    await http().get('/api/public/hotlines').expect(403);
    expect((await http().get('/api/public/home')).body.menu.some((m: any) => m.key === 'hotlines')).toBe(false);
    expect((await http().get('/api/public/features')).body.features.hotlines).toBe(false);
    expect((await http().get('/api/admin/features/enabled').set(bearer(tok.editor1)).expect(200)).body.features.tasks).toBe(false);
    await toggle('tasks', true).expect(200);
    await toggle('hotlines', true).expect(200);
    await http().get('/api/admin/tasks').set(bearer(tok.admin1)).expect(200);
    await http().get('/api/public/hotlines').expect(200);
  });
  it('tắt tính năng cha → tính năng con cũng tắt (feedback.rating)', async () => {
    await toggle('feedback', false).expect(200);
    const e = (await http().get('/api/public/features')).body.features;
    expect(e.feedback).toBe(false);
    expect(e['feedback.rating']).toBe(false);
    await toggle('feedback', true).expect(200);
    expect((await http().get('/api/public/features')).body.features['feedback.rating']).toBe(true);
  });
  it('Feature Toggle độc lập với Role/Permission: bật tính năng nhưng không có quyền vẫn 403', async () => {
    await http().get('/api/admin/tasks').set(bearer(tok.editor1)).expect(403);
  });
});

describe('Vai trò & ma trận quyền', () => {
  it('tạo vai trò tùy chỉnh; không thể cấp quyền mà mình không có (chống leo thang)', async () => {
    const r = await http().post('/api/admin/roles').set(bearer(tok.admin1)).send({ name: 'Chỉ xem tin', permissions: { news: ['view'] } }).expect(201);
    expect(r.body.key).toMatch(/^custom-/);
    await http().post('/api/admin/roles').set(bearer(tok.leader1)).send({ name: 'x', permissions: { news: ['view'] } }).expect(403); // leader chỉ được xem tài khoản
    // handler1 không có quyền accounts → 403
    await http().post('/api/admin/roles').set(bearer(tok.handler1)).send({ name: 'x', permissions: { news: ['view'] } }).expect(403);
    const roles = (await http().get('/api/admin/roles').set(bearer(tok.admin1))).body;
    expect(roles.modules.length).toBeGreaterThan(15);
    expect(roles.items.some((x: any) => x.key === 'leader' && x.system)).toBe(true);
    await http().delete(`/api/admin/roles/${roles.items.find((x: any) => x.key === 'leader').id}`).set(bearer(tok.admin1)).expect(400); // vai trò hệ thống
    await http().delete(`/api/admin/roles/${r.body.id}`).set(bearer(tok.admin1)).expect(200);
  });
  it('sửa ma trận quyền có hiệu lực ngay ở backend', async () => {
    const created = await http().post('/api/admin/roles').set(bearer(tok.admin1)).send({ name: 'Tạm', permissions: { news: ['view'] } }).expect(201);
    await makeUser(prisma, 'tempuser', 'HANDLER', { roleKey: created.body.key });
    await prisma.adminUser.update({ where: { username: 'tempuser' }, data: { roleDefId: created.body.id } });
    const t = (await adminLogin(http as any, 'tempuser', 'Passw0rd-Test')).body.accessToken;
    await http().get('/api/admin/news').set(bearer(t)).expect(200);
    await http().post('/api/admin/news').set(bearer(t)).send({ categoryId: 1, title: 'x' }).expect(403);
    await http().put(`/api/admin/roles/${created.body.id}`).set(bearer(tok.admin1)).send({ name: 'Tạm', permissions: { news: ['view', 'create'] } }).expect(200);
    await http().post('/api/admin/news').set(bearer(t)).send({ categoryId: 1, title: 'Tin của tempuser', status: 'DRAFT' }).expect(201);
    await http().post('/api/admin/news').set(bearer(t)).send({ categoryId: 1, title: 'Xuất bản', status: 'PUBLISHED' }).expect(403); // thiếu quyền Duyệt
  });
});

describe('CRUD nội dung', () => {
  it('tổ dân phố: thêm, sửa, tìm, xóa; validate; trường mới', async () => {
    await http().post('/api/admin/hamlets').set(bearer(tok.admin1)).send({ name: '' }).expect(400);
    const c = await http().post('/api/admin/hamlets').set(bearer(tok.admin1)).send({ name: 'Tổ thử nghiệm', area: 'Điện Biên', leaderName: 'Nguyễn Văn T', leaderPhone: '0912 345 678', householdCount: 120 }).expect(201);
    expect(c.body.leaderPhone).toBe('0912345678');
    await http().put(`/api/admin/hamlets/${c.body.id}`).set(bearer(tok.admin1)).send({ name: 'Tổ thử nghiệm 2', sortOrder: 99 }).expect(200);
    const l = await http().get('/api/admin/hamlets?q=nghiệm 2').set(bearer(tok.admin1)).expect(200);
    expect(l.body.total).toBe(1);
    await http().delete(`/api/admin/hamlets/${c.body.id}`).set(bearer(tok.admin1)).expect(200);
    await http().get(`/api/admin/hamlets/${c.body.id}`).set(bearer(tok.admin1)).expect(404);
  });
  it('tính năng cũ ẩn mặc định (FAQ): bị chặn khi tắt, hoạt động khi bật; HTML được làm sạch (XSS)', async () => {
    const r = await http().post('/api/admin/faq-categories').set(bearer(tok.editor1)).send({ name: 'Lĩnh vực thử' }).expect(403);
    expect(r.body.code).toBe('FEATURE_DISABLED');
    await http().get('/api/public/faq').expect(403);
    await toggle('faq', true).expect(200);
    const cat = await http().post('/api/admin/faq-categories').set(bearer(tok.editor1)).send({ name: 'Lĩnh vực thử' }).expect(201);
    const f = await http().post('/api/admin/faqs').set(bearer(tok.editor1)).send({
      categoryId: cat.body.id, question: 'Câu hỏi?',
      answerHtml: '<p>Trả lời</p><script>alert(1)</script><img src=x onerror=alert(2)><a href="javascript:alert(3)">x</a>',
    }).expect(201);
    expect(f.body.answerHtml).toContain('<p>Trả lời</p>');
    expect(f.body.answerHtml).not.toMatch(/script|onerror|javascript:/i);
    await http().get('/api/public/faq').expect(200);
    await toggle('faq', false).expect(200);
  });
  it('thủ tục hành chính: CRUD, trường mới & link phải hợp lệ', async () => {
    await http().post('/api/admin/services').set(bearer(tok.editor1)).send({ name: 'Dịch vụ X', url: 'javascript:alert(1)' }).expect(400);
    const ok = await http().post('/api/admin/services').set(bearer(tok.editor1)).send({ name: 'Dịch vụ X', url: 'https://dichvucong.gov.vn', field: 'Hộ tịch', agency: 'Một cửa', fee: '0đ' }).expect(201);
    expect(ok.body.field).toBe('Hộ tịch');
    const pub = (await http().get('/api/public/services').expect(200)).body;
    expect(pub.items.find((s: any) => s.name === 'Dịch vụ X').agency).toBe('Một cửa');
    expect(pub.dvcUrl).toContain('dichvucong');
  });
  it('lịch tiếp dân: lịch lãnh đạo cần ngày; lịch thường xuyên cần thứ; phân loại UBND/Công an', async () => {
    const base = { title: 'Lịch', timeText: '08:00 - 10:30' };
    await http().post('/api/admin/reception-schedules').set(bearer(tok.editor1)).send({ ...base, kind: 'LEADER' }).expect(400);
    await http().post('/api/admin/reception-schedules').set(bearer(tok.editor1)).send({ ...base, kind: 'REGULAR' }).expect(400);
    await http().post('/api/admin/reception-schedules').set(bearer(tok.editor1)).send({ ...base, kind: 'LEADER', date: '2099-12-29', agency: 'CA' }).expect(201);
    const pub = await http().get('/api/public/reception').expect(200);
    expect(pub.body.leader.length).toBeGreaterThanOrEqual(2);
    expect(pub.body.leader.some((l: any) => l.agency === 'CA')).toBe(true);
    expect(pub.body.regular.length).toBe(1);
    expect(pub.body.sites.some((s: any) => s.agency === 'CA')).toBe(true);
  });
  it('tin tức: nháp không hiện ra ngoài; xuất bản; ghim; sanitize; đếm lượt xem', async () => {
    const cats = await http().get('/api/public/news-categories').expect(200);
    const categoryId = cats.body.items[0].id;
    const n = await http().post('/api/admin/news').set(bearer(tok.editor1)).send({ categoryId, title: 'Bài nháp thử', contentHtml: '<p>ok</p><iframe src="https://evil"></iframe>', status: 'DRAFT' }).expect(201);
    expect(n.body.contentHtml).toBe('<p>ok</p>');
    await http().get(`/api/public/news/${n.body.id}`).expect(404);
    await http().put(`/api/admin/news/${n.body.id}`).set(bearer(tok.editor1)).send({ categoryId, title: 'Bài nháp thử', contentHtml: '<p>ok</p>', status: 'PUBLISHED', isPinned: true }).expect(200);
    await http().get(`/api/public/news/${n.body.id}`).expect(200);
    await http().get(`/api/public/news/${n.body.id}`).expect(200);
    const adm = await http().get('/api/admin/news').set(bearer(tok.editor1)).expect(200);
    expect(adm.body.items.find((x: any) => x.id === n.body.id).viewCount).toBe(2);
    const list = await http().get('/api/public/news?pageSize=3').expect(200);
    expect(list.body.items[0].isPinned).toBe(true);
    const fut = await http().post('/api/admin/news').set(bearer(tok.editor1)).send({ categoryId, title: 'Bài hẹn giờ', status: 'PUBLISHED', publishAt: new Date(Date.now() + 86400_000).toISOString() }).expect(201);
    await http().get(`/api/public/news/${fut.body.id}`).expect(404);
  });
  it('cấu hình đơn vị: quyền Cài đặt; đổi tên hiển thị khắp nơi; SLA/privacy', async () => {
    const cur = (await http().get('/api/admin/settings').set(bearer(tok.admin1)).expect(200)).body;
    const { unitTypeLabel: _u, id: _i, updatedAt: _t, confirmedAt: _c, logoUploadId: _l, ...form } = cur;
    await http().put('/api/admin/settings').set(bearer(tok.editor1)).send({ ...form }).expect(403);
    await http().put('/api/admin/settings').set(bearer(tok.admin1)).send({ ...form, placeName: 'Thử Nghiệm', receiveHours: 6, privacy: { ...form.privacy, maskPhone: true } }).expect(200);
    const home = await http().get('/api/public/home').expect(200);
    expect(home.body.setting.unitName).toBe('UBND phường Thử Nghiệm');
    expect(home.body.setting.hamletLabel).toBe('Tổ dân phố');
    const d = await http().get('/api/admin/dashboard').set(bearer(tok.admin1)).expect(200);
    expect(d.body.todo.some((t: any) => t.key === 'unit')).toBe(false);
    expect(d.body.todo.some((t: any) => t.key === 'officers')).toBe(true);
    expect((await http().get('/api/admin/settings').set(bearer(tok.admin1))).body.receiveHours).toBe(6);
  });
  it('trang chủ công khai có đủ dữ liệu khởi tạo', async () => {
    const home = await http().get('/api/public/home').expect(200);
    const sections = new Set(home.body.menu.map((m: any) => m.section));
    expect(sections).toEqual(new Set(['services', 'security', 'explore']));
    expect(home.body.menu.length).toBe(10); // 11 ô (+ Trợ lý ảo đang ẩn) − ô "feedback" (nút nổi)
    expect(home.body.menu.some((m: any) => m.key === 'assistant')).toBe(false); // tính năng cũ đang ẩn
    expect(home.body.utilities).toHaveLength(0); // tiện ích cũ đang ẩn
    expect(home.body.banners).toHaveLength(0);
    expect(home.body.setting.facts.population).toBeTruthy();
    const sv = await http().get('/api/public/services').expect(200);
    expect(sv.body.items.length).toBeGreaterThanOrEqual(5);
    const hs = (await http().get('/api/public/hamlets')).body.items;
    expect(hs.length).toBeGreaterThanOrEqual(18);
    expect(hs.some((h: any) => h.area)).toBe(true);
    expect((await http().get('/api/public/officers')).body.items.length).toBe(5);
    const p = await http().get('/api/public/portal').expect(200);
    expect(p.body.directory.length).toBe(4);
    expect(p.body.timeline).toHaveLength(0);
    expect((await http().get('/api/public/hotlines')).body.items.length).toBe(5);
    expect((await http().get('/api/public/legal')).body.items.length).toBe(4);
    expect((await http().get('/api/public/culture')).body.items.length).toBe(3);
    expect((await http().get('/api/public/pledges')).body.items.length).toBe(4);
    const cats = (await http().get('/api/public/feedback-categories')).body.items;
    expect(cats.some((c: any) => c.name === 'An ninh trật tự' && c.isPolice)).toBe(true);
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
    expect(n).toBe(5);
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


describe('Người dân & phản ánh (Hạc Thành Số: không bắt buộc hồ sơ/CCCD)', () => {
  let ct: string; let hamletId: number; let fbId: number; let catId: number; let policeCatId: number;
  beforeAll(async () => {
    ct = await citizenLogin('c1');
    hamletId = (await http().get('/api/public/hamlets')).body.items[2].id;
    const cats = (await http().get('/api/public/feedback-categories')).body.items;
    catId = cats.find((c: any) => c.name === 'Trật tự đô thị').id;
    policeCatId = cats.find((c: any) => c.isPolice).id;
  });
  it('token Zalo không hợp lệ → 401 (không tin zaloId từ client)', async () => {
    await http().post('/api/auth/zalo').send({ accessToken: 'abc' }).expect(401);
    await http().post('/api/auth/zalo').send({ accessToken: 'mock:x', zaloId: 'hacker' }).expect(200);
  });
  it('chọn tổ dân phố lần đầu', async () => {
    const me0 = await http().get('/api/me').set(bearer(ct)).expect(200);
    expect(me0.body.hamletId).toBeNull();
    const me = await http().patch('/api/me/hamlet').set(bearer(ct)).send({ hamletId }).expect(200);
    expect(me.body.hamletId).toBe(hamletId);
    await http().patch('/api/me/hamlet').set(bearer(ct)).send({ hamletId: 999999 }).expect(404);
  });
  it('hồ sơ + CCCD là tính năng CŨ (đang ẩn): API hồ sơ bị chặn, gửi phản ánh KHÔNG cần hồ sơ', async () => {
    const r = await http().put('/api/me/profile').set(bearer(ct)).send({ fullName: 'A', phone: '0912345678', nationalId: '012345678901', hamletId, address: 'x', consent: true }).expect(403);
    expect(r.body.code).toBe('FEATURE_DISABLED');
    await http().post('/api/me/uploads').set(bearer(ct)).attach('file', await png(), { filename: 'a.png', contentType: 'image/png' }).expect(201);
  });
  it('gửi phản ánh: ảnh, lĩnh vực, hạn xử lý theo SLA; mỗi ảnh gắn một lần; tối đa 5 ảnh; mã không trùng', async () => {
    const ups: number[] = [];
    for (let i = 0; i < 2; i++) ups.push((await http().post('/api/me/uploads').set(bearer(ct)).attach('file', await png(30 + i), { filename: 'a.png', contentType: 'image/png' }).expect(201)).body.id);
    await http().post('/api/me/feedbacks').set(bearer(ct)).send({ content: 'y', uploadIds: [1, 2, 3, 4, 5, 6] }).expect(400);
    await http().post('/api/me/feedbacks').set(bearer(ct)).send({ content: '' }).expect(400);
    const r = await http().post('/api/me/feedbacks').set(bearer(ct)).send({ categoryId: catId, content: 'Lấn chiếm vỉa hè trước cửa hàng <b>x</b>', location: 'Ngõ 5', isAnonymous: false, contactName: 'Nguyễn Thị Thử', contactPhone: '0912 345 678', uploadIds: ups, lat: 19.8, lng: 105.78 }).expect(201);
    expect(r.body.code).toMatch(/^PA-\d{8}-[0-9A-F]{6}$/);
    fbId = r.body.id;
    const row = await prisma.feedback.findUniqueOrThrow({ where: { id: fbId } });
    expect(row.hamletId).toBe(hamletId); // lấy từ tổ dân phố đã chọn
    expect(row.contactPhone).toBe('0912345678');
    expect(Math.round((row.dueAt!.getTime() - row.createdAt.getTime()) / 86400_000)).toBe(5); // SLA 5 ngày của Trật tự đô thị
    await http().post('/api/me/feedbacks').set(bearer(ct)).send({ content: 'Trùng ảnh', uploadIds: [ups[0]] }).expect(404);
    const mine = await http().get('/api/me/feedbacks').set(bearer(ct)).expect(200);
    expect(mine.body.items[0].attachments).toHaveLength(2);
    expect(mine.body.items[0]).toMatchObject({ step: 0, field: { name: 'Trật tự đô thị' } });
    expect(mine.body.items[0].title).toContain('Lấn chiếm');
  });
  it('người dân khác không xem được phản ánh của bạn', async () => {
    const other = await citizenLogin('c2');
    await http().get(`/api/me/feedbacks/${fbId}`).set(bearer(other)).expect(404);
    await http().post(`/api/me/feedbacks/${fbId}/rate`).set(bearer(other)).send({ stars: 5 }).expect(404);
  });
  it('admin xem chi tiết: ẩn một phần SĐT theo quyền, CCCD không bao giờ trả đầy đủ, ghi nhật ký xem dữ liệu cá nhân', async () => {
    const full = await http().get(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1)).expect(200); // handler có quyền Duyệt → thấy SĐT đầy đủ
    expect(full.body.submitter.fullName).toBe('Nguyễn Thị Thử');
    expect(full.body.submitter.phone).toBe('0912345678');
    expect(full.body.attachments).toHaveLength(2);
    expect(full.body.content).not.toContain('<b>');
    expect(full.body.events[0].type).toBe('created');
    // tài khoản chỉ có quyền Xem: SĐT bị che
    const role = await http().post('/api/admin/roles').set(bearer(tok.admin1)).send({ name: 'Chỉ xem PA', permissions: { feedback: ['view'] } }).expect(201);
    await makeUser(prisma, 'viewer1', 'HANDLER');
    await prisma.adminUser.update({ where: { username: 'viewer1' }, data: { roleDefId: role.body.id } });
    const vt = (await adminLogin(http as any, 'viewer1', 'Passw0rd-Test')).body.accessToken;
    const masked = await http().get(`/api/admin/feedbacks/${fbId}`).set(bearer(vt)).expect(200);
    expect(masked.body.submitter.phone).toBe('091*****78');
    expect(masked.body.submitter.phoneMasked).toBe(true);
    await http().patch(`/api/admin/feedbacks/${fbId}`).set(bearer(vt)).send({ status: 'RECEIVED' }).expect(403);
    await http().patch(`/api/admin/feedbacks/${fbId}`).set(bearer(vt)).send({ leadUnit: 'X' }).expect(403); // phân công cần quyền Duyệt/Phân công
    const logs = await http().get('/api/admin/audit-logs?action=VIEW_PII').set(bearer(tok.admin1)).expect(200);
    expect(logs.body.items.some((l: any) => l.entity === 'feedbacks' && l.entityId === String(fbId))).toBe(true);
  });
  it('quy trình 5 bước: chờ tiếp nhận → đã tiếp nhận → đang xử lý (phân công) → chờ phản hồi → hoàn thành', async () => {
    await http().patch(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1)).send({ status: 'REPLIED', replyContent: 'x' }).expect(400); // không nhảy cóc
    await http().patch(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1)).send({ status: 'RECEIVED' }).expect(200);
    await http().patch(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1)).send({ status: 'PROCESSING', leadUnit: 'Đội trật tự đô thị', coUnit: 'Cán bộ Đô thị – MT', priority: 'URGENT', internalNote: 'Đã giao tổ trưởng' }).expect(200);
    await http().patch(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1)).send({ status: 'WAITING_REPLY' }).expect(200);
    await http().patch(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1)).send({ status: 'REPLIED' }).expect(400); // thiếu phản hồi
    await http().patch(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1)).send({ status: 'REPLIED', replyContent: 'Đã xử lý xong, cảm ơn bạn.' }).expect(200);
    await http().patch(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1)).send({ status: 'NEW' }).expect(400);
    const d = (await http().get(`/api/admin/feedbacks/${fbId}`).set(bearer(tok.handler1))).body;
    expect(d).toMatchObject({ status: 'REPLIED', leadUnit: 'Đội trật tự đô thị', priority: 'URGENT' });
    expect(d.events.map((e: any) => e.type)).toEqual(expect.arrayContaining(['created', 'status', 'assigned', 'priority', 'reply']));
    await http().post(`/api/admin/feedbacks/${fbId}/remind`).set(bearer(tok.handler1)).expect(201);
  });
  it('người dân thấy phản hồi + tiến trình 4 bước; badge giảm sau khi xem; không lộ ghi chú nội bộ; đánh giá sao một lần', async () => {
    expect((await http().get('/api/me').set(bearer(ct))).body.unseenReplies).toBe(1);
    const f = await http().get(`/api/me/feedbacks/${fbId}`).set(bearer(ct)).expect(200);
    expect(f.body).toMatchObject({ status: 'REPLIED', step: 4, replyContent: 'Đã xử lý xong, cảm ơn bạn.' });
    expect(JSON.stringify(f.body)).not.toContain('Đã giao tổ trưởng');
    expect((await http().get('/api/me').set(bearer(ct))).body.unseenReplies).toBe(0);
    await http().post(`/api/me/feedbacks/${fbId}/rate`).set(bearer(ct)).send({ stars: 6 }).expect(400);
    await http().post(`/api/me/feedbacks/${fbId}/rate`).set(bearer(ct)).send({ stars: 4 }).expect(201);
    await http().post(`/api/me/feedbacks/${fbId}/rate`).set(bearer(ct)).send({ stars: 5 }).expect(400); // chỉ một lần
    expect((await http().get(`/api/me/feedbacks/${fbId}`).set(bearer(ct))).body.rating).toBe(4);
  });
  it('chỉ đánh giá được khi đã hoàn thành', async () => {
    const r = await http().post('/api/me/feedbacks').set(bearer(ct)).send({ categoryId: catId, content: 'Chưa xử lý xong' }).expect(201);
    await http().post(`/api/me/feedbacks/${r.body.id}/rate`).set(bearer(ct)).send({ stars: 3 }).expect(400);
  });
  it('phản ánh ẩn danh: admin KHÔNG thấy thông tin người gửi; xuất Excel che danh tính và ghi nhật ký', async () => {
    const r = await http().post('/api/me/feedbacks').set(bearer(ct)).send({ categoryId: catId, content: 'nội dung ẩn danh', isAnonymous: true, contactName: 'Nguyễn Thị Thử', contactPhone: '0912345678' }).expect(201);
    const d = await http().get(`/api/admin/feedbacks/${r.body.id}`).set(bearer(tok.handler1)).expect(200);
    expect(d.body.submitter.anonymous).toBe(true);
    expect(JSON.stringify(d.body.submitter)).not.toMatch(/Nguyễn Thị Thử|0912345678/);
    expect((await prisma.feedback.findUniqueOrThrow({ where: { id: r.body.id } })).contactPhone).toBe(''); // không lưu liên hệ khi ẩn danh
    const x = await http().get('/api/admin/feedbacks/export.xlsx?status=NEW').set(bearer(tok.handler1)).buffer().parse(xlsxBody).expect(200);
    expect(x.headers['content-type']).toContain('spreadsheetml');
    expect((x.body as Buffer).subarray(0, 2).toString()).toBe('PK');
    await http().get('/api/admin/feedbacks/export.xlsx').set(bearer(vtoken())).expect(403);
    const logs = await http().get('/api/admin/audit-logs?action=EXPORT').set(bearer(tok.admin1)).expect(200);
    expect(logs.body.items.length).toBeGreaterThan(0);
  });
  it('đơn vị tắt ẩn danh → API từ chối phản ánh ẩn danh', async () => {
    const cur = (await http().get('/api/admin/settings').set(bearer(tok.admin1))).body;
    const { unitTypeLabel: _u, id: _i, updatedAt: _t, confirmedAt: _c, logoUploadId: _l, ...form } = cur;
    await http().put('/api/admin/settings').set(bearer(tok.admin1)).send({ ...form, privacy: { ...form.privacy, anonymousAllowed: false } }).expect(200);
    const r = await http().post('/api/me/feedbacks').set(bearer(ct)).send({ categoryId: catId, content: 'ẩn danh', isAnonymous: true }).expect(400);
    expect(r.body.code).toBe('ANON_NOT_ALLOWED');
    await http().put('/api/admin/settings').set(bearer(tok.admin1)).send({ ...form, privacy: { ...form.privacy, anonymousAllowed: true } }).expect(200);
  });
  it('phản ánh quá hạn: lọc "quá hạn", đếm, tự leo thang ghi sự kiện, hiện trên dashboard', async () => {
    const r = await http().post('/api/me/feedbacks').set(bearer(ct)).send({ categoryId: policeCatId, content: 'Tụ tập gây ồn ban đêm', isAnonymous: true }).expect(201);
    const row = await prisma.feedback.findUniqueOrThrow({ where: { id: r.body.id } });
    expect(Math.round((row.dueAt!.getTime() - row.createdAt.getTime()) / 86400_000)).toBe(1); // ANTT: 1 ngày
    await prisma.feedback.update({ where: { id: r.body.id }, data: { dueAt: new Date(Date.now() - 3600_000) } });
    const late = await http().get('/api/admin/feedbacks?late=1').set(bearer(tok.handler1)).expect(200);
    expect(late.body.items.some((i: any) => i.id === r.body.id && i.late)).toBe(true);
    expect((await http().get('/api/admin/feedbacks/counts').set(bearer(tok.handler1))).body.late).toBeGreaterThanOrEqual(1);
    const det = (await http().get(`/api/admin/feedbacks/${r.body.id}`).set(bearer(tok.handler1))).body;
    expect(det.police).toBe(true);
    expect(det.events.some((e: any) => e.type === 'escalated')).toBe(true);
    const dash = await http().get('/api/admin/dashboard').set(bearer(tok.admin1)).expect(200);
    expect(dash.body.kpis.late).toBeGreaterThanOrEqual(1);
    expect(dash.body.alerts.late).toBeGreaterThanOrEqual(1);
  });
  it('lọc danh sách theo trạng thái/tổ dân phố; tài khoản phạm vi TỔ chỉ thấy phản ánh của tổ mình', async () => {
    const l = await http().get(`/api/admin/feedbacks?status=NEW&hamletId=${hamletId}`).set(bearer(tok.handler1)).expect(200);
    expect(l.body.items.every((i: any) => i.status === 'NEW')).toBe(true);
    const other = (await http().get('/api/public/hamlets')).body.items[5].id;
    await makeUser(prisma, 'tdp1', 'HANDLER', { roleKey: 'hamlet_head', hamletId });
    await makeUser(prisma, 'tdp2', 'HANDLER', { roleKey: 'hamlet_head', hamletId: other });
    const t1 = (await adminLogin(http as any, 'tdp1', 'Passw0rd-Test')).body.accessToken;
    const t2 = (await adminLogin(http as any, 'tdp2', 'Passw0rd-Test')).body.accessToken;
    const a = await http().get('/api/admin/feedbacks').set(bearer(t1)).expect(200);
    expect(a.body.total).toBeGreaterThan(0);
    expect(a.body.items.every((i: any) => i.hamlet === (a.body.items[0].hamlet))).toBe(true);
    expect((await http().get('/api/admin/feedbacks').set(bearer(t2)).expect(200)).body.total).toBe(0);
    await http().get(`/api/admin/feedbacks/${fbId}`).set(bearer(t2)).expect(404); // không xem được phản ánh tổ khác
    await http().get('/api/admin/settings').set(bearer(t1)).expect(403);
  });
  it('danh sách người dân (tính năng cũ) đang ẩn; bật lại thì che CCCD/SĐT', async () => {
    await http().get('/api/admin/citizens').set(bearer(tok.handler1)).expect(403);
    await toggle('citizens', true).expect(200);
    const c = await http().get('/api/admin/citizens').set(bearer(tok.handler1)).expect(200);
    expect(JSON.stringify(c.body)).not.toMatch(/0912345678|012345678901/);
    await http().get('/api/admin/citizens').set(bearer(tok.editor1)).expect(403);
    await toggle('citizens', false).expect(200);
  });
});
function vtoken() { return tok.editor1; }

describe('Chế độ cũ "bắt buộc hồ sơ + CCCD" (tính năng ẩn, bật lại được)', () => {
  let ct: string; let hamletId: number;
  beforeAll(async () => { await toggle('citizen_profile_gate', true).expect(200); ct = await citizenLogin('legacy1'); hamletId = (await http().get('/api/public/hamlets')).body.items[3].id; });
  afterAll(async () => { await toggle('citizen_profile_gate', false); });
  it('CHẶN gửi phản ánh/tải ảnh khi hồ sơ chưa hoàn tất (ở backend)', async () => {
    const r = await http().post('/api/me/feedbacks').set(bearer(ct)).send({ content: 'C' }).expect(403);
    expect(r.body.code).toBe('PROFILE_INCOMPLETE');
    await http().post('/api/me/uploads').set(bearer(ct)).attach('file', await png(), { filename: 'a.png', contentType: 'image/png' }).expect(403);
  });
  it('validate hồ sơ; CCCD mã hóa; admin chỉ thấy CCCD che', async () => {
    const base = { fullName: 'Lê Văn Cũ', phone: '0912345670', nationalId: '012345678901', hamletId, address: 'Thôn 1', consent: true };
    await http().put('/api/me/profile').set(bearer(ct)).send({ ...base, nationalId: '123' }).expect(400);
    await http().put('/api/me/profile').set(bearer(ct)).send({ ...base, consent: false }).expect(400);
    const ok = await http().put('/api/me/profile').set(bearer(ct)).send(base).expect(200);
    expect(ok.body).toMatchObject({ profileComplete: true, nationalIdMasked: '********8901' });
    const row = await prisma.citizen.findFirstOrThrow({ where: { fullName: 'Lê Văn Cũ' } });
    expect(row.nationalIdEnc).not.toContain('012345678901');
    const fb = await http().post('/api/me/feedbacks').set(bearer(ct)).send({ content: 'Phản ánh chế độ cũ', isAnonymous: false }).expect(201);
    const d = await http().get(`/api/admin/feedbacks/${fb.body.id}`).set(bearer(tok.handler1)).expect(200);
    expect(d.body.submitter.nationalId).toBe('********8901'); // CCCD không bao giờ đầy đủ (khắc phục BR-02)
    expect(JSON.stringify(d.body)).not.toContain('012345678901');
  });
});

describe('Nhiệm vụ', () => {
  let taskId: number;
  it('giao việc cho toàn bộ tổ dân phố; cập nhật hoàn thành từng tổ; trạng thái tự tính', async () => {
    const bad = await http().post('/api/admin/tasks').set(bearer(tok.admin1)).send({ title: 'X', fromDate: '2026-12-10', toDate: '2026-12-01', allHamlets: true }).expect(400);
    expect(bad.body.errors.toDate).toBeTruthy();
    await http().post('/api/admin/tasks').set(bearer(tok.admin1)).send({ title: 'X', fromDate: '2026-12-01', toDate: '2026-12-10' }).expect(400); // chưa chọn đối tượng
    const r = await http().post('/api/admin/tasks').set(bearer(tok.admin1)).send({ title: 'Vận động cài Mini App', category: 'Chuyển đổi số', priority: 'PRIORITY', fromDate: '2099-01-01', toDate: '2099-01-31', allHamlets: true }).expect(201);
    taskId = r.body.id;
    expect(r.body.total).toBeGreaterThanOrEqual(18);
    expect(r.body).toMatchObject({ done: 0, status: 'Đang thực hiện' });
    await http().patch(`/api/admin/tasks/${taskId}/targets/${r.body.targets[0].id}`).set(bearer(tok.admin1)).send({ done: true }).expect(200);
    const l = await http().get('/api/admin/tasks').set(bearer(tok.admin1)).expect(200);
    expect(l.body.items.find((t: any) => t.id === taskId).done).toBe(1);
    expect(l.body.summary.total).toBeGreaterThanOrEqual(1);
    const past = await http().post('/api/admin/tasks').set(bearer(tok.admin1)).send({ title: 'Quá hạn', fromDate: '2020-01-01', toDate: '2020-01-31', units: ['Đội trật tự đô thị'] }).expect(201);
    expect(past.body.status).toBe('Quá hạn');
    expect((await http().get('/api/admin/tasks?status=Quá hạn').set(bearer(tok.admin1))).body.items.every((t: any) => t.status === 'Quá hạn')).toBe(true);
  });
  it('tổ trưởng chỉ cập nhật nhiệm vụ của tổ mình', async () => {
    const hs = (await http().get('/api/public/hamlets')).body.items;
    await makeUser(prisma, 'tdp3', 'HANDLER', { roleKey: 'hamlet_head', hamletId: hs[1].id });
    const t = (await adminLogin(http as any, 'tdp3', 'Passw0rd-Test')).body.accessToken;
    const mine = (await http().get('/api/admin/tasks').set(bearer(t)).expect(200)).body.items.find((x: any) => x.id === taskId);
    const own = mine.targets.find((x: any) => x.hamletId === hs[1].id);
    const foreign = mine.targets.find((x: any) => x.hamletId === hs[2].id);
    await http().patch(`/api/admin/tasks/${taskId}/targets/${own.id}`).set(bearer(t)).send({ done: true, note: 'xong' }).expect(200);
    await http().patch(`/api/admin/tasks/${taskId}/targets/${foreign.id}`).set(bearer(t)).send({ done: true }).expect(403);
    await http().post('/api/admin/tasks').set(bearer(t)).send({ title: 'x', fromDate: '2026-12-01', toDate: '2026-12-02', allHamlets: true }).expect(403);
  });
});

describe('Lịch hẹn · Hỏi đáp dịch vụ công · Đánh giá · Cam kết', () => {
  let ct: string;
  beforeAll(async () => { ct = await citizenLogin('eng1'); });
  it('đặt lịch hẹn → cán bộ xác nhận (cần quyền Duyệt)', async () => {
    await http().post('/api/me/appointments').set(bearer(ct)).send({ purpose: 'Gặp lãnh đạo phường', preferredDate: '2099-02-02', name: '', phone: 'abc' }).expect(400);
    const a = await http().post('/api/me/appointments').set(bearer(ct)).send({ purpose: 'Đăng ký khai sinh', preferredDate: '2099-02-02', session: 'CHIEU', name: 'Phạm Thị Hẹn', phone: '0912345671' }).expect(201);
    const l = await http().get('/api/admin/appointments?status=PENDING').set(bearer(tok.admin1)).expect(200);
    const row = l.body.items.find((x: any) => x.id === a.body.id);
    expect(row.phone).toBe('091*****71'); // SĐT che
    const viewer = (await adminLogin(http as any, 'viewer1', 'Passw0rd-Test')).body.accessToken; // chỉ có quyền xem phản ánh
    await http().patch(`/api/admin/appointments/${a.body.id}`).set(bearer(viewer)).send({ status: 'CONFIRMED' }).expect(403);
    await http().patch(`/api/admin/appointments/${a.body.id}`).set(bearer(tok.admin1)).send({ status: 'XYZ' }).expect(400);
    await http().patch(`/api/admin/appointments/${a.body.id}`).set(bearer(tok.admin1)).send({ status: 'CONFIRMED' }).expect(200);
    expect((await http().get('/api/me/appointments').set(bearer(ct))).body.items[0].status).toBe('CONFIRMED');
  });
  it('hỏi đáp dịch vụ công: hỏi → trả lời → công khai (ẩn người hỏi)', async () => {
    const q = await http().post('/api/me/questions').set(bearer(ct)).send({ field: 'Hộ tịch', question: 'Làm khai sinh cần giấy tờ gì?', phone: '0912345672' }).expect(201);
    expect((await http().get('/api/public/questions')).body.items).toHaveLength(0);
    await http().put(`/api/admin/questions/${q.body.id}`).set(bearer(tok.handler1)).send({ answer: 'Tờ khai, giấy chứng sinh…' }).expect(403); // handler không có quyền sửa thủ tục
    await http().put(`/api/admin/questions/${q.body.id}`).set(bearer(tok.editor1)).send({ answer: '' }).expect(400);
    await http().put(`/api/admin/questions/${q.body.id}`).set(bearer(tok.editor1)).send({ answer: 'Tờ khai, giấy chứng sinh…', isPublic: true }).expect(200);
    const pub = (await http().get('/api/public/questions')).body.items;
    expect(pub).toHaveLength(1);
    expect(JSON.stringify(pub)).not.toContain('0912345672');
    expect((await http().get('/api/me/questions').set(bearer(ct))).body.items[0].status).toBe('ANSWERED');
  });
  it('ý kiến & đánh giá: gửi sao, thống kê trung bình/phân bố', async () => {
    await http().post('/api/me/ratings').set(bearer(ct)).send({ stars: 0 }).expect(400);
    await http().post('/api/me/ratings').set(bearer(ct)).send({ stars: 5, field: 'Thủ tục hành chính', comment: 'Cán bộ hướng dẫn tận tình' }).expect(201);
    await http().post('/api/me/ratings').set(bearer(ct)).send({ stars: 3, field: 'Trật tự đô thị', comment: 'Cần xử lý dứt điểm' }).expect(201);
    const s = (await http().get('/api/admin/ratings/summary').set(bearer(tok.admin1)).expect(200)).body;
    expect(s.count).toBeGreaterThanOrEqual(3); // gồm sao của phản ánh đã đánh giá ở trên
    expect(s.distribution.find((d: any) => d.stars === 5).count).toBeGreaterThanOrEqual(1);
    expect(s.byField.some((f: any) => f.name === 'Thủ tục hành chính')).toBe(true);
    expect(s.recent.some((r: any) => r.comment.includes('tận tình'))).toBe(true);
    await http().get('/api/admin/ratings/summary').set(bearer(tok.handler1)).expect(403);
  });
  it('cam kết: ký có chữ ký ảnh (lưu tệp), thống kê số bản đã ký; danh sách có SĐT che + ghi nhật ký', async () => {
    const t = (await http().get('/api/public/pledges')).body.items[0];
    const dataUrl = `data:image/png;base64,${(await png(120, 50)).toString('base64')}`;
    await http().post(`/api/me/pledges/${t.id}/sign`).set(bearer(ct)).send({ name: 'Trần Văn Ký', address: 'Tổ 3, Điện Biên', phone: '0912345673', agree: false, signature: dataUrl }).expect(400);
    await http().post(`/api/me/pledges/${t.id}/sign`).set(bearer(ct)).send({ name: 'Trần Văn Ký', address: 'Tổ 3, Điện Biên', phone: '0912345673', agree: true, signature: 'data:text/html;base64,AAAA' }).expect(400);
    await http().post(`/api/me/pledges/${t.id}/sign`).set(bearer(ct)).send({ name: 'Trần Văn Ký', address: 'Tổ 3, Điện Biên', phone: '0912345673', agree: true, signature: dataUrl }).expect(201);
    const sum = (await http().get('/api/admin/pledges/summary').set(bearer(tok.admin1)).expect(200)).body.items.find((p: any) => p.id === t.id);
    expect(sum.signed).toBe(1);
    const sig = (await http().get(`/api/admin/pledges/${t.id}/signatures`).set(bearer(tok.admin1)).expect(200)).body.items[0];
    expect(sig.phone).toBe('091*****73');
    expect(sig.signature).toMatch(/^\/uploads\//);
    await http().get(`/api/admin/pledges/${t.id}/signatures`).set(bearer(tok.handler1)).expect(403);
    expect((await http().get('/api/admin/audit-logs?action=VIEW_PII').set(bearer(tok.admin1))).body.items.some((l: any) => l.entity === 'pledges')).toBe(true);
  });
});

describe('Thông báo Broadcast', () => {
  it('toàn phường / theo tổ dân phố / hẹn giờ; người dân chỉ thấy thông báo của mình; đánh dấu đã đọc', async () => {
    const hs = (await http().get('/api/public/hamlets')).body.items;
    const a = await citizenLogin('bc1'); const b = await citizenLogin('bc2');
    await http().patch('/api/me/hamlet').set(bearer(a)).send({ hamletId: hs[0].id }).expect(200);
    await http().patch('/api/me/hamlet').set(bearer(b)).send({ hamletId: hs[1].id }).expect(200);
    await http().post('/api/admin/broadcasts').set(bearer(tok.editor1)).send({ title: 'x', content: 'y', sendNow: true }).expect(403);
    await http().post('/api/admin/broadcasts').set(bearer(tok.admin1)).send({ title: '', content: 'y' }).expect(400);
    const all = await http().post('/api/admin/broadcasts').set(bearer(tok.admin1)).send({ title: 'Lịch tổng vệ sinh', content: 'Toàn phường', sendNow: true }).expect(201);
    expect(all.body.recipientCount).toBeGreaterThanOrEqual(2);
    await http().post('/api/admin/broadcasts').set(bearer(tok.admin1)).send({ title: 'Họp tổ', content: 'Chỉ tổ 1', targetHamletId: hs[0].id, sendNow: true }).expect(201);
    const future = await http().post('/api/admin/broadcasts').set(bearer(tok.admin1)).send({ title: 'Hẹn giờ', content: 'Chưa tới giờ', scheduledAt: new Date(Date.now() + 86400_000).toISOString() }).expect(201);
    const draft = await http().post('/api/admin/broadcasts').set(bearer(tok.admin1)).send({ title: 'Bản nháp', content: 'chưa gửi' }).expect(201);
    expect(future.body.status).toBe('SCHEDULED');
    expect(draft.body.status).toBe('DRAFT');
    const na = (await http().get('/api/me/notices').set(bearer(a)).expect(200)).body.items;
    const nb = (await http().get('/api/me/notices').set(bearer(b)).expect(200)).body.items;
    expect(na.map((x: any) => x.title).sort()).toEqual(['Họp tổ', 'Lịch tổng vệ sinh']);
    expect(nb.map((x: any) => x.title)).toEqual(['Lịch tổng vệ sinh']);
    expect((await http().get('/api/me').set(bearer(a))).body.unreadNotices).toBe(2);
    await http().post(`/api/me/notices/${na[0].id}/read`).set(bearer(a)).expect(201);
    expect((await http().get('/api/me').set(bearer(a))).body.unreadNotices).toBe(1);
    // hẹn giờ đã đến hạn → tự chuyển "đã gửi"
    await prisma.broadcast.update({ where: { id: future.body.id }, data: { scheduledAt: new Date(Date.now() - 1000) } });
    expect((await http().get('/api/me/notices').set(bearer(b))).body.items.some((x: any) => x.title === 'Hẹn giờ')).toBe(true);
    const adm = (await http().get('/api/admin/broadcasts').set(bearer(tok.admin1)).expect(200)).body;
    expect(adm.note).toContain('Zalo OA');
    expect(adm.items.find((x: any) => x.title === 'Lịch tổng vệ sinh').opened).toBeGreaterThanOrEqual(0);
    await http().post(`/api/admin/broadcasts/${draft.body.id}/send`).set(bearer(tok.admin1)).expect(201);
    await http().delete(`/api/admin/broadcasts/${draft.body.id}`).set(bearer(tok.admin1)).expect(400); // đã gửi thì không xóa
  });
});

describe('Báo cáo & thống kê', () => {
  it('dashboard: KPI từ dữ liệu thật, chuỗi theo ngày, theo lĩnh vực, cảnh báo, thẻ việc cần hoàn thiện', async () => {
    const d = (await http().get('/api/admin/dashboard?days=14').set(bearer(tok.admin1)).expect(200)).body;
    expect(d.series).toHaveLength(14);
    expect(d.kpis.total).toBe(await prisma.feedback.count());
    expect(d.kpis.ratingAvg).toBe(4);
    expect(d.byField.some((f: any) => f.name === 'Trật tự đô thị')).toBe(true);
    expect(d.alerts).toHaveProperty('appointmentsPending');
    expect(d.miniapp.accounts).toBe(await prisma.citizen.count());
    // dashboard không lộ thẻ "việc cần hoàn thiện" cho người không có quyền xem Cài đặt
    expect((await http().get('/api/admin/dashboard').set(bearer(tok.handler1)).expect(200)).body.todo).toEqual([]);
  });
  it('ma trận lĩnh vực × tổ dân phố + xuất Excel (quyền Xuất dữ liệu, ghi nhật ký)', async () => {
    const m = (await http().get('/api/admin/reports/matrix').set(bearer(tok.admin1)).expect(200)).body;
    expect(m.fields.length).toBe(6);
    expect(m.rows.reduce((a: number, r: any) => a + r.total, 0)).toBeGreaterThan(0);
    const x = await http().get('/api/admin/reports/matrix.xlsx').set(bearer(tok.admin1)).buffer().parse(xlsxBody).expect(200);
    expect((x.body as Buffer).subarray(0, 2).toString()).toBe('PK');
    await http().get('/api/admin/reports/matrix').set(bearer(tok.handler1)).expect(403);
    await http().get('/api/admin/reports/matrix.xlsx').set(bearer(tok.leader1)).expect(403); // leader có Xem nhưng chưa có Xuất dữ liệu ở module này
  });
  it('báo cáo tổ dân phố theo tháng', async () => {
    const r = (await http().get('/api/admin/reports/hamlets').set(bearer(tok.admin1)).expect(200)).body;
    expect(r.month).toMatch(/^\d{4}-\d{2}$/);
    expect(r.rows.length).toBeGreaterThanOrEqual(18);
    expect(r.rows.some((x: any) => x.feedbacks > 0 && x.rate >= 0)).toBe(true);
    const x = await http().get('/api/admin/reports/hamlets.xlsx').set(bearer(tok.admin1)).buffer().parse(xlsxBody).expect(200);
    expect((x.body as Buffer).subarray(0, 2).toString()).toBe('PK');
  });
  it('người dùng MiniApp: thống kê tổng hợp, KHÔNG có dữ liệu định danh, không bịa số OA/lượt truy cập', async () => {
    const u = (await http().get('/api/admin/reports/miniapp-users').set(bearer(tok.admin1)).expect(200)).body;
    expect(u.total).toBe(await prisma.citizen.count());
    expect(u.growth).toHaveLength(30);
    expect(u.oaFollowers).toBeNull();
    expect(u.visits30d).toBeNull();
    expect(JSON.stringify(u)).not.toMatch(/zalo|fullName|phone/i);
  });
  it('bản đồ điểm phản ánh có tọa độ', async () => {
    const m = (await http().get('/api/admin/reports/map').set(bearer(tok.admin1)).expect(200)).body;
    expect(m.points.length).toBeGreaterThanOrEqual(1);
    expect(m.points[0]).toHaveProperty('color');
    await http().get('/api/admin/reports/map').set(bearer(tok.editor1)).expect(403);
  });
  it('nhập tổ dân phố từ Excel (tạo mới + cập nhật), kiểm tra tệp', async () => {
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Tổ');
    ws.addRow(['Tên tổ', 'Khu vực', 'Tổ trưởng', 'SĐT', 'Số hộ']);
    ws.addRow(['Tổ Excel 1', 'Điện Biên', 'Nguyễn A', '0912 111 222', 250]);
    ws.addRow(['Tổ Excel 2', 'Lam Sơn', 'Trần B', '0912111333', '180']);
    ws.addRow(['Tổ Excel 1', 'Điện Biên', 'Nguyễn A mới', '0912111222', 260]);
    ws.addRow(['', 'bỏ qua']);
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    const r = await http().post('/api/admin/hamlets-import').set(bearer(tok.admin1)).attach('file', buf, { filename: 'to.xlsx', contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }).expect(201);
    expect(r.body).toMatchObject({ created: 2, updated: 1, skipped: 1 });
    const h = await prisma.hamlet.findUniqueOrThrow({ where: { name: 'Tổ Excel 1' } });
    expect(h).toMatchObject({ leaderName: 'Nguyễn A mới', householdCount: 260, leaderPhone: '0912111222' });
    await http().post('/api/admin/hamlets-import').set(bearer(tok.admin1)).attach('file', Buffer.from('không phải excel'), { filename: 'x.xlsx' }).expect(400);
    await http().post('/api/admin/hamlets-import').set(bearer(tok.handler1)).attach('file', buf, { filename: 'to.xlsx' }).expect(403);
  });
});


describe('Persist theo Zalo ID & bảo mật bổ sung', () => {
  it('đăng nhập lại (token mới) vẫn ra đúng tổ dân phố đã chọn — chỉ chọn một lần', async () => {
    const hamletId = (await http().get('/api/public/hamlets')).body.items[4].id;
    const t1 = await citizenLogin('persist1');
    expect((await http().post('/api/auth/zalo').send({ accessToken: 'mock:persist1' })).body.needsHamlet).toBe(true);
    await http().patch('/api/me/hamlet').set(bearer(t1)).send({ hamletId }).expect(200);
    const again = await http().post('/api/auth/zalo').send({ accessToken: 'mock:persist1' }).expect(200);
    expect(again.body.needsHamlet).toBe(false);
    expect((await http().get('/api/me').set(bearer(again.body.token))).body.hamletId).toBe(hamletId);
    expect(await prisma.citizen.count({ where: { zaloId: 'mock-persist1' } })).toBe(1);
    const other = await citizenLogin('persist2');
    expect((await http().get('/api/me').set(bearer(other))).body.hamletId).toBeNull();
  });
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
  it('idempotent: chạy lại không nhân bản dữ liệu, không ghi đè lựa chọn Feature Toggle / ma trận quyền', async () => {
    await toggle('legal', false).expect(200);
    const counts = async () => Promise.all([
      prisma.hamlet.count(), prisma.homeMenuItem.count(), prisma.utilityItem.count(), prisma.homeBanner.count(), prisma.adminService.count({ where: { isPlaceholder: true } }),
      prisma.faq.count(), prisma.faqCategory.count(), prisma.directoryEntry.count(), prisma.timelineEntry.count(), prisma.receptionSite.count(), prisma.receptionSchedule.count(),
      prisma.officer.count({ where: { isMock: true } }), prisma.news.count({ where: { isMock: true } }), prisma.feedbackCategory.count(), prisma.siteSetting.count(),
      prisma.featureFlag.count(), prisma.roleDef.count(), prisma.department.count(), prisma.hotline.count(), prisma.legalDoc.count(), prisma.cultureSite.count(), prisma.pledgeTemplate.count(),
    ]);
    const a = await counts();
    await runSeed(prisma, () => {});
    await runSeed(prisma, () => {});
    expect(await counts()).toEqual(a);
    expect((await prisma.featureFlag.findUniqueOrThrow({ where: { key: 'legal' } })).enabled).toBe(false); // lựa chọn của Super Admin được giữ
    await toggle('legal', true).expect(200);
    expect(await prisma.news.count({ where: { isMock: true } })).toBeGreaterThanOrEqual(4);
  });
  it('mọi tính năng trong registry đều có bản ghi; Foodtour/OCOP không có', async () => {
    const keys = (await prisma.featureFlag.findMany()).map((f) => f.key);
    expect(keys).toEqual(expect.arrayContaining(['feedback', 'tasks', 'broadcast', 'faq', 'banners', 'citizens']));
    expect(keys.some((k) => /food|ocop/i.test(k))).toBe(false);
  });
});
