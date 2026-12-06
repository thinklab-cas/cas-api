import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Patch, Post, Put, Query, Req, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { randomBytes } from 'crypto';
import { promises as fs } from 'fs';
import * as path from 'path';
import * as mammoth from 'mammoth';
import { broadcastSchema, questionAnswerSchema, taskSchema } from '@cas/shared';
import * as ExcelJS from 'exceljs';
import { AuditService } from '../common/audit.service';
import { AppConfig } from '../common/config';
import { publishDueBroadcasts } from '../common/broadcast';
import { AdminGuard, Can } from '../common/guards';
import { PrismaService } from '../common/prisma.service';
import { cleanHtml, plain } from '../common/sanitize';
import { maskPhone, fmtVN } from '../common/sla';
import { pageParams, parseWith, toId } from '../common/zod';

const today = () => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); return d; };
const dateOnly = (s: string) => new Date(`${s}T00:00:00.000Z`);

// ====================== NHIỆM VỤ ======================
@Controller('admin/tasks')
@UseGuards(AdminGuard)
@Can('tasks', 'view')
export class TasksController {
  constructor(private prisma: PrismaService) {}
  private scope(user: any) { return user.role !== 'SUPER_ADMIN' && user.scope === 'HAMLET' ? { targets: { some: { hamletId: user.hamletId ?? -1 } } } : {}; }
  private view(t: any) {
    const total = t.targets.length, done = t.targets.filter((x: any) => x.done).length;
    const status = total > 0 && done === total ? 'Hoàn thành' : t.toDate < today() ? 'Quá hạn' : 'Đang thực hiện';
    const hamlets = t.targets.filter((x: any) => x.hamletId).length;
    return { id: t.id, title: t.title, category: t.category, description: t.description, priority: t.priority, fromDate: t.fromDate.toISOString().slice(0, 10), toDate: t.toDate.toISOString().slice(0, 10), total, done, status, unit: hamlets ? `${hamlets} tổ dân phố` : `${total} cán bộ/đơn vị`, targets: t.targets.map((x: any) => ({ id: x.id, hamletId: x.hamletId, name: x.hamlet?.name ?? x.unitName, done: x.done, note: x.note })) };
  }
  @Get()
  async list(@Query() q: any, @Req() req: any) {
    const where: any = { ...this.scope(req.user) };
    if (q.q) where.title = { contains: String(q.q), mode: 'insensitive' };
    if (q.category) where.category = String(q.category);
    const rows = await this.prisma.task.findMany({ where, orderBy: { createdAt: 'desc' }, take: 200, include: { targets: { include: { hamlet: { select: { name: true } } } } } });
    let items = rows.map((t) => this.view(t));
    if (q.status) items = items.filter((i) => i.status === q.status);
    const c = (s: string) => rows.map((t) => this.view(t)).filter((i) => i.status === s).length;
    return { items, summary: { total: rows.length, doing: c('Đang thực hiện'), done: c('Hoàn thành'), late: c('Quá hạn') } };
  }
  @Post()
  @Can('tasks', 'create')
  async create(@Body() body: unknown, @Req() req: any) {
    const d = parseWith(taskSchema, body);
    const hamlets = d.allHamlets ? await this.prisma.hamlet.findMany({ where: { enabled: true }, select: { id: true } }) : d.hamletIds.map((id) => ({ id }));
    const t = await this.prisma.task.create({
      data: {
        title: plain(d.title), category: plain(d.category), description: plain(d.description), priority: d.priority, fromDate: dateOnly(d.fromDate), toDate: dateOnly(d.toDate), createdById: req.user.id,
        targets: { create: [...hamlets.map((h) => ({ hamletId: h.id })), ...d.units.map((u) => ({ unitName: plain(u) }))] },
      },
      include: { targets: { include: { hamlet: { select: { name: true } } } } },
    });
    return this.view(t);
  }
  @Put(':id')
  @Can('tasks', 'edit')
  async update(@Param('id') id: string, @Body() body: unknown) {
    const d = parseWith(taskSchema, body);
    const t = await this.prisma.task.update({
      where: { id: toId(id) }, data: { title: plain(d.title), category: plain(d.category), description: plain(d.description), priority: d.priority, fromDate: dateOnly(d.fromDate), toDate: dateOnly(d.toDate) },
      include: { targets: { include: { hamlet: { select: { name: true } } } } },
    });
    return this.view(t);
  }
  /** Cập nhật hoàn thành của từng tổ/cán bộ. Tài khoản phạm vi tổ chỉ cập nhật được tổ của mình. */
  @Patch(':id/targets/:tid')
  @Can('tasks', 'edit')
  async target(@Param('id') id: string, @Param('tid') tid: string, @Body() body: { done?: boolean; note?: string }, @Req() req: any) {
    const tg = await this.prisma.taskTarget.findFirst({ where: { id: toId(tid), taskId: toId(id) } });
    if (!tg) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy mục giao việc' });
    if (req.user.role !== 'SUPER_ADMIN' && req.user.scope === 'HAMLET' && tg.hamletId !== req.user.hamletId) throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Bạn chỉ cập nhật được nhiệm vụ của tổ dân phố mình' });
    const done = body.done === undefined ? tg.done : !!body.done;
    return this.prisma.taskTarget.update({ where: { id: tg.id }, data: { done, doneAt: done ? new Date() : null, note: body.note !== undefined ? plain(String(body.note)).slice(0, 500) : tg.note } });
  }
  @Delete(':id')
  @Can('tasks', 'approve')
  async remove(@Param('id') id: string) { await this.prisma.task.delete({ where: { id: toId(id) } }); return { ok: true }; }
}

