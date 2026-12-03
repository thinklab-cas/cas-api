import { Controller, Get, Query, Req, Res, UseGuards } from '@nestjs/common';
import { FEEDBACK_OPEN } from '@cas/shared';
import * as ExcelJS from 'exceljs';
import { AuditService } from '../common/audit.service';
import { Can, AdminGuard } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { addDays, dueOf, isLate, vnDay } from '../common/sla';
import { FeedbackService, scopeWhere } from './feedback.admin.controller';

const OPEN = FEEDBACK_OPEN as any;
const monthRange = (m?: string) => {
  const mm = /^\d{4}-\d{2}$/.test(m ?? '') ? m! : new Date().toISOString().slice(0, 7);
  const from = new Date(`${mm}-01T00:00:00.000Z`);
  const to = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1));
  return { mm, from, to };
};

/** Tổng quan điều hành (dữ liệu thật từ CSDL). */
@Controller('admin/dashboard')
@UseGuards(AdminGuard)
@Can('dashboard', 'view')
export class DashboardController {
  constructor(private prisma: PrismaService, private fb: FeedbackService) {}
  @Get()
  async get(@Query('days') daysQ: string, @Req() req: any) {
    await this.fb.escalate();
    const p = this.prisma;
    const base = scopeWhere(req.user);
    const days = Math.min(60, Math.max(7, Number(daysQ) || 30));
    const now = new Date();
    const since = new Date(now.getTime() - (days - 1) * 86400_000); since.setUTCHours(0, 0, 0, 0);
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const prevStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const [all, cats, thisMonth, prevMonth, citizens, noHamlet, pendingAppt, pendingQ, tasks, rated, setting] = await Promise.all([
      p.feedback.findMany({ where: { ...base }, select: { id: true, status: true, createdAt: true, doneAt: true, repliedAt: true, dueAt: true, categoryId: true, hamletId: true, rating: true } }),
      p.feedbackCategory.findMany({ orderBy: { sortOrder: 'asc' } }),
      p.feedback.count({ where: { ...base, createdAt: { gte: monthStart } } }),
      p.feedback.count({ where: { ...base, createdAt: { gte: prevStart, lt: monthStart } } }),
      p.citizen.count(), p.citizen.count({ where: { hamletId: null } }),
      p.appointment.count({ where: { status: 'PENDING' } }), p.serviceQuestion.count({ where: { status: 'PENDING' } }),
      p.task.findMany({ include: { targets: true } }),
      p.feedback.aggregate({ where: { ...base, rating: { not: null } }, _avg: { rating: true }, _count: { _all: true } }),
      p.siteSetting.findUnique({ where: { id: 1 } }),
    ]);
    const sla = Object.fromEntries(cats.map((c) => [c.id, c.slaDays]));
    const late = all.filter((f) => isLate({ status: f.status, dueAt: f.dueAt, createdAt: f.createdAt }, sla[f.categoryId ?? 0] ?? 5, now));
    const done = all.filter((f) => f.status === 'REPLIED' || f.status === 'CLOSED');
    const onTime = done.filter((f) => (f.doneAt ?? f.repliedAt ?? now) <= dueOf(f, sla[f.categoryId ?? 0] ?? 5));
    const wait = all.filter((f) => f.status === 'NEW').length;
    const doing = all.filter((f) => f.status === 'RECEIVED' || f.status === 'PROCESSING' || f.status === 'WAITING_REPLY').length;
    const day = (d: Date) => vnDay(d);
    const labels: string[] = [];
    for (let i = 0; i < days; i++) labels.push(day(new Date(since.getTime() + i * 86400_000)));
    const rec = Object.fromEntries(labels.map((l) => [l, 0])), dn = { ...rec };
    for (const f of all) { const k = day(f.createdAt); if (k in rec) rec[k]++; const dd = f.doneAt ?? (f.status === 'REPLIED' ? f.repliedAt : null); if (dd) { const k2 = day(dd); if (k2 in dn) dn[k2]++; } }
    const byField = cats.map((c) => ({ id: c.id, name: c.name, color: c.color, count: all.filter((f) => f.categoryId === c.id).length })).filter((x) => x.count);
    const hamlets = await p.hamlet.findMany({ select: { id: true, name: true } });
    const hn = Object.fromEntries(hamlets.map((h) => [h.id, h.name]));
    const cnt: Record<number, number> = {};
    for (const f of all) if (f.hamletId) cnt[f.hamletId] = (cnt[f.hamletId] ?? 0) + 1;
    const topHamlets = Object.entries(cnt).map(([id, count]) => ({ name: hn[Number(id)] ?? '', count })).sort((a, b) => b.count - a.count).slice(0, 7);
    const taskLate = tasks.filter((t) => t.toDate < now && t.targets.some((x) => !x.done)).length;
    const can = (m: string) => req.user.role === 'SUPER_ADMIN' || !!req.user.perms?.[m]?.includes('view');
    // Thẻ "việc cần hoàn thiện trước khi chạy thật" (dữ liệu giữ chỗ/mẫu)
    const cnt2 = async (m: any) => m.count({ where: { isPlaceholder: true } });
    const todoDefs: [string, string, number, string][] = can('settings') ? [
      ['unit', 'Thông tin đơn vị (tên, địa chỉ, hotline, khẩu hiệu) — bấm Lưu để xác nhận', setting?.confirmedAt ? 0 : 1, '/settings'],
      ['hamlets', 'Danh sách tổ dân phố (tổ trưởng, số hộ)', await cnt2(p.hamlet), '/hamlets'],
      ['hotlines', 'Số điện thoại đường dây nóng', await cnt2(p.hotline), '/hotlines'],
      ['services', 'Nội dung thủ tục hành chính', await cnt2(p.adminService), '/procedures'],
      ['reception', 'Lịch & địa điểm tiếp dân', (await cnt2(p.receptionSchedule)) + (await cnt2(p.receptionSite)), '/reception'],
      ['culture', 'Địa điểm Văn hóa – Du lịch', await cnt2(p.cultureSite), '/culture'],
      ['pledges', 'Nội dung các mẫu cam kết', await cnt2(p.pledgeTemplate), '/pledges'],
      ['directory', 'Bộ máy / cơ cấu tổ chức', await cnt2(p.directoryEntry), '/about'],
      ['officers', 'Cán bộ cảnh sát khu vực (đang là dữ liệu mẫu)', await p.officer.count({ where: { isMock: true } }), '/officers'],
      ['news', 'Tin tức (đang là dữ liệu mẫu)', await p.news.count({ where: { isMock: true } }), '/news'],
    ] : [];
    return {
      kpis: {
        total: all.length, monthDelta: prevMonth ? Math.round(((thisMonth - prevMonth) / prevMonth) * 100) : null, monthCount: thisMonth,
        done: done.length, doneRate: all.length ? Math.round((done.length / all.length) * 100) : 0, onTimeRate: done.length ? Math.round((onTime.length / done.length) * 100) : null,
        waiting: wait, doing, late: late.length, ratingAvg: rated._avg.rating ? Math.round(rated._avg.rating * 10) / 10 : null, ratingCount: rated._count._all,
      },
      series: labels.map((l) => ({ date: l, received: rec[l], done: dn[l] })), byField, topHamlets,
      alerts: { waiting: wait, late: late.length, appointmentsPending: pendingAppt, questionsPending: pendingQ, tasksLate: taskLate },
      miniapp: { accounts: citizens, noHamlet, noHamletRate: citizens ? Math.round((noHamlet / citizens) * 100) : 0 },
      todo: todoDefs.filter((t) => t[2] > 0).map(([key, label, count, path]) => ({ key, label, count, path })),
    };
  }
}

