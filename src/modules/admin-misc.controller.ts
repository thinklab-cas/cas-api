import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ADMIN_PERMISSIONS } from '@cas/shared';
import { PrismaService } from '../common/prisma.service';
import { AdminGuard, Roles } from '../common/guards';
import { pageParams } from '../common/zod';

@Controller('admin/dashboard')
@UseGuards(AdminGuard)
export class DashboardController {
  constructor(private prisma: PrismaService) {}
  @Get()
  async get() {
    const p = this.prisma;
    const since = new Date(Date.now() - 13 * 86400_000); since.setUTCHours(0, 0, 0, 0);
    const [citizens, completed, byStatus, newsPub, newsDraft, recent, perDay, setting] = await Promise.all([
      p.citizen.count(), p.citizen.count({ where: { profileCompletedAt: { not: null } } }),
      p.feedback.groupBy({ by: ['status'], _count: { _all: true } }),
      p.news.count({ where: { status: 'PUBLISHED' } }), p.news.count({ where: { status: 'DRAFT' } }),
      p.feedback.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, code: true, title: true, status: true, createdAt: true } }),
      p.$queryRaw<{ d: Date; c: bigint }[]>`SELECT date_trunc('day', "createdAt") AS d, count(*) AS c FROM "Feedback" WHERE "createdAt" >= ${since} GROUP BY 1 ORDER BY 1`,
      p.siteSetting.findUnique({ where: { id: 1 } }),
    ]);
    const cnt = async (m: any) => m.count({ where: { isPlaceholder: true } });
    const todoDefs: [string, string, number, string][] = [
      ['unit', 'Thông tin đơn vị (tên, địa chỉ, hotline, khẩu hiệu) — bấm Lưu để xác nhận', setting?.confirmedAt ? 0 : 1, '/settings'],
      ['hamlets', 'Danh sách tổ dân cư', await cnt(p.hamlet), '/hamlets'],
      ['banners', 'Ảnh banner trang chủ', await cnt(p.homeBanner), '/banners'],
      ['directory', 'Cơ cấu tổ chức / số điện thoại trực ban', await cnt(p.directoryEntry), '/portal'],
      ['timeline', 'Lịch sử hình thành', await cnt(p.timelineEntry), '/portal'],
      ['reception', 'Lịch tiếp dân & địa điểm tiếp dân', (await cnt(p.receptionSchedule)) + (await cnt(p.receptionSite)), '/reception'],
      ['services', 'Liên kết dịch vụ hành chính', await cnt(p.adminService), '/services'],
      ['faq', 'Câu hỏi trợ lý ảo', await cnt(p.faq), '/assistant'],
      ['officers', 'Cán bộ cảnh sát khu vực (đang là dữ liệu mẫu)', await p.officer.count({ where: { isMock: true } }), '/officers'],
      ['news', 'Tin tức ANTT (đang là dữ liệu mẫu)', await p.news.count({ where: { isMock: true } }), '/news'],
    ];
    return {
      citizens, citizensCompleted: completed,
      feedbackByStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])),
      news: { published: newsPub, draft: newsDraft }, recentFeedbacks: recent,
      feedbackPerDay: perDay.map((r) => ({ date: r.d.toISOString().slice(0, 10), count: Number(r.c) })),
      todo: todoDefs.filter((t) => t[2] > 0).map(([key, label, count, path]) => ({ key, label, count, path })),
    };
  }
}

@Controller('admin/audit-logs')
@UseGuards(AdminGuard)
@Roles(...ADMIN_PERMISSIONS.audit)
export class AuditController {
  constructor(private prisma: PrismaService) {}
  @Get()
  async list(@Query() q: any) {
    const where: any = {};
    if (q.entity) where.entity = String(q.entity);
    if (q.username) where.username = { contains: String(q.username), mode: 'insensitive' };
    const { page, pageSize, skip, take } = pageParams(q, 30);
    const [items, total] = await Promise.all([this.prisma.auditLog.findMany({ where, skip, take, orderBy: { id: 'desc' } }), this.prisma.auditLog.count({ where })]);
    return { items, total, page, pageSize };
  }
}

@Controller('health')
export class HealthController {
  constructor(private prisma: PrismaService) {}
  @Get()
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', time: new Date().toISOString() };
  }
}