// ====================== LỊCH HẸN ======================
@Controller('admin/appointments')
@UseGuards(AdminGuard)
@Can('reception', 'view')
export class AppointmentsController {
  constructor(private prisma: PrismaService) {}
  @Get()
  async list(@Query() q: any) {
    const where: any = q.status ? { status: q.status } : {};
    const { page, pageSize, skip, take } = pageParams(q);
    const [rows, total] = await Promise.all([this.prisma.appointment.findMany({ where, skip, take, orderBy: [{ status: 'asc' }, { preferredDate: 'asc' }] }), this.prisma.appointment.count({ where })]);
    const hamlets = await this.prisma.hamlet.findMany({ where: { id: { in: rows.map((r) => r.hamletId).filter((x): x is number => !!x) } }, select: { id: true, name: true } });
    const hn = Object.fromEntries(hamlets.map((h) => [h.id, h.name]));
    const reg = await this.prisma.appointment.groupBy({ by: ['scheduleId'], where: { scheduleId: { not: null }, status: { not: 'REJECTED' } }, _count: { _all: true } });
    return {
      items: rows.map((a) => ({ id: a.id, purpose: a.purpose, date: a.preferredDate.toISOString().slice(0, 10), session: a.session, name: a.name, phone: maskPhone(a.phone), hamlet: a.hamletId ? hn[a.hamletId] ?? '' : '', status: a.status, note: a.note, createdAt: a.createdAt })),
      total, page, pageSize, registrations: Object.fromEntries(reg.map((r) => [r.scheduleId, r._count._all])),
    };
  }
  @Patch(':id')
  @Can('reception', 'approve')
  async decide(@Param('id') id: string, @Body() body: { status?: string; note?: string }) {
    if (body.status !== 'CONFIRMED' && body.status !== 'REJECTED') throw new BadRequestException({ code: 'VALIDATION', message: 'Trạng thái không hợp lệ' });
    return this.prisma.appointment.update({ where: { id: toId(id) }, data: { status: body.status, note: plain(String(body.note ?? '')).slice(0, 500), confirmedAt: body.status === 'CONFIRMED' ? new Date() : null } });
  }
}

// ====================== HỎI ĐÁP DỊCH VỤ CÔNG ======================
@Controller('admin/questions')
@UseGuards(AdminGuard)
@Can('procedures', 'view')
export class QuestionsController {
  constructor(private prisma: PrismaService) {}
  @Get()
  async list(@Query() q: any) {
    const where: any = q.status ? { status: q.status } : {};
    const rows = await this.prisma.serviceQuestion.findMany({ where, orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], take: 200 });
    return { items: rows.map((r) => ({ id: r.id, field: r.field, question: r.question, status: r.status, answer: r.answer, isPublic: r.isPublic, createdAt: r.createdAt, answeredAt: r.answeredAt })) };
  }
  @Put(':id')
  @Can('procedures', 'edit')
  async answer(@Param('id') id: string, @Body() body: unknown) {
    const d = parseWith(questionAnswerSchema, body);
    return this.prisma.serviceQuestion.update({ where: { id: toId(id) }, data: { answer: plain(d.answer), isPublic: d.isPublic, status: 'ANSWERED', answeredAt: new Date() } });
  }
}

