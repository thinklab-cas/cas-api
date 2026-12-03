import { PrismaClient } from '@prisma/client';
import { FEATURES, LEGACY_ROLE_PRESET, ROLE_PRESETS, UNIT_DEFAULTS } from '@cas/shared';
import * as argon2 from 'argon2';
import { randomBytes } from 'crypto';
import { readFileSync } from 'fs';
import * as path from 'path';
import { cleanHtml } from '../common/sanitize';

/** Mật khẩu mặc định của superadmin khi chạy dev/test (không production). Tài khoản buộc đổi mật khẩu ở lần đăng nhập đầu. */
const DEV_DEFAULT_ADMIN_PASSWORD = '123456';
const dataDir = path.resolve(process.env.SEED_DATA_DIR ?? path.join(__dirname, '../../seed-data'));
const load = <T = any>(n: string): T => JSON.parse(readFileSync(path.join(dataDir, `${n}.json`), 'utf8'));

/**
 * Seed IDEMPOTENT: chỉ TẠO nếu chưa có (theo khóa tự nhiên), KHÔNG ghi đè nội dung admin đã sửa.
 * Chạy lại nhiều lần không nhân bản dữ liệu.
 */
export async function runSeed(prisma: PrismaClient, log: (m: string) => void = console.log) {
  const ensure = async (find: () => Promise<unknown>, create: () => Promise<unknown>) => { if (!(await find())) await create(); };

  await prisma.siteSetting.upsert({
    where: { id: 1 }, update: {},
    create: {
      id: 1, unitType: UNIT_DEFAULTS.unitType, placeName: UNIT_DEFAULTS.placeName, address: UNIT_DEFAULTS.address, hotline: UNIT_DEFAULTS.hotline,
      slogan: UNIT_DEFAULTS.slogan, primaryColor: UNIT_DEFAULTS.primaryColor, workingHours: UNIT_DEFAULTS.workingHours, logoUrl: '/assets/placeholder/logo.svg',
      addressIntro: 'UBND phường Hạc Thành được thành lập từ 01/7/2025 trên cơ sở sắp xếp các phường trung tâm thành phố Thanh Hóa cũ; là trung tâm hành chính, kinh tế của tỉnh. [Nội dung cần xác nhận]',
      facts: { population: '197.142', area: '24,63 km²', areaCount: '12', policePoints: '4', intro: 'Nguồn: báo chí sau sắp xếp ĐVHC 7/2025 — cần xác nhận số liệu chính thức.' },
      privacy: { anonymousAllowed: true, maskPhone: true, logViews: true, retentionEnabled: false, retentionMonths: 24 },
      mapCenterLat: UNIT_DEFAULTS.mapCenter.lat, mapCenterLng: UNIT_DEFAULTS.mapCenter.lng, mapZoom: UNIT_DEFAULTS.mapCenter.zoom,
    },
  });

  // --- Feature Toggle: tạo bản ghi cho mọi khóa registry (KHÔNG ghi đè lựa chọn đã có)
  for (const d of FEATURES) await prisma.featureFlag.upsert({ where: { key: d.key }, update: {}, create: { key: d.key, enabled: d.defaultState === 'ON' } });

  // --- Vai trò & ma trận quyền (không ghi đè ma trận đã chỉnh)
  for (const r of ROLE_PRESETS)
    await prisma.roleDef.upsert({ where: { key: r.key }, update: {}, create: { key: r.key, name: r.name, description: r.description, system: true, scope: r.scope, permissions: r.permissions as any } });
  // Tài khoản cũ (chỉ có enum role) → gán vai trò hệ thống tương ứng
  for (const [legacy, key] of Object.entries(LEGACY_ROLE_PRESET)) {
    const rd = await prisma.roleDef.findUnique({ where: { key } });
    if (rd) await prisma.adminUser.updateMany({ where: { role: legacy as any, roleDefId: null }, data: { roleDefId: rd.id } });
  }
  // Nhãn mặc định cũ (chưa bị admin sửa) → nhãn mới của Hạc Thành Số
  for (const [key, oldLabel, label, description] of [['services', 'Dịch vụ hành chính', 'Thủ tục hành chính', 'Tra cứu, nộp hồ sơ'], ['portal', 'Cổng thông tin số', 'Giới thiệu phường', 'Bộ máy, liên hệ'], ['assistant', 'Trợ lý ảo CAND', 'Trợ lý ảo', 'Hỏi đáp thường gặp'], ['feedback', 'Phản ánh góp ý', 'Phản ánh – kiến nghị', 'Gửi phản ánh tới UBND phường']])
    await prisma.homeMenuItem.updateMany({ where: { key, label: oldLabel }, data: { label, description } });
  for (const d of load<any[]>('departments')) await prisma.department.upsert({ where: { name: d.name }, update: {}, create: d });

  for (const [i, h] of load<any[]>('hamlets').entries())
    await prisma.hamlet.upsert({ where: { name: h.name }, update: {}, create: { name: h.name, area: h.area ?? '', sortOrder: i + 1, isPlaceholder: true } });
  for (const m of load<any[]>('menu'))
    await prisma.homeMenuItem.upsert({ where: { key: m.key }, update: {}, create: m });
  // Ô cũ (bản Công an số) chưa có khóa tính năng → gắn khóa/nhóm mới; không đụng nhãn admin đã sửa
  for (const m of load<any[]>('menu'))
    await prisma.homeMenuItem.updateMany({ where: { key: m.key, featureKey: '' }, data: { featureKey: m.featureKey, section: m.section } });
  for (const u of load<any[]>('utilities'))
    await prisma.utilityItem.upsert({ where: { key: u.key }, update: {}, create: u });
  for (const b of load<any[]>('banners'))
    await ensure(() => prisma.homeBanner.findFirst({ where: { title: b.title } }), () => prisma.homeBanner.create({ data: { ...b, isPlaceholder: true } }));
  for (const c of load<any[]>('feedback-categories'))
    await prisma.feedbackCategory.upsert({ where: { name: c.name }, update: {}, create: c });
  for (const s of load<any[]>('services'))
    await prisma.adminService.upsert({ where: { name: s.name }, update: {}, create: { ...s, isPlaceholder: true } });

  for (const [ci, c] of load<any[]>('faq').entries()) {
    const cat = await prisma.faqCategory.upsert({ where: { name: c.category }, update: {}, create: { name: c.category, icon: c.icon, sortOrder: ci + 1 } });
    for (const [fi, f] of c.faqs.entries())
      await ensure(
        () => prisma.faq.findFirst({ where: { categoryId: cat.id, question: f.q } }),
        () => prisma.faq.create({ data: { categoryId: cat.id, question: f.q, answerHtml: cleanHtml(f.a), sortOrder: fi + 1, isPlaceholder: true } }),
      );
  }
  for (const d of load<any[]>('directory'))
    await ensure(() => prisma.directoryEntry.findFirst({ where: { title: d.title, description: d.description } }), () => prisma.directoryEntry.create({ data: { ...d, isPlaceholder: true } }));
  for (const t of load<any[]>('timeline'))
    await ensure(() => prisma.timelineEntry.findFirst({ where: { label: t.label } }), () => prisma.timelineEntry.create({ data: { ...t, contentHtml: cleanHtml(t.contentHtml), isPlaceholder: true } }));

  const rc = load<any>('reception');
  const siteId: Record<string, number> = {};
  for (const s of rc.sites) {
    const row = (await prisma.receptionSite.findFirst({ where: { name: s.name } })) ?? (await prisma.receptionSite.create({ data: { ...s, isPlaceholder: true } }));
    siteId[s.name] = row.id;
  }
  for (const kind of ['regular', 'leader'] as const)
    for (const s of rc[kind]) {
      const { site, date, daysAhead, ...rest } = s;
      const k = kind === 'regular' ? 'REGULAR' : 'LEADER';
      const d = daysAhead != null ? new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z') : date ? new Date(`${date}T00:00:00.000Z`) : null;
      if (d && daysAhead != null) d.setUTCDate(d.getUTCDate() + daysAhead);
      await ensure(
        () => prisma.receptionSchedule.findFirst({ where: { kind: k, title: s.title, date: d } }),
        () => prisma.receptionSchedule.create({ data: { ...rest, kind: k, date: d, siteId: siteId[site] ?? null, isPlaceholder: true } }),
      );
    }

  const hamlets = await prisma.hamlet.findMany();
  for (const o of load<any[]>('officers')) {
    const { hamlets: hn, ...rest } = o;
    await ensure(
      () => prisma.officer.findFirst({ where: { fullName: o.fullName } }),
      () => prisma.officer.create({
        data: { ...rest, avatarUrl: '/assets/placeholder/avatar.svg', geocodeStatus: 'MANUAL', isMock: true, hamlets: { connect: hamlets.filter((h) => hn.includes(h.name)).map((h) => ({ id: h.id })) } },
      }),
    );
  }

  const nw = load<any>('news');
  const catId: Record<string, number> = {};
  for (const [i, c] of nw.categories.entries()) catId[c.name] = (await prisma.newsCategory.upsert({ where: { slug: c.slug }, update: {}, create: { name: c.name, slug: c.slug, sortOrder: i + 1 } })).id;
  for (const n of nw.items) {
    const publishAt = new Date(Date.now() - n.daysAgo * 86400_000);
    await prisma.news.upsert({
      where: { slug: n.slug }, update: {},
      create: { title: n.title, slug: n.slug, summary: n.summary, contentHtml: cleanHtml(n.contentHtml), categoryId: catId[n.category], coverUrl: n.coverUrl, status: 'PUBLISHED', publishAt, isPinned: n.isPinned, isMock: true },
    });
  }

  // --- Nội dung mới của Hạc Thành Số
  for (const h of load<any[]>('hotlines'))
    await ensure(() => prisma.hotline.findFirst({ where: { name: h.name } }), () => prisma.hotline.create({ data: h }));
  for (const d of load<any[]>('legal-docs'))
    await ensure(() => prisma.legalDoc.findFirst({ where: { title: d.title } }), () => prisma.legalDoc.create({ data: d }));
  for (const c of load<any[]>('culture')) {
    const { hamlet, ...rest } = c;
    const hid = hamlet ? (await prisma.hamlet.findUnique({ where: { name: hamlet } }))?.id ?? null : null;
    await ensure(() => prisma.cultureSite.findFirst({ where: { name: c.name } }), () => prisma.cultureSite.create({ data: { ...rest, hamletId: hid, isPlaceholder: true } }));
  }
  for (const p of load<any[]>('pledges'))
    await prisma.pledgeTemplate.upsert({ where: { title: p.title }, update: {}, create: { ...p, isPlaceholder: true } });

  // Tài khoản quản trị khởi tạo — mật khẩu lấy từ biến môi trường, buộc đổi ở lần đăng nhập đầu.
  const username = (process.env.SEED_ADMIN_USERNAME ?? 'superadmin').toLowerCase();
  if (!(await prisma.adminUser.findUnique({ where: { username } }))) {
    let password = process.env.SEED_ADMIN_PASSWORD;
    let generated = false;
    if (!password) {
      if (process.env.NODE_ENV === 'production') throw new Error('Thiếu SEED_ADMIN_PASSWORD khi khởi tạo trên môi trường production');
      password = DEV_DEFAULT_ADMIN_PASSWORD;
      generated = true;
    }
    await prisma.adminUser.create({ data: { username, fullName: 'Quản trị hệ thống', role: 'SUPER_ADMIN', passwordHash: await argon2.hash(password), mustChangePassword: true } });
    log(`Đã tạo tài khoản quản trị "${username}"${generated ? ` với mật khẩu mặc định ${password} (chỉ cho dev)` : ' (mật khẩu lấy từ SEED_ADMIN_PASSWORD)'} — buộc đổi mật khẩu khi đăng nhập lần đầu.`);
  }
  log('Seed hoàn tất.');
}
