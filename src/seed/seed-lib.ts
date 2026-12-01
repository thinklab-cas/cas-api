import { PrismaClient } from '@prisma/client';
import { UNIT_DEFAULTS } from '@cas/shared';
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
      addressIntro: 'Công an xã [TÊN XÃ] được thành lập và đi vào hoạt động theo chủ trương sắp xếp đơn vị hành chính. Với phương châm “Vì Nhân dân phục vụ”, cán bộ, chiến sĩ luôn tận tụy phục vụ Nhân dân. [Nội dung giữ chỗ]',
      mapCenterLat: UNIT_DEFAULTS.mapCenter.lat, mapCenterLng: UNIT_DEFAULTS.mapCenter.lng, mapZoom: UNIT_DEFAULTS.mapCenter.zoom,
    },
  });

  for (const [i, h] of load<any[]>('hamlets').entries())
    await prisma.hamlet.upsert({ where: { name: h.name }, update: {}, create: { name: h.name, sortOrder: i + 1, isPlaceholder: true } });
  for (const m of load<any[]>('menu'))
    await prisma.homeMenuItem.upsert({ where: { key: m.key }, update: {}, create: m });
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
      const { site, date, ...rest } = s;
      const k = kind === 'regular' ? 'REGULAR' : 'LEADER';
      const d = date ? new Date(`${date}T00:00:00.000Z`) : null;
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