// ====================== Ý KIẾN & ĐÁNH GIÁ ======================
@Controller('admin/ratings')
@UseGuards(AdminGuard)
@Can('ratings', 'view')
export class RatingsController {
  constructor(private prisma: PrismaService) {}
  @Get('summary')
  async summary() {
    const since = new Date(Date.now() - 30 * 86400_000);
    const rows = await this.prisma.rating.findMany({ where: { createdAt: { gte: since } }, orderBy: { createdAt: 'desc' } });
    const fb = await this.prisma.feedback.findMany({ where: { rating: { not: null }, ratedAt: { gte: since } }, select: { rating: true, category: { select: { name: true } } } });
    const all = [...rows.map((r) => ({ stars: r.stars, field: r.field })), ...fb.map((f) => ({ stars: f.rating!, field: f.category?.name ?? '' }))];
    const count = all.length;
    const avg = count ? all.reduce((a, b) => a + b.stars, 0) / count : 0;
    const dist = [5, 4, 3, 2, 1].map((s) => ({ stars: s, count: all.filter((r) => r.stars === s).length }));
    const fields: Record<string, number[]> = {};
    for (const r of all) if (r.field) (fields[r.field] ??= []).push(r.stars);
    return {
      count, avg: Math.round(avg * 10) / 10, distribution: dist,
      byField: Object.entries(fields).map(([name, v]) => ({ name, avg: Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10, count: v.length })),
      recent: rows.filter((r) => r.comment && !r.comment.startsWith('Đánh giá phản ánh')).slice(0, 8).map((r) => ({ id: r.id, stars: r.stars, field: r.field, comment: r.comment, createdAt: r.createdAt })),
    };
  }
}