@Controller('admin/reports')
@UseGuards(AdminGuard)
export class ReportsController {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  private async matrix(q: any, user: any) {
    const where: any = { ...scopeWhere(user) };
    if (q.from || q.to) where.createdAt = { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lte: new Date(`${q.to}T23:59:59.999Z`) } : {}) };
    const [fields, hamlets, rows] = await Promise.all([
      this.prisma.feedbackCategory.findMany({ orderBy: { sortOrder: 'asc' } }), this.prisma.hamlet.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.feedback.groupBy({ by: ['hamletId', 'categoryId'], where, _count: { _all: true } }),
    ]);
    const out = hamlets.map((h) => {
      const counts = fields.map((f) => rows.filter((r) => r.hamletId === h.id && r.categoryId === f.id).reduce((a, b) => a + b._count._all, 0));
      return { hamletId: h.id, hamlet: h.name, counts, total: counts.reduce((a, b) => a + b, 0) };
    }).sort((a, b) => b.total - a.total);
    return { fields: fields.map((f) => ({ id: f.id, name: f.name, color: f.color })), rows: out };
  }
  @Get('matrix')
  @Can('report_area', 'view')
  matrixGet(@Query() q: any, @Req() req: any) { return this.matrix(q, req.user); }
  @Get('matrix.xlsx')
  @Can('report_area', 'export')
  async matrixXlsx(@Query() q: any, @Req() req: any, @Res() res: any) {
    const m = await this.matrix(q, req.user);
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Phản ánh theo lĩnh vực');
    ws.addRow(['Tổ dân phố', ...m.fields.map((f) => f.name), 'Tổng']).font = { bold: true };
    for (const r of m.rows) ws.addRow([r.hamlet, ...r.counts, r.total]);
    ws.columns.forEach((c) => (c.width = 20));
    await this.audit.log({ userId: req.user.id, username: req.user.username, action: 'EXPORT', entity: 'reports', summary: 'Xuất ma trận phản ánh lĩnh vực × tổ dân phố', ip: req.ip });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="phan-anh-linh-vuc-dia-ban.xlsx"');
    await wb.xlsx.write(res); res.end();
  }

  private async hamletReport(q: any) {
    const { mm, from, to } = monthRange(q.month);
    const hamlets = await this.prisma.hamlet.findMany({ where: q.area ? { area: String(q.area) } : {}, orderBy: { sortOrder: 'asc' } });
    const [fbs, cits, cats] = await Promise.all([
      this.prisma.feedback.findMany({ where: { createdAt: { gte: from, lt: to } }, select: { hamletId: true, status: true, dueAt: true, createdAt: true, categoryId: true } }),
      this.prisma.citizen.groupBy({ by: ['hamletId'], _count: { _all: true } }),
      this.prisma.feedbackCategory.findMany({ select: { id: true, slaDays: true } }),
    ]);
    const sla = Object.fromEntries(cats.map((c) => [c.id, c.slaDays]));
    const now = new Date();
    const rows = hamlets.map((h) => {
      const f = fbs.filter((x) => x.hamletId === h.id);
      const done = f.filter((x) => x.status === 'REPLIED' || x.status === 'CLOSED').length;
      const late = f.filter((x) => isLate(x, sla[x.categoryId ?? 0] ?? 5, now)).length;
      return { hamletId: h.id, hamlet: h.name, area: h.area, leaderName: h.leaderName, users: cits.find((c) => c.hamletId === h.id)?._count._all ?? 0, feedbacks: f.length, done, late, rate: f.length ? Math.round((done / f.length) * 100) : 0 };
    });
    const areas = [...new Set((await this.prisma.hamlet.findMany({ select: { area: true } })).map((h) => h.area).filter(Boolean))];
    return { month: mm, areas, rows };
  }
  @Get('hamlets')
  @Can('report_hamlet', 'view')
  hamletsGet(@Query() q: any) { return this.hamletReport(q); }
  @Get('hamlets.xlsx')
  @Can('report_hamlet', 'export')
  async hamletsXlsx(@Query() q: any, @Req() req: any, @Res() res: any) {
    const r = await this.hamletReport(q);
    const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet(`Tháng ${r.month}`);
    ws.addRow(['Tổ dân phố', 'Khu vực', 'Tổ trưởng', 'Người dùng MiniApp', 'Phản ánh', 'Hoàn thành', 'Quá hạn', 'Tỷ lệ xử lý (%)']).font = { bold: true };
    for (const x of r.rows) ws.addRow([x.hamlet, x.area, x.leaderName, x.users, x.feedbacks, x.done, x.late, x.rate]);
    ws.columns.forEach((c) => (c.width = 20));
    await this.audit.log({ userId: req.user.id, username: req.user.username, action: 'EXPORT', entity: 'reports', summary: `Xuất báo cáo tổ dân phố tháng ${r.month}`, ip: req.ip });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="bao-cao-to-dan-pho-${r.month}.xlsx"`);
    await wb.xlsx.write(res); res.end();
  }

  /** Thống kê tổng hợp, KHÔNG có dữ liệu định danh. */
  @Get('miniapp-users')
  @Can('report_users', 'view')
  async users() {
    const [total, withHamlet, byHamlet, created] = await Promise.all([
      this.prisma.citizen.count(), this.prisma.citizen.count({ where: { hamletId: { not: null } } }),
      this.prisma.citizen.groupBy({ by: ['hamletId'], where: { hamletId: { not: null } }, _count: { _all: true }, orderBy: { _count: { hamletId: 'desc' } }, take: 8 }),
      this.prisma.citizen.findMany({ where: { createdAt: { gte: addDays(new Date(), -30) } }, select: { createdAt: true } }),
    ]);
    const hamlets = await this.prisma.hamlet.findMany({ select: { id: true, name: true } });
    const hn = Object.fromEntries(hamlets.map((h) => [h.id, h.name]));
    const before = total - created.length;
    const growth: { date: string; accounts: number }[] = [];
    let acc = before;
    for (let i = 29; i >= 0; i--) { const d = vnDay(addDays(new Date(), -i)); acc += created.filter((c) => vnDay(c.createdAt) === d).length; growth.push({ date: d, accounts: acc }); }
    return {
      total, withHamlet, withHamletRate: total ? Math.round((withHamlet / total) * 100) : 0, noHamlet: total - withHamlet,
      byHamlet: byHamlet.map((b) => ({ name: hn[b.hamletId ?? 0] ?? '', count: b._count._all })), growth,
      // Không có nguồn dữ liệu (Zalo OA / analytics chưa tích hợp) — không bịa số
      oaFollowers: null, visits30d: null, usageHours: null,
    };
  }

  /** Điểm phản ánh có tọa độ cho bản đồ khu vực. */
  @Get('map')
  @Can('map', 'view')
  async map(@Req() req: any) {
    const [fields, rows] = await Promise.all([
      this.prisma.feedbackCategory.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.feedback.findMany({ where: { ...scopeWhere(req.user), lat: { not: null }, lng: { not: null } }, orderBy: { createdAt: 'desc' }, take: 500, include: { category: true, hamlet: { select: { name: true } } } }),
    ]);
    const s = await this.prisma.siteSetting.findUnique({ where: { id: 1 } });
    return {
      center: { lat: s?.mapCenterLat ?? 19.8067, lng: s?.mapCenterLng ?? 105.7852, zoom: s?.mapZoom ?? 14 },
      fields: fields.map((f) => ({ id: f.id, name: f.name, color: f.color })),
      points: rows.map((f) => ({ id: f.id, code: f.code, title: f.title || f.content.slice(0, 60), lat: f.lat, lng: f.lng, color: f.category?.color ?? '#8a8f98', field: f.category?.name ?? '', status: f.status, hamlet: f.hamlet?.name ?? '', open: (FEEDBACK_OPEN as string[]).includes(f.status) })),
    };
  }
}
void OPEN;
