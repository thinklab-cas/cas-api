import { BadRequestException, Body, Controller, Get, Injectable, NotFoundException, Param, Patch, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { FEEDBACK_OPEN, FEEDBACK_STATUS_LABEL, FEEDBACK_TRANSITIONS, FeedbackStatus, PRIORITY_LABEL, feedbackUpdateSchema, maskNationalId, can as canPerm, type PriorityLevel } from '@cas/shared';
import * as ExcelJS from 'exceljs';
import { AuditService } from '../common/audit.service';
import { Can, AdminGuard, assertCan } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { plain } from '../common/sanitize';
import { SettingsService } from './settings.controller';
import { addDays, dueOf, fmtVN, isLate, maskPhone } from '../common/sla';
import { pageParams, parseWith, toId } from '../common/zod';

/** Phạm vi dữ liệu: tài khoản vai trò "tổ dân phố" chỉ thấy phản ánh của tổ mình. */
export const scopeWhere = (user: any) => (user?.role !== 'SUPER_ADMIN' && user?.scope === 'HAMLET' ? { hamletId: user.hamletId ?? -1 } : {});

@Injectable()
export class FeedbackQuery {
  where(q: any, user?: any) {
    const w: any = { ...scopeWhere(user) };
    if (q.status) w.status = q.status;
    if (q.hamletId) w.hamletId = Number(q.hamletId);
    if (q.categoryId) w.categoryId = Number(q.categoryId);
    if (q.priority) w.priority = q.priority;
    if (q.lead) w.leadUnit = { contains: String(q.lead), mode: 'insensitive' };
    if (q.from || q.to) w.createdAt = { ...(q.from ? { gte: new Date(q.from) } : {}), ...(q.to ? { lte: new Date(`${q.to}T23:59:59.999Z`) } : {}) };
    if (q.q) w.OR = [{ title: { contains: String(q.q), mode: 'insensitive' } }, { code: { contains: String(q.q), mode: 'insensitive' } }, { content: { contains: String(q.q), mode: 'insensitive' } }];
    return w;
  }
}

const shortTitle = (f: { title: string; content: string }) => f.title || (f.content.length > 70 ? `${f.content.slice(0, 70)}…` : f.content);

@Injectable()
export class FeedbackService {
  constructor(private prisma: PrismaService, private settings: SettingsService) {}
  /** Quá hạn: tự đánh dấu leo thang (ghi sự kiện) — chạy khi có người xem danh sách/tổng quan, không cần job nền. */
  async escalate() {
    const now = new Date();
    const late = await this.prisma.feedback.findMany({
      where: { status: { in: FEEDBACK_OPEN as any }, escalatedAt: null, OR: [{ dueAt: { lt: now } }, { dueAt: null, createdAt: { lt: addDays(now, -5) } }] },
      select: { id: true, dueAt: true, createdAt: true, category: { select: { slaDays: true } } }, take: 200,
    });
    if (!late.length) return;
    const s = await this.settings.get();
    for (const f of late) {
      if (!isLate({ status: 'NEW', dueAt: f.dueAt, createdAt: f.createdAt }, f.category?.slaDays ?? 5, now)) continue;
      await this.prisma.feedback.update({ where: { id: f.id }, data: { escalatedAt: now } });
      await this.prisma.feedbackEvent.create({ data: { feedbackId: f.id, type: 'escalated', note: `Quá hạn xử lý — ${s.escalateTo}`, byName: 'Hệ thống' } });
    }
  }
  event(feedbackId: number, type: string, note: string, byName: string) { return this.prisma.feedbackEvent.create({ data: { feedbackId, type, note, byName } }); }
}

@Controller('admin/feedbacks')
@UseGuards(AdminGuard)
@Can('feedback', 'view')
export class FeedbackAdminController {
  constructor(private prisma: PrismaService, private fq: FeedbackQuery, private svc: FeedbackService, private audit: AuditService, private settings: SettingsService) {}

  private row(f: any) {
    const sla = f.category?.slaDays ?? 5;
    const due = dueOf(f, sla);
    return {
      id: f.id, code: f.code, title: shortTitle(f), status: f.status, priority: f.priority, category: f.category ? { id: f.category.id, name: f.category.name, color: f.category.color, isPolice: f.category.isPolice } : null,
      hamlet: f.hamlet?.name ?? '', leadUnit: f.leadUnit, coUnit: f.coUnit, createdAt: f.createdAt, dueAt: due, late: isLate(f, sla), isAnonymous: f.isAnonymous, images: f._count?.attachments ?? 0, rating: f.rating,
    };
  }

  @Get()
  async list(@Query() q: any, @Req() req: any) {
    await this.svc.escalate();
    const where: any = this.fq.where(q, req.user);
    if (q.late === '1' || q.late === 'true') { where.status = { in: FEEDBACK_OPEN as any }; where.dueAt = { lt: new Date() }; }
    const { page, pageSize, skip, take } = pageParams(q);
    const [rows, total] = await Promise.all([
      this.prisma.feedback.findMany({ where, skip, take, orderBy: [{ createdAt: 'desc' }], include: { category: true, hamlet: true, _count: { select: { attachments: true } } } }),
      this.prisma.feedback.count({ where }),
    ]);
    return { items: rows.map((f) => this.row(f)), total, page, pageSize };
  }

  /** Số lượng theo trạng thái + quá hạn (cho các tab). */
  @Get('counts')
  async counts(@Req() req: any) {
    await this.svc.escalate();
    const base = scopeWhere(req.user);
    const by = await this.prisma.feedback.groupBy({ by: ['status'], where: base, _count: { _all: true } });
    const late = await this.prisma.feedback.count({ where: { ...base, status: { in: FEEDBACK_OPEN as any }, dueAt: { lt: new Date() } } });
    const counts: Record<string, number> = {};
    let total = 0;
    for (const b of by) { counts[b.status] = b._count._all; total += b._count._all; }
    return { total, late, ...counts };
  }

  @Get('export.xlsx')
  @Can('feedback', 'export')
  async export(@Query() q: any, @Res() res: any, @Req() req: any) {
    const rows = await this.prisma.feedback.findMany({ where: this.fq.where(q, req.user), orderBy: { createdAt: 'desc' }, take: 5000, include: { category: true, hamlet: true } });
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Phản ánh');
    ws.columns = [
      { header: 'Mã', key: 'code', width: 22 }, { header: 'Thời gian gửi', key: 'at', width: 20 }, { header: 'Tiêu đề', key: 'title', width: 40 },
      { header: 'Lĩnh vực', key: 'cat', width: 22 }, { header: 'Địa điểm', key: 'loc', width: 30 }, { header: 'Tổ dân phố', key: 'ham', width: 20 },
      { header: 'Trạng thái', key: 'st', width: 16 }, { header: 'Mức độ', key: 'pr', width: 12 }, { header: 'Chủ trì', key: 'lead', width: 28 }, { header: 'Hạn xử lý', key: 'due', width: 20 }, { header: 'Quá hạn', key: 'late', width: 10 },
      { header: 'Đánh giá (sao)', key: 'rt', width: 14 },
    ];
    ws.getRow(1).font = { bold: true };
    for (const f of rows) {
      const sla = f.category?.slaDays ?? 5;
      ws.addRow({ code: f.code, at: fmtVN(f.createdAt), title: shortTitle(f), cat: f.category?.name ?? '', loc: f.location, ham: f.hamlet?.name ?? '', st: FEEDBACK_STATUS_LABEL[f.status as FeedbackStatus], pr: PRIORITY_LABEL[f.priority as PriorityLevel], lead: f.leadUnit, due: fmtVN(dueOf(f, sla)), late: isLate(f, sla) ? 'Có' : '', rt: f.rating ?? '' });
    }
    await this.audit.log({ userId: req.user.id, username: req.user.username, action: 'EXPORT', entity: 'feedbacks', summary: `Xuất Excel ${rows.length} phản ánh`, ip: req.ip });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="phan-anh.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  }

  @Get(':id')
  async one(@Param('id') id: string, @Req() req: any) {
    const f = await this.prisma.feedback.findFirst({
      where: { id: toId(id), ...scopeWhere(req.user) },
      include: { category: true, hamlet: true, attachments: { include: { upload: true } }, citizen: true, handledBy: { select: { fullName: true } }, events: { orderBy: { id: 'asc' } } },
    });
    if (!f) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy phản ánh' });
    const s = await this.settings.get();
    const priv: any = s.privacy ?? {};
    const seePhone = req.user.role === 'SUPER_ADMIN' || canPerm(req.user.perms, 'feedback', 'approve') || priv.maskPhone === false;
    const name = f.contactName || f.citizen.fullName;
    const phone = f.contactPhone || f.citizen.phone;
    // Ẩn danh: không trả bất kỳ thông tin định danh nào. CCCD KHÔNG bao giờ trả đầy đủ (chỉ 4 số cuối nếu bản cũ đã thu).
    const submitter = f.isAnonymous
      ? { anonymous: true, hamlet: f.hamlet?.name ?? '' }
      : { anonymous: false, fullName: name, phone: seePhone ? phone : maskPhone(phone), phoneMasked: !seePhone && !!phone, address: f.citizen.address, birthDate: f.citizen.birthDate ? f.citizen.birthDate.toISOString().slice(0, 10) : null, hamlet: f.hamlet?.name ?? '', nationalId: maskNationalId(f.citizen.nationalIdLast4) };
    if (!f.isAnonymous && priv.logViews !== false) await this.audit.log({ userId: req.user.id, username: req.user.username, action: 'VIEW_PII', entity: 'feedbacks', entityId: String(f.id), summary: `Xem chi tiết phản ánh ${f.code}`, ip: req.ip });
    const sla = f.category?.slaDays ?? 5;
    return {
      ...this.row({ ...f, _count: { attachments: f.attachments.length } }),
      content: f.content, location: f.location, lat: f.lat, lng: f.lng, internalNote: f.internalNote, replyContent: f.replyContent, repliedAt: f.repliedAt,
      handledBy: f.handledBy?.fullName ?? '', attachments: f.attachments.map((a) => `/uploads/${a.upload.fileName}`), submitter, nextStatuses: FEEDBACK_TRANSITIONS[f.status as FeedbackStatus],
      police: !!f.category?.isPolice, slaDays: sla, events: f.events.map((e) => ({ id: e.id, type: e.type, note: e.note, byName: e.byName, createdAt: e.createdAt })),
    };
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() body: unknown, @Req() req: any) {
    const d = parseWith(feedbackUpdateSchema, body);
    const cur = await this.prisma.feedback.findFirst({ where: { id: toId(id), ...scopeWhere(req.user) }, include: { category: true } });
    if (!cur) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy phản ánh' });
    const who = req.user.fullName;
    const data: any = { handledById: req.user.id };
    const events: [string, string][] = [];
    // Phân công / đổi mức độ / đổi lĩnh vực: cần quyền Duyệt/Phân công
    if (d.leadUnit !== undefined || d.coUnit !== undefined || d.priority !== undefined || d.categoryId !== undefined) assertCan(req.user, 'feedback', 'approve');
    if (d.leadUnit !== undefined && d.leadUnit !== cur.leadUnit) { data.leadUnit = plain(d.leadUnit); events.push(['assigned', `Phân công chủ trì: ${data.leadUnit || '—'}`]); }
    if (d.coUnit !== undefined && d.coUnit !== cur.coUnit) { data.coUnit = plain(d.coUnit); events.push(['assigned', `Phối hợp: ${data.coUnit || '—'}`]); }
    if (d.priority !== undefined && d.priority !== cur.priority) { data.priority = d.priority; events.push(['priority', `Mức độ: ${PRIORITY_LABEL[d.priority as PriorityLevel]}`]); }
    if (d.categoryId !== undefined && d.categoryId !== cur.categoryId) {
      data.categoryId = d.categoryId;
      const cat = d.categoryId ? await this.prisma.feedbackCategory.findUnique({ where: { id: d.categoryId } }) : null;
      if (cat) data.dueAt = addDays(cur.createdAt, cat.slaDays);
      events.push(['category', `Chuyển lĩnh vực: ${cat?.name ?? '—'}`]);
    }
    if (d.internalNote !== undefined && d.internalNote !== cur.internalNote) { data.internalNote = plain(d.internalNote); events.push(['note', 'Cập nhật ghi chú nội bộ']); }
    if (d.replyContent !== undefined) data.replyContent = plain(d.replyContent);
    const next = (d.status ?? cur.status) as FeedbackStatus;
    if (d.status && d.status !== cur.status) {
      if (!FEEDBACK_TRANSITIONS[cur.status as FeedbackStatus].includes(d.status)) {
        throw new BadRequestException({ code: 'BAD_TRANSITION', message: `Không thể chuyển từ "${FEEDBACK_STATUS_LABEL[cur.status as FeedbackStatus]}" sang "${FEEDBACK_STATUS_LABEL[d.status]}"` });
      }
      if (d.status !== 'CLOSED') assertCan(req.user, 'feedback', 'edit');
      data.status = d.status;
      if (d.status === 'RECEIVED' || (d.status === 'PROCESSING' && !cur.receivedAt)) data.receivedAt = new Date();
      if (d.status === 'REPLIED') data.doneAt = new Date();
      events.push(['status', `Chuyển trạng thái: ${FEEDBACK_STATUS_LABEL[d.status]}`]);
    }
    if (next === 'REPLIED') {
      const reply = (data.replyContent ?? cur.replyContent).trim();
      if (!reply) throw new BadRequestException({ code: 'REPLY_REQUIRED', message: 'Cần nhập nội dung phản hồi cho người dân trước khi chuyển sang "Hoàn thành"' });
      if (data.replyContent !== undefined && data.replyContent !== cur.replyContent) { data.repliedAt = new Date(); data.citizenSeenAt = null; events.push(['reply', 'Đã phản hồi người dân']); }
      else if (!cur.repliedAt) data.repliedAt = new Date();
    }
    const out = await this.prisma.feedback.update({ where: { id: cur.id }, data });
    for (const [t, n] of events) await this.svc.event(cur.id, t, n, who);
    return out;
  }

  @Post(':id/remind')
  @Can('feedback', 'approve')
  async remind(@Param('id') id: string, @Req() req: any) {
    const f = await this.prisma.feedback.findFirst({ where: { id: toId(id), ...scopeWhere(req.user) } });
    if (!f) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy phản ánh' });
    await this.svc.event(f.id, 'remind', `Nhắc việc ${f.leadUnit || 'đơn vị chủ trì'}`, req.user.fullName);
    return { ok: true };
  }
}

@Controller('admin/citizens')
@UseGuards(AdminGuard)
@Can('citizens', 'view')
export class CitizensAdminController {
  constructor(private prisma: PrismaService, private audit: AuditService) {}
  private where(q: any) {
    const w: any = {};
    if (q.hamletId) w.hamletId = Number(q.hamletId);
    if (q.q) w.OR = [{ fullName: { contains: String(q.q), mode: 'insensitive' } }, { phone: { contains: String(q.q) } }, { zaloName: { contains: String(q.q), mode: 'insensitive' } }];
    return w;
  }
  private view = (c: any) => ({
    id: c.id, zaloName: c.zaloName, fullName: c.fullName, phone: maskPhone(c.phone), nationalId: maskNationalId(c.nationalIdLast4), address: c.address,
    hamlet: c.hamlet?.name ?? '', profileCompleted: !!c.profileCompletedAt, createdAt: c.createdAt,
  });
  @Get()
  async list(@Query() q: any) {
    const { page, pageSize, skip, take } = pageParams(q);
    const [rows, total] = await Promise.all([
      this.prisma.citizen.findMany({ where: this.where(q), skip, take, orderBy: { createdAt: 'desc' }, include: { hamlet: true } }),
      this.prisma.citizen.count({ where: this.where(q) }),
    ]);
    return { items: rows.map(this.view), total, page, pageSize };
  }
  @Get('export.xlsx')
  @Can('citizens', 'export')
  async export(@Query() q: any, @Res() res: any, @Req() req: any) {
    const rows = await this.prisma.citizen.findMany({ where: this.where(q), orderBy: { createdAt: 'desc' }, take: 10000, include: { hamlet: true } });
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Người dân');
    ws.columns = [
      { header: 'Họ và tên', key: 'n', width: 28 }, { header: 'Điện thoại (che)', key: 'p', width: 16 }, { header: 'CCCD (che)', key: 'i', width: 18 },
      { header: 'Tổ dân phố', key: 'h', width: 20 }, { header: 'Địa chỉ', key: 'a', width: 40 }, { header: 'Ngày đăng ký', key: 'd', width: 20 },
    ];
    ws.getRow(1).font = { bold: true };
    for (const c of rows) ws.addRow({ n: c.fullName, p: maskPhone(c.phone), i: maskNationalId(c.nationalIdLast4), h: c.hamlet?.name ?? '', a: c.address, d: fmtVN(c.createdAt) });
    await this.audit.log({ userId: req.user.id, username: req.user.username, action: 'EXPORT', entity: 'citizens', summary: `Xuất Excel ${rows.length} người dân`, ip: req.ip });
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="nguoi-dan.xlsx"');
    await wb.xlsx.write(res);
    res.end();
  }
}