// ====================== CAM KẾT ======================
const DOC_MAX_BYTES = 10 * 1024 * 1024;
@Controller('admin/pledges')
@UseGuards(AdminGuard)
@Can('pledges', 'view')
export class PledgesAdminController {
  constructor(private prisma: PrismaService, private audit: AuditService, private cfg: AppConfig) {}
  private async removeFile(url: string) {
    if (!url.startsWith('/uploads/')) return;
    await fs.unlink(path.join(this.cfg.uploadDir, path.basename(url))).catch(() => undefined);
  }
  /** Tải lên bản cam kết dạng PDF hoặc Word (.docx). Định dạng nhận diện bằng nội dung tệp, không tin đuôi tệp. */
  @Post(':id/document')
  @Can('pledges', 'edit')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: DOC_MAX_BYTES, files: 1 } }))
  async uploadDocument(@Param('id') id: string, @UploadedFile() file: Express.Multer.File | undefined, @Req() req: any) {
    const t = await this.prisma.pledgeTemplate.findUnique({ where: { id: toId(id) } });
    if (!t) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy mẫu cam kết' });
    if (!file?.buffer?.length) throw new BadRequestException({ code: 'NO_FILE', message: 'Chưa chọn tệp' });
    const b = file.buffer;
    const isPdf = b.subarray(0, 5).toString('ascii') === '%PDF-';
    const isZip = b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
    if (!isPdf && !isZip) throw new BadRequestException({ code: 'BAD_FILE_TYPE', message: 'Chỉ nhận tệp PDF hoặc Word (.docx)' });
    let fileHtml = '';
    if (!isPdf) {
      try {
        const r = await mammoth.convertToHtml({ buffer: b }, { convertImage: mammoth.images.imgElement(async () => ({ src: '' })) });
        fileHtml = cleanHtml(r.value.replace(/<img[^>]*>/g, ''));
      } catch {
        throw new BadRequestException({ code: 'BAD_FILE_TYPE', message: 'Không đọc được tệp Word. Hãy dùng định dạng .docx (không phải .doc)' });
      }
      if (!fileHtml.trim()) throw new BadRequestException({ code: 'EMPTY_DOC', message: 'Tệp Word không có nội dung chữ để hiển thị' });
    }
    const fileType = isPdf ? 'pdf' : 'docx';
    const stored = `${randomBytes(16).toString('hex')}.${fileType}`;
    await fs.mkdir(this.cfg.uploadDir, { recursive: true });
    await fs.writeFile(path.join(this.cfg.uploadDir, stored), b, { mode: 0o644 });
    const original = plain(Buffer.from(file.originalname, 'latin1').toString('utf8')).slice(0, 200) || `cam-ket.${fileType}`;
    await this.removeFile(t.fileUrl);
    await this.prisma.pledgeTemplate.update({ where: { id: t.id }, data: { fileUrl: `/uploads/${stored}`, fileName: original, fileType, fileHtml } });
    await this.audit.log({ userId: req.user.id, username: req.user.username, action: 'UPLOAD', entity: 'pledges', entityId: String(t.id), summary: `Tải tệp cam kết ${original}`, ip: req.ip });
    return { fileUrl: `/uploads/${stored}`, fileName: original, fileType };
  }
  @Delete(':id/document')
  @Can('pledges', 'edit')
  async removeDocument(@Param('id') id: string, @Req() req: any) {
    const t = await this.prisma.pledgeTemplate.findUnique({ where: { id: toId(id) } });
    if (!t) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Không tìm thấy mẫu cam kết' });
    await this.removeFile(t.fileUrl);
    await this.prisma.pledgeTemplate.update({ where: { id: t.id }, data: { fileUrl: '', fileName: '', fileType: '', fileHtml: '' } });
    await this.audit.log({ userId: req.user.id, username: req.user.username, action: 'DELETE', entity: 'pledges', entityId: String(t.id), summary: 'Gỡ tệp cam kết', ip: req.ip });
    return { ok: true };
  }

  @Get('summary')
  async summary() {
    const rows = await this.prisma.pledgeTemplate.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], include: { _count: { select: { signatures: true } } } });
    return { items: rows.map((p) => ({ id: p.id, title: p.title, audience: p.audience, icon: p.icon, enabled: p.enabled, signed: p._count.signatures, fileName: p.fileName, fileType: p.fileType })) };
  }
  /** Danh sách bản ký có thông tin cá nhân → cần quyền Xuất dữ liệu và được ghi nhật ký. */
  @Get(':id/signatures')
  @Can('pledges', 'export')
  async signatures(@Param('id') id: string, @Req() req: any) {
    const rows = await this.prisma.pledgeSignature.findMany({ where: { templateId: toId(id) }, orderBy: { createdAt: 'desc' }, take: 500 });
    await this.audit.log({ userId: req.user.id, username: req.user.username, action: 'VIEW_PII', entity: 'pledges', entityId: id, summary: `Xem ${rows.length} bản cam kết đã ký`, ip: req.ip });
    return { items: rows.map((r) => ({ id: r.id, name: r.name, address: r.address, phone: maskPhone(r.phone), signature: r.signatureFile, createdAt: r.createdAt })) };
  }
}

