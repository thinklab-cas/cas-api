import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { HomeDto, NewsItemDto, OfficerDto } from '@cas/shared';
import { PrismaService } from '../common/prisma.service';
import { pageParams, toId } from '../common/zod';
import { SettingsService } from './settings.controller';

const published = () => ({ status: 'PUBLISHED' as const, publishAt: { lte: new Date() }, category: { enabled: true } });
const newsDto = (n: any, withBody = false): NewsItemDto => ({
  id: n.id, title: n.title, summary: n.summary, coverUrl: n.coverUrl, category: n.category.name, categoryId: n.categoryId,
  isPinned: n.isPinned, isMock: n.isMock, publishedAt: (n.publishAt ?? n.createdAt).toISOString(), ...(withBody ? { contentHtml: n.contentHtml } : {}),
});
const en = { where: { enabled: true }, orderBy: [{ sortOrder: 'asc' as const }, { id: 'asc' as const }] };

/** API công khai cho mini app (chỉ đọc, không cần đăng nhập). */
@Controller('public')
export class PublicController {
  constructor(private prisma: PrismaService, private settings: SettingsService) {}

  @Get('home')
  async home(): Promise<HomeDto> {
    const [setting, banners, menu, utilities, news] = await Promise.all([
      this.settings.publicView(),
      this.prisma.homeBanner.findMany(en),
      this.prisma.homeMenuItem.findMany(en),
      this.prisma.utilityItem.findMany(en),
      this.prisma.news.findMany({ where: published(), orderBy: [{ isPinned: 'desc' }, { publishAt: 'desc' }], take: 5, include: { category: true } }),
    ]);
    return {
      setting,
      banners: banners.map((b) => ({ id: b.id, title: b.title, imageUrl: b.imageUrl, linkUrl: b.linkUrl })),
      menu: menu.map((m) => ({ id: m.id, key: m.key, label: m.label, description: m.description, icon: m.icon, color: m.color, isComingSoon: m.isComingSoon })),
      utilities: utilities.map((u) => ({ id: u.id, label: u.label, icon: u.icon })),
      news: news.map((n) => newsDto(n)),
    };
  }

  @Get('hamlets') async hamlets() { return { items: (await this.prisma.hamlet.findMany(en)).map((h) => ({ id: h.id, name: h.name })) }; }
  @Get('feedback-categories') async fbCats() { return { items: (await this.prisma.feedbackCategory.findMany(en)).map((c) => ({ id: c.id, name: c.name })) }; }

  @Get('officers')
  async officers(): Promise<{ items: OfficerDto[] }> {
    const rows = await this.prisma.officer.findMany({ ...en, include: { hamlets: { select: { id: true, name: true }, orderBy: { sortOrder: 'asc' } } } });
    return {
      items: rows.map((o) => ({
        id: o.id, fullName: o.fullName, rank: o.rank, position: o.position, phone: o.phone, address: o.address, areaNote: o.areaNote,
        avatarUrl: o.avatarUrl, lat: o.lat, lng: o.lng, hamlets: o.hamlets, isMock: o.isMock,
      })),
    };
  }

  @Get('faq')
  async faq() {
    const cats = await this.prisma.faqCategory.findMany({ ...en, include: { faqs: { where: { enabled: true }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] } } });
    return { items: cats.filter((c) => c.faqs.length).map((c) => ({ id: c.id, name: c.name, icon: c.icon, faqs: c.faqs.map((f) => ({ id: f.id, question: f.question, answerHtml: f.answerHtml })) })) };
  }

  @Get('services')
  async services() {
    const rows = await this.prisma.adminService.findMany(en);
    return { items: rows.map(({ isPlaceholder: _p, enabled: _e, updatedAt: _u, ...s }) => s) };
  }

  @Get('portal')
  async portal() {
    const [setting, directory, timeline] = await Promise.all([
      this.settings.publicView(),
      this.prisma.directoryEntry.findMany(en),
      this.prisma.timelineEntry.findMany(en),
    ]);
    return {
      directory: directory.map((d) => ({ id: d.id, title: d.title, holderName: d.holderName, phone: d.phone, description: d.description })),
      timeline: timeline.map((t) => ({ id: t.id, label: t.label, contentHtml: t.contentHtml })),
      address: { unitName: setting.unitName, intro: setting.addressIntro, address: setting.address, hotline: setting.hotline, workingHours: setting.workingHours, directionsUrl: setting.directionsUrl, facebookUrl: setting.facebookUrl, zaloOaUrl: setting.zaloOaUrl },
    };
  }

  @Get('reception')
  async reception() {
    const [sites, schedules] = await Promise.all([
      this.prisma.receptionSite.findMany(en),
      this.prisma.receptionSchedule.findMany({ where: { enabled: true }, orderBy: [{ date: 'asc' }, { id: 'asc' }], include: { site: { select: { id: true, name: true } } } }),
    ]);
    const today = new Date(); today.setUTCHours(0, 0, 0, 0);
    const row = (s: any) => ({ id: s.id, kind: s.kind, title: s.title, content: s.content, date: s.date ? s.date.toISOString().slice(0, 10) : null, daysText: s.daysText, timeText: s.timeText, leaderName: s.leaderName, leaderTitle: s.leaderTitle, site: s.site });
    return {
      sites: sites.map((s) => ({ id: s.id, name: s.name, address: s.address, description: s.description, directionsUrl: s.directionsUrl || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(s.address)}` })),
      regular: schedules.filter((s) => s.kind === 'REGULAR').map(row),
      leader: schedules.filter((s) => s.kind === 'LEADER' && s.date && s.date >= today).map(row),
    };
  }

  @Get('news-categories') async newsCats() { return { items: (await this.prisma.newsCategory.findMany(en)).map((c) => ({ id: c.id, name: c.name })) }; }

  @Get('news')
  async news(@Query() q: any) {
    const where: any = { ...published() };
    if (q.categoryId) where.categoryId = Number(q.categoryId);
    if (q.q) where.title = { contains: String(q.q), mode: 'insensitive' };
    const { page, pageSize, skip, take } = pageParams(q, 10);
    const [rows, total] = await Promise.all([
      this.prisma.news.findMany({ where, skip, take, orderBy: [{ isPinned: 'desc' }, { publishAt: 'desc' }], include: { category: true } }),
      this.prisma.news.count({ where }),
    ]);
    return { items: rows.map((n) => newsDto(n)), total, page, pageSize };
  }

  @Get('news/:id')
  async newsOne(@Param('id') id: string) {
    const n = await this.prisma.news.findFirst({ where: { id: toId(id), ...published() }, include: { category: true } });
    if (!n) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Bài viết không tồn tại hoặc đã được gỡ' });
    return newsDto(n, true);
  }
}
