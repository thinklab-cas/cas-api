import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'fs';
import * as path from 'path';

/**
 * Áp ảnh demo (assets/demo/*) cho banner và tin mẫu ĐÃ CÓ trong CSDL (seed chỉ tạo mới, không ghi đè).
 * Chỉ động vào bản ghi còn là giữ chỗ/mẫu (isPlaceholder / isMock) — không bao giờ đè nội dung cán bộ đã sửa.
 */
const dir = path.resolve(process.env.SEED_DATA_DIR ?? path.join(__dirname, '../../seed-data'));
const prisma = new PrismaClient();
(async () => {
  const banners = JSON.parse(readFileSync(path.join(dir, 'banners.json'), 'utf8')) as { title: string; imageUrl: string; sortOrder: number }[];
  const news = JSON.parse(readFileSync(path.join(dir, 'news.json'), 'utf8')).items as { slug: string; coverUrl: string }[];
  // Banner giữ chỗ cũ (ảnh SVG tự vẽ) → thay bằng banner demo
  const old = await prisma.homeBanner.deleteMany({ where: { isPlaceholder: true, imageUrl: { startsWith: '/assets/placeholder/banner-' } } });
  for (const b of banners) {
    if (!(await prisma.homeBanner.findFirst({ where: { imageUrl: b.imageUrl } }))) await prisma.homeBanner.create({ data: { ...b, isPlaceholder: true } });
  }
  let n = 0;
  for (const it of news) n += (await prisma.news.updateMany({ where: { slug: it.slug, isMock: true }, data: { coverUrl: it.coverUrl } })).count;
  console.log(`Ảnh demo: gỡ ${old.count} banner giữ chỗ cũ, cập nhật ảnh bìa ${n} tin mẫu.`);
})().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