// ====================== BROADCAST ======================
@Controller('admin/broadcasts')
@UseGuards(AdminGuard)
@Can('broadcast', 'view')
export class BroadcastsController {
  constructor(private prisma: PrismaService) {}
  private async recipients(hamletId: number | null | undefined) { return this.prisma.citizen.count({ where: hamletId ? { hamletId } : {} }); }
  @Get()
  async list() {
    await publishDueBroadcasts(this.prisma);
    const rows = await this.prisma.broadcast.findMany({ orderBy: { createdAt: 'desc' }, take: 100, include: { _count: { select: { reads: true } } } });
    const hamlets = await this.prisma.hamlet.findMany({ select: { id: true, name: true } });
    const hn = Object.fromEntries(hamlets.map((h) => [h.id, h.name]));
    const totalCitizens = await this.prisma.citizen.count();
    return {
      totalCitizens,
      note: 'Thông báo hiển thị trong mục Thông báo của Mini App. Chưa gửi qua Zalo OA/ZNS (chưa tích hợp).',
      items: rows.map((b) => ({ id: b.id, title: b.title, content: b.content, target: b.targetHamletId ? `TDP ${hn[b.targetHamletId] ?? ''}` : 'Toàn xã', targetHamletId: b.targetHamletId, status: b.status, scheduledAt: b.scheduledAt, sentAt: b.sentAt, recipients: b.recipientCount, opened: b._count.reads, createdAt: b.createdAt })),
    };
  }
  @Post()
  @Can('broadcast', 'create')
  async create(@Body() body: unknown, @Req() req: any) {
    const d = parseWith(broadcastSchema, body);
    if (d.sendNow || d.scheduledAt) assertApprove(req.user);
    const scheduled = !d.sendNow && d.scheduledAt ? new Date(d.scheduledAt) : null;
    const status = d.sendNow ? 'SENT' : scheduled ? 'SCHEDULED' : 'DRAFT';
    return this.prisma.broadcast.create({
      data: { title: plain(d.title), content: plain(d.content), targetHamletId: d.targetHamletId ?? null, status, scheduledAt: scheduled, sentAt: d.sendNow ? new Date() : null, recipientCount: d.sendNow ? await this.recipients(d.targetHamletId) : 0, createdById: req.user.id },
    });
  }
  @Post(':id/send')
  @Can('broadcast', 'approve')
  async send(@Param('id') id: string) {
    const b = await this.prisma.broadcast.findUniqueOrThrow({ where: { id: toId(id) } });
    if (b.status === 'SENT') throw new BadRequestException({ code: 'SENT', message: 'Thông báo đã được gửi' });
    return this.prisma.broadcast.update({ where: { id: b.id }, data: { status: 'SENT', sentAt: new Date(), recipientCount: await this.recipients(b.targetHamletId) } });
  }
  @Delete(':id')
  @Can('broadcast', 'edit')
  async remove(@Param('id') id: string) {
    const b = await this.prisma.broadcast.findUniqueOrThrow({ where: { id: toId(id) } });
    if (b.status === 'SENT') throw new BadRequestException({ code: 'SENT', message: 'Không xóa được thông báo đã gửi' });
    await this.prisma.broadcast.delete({ where: { id: b.id } });
    return { ok: true };
  }
}
function assertApprove(user: any) {
  if (user.role === 'SUPER_ADMIN' || user.perms?.broadcast?.includes('approve')) return;
  throw new ForbiddenException({ code: 'FORBIDDEN', message: 'Gửi hoặc hẹn giờ gửi thông báo cần quyền Duyệt' });
}

// ====================== NHẬP TỔ DÂN PHỐ TỪ EXCEL ======================
@Controller('admin/hamlets-import')
@UseGuards(AdminGuard)
export class HamletImportController {
  constructor(private prisma: PrismaService) {}
  /** Cột: Tên tổ | Khu vực | Tổ trưởng | SĐT tổ trưởng | Số hộ (hàng đầu là tiêu đề). */
  @Post()
  @Can('hamlets', 'create')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 2 * 1024 * 1024, files: 1 } }))
  async import(@UploadedFile() file: Express.Multer.File) {
    if (!file?.buffer?.length) throw new BadRequestException({ code: 'NO_FILE', message: 'Chưa chọn tệp Excel (.xlsx)' });
    const wb = new ExcelJS.Workbook();
    try { await wb.xlsx.load(file.buffer as any); } catch { throw new BadRequestException({ code: 'BAD_FILE', message: 'Không đọc được tệp. Vui lòng dùng định dạng .xlsx' }); }
    const ws = wb.worksheets[0];
    let created = 0, updated = 0, skipped = 0;
    const cell = (r: ExcelJS.Row, i: number) => plain(String(r.getCell(i).text ?? '').trim());
    for (let i = 2; i <= Math.min(ws.rowCount, 500); i++) {
      const r = ws.getRow(i);
      const name = cell(r, 1);
      if (!name) { skipped++; continue; }
      const data = { area: cell(r, 2), leaderName: cell(r, 3), leaderPhone: cell(r, 4).replace(/[\s.\-()]/g, ''), householdCount: Math.max(0, Number(cell(r, 5).replace(/\D/g, '')) || 0) };
      const ex = await this.prisma.hamlet.findUnique({ where: { name } });
      if (ex) { await this.prisma.hamlet.update({ where: { id: ex.id }, data: { ...data, isPlaceholder: false } }); updated++; }
      else { await this.prisma.hamlet.create({ data: { name, ...data, sortOrder: i } }); created++; }
    }
    return { created, updated, skipped };
  }
}
void Res; void fmtVN;
